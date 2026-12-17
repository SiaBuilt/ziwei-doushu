'use client';
import { useEffect, useState } from 'react';
import BirthForm from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import InsightPanel from '@/components/InsightPanel';
import LifeTimeline from '@/components/LifeTimeline';
import { generateChart } from '@/lib/ziwei/algorithm';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';
import { saveChartMemory, loadChartMemory } from '@/lib/ziwei/chart-memory';

/**
 * 命盘页 —— 纸本命书版（亮色：纸墨朱 / 暗色：夜读）
 *
 * 使用 generateChart() + ChartBoard / InsightPanel / LifeTimeline 渲染命盘。
 */
function pad2(n: number) { return String(n).padStart(2, '0'); }

function lunarMonthLabel(m: number) {
  const abs = Math.abs(m);
  const names = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  return `${m < 0 ? '闰' : ''}${names[abs - 1] ?? abs}月`;
}

export default function ChartPage() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [ask, setAsk] = useState<{ text: string; id: number } | null>(null);
  const [restoredFromMemory, setRestoredFromMemory] = useState(false);

  // 上次的命盘记忆：挂载后从 localStorage 读回 BirthInfo 并重新起盘（跳过填表）。
  // 注：必须放在上面的 hook 之后、提前 return 之前，保证每次渲染 hook 调用顺序一致。
  useEffect(() => {
    const mem = loadChartMemory();
    if (!mem) return;
    try {
      setChart(generateChart(mem.birthInfo));
      setRestoredFromMemory(true);
    } catch { /* 老数据坏掉就忽略，正常显示表单 */ }
  }, []);

  // ── 未起盘：出生信息表单 ──
  if (!chart) {
    return (
      <main className="zw-page" style={{ maxWidth: 860 }}>
        <div className="zw-kicker">紫微斗数 · 排盘</div>
        <h1 className="zw-h1" style={{ marginBottom: 2 }}>输入生辰，起一张命盘</h1>
        <p className="zw-sub" style={{ marginBottom: 28 }}>公历农历都行。填上出生地，真太阳时自动校正。</p>
        <BirthForm onSubmit={(info: BirthInfo) => {
          const next = generateChart(info);
          setChart(next);
          setRestoredFromMemory(false);
          saveChartMemory(next.birthInfo ?? info);   // 记住这张盘，下次不用重填
        }} />
      </main>
    );
  }

  const bi = chart.birthInfo;
  const li = chart.lunarInfo;
  const name = bi.name?.trim();
  const dateStr = `${bi.year}-${pad2(bi.month)}-${pad2(bi.day)}`;
  const timeStr = bi.origInput ? `${pad2(bi.origInput.clockHour)}:${pad2(bi.origInput.clockMinute)}` : '';
  const place = [bi.province, bi.city].filter(Boolean).join(' · ');
  const ganzhiYear = `${STEMS[li.yearStem]}${BRANCHES[li.yearBranch]}年`;
  const lunarStr = `${ganzhiYear} ${lunarMonthLabel(li.lunarMonth)}${li.lunarDay}日`;

  // ── 已起盘：命盘 + 解读 ──
  return (
    <main className="zw-page">
      <div className="zw-head">
        <div>
          <div className="zw-kicker">本命盘 · {lunarStr}{restoredFromMemory ? ' · 已载入上次命盘' : ''}</div>
          <h1 className="zw-h1">{name ? `${name}的命盘` : '紫微斗数命盘'}</h1>
          <p className="zw-sub">
            <b>{dateStr}{timeStr ? ` ${timeStr}` : ''}</b>
            {place ? ` · ${place}` : ''}
            {' · '}{bi.gender === 'female' ? '女' : '男'}
            {' · '}真太阳时 <b>{BRANCHES[bi.hour]}时</b>
            {' · '}{chart.wuxingJuName}
          </p>
        </div>
        <div className="zw-head-act">
          <button
            type="button"
            className="zw-btn-ghost"
            onClick={() => { setChart(null); setSelectedPalace(null); setAsk(null); setRestoredFromMemory(false); }}
          >重新排盘</button>
        </div>
      </div>

      <div className="zw-chart-main">
        <ChartBoard chart={chart} onPalaceSelect={setSelectedPalace} />
        <InsightPanel chart={chart} selectedPalace={selectedPalace} ask={ask} />
      </div>

      <LifeTimeline chart={chart} onAsk={text => setAsk({ text, id: Date.now() })} />
    </main>
  );
}
