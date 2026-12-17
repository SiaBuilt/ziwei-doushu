'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ZiweiChart, Palace, Star } from '@/lib/ziwei/types';
import { BRANCHES, STEMS } from '@/lib/ziwei/constants';
import { boshiShenName, jiangQianShenName, suiQianShenName } from '@/lib/ziwei/shier-shen';
import PalaceCell from './PalaceCell';
import TimeNav, { type TimeView, getYearStemIndex, buildSiHuaOverlay } from './TimeNav';

interface ChartBoardProps {
  chart: ZiweiChart;
  onStarSelect?: (star: Star, palace: Palace) => void;
  onPalaceSelect?: (palace: Palace) => void;
  onSiHuaClick?: (starName: string, siHua: string, view: TimeView) => void;
}

const BRANCH_GRID_POS: Record<number, [number, number]> = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1], 9: [2, 4],
  3: [3, 1], 10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};

// 每个地支宫位在网格中的中心坐标（百分比）
const BRANCH_SVG_POS: Record<number, [number, number]> = {
  5: [12.5, 12.5], 6: [37.5, 12.5], 7: [62.5, 12.5], 8: [87.5, 12.5],
  4: [12.5, 37.5],                                      9: [87.5, 37.5],
  3: [12.5, 62.5],                                     10: [87.5, 62.5],
  2: [12.5, 87.5], 1: [37.5, 87.5], 0: [62.5, 87.5], 11: [87.5, 87.5],
};

// 绕盘面顺时针排列（用于三方四正四边形排序）
const CLOCKWISE_INDEX: Record<number, number> = {
  5: 0, 6: 1, 7: 2, 8: 3,
  9: 4, 10: 5,
  11: 6, 0: 7, 1: 8, 2: 9,
  3: 10, 4: 11,
};

function sortClockwise(branches: number[]): number[] {
  return [...branches].sort((a, b) => CLOCKWISE_INDEX[a] - CLOCKWISE_INDEX[b]);
}

/** 三方四正：本宫 + 对宫 + 两个三合宫 */
function getSanFangSiZheng(branch: number): [number, number, number, number] {
  return [
    branch,
    (branch + 6) % 12,   // 对宫
    (branch + 4) % 12,   // 三合1
    (branch + 8) % 12,   // 三合2
  ];
}

const ANIMATION_ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];

export default function ChartBoard({ chart, onStarSelect, onPalaceSelect, onSiHuaClick }: ChartBoardProps) {
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [timeView, setTimeView] = useState<TimeView>('mingpan');
  const [liunianYear, setLiunianYear] = useState<number>(new Date().getFullYear());

  const palaceMap: Record<number, Palace> = {};
  chart.palaces.forEach(p => { palaceMap[p.branch] = p; });

  // 计算当前叠加四化数据（大限或流年）
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  const overlayData: Record<string, string> = (() => {
    if (timeView === 'daxian' && currentDx) {
      const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
      if (dxPalace) return buildSiHuaOverlay(dxPalace.stem);
    }
    if (timeView === 'liunian') {
      return buildSiHuaOverlay(getYearStemIndex(liunianYear));
    }
    return {};
  })();
  const overlayLabel = timeView === 'daxian' ? '限' : timeView === 'liunian' ? '年' : undefined;

  // 十二神煞只在展示层计算：岁前/将前按当前视图支，博士始终按生年干与性别。
  const shierShenAnchor = timeView === 'liunian'
    ? (((liunianYear - 4) % 12) + 12) % 12
    : timeView === 'daxian' && currentDx
    ? currentDx.palaceBranch
    : chart.lunarInfo.yearBranch;

  const handlePalaceClick = (branch: number) => {
    const isDeselecting = selectedBranch === branch;
    setSelectedBranch(prev => prev === branch ? null : branch);
    if (!isDeselecting) {
      const palace = palaceMap[branch];
      if (palace) onPalaceSelect?.(palace);
    }
  };

  // 三方四正
  const sanFangBranches = selectedBranch !== null ? sortClockwise(getSanFangSiZheng(selectedBranch)) : null;
  const sanFangSet = sanFangBranches ? new Set(sanFangBranches) : null;

  // 中宫大字：命宫主星
  const mingPalace = chart.palaces.find(p => p.isMingGong) ?? chart.palaces.find(p => p.name === '命宫');
  const mingMajor = mingPalace ? mingPalace.stars.filter(s => s.type === 'major') : [];
  const mingStarName = mingMajor.length > 0 ? mingMajor.map(s => s.name).join(' · ') : '空宫';
  const mingStarBri = mingMajor.length > 0 ? (mingMajor[0].brightnessRaw ?? '') : '';

  return (
    <div className="w-full select-none">
      {/* 时间导航轴 */}
      <TimeNav
        chart={chart}
        view={timeView}
        liunianYear={liunianYear}
        onViewChange={setTimeView}
        onYearChange={setLiunianYear}
      />

      <div className="zw-swipe-hint">← 左右滑动，查看完整命盘 →</div>

      {/* 4x4 命盘网格（含 SVG 叠加层） */}
      <div className="zw-board-scroll">
      <div className="zw-board">
        {ANIMATION_ORDER.map((branch, i) => {
          const [row, col] = BRANCH_GRID_POS[branch];
          const palace = palaceMap[branch];
          if (!palace) return null;
          return (
            <div key={branch} className="zw-cell-wrap" style={{ gridRow: row, gridColumn: col }}>
              <PalaceCell
                palace={palace}
                shierShen={{
                  boshi: boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, branch),
                  jiangQian: jiangQianShenName(shierShenAnchor, branch),
                  suiQian: suiQianShenName(shierShenAnchor, branch),
                }}
                onClick={() => handlePalaceClick(branch)}
                onStarClick={(star) => onStarSelect?.(star, palace)}
                isSelected={selectedBranch === branch}
                isSanFang={!!(sanFangSet?.has(branch) && selectedBranch !== branch)}
                delay={Math.min(i * 0.015, 0.15)}
                overlayStarSiHua={Object.keys(overlayData).length > 0 ? overlayData : undefined}
                overlayLabel={overlayLabel}
                onSiHuaClick={(starName, siHua) => onSiHuaClick?.(starName, siHua, timeView)}
              />
            </div>
          );
        })}

        {/* 中宫：命宫主星大字 + 命盘摘要 */}
        <div className="zw-center">
          <div className="zw-c-eyebrow">ZI WEI DOU SHU · 命盘</div>
          <div className="zw-c-ming">
            命宫 <b>{BRANCHES[chart.mingGongBranch]}</b> · 身宫 <b>{BRANCHES[chart.shenGongBranch]}</b>
          </div>
          <div className="zw-c-star">{mingStarName}</div>
          <div className="zw-c-tags">
            {mingStarBri ? `${mingStarBri} · ` : ''}命身同宫
          </div>
          <div className="zw-c-foot">
            {chart.wuxingJuName}
            {chart.mingZhu ? ` · 命主 ${chart.mingZhu}` : ''}
            {chart.shenZhu ? ` · 身主 ${chart.shenZhu}` : ''}
          </div>
          {chart.currentDaXianIndex >= 0 && (() => {
            const dx = chart.daXians[chart.currentDaXianIndex];
            return (
              <div className="zw-c-dx">
                当前大限 <b>{dx.startAge}–{dx.endAge} 岁</b> · {dx.palaceName}
              </div>
            );
          })()}
        </div>

        {/* ── 三方四正 SVG 连线（绝对定位在 grid 内部，受 overflow:hidden 裁切） ── */}
        <AnimatePresence>
          {sanFangBranches !== null && (
            <motion.div
              key={`sf-${selectedBranch}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none"
              style={{ position: 'absolute', inset: 0, zIndex: 20 }}
            >
              <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
                {(() => {
                  const p0 = BRANCH_SVG_POS[sanFangBranches[0]];
                  const p1 = BRANCH_SVG_POS[sanFangBranches[1]];
                  const p2 = BRANCH_SVG_POS[sanFangBranches[2]];
                  const p3 = BRANCH_SVG_POS[sanFangBranches[3]];
                  const dash = '5,6';
                  const stroke = 'var(--ac)';
                  return (
                    <>
                      <line x1={`${p0[0]}%`} y1={`${p0[1]}%`} x2={`${p1[0]}%`} y2={`${p1[1]}%`} stroke={stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray={dash} strokeLinecap="round" />
                      <line x1={`${p0[0]}%`} y1={`${p0[1]}%`} x2={`${p2[0]}%`} y2={`${p2[1]}%`} stroke={stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray={dash} strokeLinecap="round" />
                      <line x1={`${p2[0]}%`} y1={`${p2[1]}%`} x2={`${p3[0]}%`} y2={`${p3[1]}%`} stroke={stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray={dash} strokeLinecap="round" />
                      <line x1={`${p3[0]}%`} y1={`${p3[1]}%`} x2={`${p0[0]}%`} y2={`${p0[1]}%`} stroke={stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray={dash} strokeLinecap="round" />
                      {[p0, p1, p2, p3].map((p, i) => (
                        <circle key={i} cx={`${p[0]}%`} cy={`${p[1]}%`} r="2.6" fill={stroke} fillOpacity={i === 0 ? 0.9 : 0.45} />
                      ))}
                    </>
                  );
                })()}
              </svg>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </div>

      {/* 图例 */}
      <div className="zw-board-foot">
        <div className="zw-legend">
          <span className="lg"><span className="zw-h lu">禄</span>化禄</span>
          <span className="lg"><span className="zw-h quan">权</span>化权</span>
          <span className="lg"><span className="zw-h ke">科</span>化科</span>
          <span className="lg"><span className="zw-h ji">忌</span>化忌</span>
        </div>
        <span>点一个宫位，看它的三方四正 →</span>
      </div>
    </div>
  );
}
