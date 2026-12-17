import type { ZiweiChart } from '@/lib/ziwei/types';
import { buildPrompt, chartToText } from '@/lib/ai/prompt';
import { streamAI } from '@/lib/ai/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: { chart?: ZiweiChart; messages?: { role: 'user' | 'assistant'; content: string }[] } | null;
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return new Response('invalid JSON body', { status: 400 });
  }
  const { chart, messages } = body ?? {};
  if (!chart?.palaces) return new Response('missing chart', { status: 400 });
  return streamAI(buildPrompt(chartToText(chart), messages ?? []));
}
