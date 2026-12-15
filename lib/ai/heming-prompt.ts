/**
 * 合盘 prompt 构造：把项目自带的 heming-knowledge（双宫联参 / 四化飞化 / 大限同步 /
 * 夫妻宫主星断语 / 评分口径）接进 /api/heming，而不是只给模型一句泛泛的「做合盘分析」。
 */
import type { ZiweiChart } from '@/lib/ziwei/types';
import { chartToText } from './prompt';
import {
  HEMING_METHODOLOGY,
  HEMING_SCORE_CRITERIA,
  STAR_IN_FUQI_GU,
} from '@/lib/ziwei/heming-knowledge';

function majorStarsIn(chart: ZiweiChart, palaceName: string): string[] {
  const p = chart.palaces.find((x) => x.name === palaceName);
  if (!p) return [];
  return (p.stars ?? []).filter((s) => s.type === 'major').map((s) => s.name);
}

/** 夫妻宫主星的传统断语（只看双方夫妻宫的主星，避免把「夫妻宫断语」误用到别宫）。 */
function fuqiStarBriefs(chartA: ZiweiChart, chartB: ZiweiChart): string {
  const names = Array.from(
    new Set([...majorStarsIn(chartA, '夫妻'), ...majorStarsIn(chartB, '夫妻')]),
  ).filter((n) => STAR_IN_FUQI_GU[n]);

  if (!names.length) return '（双方夫妻宫无主星，借对宫看；请按方法论自行判断）';

  return names
    .map((n) => {
      const x = STAR_IN_FUQI_GU[n];
      return [
        `● ${n}（在夫妻宫）`,
        `  核心：${x.summary}`,
        `  吉象：${x.good}`,
        `  凶象/注意：${x.bad}`,
        `  配偶画像：${x.spouse_traits}`,
        `  时机：${x.timing}`,
        x.ni_quote ? `  倪师原话：${x.ni_quote}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
}

export function buildHemingPrompt(
  chartA: ZiweiChart,
  chartB: ZiweiChart,
  question?: string,
): string {
  return [
    chartToText(chartA, '甲方'),
    chartToText(chartB, '乙方'),

    '【合盘方法论 · 必须按这个框架逐条落地】\n' + HEMING_METHODOLOGY,

    '【双方夫妻宫主星的传统断语（仅供参看，断语只对应「在夫妻宫」这个位置）】\n' +
      fuqiStarBriefs(chartA, chartB),

    '【合盘评分口径（HEMING_SCORE_CRITERIA）】\n' +
      JSON.stringify(HEMING_SCORE_CRITERIA, null, 1),

    '【本轮任务】请做一份**深度**合盘分析，不要泛泛而谈。必须做到：\n' +
      '1) 按方法论的五步走：命格基础 → 夫妻宫互参（务必「命宫 + 夫妻宫 + 福德宫」三宫同看）→ 太阳太阴星象 → 四化飞化互参（双向）→ 大限同步。\n' +
      '2) 每一条结论后面都要点明依据：谁的什么宫、哪颗星（庙旺/落陷/化曜）、哪个四化、哪个大限；盘上没有的不要编。\n' +
      '3) 给「缘分类型」判断，并按上面的评分口径给出匹配度评分 + 为什么（不要只报一个星数）。\n' +
      '4) 列 3–5 个最可能发生的生活冲突场景（越具体越好），每个配一条可执行的做法。\n' +
      '5) 给「可以马上做的」和「要长期练的」建议各 2–3 条。\n' +
      '6) 不要空话套话；不确定的写「盘上未显示」。涉及健康、六亲的只作参考、不下定论。',

    question ? `【用户关心的问题】${question}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}
