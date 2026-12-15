/**
 * 给 AI 解读用的提示词与命盘文本化工具（纯函数，不依赖 node:child_process，
 * 以便 Cloudflare Workers 也能打包）。
 */
import { STEMS, BRANCHES, SHICHEN } from '@/lib/ziwei/constants';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const SYSTEM_PROMPT = `你是精通倪海厦《天纪》紫微斗数体系的命理师，但你的读者是完全不懂命理的普通人。
你的任务是把命盘"翻译"成他们听得懂、用得上的话。

判断原则：
- 只依据给出的命盘数据推断，不编造盘上没有的星曜或四化；引用倪师观点时说明是倪师体系的看法。
- 先抓命宫、身宫、三方四正与生年四化，再看当前大限。
- 避免宿命论与恐吓，化忌、煞星等要讲成"需要留意的地方"并给出应对；涉及健康、六亲注明仅供参考。

白话规则（最重要）：
- 每个小节先用一两句大白话说结论，再讲命盘依据。结论里不出现术语。
- 术语第一次出现时，紧跟括号用白话解释，例如：大限（每十年一个人生阶段）走到田宅宫（管房子、家和存款的格子）。之后再出现就不用重复解释。
- 不说"大限进田宅""化忌冲命"这类行话缩写，要说成完整的人话："这十年你的重心会落在家和资产上"。
- 多用生活化的比喻和具体场景（工作、买房、谈恋爱、和父母相处），少用抽象形容词。
- 建议要具体到能执行的动作，用"可以……""留意……"开头。

格式：
- 使用简体中文，用 **【小标题】** 单独成行分段，正文用短段落或以"- "开头的列表。
- 回答的第一行必须是 **【一句话】**，下一行用不超过 40 字的大白话总结全文。
- 界面不渲染 Markdown 表格和分隔线，不要使用表格（|---|）或 --- 分隔。
- 不要输出与命理无关的内容。`;

function stem(i?: number) { return i == null ? '' : STEMS[i] ?? ''; }
function branch(i?: number) { return i == null ? '' : BRANCHES[i] ?? ''; }

/** 把命盘压成一段给模型看的文本 */
export function chartToText(chart: ZiweiChart, label = '命主'): string {
  const b = chart.birthInfo;
  const l = chart.lunarInfo;
  const lines: string[] = [];
  lines.push(`【${label}基本信息】`);
  lines.push(`性别：${b.gender === 'male' ? '男' : '女'}${chart.yinYangGender ? `（${chart.yinYangGender}）` : ''}`);
  lines.push(`公历：${b.year}-${b.month}-${b.day}，时辰：${SHICHEN[b.hour]?.name ?? branch(b.hour)}`);
  lines.push(`农历：${stem(l.yearStem)}${branch(l.yearBranch)}年 ${l.isLeapMonth ? '闰' : ''}${Math.abs(l.lunarMonth)}月${l.lunarDay}日`);
  if (l.fourPillars) lines.push(`四柱：${l.fourPillars.join(' ')}`);
  lines.push(`五行局：${chart.wuxingJuName}；命主：${chart.mingZhu ?? '-'}；身主：${chart.shenZhu ?? '-'}`);
  lines.push(`当前虚岁：${chart.currentAge}`);
  lines.push('');
  lines.push('【十二宫】（宫名 干支：星曜(亮度,生年四化)）');
  for (const p of chart.palaces) {
    const tags = [p.isMingGong && '命宫', p.isShenGong && '身宫', p.isCurrentDaXian && '当前大限'].filter(Boolean);
    const stars = p.stars.map(s => {
      const extra = [s.brightnessRaw, s.siHua && `化${s.siHua}`].filter(Boolean).join(',');
      return extra ? `${s.name}(${extra})` : s.name;
    }).join('、') || '无';
    let line = `${p.name} ${stem(p.stem)}${branch(p.branch)}${tags.length ? `［${tags.join('/')}］` : ''}：${stars}`;
    if (p.isEmpty && p.borrowedStars?.length) line += `；空宫借${p.borrowedFromName ?? '对宫'}：${p.borrowedStars.join('、')}`;
    if (p.selfSihua?.length) line += `；自化：${p.selfSihua.map(x => `${x.starName}化${x.siHua}`).join('、')}`;
    if (p.daXianAge) line += `；大限 ${p.daXianAge[0]}-${p.daXianAge[1]}`;
    lines.push(line);
  }
  const dx = chart.daXians[chart.currentDaXianIndex];
  if (dx) {
    lines.push('');
    lines.push(`【当前大限】${dx.startAge}-${dx.endAge} 岁，大限命宫在${dx.palaceName}${dx.stemName ? `（${dx.stemName}干）` : ''}`);
    if (dx.siHua) lines.push(`大限四化：${dx.siHua.lu}化禄、${dx.siHua.quan}化权、${dx.siHua.ke}化科、${dx.siHua.ji}化忌`);
  }
  return lines.join('\n');
}

type Msg = { role: 'user' | 'assistant'; content: string };

/** 多轮对话压成单次 prompt（CLI 是一次性调用） */
export function buildPrompt(context: string, messages: Msg[]): string {
  const history = messages.slice(0, -1);
  const last = messages[messages.length - 1]?.content ?? '请对这张命盘做整体解读。';
  const parts = [context];
  if (history.length) {
    parts.push('【此前对话】');
    for (const m of history) parts.push(`${m.role === 'user' ? '用户' : '命理师'}：${m.content}`);
  }
  parts.push('【用户当前问题】', last);
  return parts.join('\n\n');
}

export function normalizeLine(raw: string): string | null {
  const line = raw.replace(/\s+$/, '');
  const t = line.trim();
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) return null;                 // 分隔线
  if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(t)) return null; // 表格对齐行
  if (t.startsWith('|') && t.endsWith('|')) {                        // 表格行 → 普通行
    const cells = t.slice(1, -1).split('|').map(c => c.trim()).filter(Boolean);
    return cells.length ? '· ' + cells.join('｜') : null;
  }
  const h = t.match(/^#{1,6}\s+(.+)$/);                               // 标题 → 小标题
  if (h) {
    const title = h[1].replace(/\*\*/g, '').replace(/^【|】$/g, '');
    return `**【${title}】**`;
  }
  const bracket = t.match(/^【(.+?)】$/);                              // 未加粗的【小标题】
  if (bracket) return `**【${bracket[1]}】**`;
  return line;
}
