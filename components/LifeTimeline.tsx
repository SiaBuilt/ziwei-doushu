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
    <section className="zw-chapters">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <h2 className="zw-ch-title">人生章节</h2>
        <span className="zw-ch-sub">每十年一个主题 · 点一章看详细解读</span>
      </div>
      <p className="zw-ch-intro">
        紫微斗数里叫「大限」：人生每十年换一个重心，走到命盘上的哪一格，那一格代表的领域就是这十年的主线。
      </p>

      <div className="zw-ch-grid">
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
              className={`zw-ch${isNow ? ' now' : ''}`}
              style={{ opacity: isPast ? 0.55 : 1 }}
            >
              <div className="yr">
                {d.startAge}–{d.endAge} 岁
                {isNow && <span className="nowtag">现在</span>}
              </div>
              <div className="nm">{theme}</div>
              <div className="hh">{fromYear}–{toYear} · 走到{palace}</div>
              <div className="ds">{palacePlain(palace)}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
