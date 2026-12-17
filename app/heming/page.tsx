'use client';
import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import { formToBirthInfo } from '@/lib/ziwei/share';
import { generateChart as buildChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart } from '@/lib/ziwei/types';
import { useTheme } from '@/components/ThemeProvider';

// ─── AiContent 渲染器（与 InsightPanel 一致）────────────────
function AiContent({ text, streaming }: { text: string; streaming?: boolean }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        const sectionMatch = line.match(/^\*\*【(.+?)】\*\*$/);
        if (sectionMatch) {
          return <div key={i} className="zw-ai-section">{sectionMatch[1]}</div>;
        }
        if (line.trim() === '') return <div key={i} className="h-1" />;
        const parts = line.split(/\*\*(.+?)\*\*/);
        return (
          <div key={i} className="zw-ai-body">
            {parts.map((part, j) =>
              j % 2 === 0
                ? part
                : <strong key={j}>{part}</strong>
            )}
          </div>
        );
      })}
      {streaming && <span className="hm-cursor" />}
    </div>
  );
}

export default function HemingPage() {
  const router = useRouter();
  const { theme, toggle } = useTheme();

  // ─── 双方命盘状态 ─────────────────────────────────────────
  const [chartA, setChartA] = useState<ZiweiChart | null>(null);
  const [chartB, setChartB] = useState<ZiweiChart | null>(null);
  // 双方表单状态由 BirthForm onFormSave 同步到此处，统一按钮触发起盘
  const [formA, setFormA] = useState<BirthFormState | null>(null);
  const [formB, setFormB] = useState<BirthFormState | null>(null);

  // ─── AI 合盘分析状态 ─────────────────────────────────────
  const [analysis, setAnalysis] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [question, setQuestion] = useState('');
  const [analysisError, setAnalysisError] = useState(false);
  // 开源版不含 /api/heming：接口 404 时单独说明，而不是让用户反复重试
  const [apiMissing, setApiMissing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const analysisRef = useRef<HTMLDivElement>(null);

  // ─── 起盘（单次调用，返回 chart 给统一流程使用）──────────
  // 开源版不含后端 /api/generate：直接用本仓库的排盘引擎在浏览器里起盘
  const generateChart = useCallback(async (info: BirthInfo): Promise<ZiweiChart | null> => {
    try {
      return buildChart(info);
    } catch {
      return null;
    }
  }, []);

  // 表单是否填齐
  const isFormReady = (f: BirthFormState | null): boolean =>
    !!(f && f.year && f.month && f.day && f.gender && (f.unknownTime || (f.clockHour !== '' && f.clockMinute !== '')));

  // ─── 统一入口：起盘 + 合盘分析 ─────────────────────────────
  const runAnalysis = useCallback(async (q?: string) => {
    setFormError(null);
    if (!isFormReady(formA) || !isFormReady(formB)) {
      setFormError('请先填写双方完整出生信息');
      return;
    }
    setAnalyzing(true);
    setAnalysis('');
    setAnalysisError(false);

    try {
      // 每次按当前表单起盘，避免编辑出生信息后复用旧盘。
      const [cA, cB] = await Promise.all([
        generateChart(formToBirthInfo(formA!)),
        generateChart(formToBirthInfo(formB!)),
      ]);
      if (!cA || !cB) {
        setAnalysisError(true);
        setAnalyzing(false);
        return;
      }
      setChartA(cA);
      setChartB(cB);

      const res = await fetch('/api/heming', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chartA: cA, chartB: cB, question: q ?? undefined }),
      });
      if (res.status === 404) { setApiMissing(true); throw new Error('api-missing'); }
      if (!res.ok || !res.body) throw new Error();

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = '';
      let pendingLine = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        pendingLine += decoder.decode(value, { stream: true });
        const lines = pendingLine.split('\n');
        pendingLine = lines.pop() ?? '';
        for (const rawLine of lines) {
          const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const delta = JSON.parse(data).delta?.text ?? '';
            text += delta;
            setAnalysis(text);
          } catch { /* skip */ }
        }
      }
      // scroll to analysis
      setTimeout(() => analysisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch {
      setAnalysisError(true);
    } finally {
      setAnalyzing(false);
    }
  }, [formA, formB, generateChart]);

  /* 这个标记位置被回归测试用来切 runAnalysis 段，勿移到上面去。 */
  const cardStyle = { background: 'var(--bg-card)', border: '1px solid var(--bdr-med)', borderRadius: '14px', padding: '22px 24px' };

  return (
    <div style={{ minHeight: '100vh' }}>
      {/* 顶栏：与首页同一套纸本 header */}
      <header className="hm-top">
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <a className="home-brand" href="/">
            <span className="home-seal">紫</span>
            <span className="home-brandname">紫微命盘<small>ZIWEI · DOUSHU</small></span>
          </a>
          <nav className="home-nav">
            <a href="/chart">排盘</a>
            <a className="on" href="/heming">合盘</a>
            <a href="/knowledge">知识库</a>
          </nav>
        </div>
        <div className="home-top-right">
          <button type="button" className="home-theme-btn" onClick={toggle} aria-label="切换亮色/暗色主题">
            {theme === 'dark' ? '亮色' : '暗色'} <span style={{ fontSize: 15 }}>◐</span>
          </button>
        </div>
      </header>

      <main className="hm-main">
        <div className="hm-head">
          <div className="zw-kicker">合盘 · 倪海厦体系</div>
          <h1 className="zw-h1">紫微合盘</h1>
          <p className="zw-sub">输入两个人的出生信息，AI 用倪海厦体系看两人的缘分匹配度、感情走向与相处建议。</p>
        </div>

        {/* 双栏表单 */}
        <div className="hm-grid">
          <div className="hm-card">
            <span className="hm-card-label">甲方 — A</span>
            <BirthForm hideSubmit onSubmit={() => {}} onFormSave={setFormA} />
          </div>
          <div className="hm-card">
            <span className="hm-card-label">乙方 — B</span>
            <BirthForm hideSubmit onSubmit={() => {}} onFormSave={setFormB} />
          </div>
        </div>

        {/* 大合盘分析框 */}
        <div ref={analysisRef} className="hm-panel">
          <div className="hm-panel-eyebrow"><span className="hm-diamond">◇</span>合盘分析 · HEMING</div>

          {!analysis && !analyzing && (
            <div className="hm-idle">
              <p>填好双方出生信息后，点击下方按钮。<br />AI 将基于倪海厦体系，深度分析两人缘分匹配度。</p>
              <button type="button" className="hm-btn-primary" onClick={() => runAnalysis()}>
                开始合盘分析 <span>→</span>
              </button>
              {formError && <div className="hm-form-error">{formError}</div>}
            </div>
          )}

          {analyzing && !analysis && (
            <div className="hm-loading"><span className="hm-spin" />正在对比双方命盘…</div>
          )}

          {analysis && <AiContent text={analysis} streaming={analyzing} />}

          {analysisError && (
            <div className="hm-error">
              {apiMissing
                ? '开源版不含合盘 AI 分析接口（/api/heming），需要你自己实现后才能用。两人的命盘可以分别到「排盘」页（/chart）查看。'
                : '分析暂时不可用，请重试。'}
            </div>
          )}
        </div>

        {/* 合盘追问 */}
        {analysis && (
          <div className="hm-follow">
            <div className="hm-follow-label">针对此次合盘继续追问</div>
            <div className="hm-chips">
              {['感情匹配度如何？', '适合合伙创业吗？', '两人结婚是否合适？', '哪方面最容易产生矛盾？', '财运是否互补？'].map(q => (
                <button
                  key={q}
                  type="button"
                  className="zw-followup"
                  disabled={analyzing}
                  onClick={() => { setQuestion(q); runAnalysis(q); }}
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="hm-askrow">
              <input
                type="text"
                value={question}
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !analyzing) runAnalysis(question || undefined); }}
                placeholder="继续追问，如：哪几年是两人感情关键期？"
                disabled={analyzing}
                className="zw-ask-input"
              />
              <button
                type="button"
                className="zw-ask-btn"
                disabled={analyzing}
                onClick={() => runAnalysis(question || undefined)}
              >
                {analyzing ? '分析中…' : '继续追问'}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
