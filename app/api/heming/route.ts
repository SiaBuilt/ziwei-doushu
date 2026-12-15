import type { ZiweiChart } from '@/lib/ziwei/types';
import { chartToText } from '@/lib/ai/prompt';
import { streamAI } from '@/lib/ai/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { chartA, chartB, question } = (await req.json()) as {
    chartA: ZiweiChart;
    chartB: ZiweiChart;
    question?: string;
  };
  if (!chartA?.palaces || !chartB?.palaces) return new Response('missing chart', { status: 400 });
  const prompt = [
    chartToText(chartA, '甲方'),
    chartToText(chartB, '乙方'),
    '【任务】请做两人合盘分析：双方命宫与夫妻宫的互动、生年四化互入对方宫位的影响、性格互补与冲突点、相处建议。',
    question ? `【用户关心的问题】${question}` : '',
  ].filter(Boolean).join('\n\n');
  return streamAI(prompt);
}
