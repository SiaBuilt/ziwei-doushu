import type { ZiweiChart } from '@/lib/ziwei/types';
import { buildHemingPrompt } from '@/lib/ai/heming-prompt';
import { streamAI } from '@/lib/ai/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: { chartA?: ZiweiChart; chartB?: ZiweiChart; question?: string } | null;
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return new Response('invalid JSON body', { status: 400 });
  }
  const { chartA, chartB, question } = body ?? {};
  if (!chartA?.palaces || !chartB?.palaces) return new Response('missing chart', { status: 400 });
  // 合盘 prompt 更长（含 heming-knowledge）：high 档会思考超过 Chrome 的 5 分钟 fetch 超时，
  // 所以合盘专用 low（实测 2.5s 出响应头、约 160s 写完、约 4k 字，质量够）。
  return streamAI(buildHemingPrompt(chartA, chartB, question), undefined, { effort: 'low' });
}
