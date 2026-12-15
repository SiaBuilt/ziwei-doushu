/**
 * 本地 AI 解读：调用本机 Claude Code CLI（`claude -p`），走本机已登录的 Claude 账号，
 * 不需要 API Key。输出转成前端约定的 SSE：`data: {"delta":{"text":"..."}}` + `data: [DONE]`。
 *
 * 可选环境变量：
 *   CLAUDE_BIN    claude 可执行文件路径（默认 PATH 里的 claude）
 *   CLAUDE_MODEL  模型别名或全名（默认 sonnet）
 */
import { spawn } from 'node:child_process';
import os from 'node:os';
import { SYSTEM_PROMPT, normalizeLine } from './prompt';
export { SYSTEM_PROMPT, chartToText, buildPrompt, normalizeLine } from './prompt';

/**
 * 若 dev server 是从 Claude 桌面端 / Claude Code 会话里拉起的，会继承一批 ANTHROPIC_* / CLAUDE_* 变量
 * （代理地址、宿主会话 token），子进程拿去请求会 401/403。剔掉它们，让 CLI 用本机自己的登录态。
 */
function cliEnv(): NodeJS.ProcessEnv {
  const env = {} as NodeJS.ProcessEnv;
  for (const [k, v] of Object.entries(process.env)) {
    if (/^(ANTHROPIC_|CLAUDE_CODE_|CLAUDE_AGENT_SDK|CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$)/.test(k)) continue;
    env[k] = v;
  }
  return env;
}


/** 启动 claude CLI，返回 SSE 流 */
export function streamClaude(prompt: string, system = SYSTEM_PROMPT): Response {
  const enc = new TextEncoder();
  const send = (c: ReadableStreamDefaultController, obj: unknown) =>
    c.enqueue(enc.encode(`data: ${typeof obj === 'string' ? obj : JSON.stringify(obj)}\n\n`));

  const stream = new ReadableStream({
    start(controller) {
      const child = spawn(process.env.CLAUDE_BIN || 'claude', [
        '-p',
        '--output-format', 'stream-json',
        '--include-partial-messages',
        '--verbose',
        '--tools', '',
        '--strict-mcp-config',
        '--no-session-persistence',
        '--model', process.env.CLAUDE_MODEL || 'sonnet',
        // 默认思考较长，首字要等一两分钟；解读场景用 low 足够
        '--effort', process.env.CLAUDE_EFFORT_LEVEL || 'low',
        '--system-prompt', system,
      ], { cwd: os.tmpdir(), env: cliEnv(), stdio: ['pipe', 'pipe', 'pipe'] });

      let buf = '';
      let sent = false;
      // 按行整理后再下发：前端渲染器只认 **【小标题】**、**加粗** 和普通行
      let pending = '';
      const emit = (text: string) => {
        pending += text;
        let nl;
        let out = '';
        while ((nl = pending.indexOf('\n')) >= 0) {
          const line = normalizeLine(pending.slice(0, nl));
          pending = pending.slice(nl + 1);
          if (line !== null) out += line + '\n';
        }
        if (out) send(controller, { delta: { text: out } });
      };
      const flush = () => {
        const line = pending ? normalizeLine(pending) : null;
        pending = '';
        if (line) send(controller, { delta: { text: line } });
      };
      let stderr = '';
      let closed = false;
      const finish = () => {
        if (closed) return;
        closed = true;
        flush();
        send(controller, '[DONE]');
        controller.close();
      };

      child.stdout.on('data', (d: Buffer) => {
        buf += d.toString('utf8');
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line) continue;
          try {
            const ev = JSON.parse(line);
            if (ev.type === 'stream_event' && ev.event?.type === 'content_block_delta' && ev.event.delta?.type === 'text_delta') {
              sent = true;
              emit(ev.event.delta.text);
            } else if (ev.type === 'result' && !sent && typeof ev.result === 'string') {
              // 兜底：没收到增量时用最终结果
              sent = true;
              emit(ev.result);
            }
          } catch { /* 非 JSON 行忽略 */ }
        }
      });
      child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
      child.on('error', (e) => {
        send(controller, { delta: { text: `\n\n[无法启动 claude CLI：${e.message}]` } });
        finish();
      });
      child.on('close', (code) => {
        if (code !== 0 && !sent) {
          send(controller, { delta: { text: `\n\n[claude CLI 退出码 ${code}] ${stderr.slice(-500)}` } });
        }
        finish();
      });

      child.stdin.end(prompt);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
