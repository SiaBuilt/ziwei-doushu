/**
 * AI 解读的 provider 入口。
 * 生产/默认走 opencode-go（deepseek-v4.1-flash）——见 lib/ai/opencode.ts。
 *
 * 旧的 claude CLI 路径（lib/ai/claude-cli.ts）依赖 node:child_process，
 * Cloudflare Workers 不支持，所以这里不再静态引用；需要本地 claude CLI 时
 * 直接从 '@/lib/ai/claude-cli' 导入 streamClaude 即可。
 */
import { streamOpenCode } from './opencode';

export function streamAI(prompt: string, system?: string, opts?: { effort?: string }): Response {
  return streamOpenCode(prompt, system, opts);
}
