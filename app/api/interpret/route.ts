import type { ZiweiChart } from '@/lib/ziwei/types';
import { buildPrompt, chartToText } from '@/lib/ai/prompt';
import { streamAI } from '@/lib/ai/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { chart, messages } = (await req.json()) as {
    chart: ZiweiChart;
    messages: { role: 'user' | 'assistant'; content: string }[];
  };
  if (!chart?.palaces) return new Response('missing chart', { status: 400 });
  return streamAI(buildPrompt(chartToText(chart), messages ?? []));
}
