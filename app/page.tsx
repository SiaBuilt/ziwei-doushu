'use client';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/ThemeProvider';

/** 首页右侧的十二宫圆盘：用程茜的真实命盘作示例 */
const DIAL_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const DIAL_PALACES = ['疾厄', '财帛', '子女', '夫妻', '兄弟', '命宫', '父母', '福德', '田宅', '官禄', '仆役', '迁移'];
const DIAL_STARS = ['廉贞 天相', '天梁', '七杀', '天同', '武曲', '太阳', '破军', '天机', '紫微 天府', '太阴', '贪狼', '巨门'];

function polar(r: number, deg: number): [number, number] {
  const a = (deg - 90) * Math.PI / 180;
  return [300 + r * Math.cos(a), 300 + r * Math.sin(a)];
}

function HeroDial() {
  return (
    <div className="home-visual" id="hero-dial">
      <svg viewBox="0 0 600 600" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <circle cx="300" cy="300" r="292" fill="none" stroke="var(--bdr-heavy)" strokeWidth="1" />
        <circle cx="300" cy="300" r="284" fill="none" stroke="var(--bdr)" strokeWidth="1" />
        <circle cx="300" cy="300" r="232" fill="none" stroke="var(--bdr)" strokeWidth="1" />
        <circle cx="300" cy="300" r="128" fill="none" stroke="var(--ac)" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="1 5" />

        {DIAL_BRANCHES.map((branch, i) => {
          const a = i * 30;
          const [x1, y1] = polar(232, a);
          const [x2, y2] = polar(284, a);
          const [px, py] = polar(247, a);
          const [sx, sy] = polar(186, a);
          const isMing = i === 5;
          return (
            <g key={branch}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--bdr)" strokeWidth="1" />
              <text x={px} y={py + 3} textAnchor="middle" fill={isMing ? 'var(--ac)' : 'var(--tx-3)'}
                fontSize="10" letterSpacing="0.1em">{`${DIAL_PALACES[i]} · ${branch}`}</text>
              <text x={sx} y={sy + 6} textAnchor="middle" fill={isMing ? 'var(--tx-0)' : 'var(--tx-2)'}
                fontSize={DIAL_STARS[i].includes(' ') ? 15 : 18}
                fontFamily="var(--font-serif)" fontWeight={isMing ? 700 : 600}>{DIAL_STARS[i]}</text>
            </g>
          );
        })}

        {[0, 90, 180, 270].map(a => {
          const [x, y] = polar(292, a);
          return <circle key={a} cx={x} cy={y} r="3.2" fill="var(--bg-0)" stroke="var(--ac)" strokeWidth="1.2" />;
        })}
      </svg>

      <div className="home-dial-center">
        <div className="home-dc-eyebrow">命宫 · 巳</div>
        <div className="home-dc-star">太阳</div>
        <div className="home-dc-bri">旺 · 身宫同宫</div>
        <div className="home-dc-foot">金四局 · 命主武曲</div>
      </div>
      <div className="home-dial-note">示例命盘 · 1995.12.09 · 午时</div>
      <div className="home-chop">紫微</div>
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { theme, toggle } = useTheme();

  return (
    <div className="home-page">
      <div className="home-wrap">
        <header className="home-top">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <a className="home-brand" href="/">
              <span className="home-seal">紫</span>
              <span className="home-brandname">紫微命盘<small>ZIWEI · DOUSHU</small></span>
            </a>
            <nav className="home-nav">
              <a className="on" href="/chart">排盘</a>
              <a href="/heming">合盘</a>
              <a href="/knowledge">知识库</a>
            </nav>
          </div>
          <div className="home-top-right">
            <button type="button" className="home-theme-btn" onClick={toggle} aria-label="切换亮色/暗色主题">
              {theme === 'dark' ? '亮色' : '暗色'} <span style={{ fontSize: 15 }}>◐</span>
            </button>
          </div>
        </header>

        <main className="home-hero">
          <div className="home-copy">
            <div className="home-kicker">倪海厦体系 · 紫微斗数</div>
            <h1 className="home-h1">把命盘，<br />译成<span className="red">人话</span>。</h1>
            <p className="home-lead">输入出生年月日时，生成你的十二宫命盘。<br />性格、事业、财运、感情——用你看得懂的话说清楚。</p>
            <div className="home-cta">
              <button type="button" className="home-btn-primary" onClick={() => router.push('/chart')}>
                立即排盘 <b>→</b>
              </button>
              <a className="home-link-quiet" href="#hero-dial">先看一张示例盘</a>
            </div>
            <div className="home-meta-row">
              <span><i />免费</span><span><i />不用注册</span><span><i />约 30 秒出盘</span>
            </div>
          </div>
          <HeroDial />
        </main>

        <section className="home-steps">
          <div className="home-step">
            <div className="no">01</div>
            <div><h3>说生辰</h3><p>公历农历都行。填上出生地，真太阳时自动校正。</p></div>
          </div>
          <div className="home-step">
            <div className="no">02</div>
            <div><h3>看十二宫</h3><p>主星、四化、三方四正。一张盘，看清你的底色与时机。</p></div>
          </div>
          <div className="home-step">
            <div className="no">03</div>
            <div><h3>问一句</h3><p>“今年适合换工作吗？” AI 接着你的盘，用大白话回答。</p></div>
          </div>
        </section>

        <footer className="home-footer">
          <span>命理是参考，不是判决。</span>
          <span>© 2026 紫微命盘</span>
        </footer>
      </div>
    </div>
  );
}
