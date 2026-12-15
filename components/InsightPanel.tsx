'use client';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ZiweiChart, Palace } from '@/lib/ziwei/types';
import type { TimeView } from './TimeNav';
import { GLOSSARY, GLOSSARY_PATTERN } from '@/lib/ziwei/glossary';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  hidden?: boolean; // don't show user bubble for auto/topic messages
}

interface SelectedSiHua {
  starName: string;
  siHua: string;
  view: TimeView;
}

interface InsightPanelProps {
  chart: ZiweiChart;
  selectedPalace?: Palace | null;
  selectedSiHua?: SelectedSiHua | null;
  /** 外部发起的提问（如点击人生章节），id 变化即发送 */
  ask?: { text: string; id: number } | null;
}

const TOPICS = [
  { key: 'overview',     label: '命格' },
  { key: 'love',        label: '感情' },
  { key: 'career',      label: '事业' },
  { key: 'wealth',      label: '财运' },
  { key: 'health',      label: '健康' },
  { key: 'personality', label: '性格' },
] as const;

const TOPIC_PROMPTS: Record<string, string> = {
  overview: `请用大白话给我做一份命盘总览，按以下结构输出：

**【一句话】**
不超过 40 字，说清楚"你是什么样的人、这辈子的主线是什么"。

**【你是什么样的人】**
从命宫主星出发，用生活场景描述性格和做事方式，最后注明依据。

**【你的天赋】**
2–3 条最突出的长处，各自适合用在哪里。

**【容易卡住的地方】**
2–3 条需要留意的短板或功课，以及怎么应对。

**【你现在处在人生哪个阶段】**
当前十年（大限）的主题是什么、该把精力放在哪，用"这十年你会……"来讲。

**【给你的三条建议】**
三条具体可执行的建议。`,

  love: `请用大白话分析我的感情和婚姻，按以下结构输出：

**【一句话】**
不超过 40 字的感情画像。

**【你在感情里是什么样的人】**
恋爱时的表现、需要什么、在意什么。

**【适合你的另一半】**
什么样的人和你合得来，什么样的人要慎重。

**【感情里容易出的问题】**
常见摩擦点和背后的原因。

**【这几年的感情运】**
当前十年和今年感情上的重点。

**【给你的建议】**
单身怎么做、有伴侣怎么做，各给具体建议。`,

  career: `请用大白话分析我的事业，按以下结构输出：

**【一句话】**
不超过 40 字，说清楚你适合怎样的工作方式。

**【你适合怎么工作】**
上班还是创业、带团队还是做专家、喜欢稳定还是变化。

**【适合的方向和行业】**
3–5 个具体方向，各说一句为什么。

**【职场上要留意的事】**
容易踩的坑和应对办法。

**【这几年的事业运】**
当前十年和今年事业上的机会与节奏。

**【给你的建议】**
三条具体可执行的建议。`,

  wealth: `请用大白话分析我的财运，按以下结构输出：

**【一句话】**
不超过 40 字，说清楚你的钱主要怎么来、守不守得住。

**【你怎么赚钱】**
主要靠工资、本事、生意还是投资，赚钱的节奏是稳还是起伏。

**【你怎么花钱、存钱】**
消费习惯和存钱能力，房产和资产方面的缘分。

**【财务上的风险点】**
容易破财的情况和原因。

**【这几年的财运】**
当前十年和今年钱方面的重点。

**【理财建议】**
三条具体的建议。`,

  health: `请用大白话分析我需要留意的健康方面，按以下结构输出（仅供参考，不替代医疗建议）：

**【一句话】**
不超过 40 字的身体特点总结。

**【先天需要留意的部位】**
命盘提示较弱的身体系统，说明依据。

**【容易出状况的情况】**
什么样的生活习惯、情绪或时期容易出问题。

**【这几年的健康提醒】**
当前十年和今年的注意事项。

**【养护建议】**
作息、运动、饮食、情绪上的具体建议。`,

  personality: `请用大白话分析我的性格，按以下结构输出：

**【一句话】**
不超过 40 字的性格画像。

**【别人眼里的你】**
第一印象和相处后的印象。

**【你内心真实的样子】**
在意什么、害怕什么、什么让你开心。

**【你和人相处的方式】**
和朋友、同事、家人相处的模式。

**【你的人生功课】**
最值得修炼的一两点，以及怎么练。`,
};

/** 每个专题下方的推荐追问 */
const FOLLOW_UPS: Record<string, string[]> = {
  overview:    ['用更简单的话再讲一遍', '我现在这十年最该抓住什么？', '我的命盘里最大的优势是什么？'],
  love:        ['我什么时候感情运比较好？', '我和什么星座/性格的人最合？', '用更简单的话再讲一遍'],
  career:      ['今年适合换工作吗？', '我适合创业还是上班？', '用更简单的话再讲一遍'],
  wealth:      ['今年适合买房或大额投资吗？', '我该怎么存钱？', '用更简单的话再讲一遍'],
  health:      ['我平时最该注意什么习惯？', '哪几年要特别留意身体？', '用更简单的话再讲一遍'],
  personality: ['我该怎么和家人更好相处？', '我的性格适合什么样的朋友？', '用更简单的话再讲一遍'],
};

const PALACE_ROLES: Record<string, string> = {
  '命宫':   '自我、性格、先天格局',
  '兄弟宫': '兄弟关系、合伙人',
  '夫妻宫': '感情关系、婚姻状态',
  '子女宫': '子女缘分、下属关系',
  '财帛宫': '财运来源、收入方式',
  '疾厄宫': '身体健康、意外',
  '迁移宫': '外出机遇、人际格局',
  '交友宫': '朋友圈、贵人、小人',
  '官禄宫': '事业成就、社会地位',
  '田宅宫': '不动产、家庭环境',
  '福德宫': '精神享受、内心福分',
  '父母宫': '父母关系、文书契约',
};

/**
 * 一段文字里的术语加虚下划线，点一下展开白话解释；同一条解读里每个术语只标第一次。
 * 必须在 AiContent 渲染时直接调用（不能做成子组件），否则开发模式双渲染会让 seen 提前被占满。
 */
function renderTerms(text: string, seen: Set<string>, onTerm: (term: string) => void): React.ReactNode {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(GLOSSARY_PATTERN)) {
    const entry = GLOSSARY.get(m[0]);
    if (!entry || seen.has(entry.term)) continue;
    seen.add(entry.term);
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(
      <button
        key={m.index}
        type="button"
        onClick={() => onTerm(entry.term)}
        className="cursor-help"
        style={{ textDecoration: 'underline dotted', textUnderlineOffset: 3, textDecorationColor: 'var(--t-gold)', color: 'inherit' }}
      >
        {m[0]}
      </button>,
    );
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Render AI markdown: **【Title】** → gold header, 【一句话】→ 结论卡, **bold** → strong, 术语可点 */
function AiContent({ text, streaming }: { text: string; streaming?: boolean }) {
  const [openTerm, setOpenTerm] = useState<{ line: number; term: string } | null>(null);
  const lines = text.split('\n');
  const seen = new Set<string>();
  let summaryNext = false;
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        const sectionMatch = line.match(/^\*\*【(.+?)】\*\*$/);
        if (sectionMatch) {
          if (sectionMatch[1] === '一句话') { summaryNext = true; return null; }
          summaryNext = false;
          return (
            <div key={i} className="pt-3 pb-0.5 first:pt-0">
              <span className="text-[11px] font-semibold tracking-wide" style={{ color: 'var(--t-gold)' }}>
                {sectionMatch[1]}
              </span>
            </div>
          );
        }
        if (line.trim() === '') return <div key={i} className="h-1" />;

        // 【一句话】后的第一行：结论卡
        if (summaryNext) {
          summaryNext = false;
          return (
            <div
              key={i}
              className="rounded-lg px-3 py-2.5 mb-2 text-[13px] leading-relaxed font-medium"
              style={{ background: 'rgba(212,168,67,0.08)', border: '1px solid rgba(212,168,67,0.22)', color: 'var(--t-text)' }}
            >
              {line.replace(/\*\*/g, '')}
            </div>
          );
        }

        const bullet = /^\s*[-·•]\s+/.test(line);
        const body = bullet ? line.replace(/^\s*[-·•]\s+/, '') : line;
        const parts = body.split(/\*\*(.+?)\*\*/);
        const onTerm = (term: string) =>
          setOpenTerm(cur => (cur?.line === i && cur.term === term ? null : { line: i, term }));
        const entry = openTerm?.line === i ? GLOSSARY.get(openTerm.term) : undefined;
        return (
          <div key={i}>
            <div
              className={`text-[12px] leading-relaxed ${bullet ? 'pl-3 relative' : ''}`}
              style={{ color: 'var(--t-text2)' }}
            >
              {bullet && <span className="absolute left-0" style={{ color: 'var(--t-gold)' }}>·</span>}
              {parts.map((part, j) =>
                j % 2 === 0
                  ? <span key={j}>{renderTerms(part, seen, onTerm)}</span>
                  : <strong key={j} className="font-medium" style={{ color: 'var(--t-text)' }}>
                      {renderTerms(part, seen, onTerm)}
                    </strong>
              )}
            </div>
            {entry && (
              <div
                className="mt-1 mb-1.5 rounded-md px-2.5 py-1.5 text-[11px] leading-relaxed"
                style={{ background: 'var(--t-card)', border: '1px solid var(--t-border)', color: 'var(--t-text2)' }}
              >
                <span className="font-medium" style={{ color: 'var(--t-gold)' }}>{entry.term}</span>：{entry.plain}
              </div>
            )}
          </div>
        );
      })}
      {streaming && (
        <span
          className="inline-block w-1.5 h-3 ml-0.5 animate-pulse rounded-sm align-middle"
          style={{ background: 'var(--t-gold)', opacity: 0.6 }}
        />
      )}
    </div>
  );
}

export default function InsightPanel({ chart, selectedPalace, selectedSiHua, ask }: InsightPanelProps) {
  // 每个专题一条独立对话：切换专题看各自内容，彼此生成互不阻塞
  const [threads, setThreads] = useState<Record<string, Message[]>>({});
  const [loadingTopics, setLoadingTopics] = useState<Record<string, boolean>>({});
  const [input, setInput] = useState('');
  const [activeTopic, setActiveTopic] = useState<string>('overview');
  const threadsRef = useRef<Record<string, Message[]>>({}); // always-current copy for closures
  const loadingRef = useRef<Record<string, boolean>>({});
  const activeTopicRef = useRef('overview');
  const messages = threads[activeTopic] ?? [];
  const loading = !!loadingTopics[activeTopic];
  const autoLoaded = useRef(false);
  const lastPalaceBranch = useRef<number | undefined>(undefined);
  const lastSiHuaKey = useRef<string | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  const setTopicMessages = (topic: string, fn: (prev: Message[]) => Message[]) => {
    setThreads(prev => {
      const next = { ...prev, [topic]: fn(prev[topic] ?? []) };
      threadsRef.current = next;
      return next;
    });
  };
  const setTopicLoading = (topic: string, value: boolean) => {
    loadingRef.current = { ...loadingRef.current, [topic]: value };
    setLoadingTopics(loadingRef.current);
  };

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // 切换专题时从头看
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [activeTopic]);

  // Auto-generate 命格总览 on mount
  useEffect(() => {
    if (autoLoaded.current) return;
    autoLoaded.current = true;
    sendMessage(TOPIC_PROMPTS.overview, true, 'overview');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 外部提问（人生章节等）进当前专题
  useEffect(() => {
    if (ask) sendMessage(ask.text);
  }, [ask?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Inject palace analysis when palace selected
  useEffect(() => {
    if (!selectedPalace || selectedPalace.branch === lastPalaceBranch.current) return;
    lastPalaceBranch.current = selectedPalace.branch;

    const majorStars = selectedPalace.stars.filter(s => s.type === 'major');
    const starDesc = majorStars.length > 0
      ? majorStars.map(s => `${s.name}${s.siHua ? '化' + s.siHua : ''}`).join('、')
      : '空宫（借对宫）';
    const role = PALACE_ROLES[selectedPalace.name] ?? '';

    const prompt = `我点开了命盘上的【${selectedPalace.name}】（管：${role}），这格的主星是${starDesc}。请用大白话讲讲这一格，按以下结构输出：

**【一句话】**
不超过 40 字，说清楚这个领域在我身上是什么样子。

**【这一格说明了什么】**
这个领域里我的特点和常见表现，用生活场景说。

**【为什么这么看】**
主星、四化、对宫和三方四正的依据，术语都要带白话解释。

**【给你的建议】**
这个领域里具体可以怎么做。`;

    sendMessage(prompt, true);
  }, [selectedPalace]); // eslint-disable-line react-hooks/exhaustive-deps

  // 注入四化飞化分析
  useEffect(() => {
    if (!selectedSiHua) return;
    const key = `${selectedSiHua.starName}-${selectedSiHua.siHua}-${selectedSiHua.view}`;
    if (key === lastSiHuaKey.current) return;
    lastSiHuaKey.current = key;

    // 找出该星所在宫位
    const palaceOfStar = chart.palaces.find(p =>
      p.stars.some(s => s.name === selectedSiHua.starName)
    );
    const palaceName = palaceOfStar?.name ?? '未知宫位';
    const viewLabel = selectedSiHua.view === 'daxian' ? '大限' : '流年';

    const prompt = `我点开了【${viewLabel}${selectedSiHua.starName}化${selectedSiHua.siHua}】，它落在【${palaceName}】。请用大白话讲讲这对我意味着什么，按以下结构输出：

**【一句话】**
不超过 40 字的结论。

**【这是什么意思】**
先解释"化${selectedSiHua.siHua}"和${viewLabel}是什么，再说落在${palaceName}代表哪方面会受影响。

**【具体会怎样】**
这段时间在这个领域里可能出现的情况，用生活场景说。

**【给你的建议】**
具体可以怎么做。`;

    sendMessage(prompt, true);
  }, [selectedSiHua]); // eslint-disable-line react-hooks/exhaustive-deps

  const streamResponse = async (topic: string, apiMessages: { role: 'user' | 'assistant'; content: string }[]) => {
    try {
      const res = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chart, messages: apiMessages }),
      });
      if (res.status === 404) throw new Error('api-missing');
      if (!res.ok) throw new Error('请求失败');
      if (!res.body) throw new Error('无响应流');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuf = ''; // 跨 chunk 的半行留到下次再解析
      let assistantText = '';

      setTopicMessages(topic, prev => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuf += decoder.decode(value, { stream: true });
        const chunk = sseBuf.slice(0, sseBuf.lastIndexOf('\n') + 1);
        sseBuf = sseBuf.slice(chunk.length);
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const delta = JSON.parse(data).delta?.text ?? '';
            assistantText += delta;
            setTopicMessages(topic, prev => {
              const updated = [...prev];
              updated[updated.length - 1] = { role: 'assistant', content: assistantText };
              return updated;
            });
          } catch { /* skip */ }
        }
      }
    } catch (e) {
      const missing = e instanceof Error && e.message === 'api-missing';
      setTopicMessages(topic, prev => [...prev, { role: 'assistant', content: missing ? '开源版不含 AI 解读接口（/api/interpret），需要你自己实现后才能用，详见 README「快速开始」。排盘本身不需要任何 API Key。' : '解读失败，请稍后重试。' }]);
    } finally {
      setTopicLoading(topic, false);
    }
  };

  const sendMessage = (text: string, hidden = false, topic = activeTopicRef.current) => {
    if (!text.trim() || loadingRef.current[topic]) return;
    setTopicLoading(topic, true);

    const userMsg: Message = { role: 'user', content: text, hidden };
    // Capture current messages synchronously via ref (avoids stale closure)
    const apiMessages = [...(threadsRef.current[topic] ?? []), userMsg].map(m => ({
      role: m.role,
      content: m.content,
    }));

    setTopicMessages(topic, prev => [...prev, userMsg]);
    if (!hidden) setInput('');
    streamResponse(topic, apiMessages);
  };

  const handleTopicClick = (topicKey: string) => {
    activeTopicRef.current = topicKey;
    setActiveTopic(topicKey);
    // 已生成或正在生成的专题直接切过去看，没有内容的才发起解读
    if ((threadsRef.current[topicKey]?.length ?? 0) === 0 && !loadingRef.current[topicKey]) {
      sendMessage(TOPIC_PROMPTS[topicKey], true, topicKey);
    }
  };

  const handleSend = () => {
    sendMessage(input);
  };

  return (
    <div className="flex flex-col h-[min(44rem,80dvh)] min-h-0 min-w-0 rounded-xl overflow-hidden card-glass">

      {/* ── Topic buttons ── */}
      <div className="flex-shrink-0 px-2 pt-2.5 pb-2" style={{ borderBottom: '1px solid var(--t-border)' }}>
        <div className="grid grid-cols-6 gap-1">
          {TOPICS.map(t => {
            const isActive = activeTopic === t.key;
            return (
              <button
                key={t.key}
                onClick={() => handleTopicClick(t.key)}
                className="py-1.5 text-[10px] font-medium rounded-lg transition-all duration-150 disabled:opacity-40"
                style={{
                  background: isActive ? 'rgba(212,168,67,0.12)' : 'transparent',
                  border: `1px solid ${isActive ? 'rgba(212,168,67,0.3)' : 'var(--t-border)'}`,
                  color: isActive ? 'var(--t-gold)' : 'var(--t-faint)',
                }}
              >
                {t.label}{loadingTopics[t.key] ? ' ·' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Messages ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 min-h-0">

        {/* Loading state before first message */}
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-4xl mb-3" style={{ color: 'var(--t-gold)', opacity: 0.1 }}>✦</div>
            <p className="text-[10px] animate-pulse" style={{ color: 'var(--t-faint)' }}>{TOPICS.find(t => t.key === activeTopic)?.label ?? '命格'}解读生成中…</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => {
            if (msg.role === 'user' && msg.hidden) return null;

            if (msg.role === 'user') {
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-end"
                >
                  <div
                    className="max-w-[85%] rounded-xl px-3 py-2 text-[11px]"
                    style={{
                      background: 'rgba(212,168,67,0.08)',
                      border: '1px solid rgba(212,168,67,0.18)',
                      color: 'var(--t-gold)',
                    }}
                  >
                    {msg.content}
                  </div>
                </motion.div>
              );
            }

            // Assistant message
            const isLastMsg = i === messages.length - 1;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div
                  className="text-[9px] tracking-widest mb-2 flex items-center gap-1.5"
                  style={{ color: 'var(--t-faint)' }}
                >
                  <span style={{ color: 'var(--t-gold)', opacity: 0.4 }}>✦</span>
                  命理解读
                </div>
                <AiContent text={msg.content} streaming={loading && isLastMsg} />
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* 推荐追问 */}
        {!loading && messages[messages.length - 1]?.role === 'assistant' && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(FOLLOW_UPS[activeTopic] ?? []).map(q => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full px-2.5 py-1 text-[10px] transition-colors"
                style={{ border: '1px solid rgba(212,168,67,0.25)', color: 'var(--t-gold)', background: 'rgba(212,168,67,0.05)' }}
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Input ── */}
      <div className="flex-shrink-0 px-3 pb-3 pt-2" style={{ borderTop: '1px solid var(--t-border)' }}>
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="继续追问，如：今年适合换工作吗？"
            disabled={loading}
            className="flex-1 rounded-lg px-3 py-2 text-[11px] focus:outline-none transition-colors"
            style={{
              background: 'var(--t-card)',
              border: '1px solid var(--t-border)',
              color: 'var(--t-text)',
            }}
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="px-3 py-2 rounded-lg text-[11px] font-medium transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: 'rgba(212,168,67,0.15)',
              border: '1px solid rgba(212,168,67,0.25)',
              color: 'var(--t-gold)',
            }}
          >
            {loading ? '…' : '追问'}
          </button>
        </div>
      </div>

    </div>
  );
}
