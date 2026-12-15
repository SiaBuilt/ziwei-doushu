'use client';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { CHAPTER_THEME, palacePlain } from '@/lib/ziwei/glossary';

interface LifeTimelineProps {
  chart: ZiweiChart;
  /** 点击某个章节时，把问题交给解读面板 */
  onAsk: (question: string) => void;
}

function fullPalaceName(name: string) {
  return name.endsWith('宫') ? name : `${name}宫`;
}

/**
 * 人生章节：把「大限」翻译成每十年一个主题的时间线，标出"你在这里"。
 */
export default function LifeTimeline({ chart, onAsk }: LifeTimelineProps) {
  const birthYear = chart.birthInfo.year;
  const visible = chart.daXians.filter(d => d.startAge <= 94);

  return (
    <section className="mt-5 rounded-xl card-glass p-4">
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="text-[13px] font-semibold" style={{ color: 'var(--t-text)' }}>你的人生章节</h2>
        <span className="text-[10px]" style={{ color: 'var(--t-faint)' }}>每十年一个主题 · 点一章看详细解读</span>
      </div>
      <p className="text-[11px] leading-relaxed mb-3" style={{ color: 'var(--t-text2)' }}>
        紫微斗数里叫「大限」：人生每十年换一个重心，走到命盘上的哪一格，那一格代表的领域就是这十年的主线。
      </p>

      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollSnapType: 'x mandatory' }}>
        {visible.map((d, i) => {
          const isNow = chart.daXians.indexOf(d) === chart.currentDaXianIndex;
          const isPast = d.endAge < chart.currentAge;
          const palace = fullPalaceName(d.palaceName);
          const theme = CHAPTER_THEME[palace] ?? `${palace}的十年`;
          const fromYear = birthYear + d.startAge - 1;
          const toYear = birthYear + d.endAge - 1;
          const question = `用大白话讲讲我 ${d.startAge}–${d.endAge} 岁（${fromYear}–${toYear} 年）这十年：大限走到${palace}，这十年的主题、机会、要留意的事和建议分别是什么？`;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onAsk(question)}
              className="flex-shrink-0 text-left rounded-lg px-3 py-2.5 transition-colors"
              style={{
                width: 168,
                scrollSnapAlign: 'start',
                background: isNow ? 'rgba(212,168,67,0.10)' : 'var(--t-card)',
                border: `1px solid ${isNow ? 'rgba(212,168,67,0.45)' : 'var(--t-border)'}`,
                opacity: isPast ? 0.55 : 1,
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] tabular-nums" style={{ color: 'var(--t-faint)' }}>
                  {d.startAge}–{d.endAge} 岁
                </span>
                {isNow && (
                  <span className="text-[9px] rounded-full px-1.5 py-px" style={{ background: 'var(--t-gold)', color: '#111' }}>
                    你在这里
                  </span>
                )}
              </div>
              <div className="text-[12px] font-semibold mb-0.5" style={{ color: isNow ? 'var(--t-gold)' : 'var(--t-text)' }}>
                {theme}
              </div>
              <div className="text-[10px] tabular-nums mb-1" style={{ color: 'var(--t-faint)' }}>
                {fromYear}–{toYear} · 走到{palace}
              </div>
              <div className="text-[10px] leading-snug" style={{ color: 'var(--t-text2)' }}>
                {palacePlain(palace)}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
