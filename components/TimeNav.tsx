'use client';
import { STEMS, BRANCHES, SI_HUA_TABLE } from '@/lib/ziwei/constants';
import type { ZiweiChart } from '@/lib/ziwei/types';

export type TimeView = 'mingpan' | 'daxian' | 'liunian';

interface TimeNavProps {
  chart: ZiweiChart;
  view: TimeView;
  liunianYear: number;
  onViewChange: (view: TimeView) => void;
  onYearChange: (year: number) => void;
}

/** 由年份计算天干索引 (0-9) */
export function getYearStemIndex(year: number): number {
  return ((year - 4) % 10 + 10) % 10;
}

/** 根据天干索引返回四化映射：starName → SiHua */
export function buildSiHuaOverlay(stemIndex: number): Record<string, string> {
  const stars = SI_HUA_TABLE[stemIndex];
  if (!stars) return {};
  return {
    [stars[0]]: '禄',
    [stars[1]]: '权',
    [stars[2]]: '科',
    [stars[3]]: '忌',
  };
}

const HUA_CLASS: Record<string, string> = { '禄': 'lu', '权': 'quan', '科': 'ke', '忌': 'ji' };

export default function TimeNav({
  chart,
  view,
  liunianYear,
  onViewChange,
  onYearChange,
}: TimeNavProps) {
  const currentDx = chart.daXians[chart.currentDaXianIndex];

  // 计算当前叠加四化信息
  const getOverlayInfo = (): { stemName: string; overlay: Record<string, string> } | null => {
    if (view === 'mingpan') return null;

    if (view === 'daxian' && currentDx) {
      const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
      if (!dxPalace) return null;
      return { stemName: STEMS[dxPalace.stem], overlay: buildSiHuaOverlay(dxPalace.stem) };
    }

    if (view === 'liunian') {
      const stemIndex = getYearStemIndex(liunianYear);
      return { stemName: STEMS[stemIndex], overlay: buildSiHuaOverlay(stemIndex) };
    }

    return null;
  };

  const overlayInfo = getOverlayInfo();

  return (
    <div>
      <div className="zw-timenav">
        <div className="zw-timenav-tabs">
          <button
            type="button"
            className={`zw-tab${view === 'mingpan' ? ' on' : ''}`}
            onClick={() => onViewChange('mingpan')}
          >本命</button>

          <button
            type="button"
            className={`zw-tab${view === 'daxian' ? ' on' : ''}`}
            onClick={() => onViewChange('daxian')}
          >大限{currentDx && <span className="zw-tab-num">{currentDx.startAge}–{currentDx.endAge}</span>}</button>

          <span style={{ display: 'inline-flex', alignItems: 'center' }}>
            <button
              type="button"
              className={`zw-tab${view === 'liunian' ? ' on' : ''}`}
              onClick={() => onViewChange('liunian')}
            >流年<span className="zw-tab-num">{liunianYear}</span></button>
            <span className="zw-yearnav">
              <button
                type="button"
                aria-label="上一年"
                onClick={() => { onYearChange(liunianYear - 1); if (view !== 'liunian') onViewChange('liunian'); }}
              >‹</button>
              <button
                type="button"
                aria-label="下一年"
                onClick={() => { onYearChange(liunianYear + 1); if (view !== 'liunian') onViewChange('liunian'); }}
              >›</button>
            </span>
          </span>
        </div>

        <div className="zw-timenav-meta">
          {STEMS[chart.lunarInfo.yearStem]}{BRANCHES[chart.lunarInfo.yearBranch]}年 · {chart.wuxingJuName}
          {chart.mingZhu ? ` · 命主 ${chart.mingZhu}` : ''}
          {chart.shenZhu ? ` · 身主 ${chart.shenZhu}` : ''}
        </div>
      </div>

      {overlayInfo && (
        <div className="zw-overlay-note">
          <span>{view === 'daxian' ? '大限' : liunianYear} · {overlayInfo.stemName}年四化</span>
          {(['禄', '权', '科', '忌'] as const).map(sh => {
            const starName = Object.keys(overlayInfo.overlay).find(k => overlayInfo.overlay[k] === sh);
            if (!starName) return null;
            return (
              <span key={sh} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className={`zw-h ${HUA_CLASS[sh]}`}>{sh}</span>
                <span>{starName}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
