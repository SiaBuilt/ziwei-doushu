/**
 * 本地 AI 解读：opencode-go 的 deepseek-v4.1-flash。
 *
 * provider 定义取自 DSH 内置 pi-ai catalog（provider id: opencode-go）：
 *   api: openai-completions
 *   baseUrl: https://opencode.ai/inference/go/openai/v1
 *   model: deepseek-v4.1-flash（reasoning: true，thinkingLevelMap.high = "high"）
 *   compat.thinkingFormat: "deepseek" → 请求带 thinking + reasoning_effort
 *   compat.requiresReasoningContentOnAssistantMessages → 历史 assistant 消息需补 reasoning_content
 * 另外 opencode-go 要求每个请求带 x-opencode-session 头，否则 400 MissingSessionID。
 *
 * 环境变量：
 *   OPENCODE_API_KEY           必填
 *   OPENCODE_MODEL             默认 deepseek-v4.1-flash
 *   OPENCODE_REASONING_EFFORT  默认 high
 *   OPENCODE_BASE_URL          默认用 catalog 里的 baseUrl
 *
 * 输出协议与 claude-cli 的 streamClaude 一致：`data: {"delta":{"text":"..."}}` + `data: [DONE]`。
 */
import { normalizeLine, SYSTEM_PROMPT } from './prompt';

const CATALOG_BASE_URL = 'https://opencode.ai/inference/go/openai/v1';
const DEFAULT_MODEL = 'deepseek-v4.1-flash';
const DEFAULT_EFFORT = 'high';

export function streamOpenCode(
  prompt: string,
  system = SYSTEM_PROMPT,
  opts?: { effort?: string },
): Response {
  const enc = new TextEncoder();
  const send = (c: ReadableStreamDefaultController<Uint8Array>, obj: unknown) =>
    c.enqueue(enc.encode(`data: ${typeof obj === 'string' ? obj : JSON.stringify(obj)}\n\n`));

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const finish = () => {
        if (closed) return;
        closed = true;
        try { send(controller, '[DONE]'); } catch { /* ignore */ }
        try { controller.close(); } catch { /* ignore */ }
      };

      try {
        const key = process.env.OPENCODE_API_KEY;
        if (!key) throw new Error('OPENCODE_API_KEY 未配置（写进 .env.local 后重启 dev server）');

        const base = (process.env.OPENCODE_BASE_URL || CATALOG_BASE_URL).replace(/\/$/, '');
        const model = process.env.OPENCODE_MODEL || DEFAULT_MODEL;
        const effort = opts?.effort || process.env.OPENCODE_REASONING_EFFORT || DEFAULT_EFFORT;

        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
            // opencode-go 按会话做路由，缺这个头会返回 400 MissingSessionID
            'x-opencode-session': crypto.randomUUID(),
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
          },
          body: JSON.stringify({
            model,
            stream: true,
            max_tokens: 64000,
            thinking: { type: 'enabled' },
            reasoning_effort: effort,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: prompt },
            ],
          }),
        });

        if (!res.ok || !res.body) {
          const text = await res.text().catch(() => '');
          throw new Error(`opencode-go HTTP ${res.status}: ${text.slice(0, 300)}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let pending = '';
        let sawContent = false;
        let finishReason = '';

        // 与 claude-cli 相同的按行整理：前端渲染器只认 **【小标题】**、**加粗** 和普通行
        const emit = (text: string) => {
          pending += text;
          let nl: number;
          let out = '';
          while ((nl = pending.indexOf('\n')) >= 0) {
            const line = normalizeLine(pending.slice(0, nl));
            pending = pending.slice(nl + 1);
            if (line !== null) out += line + '\n';
          }
          if (out) send(controller, { delta: { text: out } });
        };

        const handleLine = (rawLine: string) => {
          const t = rawLine.trim();
          if (!t.startsWith('data:')) return; // 忽略 event: / 注释 / 空行
          const data = t.slice(5).trim();
          if (!data || data === '[DONE]') return;

          // 性能：high 推理的 reasoning_content 分片有成千上万条，占绝大多数 CPU。
          // 先用字符串特征廉价跳过（不 JSON.parse、不建对象），只对含正文的 data 做解析。
          // Cloudflare Workers 的 CPU 限额就是被这些无用分片的解析顶爆的。
          if (!data.includes('"content"')) {
            if (/"finish_reason"\s*:\s*"length"/.test(data)) finishReason = 'length';
            if (data.includes('"error"')) {
              try {
                const errEv = JSON.parse(data) as { error?: { message?: string } };
                if (errEv.error) {
                  send(controller, { delta: { text: `\n\n[opencode-go 错误] ${errEv.error.message ?? JSON.stringify(errEv.error)}` } });
                }
              } catch { /* ignore */ }
            }
            return;
          }

          try {
            const ev = JSON.parse(data) as {
              error?: { message?: string };
              choices?: {
                delta?: { content?: string; reasoning_content?: string };
                finish_reason?: string | null;
              }[];
            };
            if (ev.error) {
              send(controller, { delta: { text: `\n\n[opencode-go 错误] ${ev.error.message ?? JSON.stringify(ev.error)}` } });
              return;
            }
            const choice = ev.choices?.[0];
            if (choice?.finish_reason) finishReason = choice.finish_reason;
            const delta = choice?.delta;
            if (!delta) return;
            // reasoning_content 是模型的思考过程，不展示给用户；只转发正文
            if (typeof delta.content === 'string' && delta.content) {
              sawContent = true;
              emit(delta.content);
            }
          } catch {
            /* 非 JSON 的 data 行忽略 */
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i);
            buf = buf.slice(i + 1);
            handleLine(line);
          }
        }
        if (buf.trim()) handleLine(buf);

        const tail = pending ? normalizeLine(pending) : null;
        pending = '';
        if (tail) send(controller, { delta: { text: tail } });
        if (!sawContent) {
          send(controller, { delta: { text: '\n\n[模型只返回了思考过程，没有正文。可以再试一次。]' } });
        }
        if (finishReason === 'length') {
          send(controller, {
            delta: { text: '\n\n[输出达到长度上限被截断，可以再试一次，或缩小问题范围。]' },
          });
        }
        finish();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!closed) {
          try { send(controller, { delta: { text: `\n\n[解读失败] ${msg}` } }); } catch { /* ignore */ }
          finish();
        }
      }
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
