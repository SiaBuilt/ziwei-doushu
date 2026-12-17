'use client';
import { motion } from 'framer-motion';
import type { Palace, Star } from '@/lib/ziwei/types';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';
import clsx from 'clsx';

interface ShierShenDisplay {
  boshi: string;
  jiangQian: string;
  suiQian: string;
}

interface PalaceCellProps {
  palace: Palace;
  shierShen?: ShierShenDisplay;
  onClick?: () => void;
  onStarClick?: (star: Star) => void;
  isSelected?: boolean;
  isSanFang?: boolean;
  delay?: number;
  /** 叠加四化：星名 → 四化类型（'禄'/'权'/'科'/'忌'） */
  overlayStarSiHua?: Record<string, string>;
  /** 叠加标签：'年'（流年）或 '限'（大限） */
  overlayLabel?: string;
  /** 点击叠加四化 badge 回调 */
  onSiHuaClick?: (starName: string, siHua: string) => void;
}

const HUA_CLASS: Record<string, string> = {
  '禄': 'lu',
  '权': 'quan',
  '科': 'ke',
  '忌': 'ji',
};

function Hua({
  sh,
  overlay,
  label,
  onClick,
}: {
  sh: string;
  overlay?: boolean;
  label?: string;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <span
      className={clsx('zw-h', HUA_CLASS[sh] ?? '', overlay && 'is-overlay')}
      onClick={onClick}
    >
      {overlay && label && <span className="zw-h-label">{label}</span>}
      {sh}
    </span>
  );
}

export default function PalaceCell({
  palace, onClick, onStarClick, isSelected, isSanFang, delay = 0,
  overlayStarSiHua, overlayLabel, onSiHuaClick, shierShen,
}: PalaceCellProps) {
  const { branch, stem, name, stars, daXianAge, isCurrentDaXian, isMingGong, isShenGong } = palace;
  const ganzhi = `${STEMS[stem]}${BRANCHES[branch]}`;

  const majorStars = stars.filter(s => s.type === 'major');
  const otherStars = stars.filter(s => s.type !== 'major');
  const shownOthers = otherStars.slice(0, 6);
  const extraOthers = otherStars.slice(6);

  const renderOther = (s: Star, i: number, withSep: boolean) => {
    const overlaySiHua = overlayStarSiHua?.[s.name];
    return (
      <span key={s.name} className="zw-minor" data-kind={s.type}>
        {withSep && i > 0 ? ' · ' : ''}
        {s.name}{s.type === 'minor' && s.brightnessRaw ? `[${s.brightnessRaw}]` : ''}
        {s.siHua && <Hua sh={s.siHua} />}
        {overlaySiHua && (
          <Hua
            sh={overlaySiHua}
            overlay
            label={overlayLabel}
            onClick={e => {
              e.stopPropagation();
              onSiHuaClick?.(s.name, overlaySiHua);
            }}
          />
        )}
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, delay, ease: 'easeOut' }}
      onClick={onClick}
      className={clsx(
        'zw-cell',
        isMingGong && 'is-ming',
        isCurrentDaXian && 'is-current',
        isSelected && 'is-selected',
        isSanFang && 'is-sanfang',
      )}
    >
      {/* 宫名行 */}
      <div className="zw-cell-top">
        <span className="zw-palace-name">{name}</span>
        {isMingGong && <span className="zw-tag zw-tag-ming">命</span>}
        {isShenGong && <span className="zw-tag zw-tag-shen">身</span>}
        {daXianAge && (
          <span className="zw-age">{daXianAge[0]}–{daXianAge[1]}</span>
        )}
      </div>

      {/* 干支 */}
      <div className="zw-gz">{ganzhi}</div>

      {/* 主星 */}
      <div className="zw-majors">
        {majorStars.length === 0 && (
          <span className="zw-bri" style={{ opacity: 0.8 }}>空宫</span>
        )}
        {majorStars.map((star) => {
          const overlaySiHua = overlayStarSiHua?.[star.name];
          return (
            <div
              key={star.name}
              className="zw-mrow"
              onClick={e => { e.stopPropagation(); onStarClick?.(star); }}
            >
              <span className={clsx('zw-mstar', star.brightness === 'dim' && 'is-dim')}>
                {star.name}
              </span>
              {star.brightnessRaw && <span className="zw-bri">{star.brightnessRaw}</span>}
              {star.siHua && <Hua sh={star.siHua} />}
              {overlaySiHua && (
                <Hua
                  sh={overlaySiHua}
                  overlay
                  label={overlayLabel}
                  onClick={e => {
                    e.stopPropagation();
                    onSiHuaClick?.(star.name, overlaySiHua);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 辅星 / 煞星 / 杂曜：只露前 6 个，剩下折进 details（DOM 里全都有） */}
      {otherStars.length > 0 && (
        <div className="zw-minors">
          {shownOthers.map((s, i) => renderOther(s, i, true))}
          {extraOthers.length > 0 && (
            <details>
              <summary>+{extraOthers.length}</summary>
              <span>
                {extraOthers.map((s, i) => renderOther(s, i, true))}
              </span>
            </details>
          )}
        </div>
      )}

      {/* 宫底：博士、将前、岁前（三组数据由 ChartBoard 按当前视图计算） */}
      {shierShen && (
        <div className="zw-shier">
          <span data-shier-shen="boshi">{shierShen.boshi}</span>
          <span data-shier-shen="jiangQian">{shierShen.jiangQian}</span>
          <span data-shier-shen="suiQian">{shierShen.suiQian}</span>
        </div>
      )}

      {isCurrentDaXian && <span className="zw-curmark">当前大限</span>}
    </motion.div>
  );
}
