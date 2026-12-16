import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Sparkles, X, ArrowUp, ArrowUpRight, RotateCcw, Maximize2, Minimize2, Copy, Check,
  Database, FileText, ChevronDown, ExternalLink, User, Layers, BarChart3, Newspaper,
  Code2, RefreshCw,
} from 'lucide-react'
import './ChatWidget.css'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
// the markdown renderer loads with the first answer, not with every page
const ReactMarkdown = lazy(() => import('react-markdown'))
const STORAGE_KEY = 'ca-chat-v1'
const HOOK_KEY = 'chat-hook-shown'
const MAX_LEN = 500
const MAX_HISTORY = 6
const REQUEST_TIMEOUT_MS = 60000

const STAGES = [
  'Understanding your question…',
  'Searching the site’s data and docs…',
  'Writing the answer…',
]

// Every starter question below maps to data or documentation the assistant
// can really answer, so a first click never ends in a dead end.
const CATEGORIES = [
  {
    id: 'about',
    label: 'About Aakash',
    icon: User,
    questions: [
      'Give me a quick summary of Aakash’s career',
      'What technologies is Aakash most experienced with?',
      'Which certifications and degrees does he have?',
      'How can I get in touch with Aakash?',
    ],
  },
  {
    id: 'site',
    label: 'This site',
    icon: Layers,
    questions: [
      'How is this site built, end to end?',
      'What are the 8 data pipelines and what does each one do?',
      'How does this assistant work?',
      'Why does the site use both Airflow and Jenkins?',
      'What is the Pipeline Lab and what can I try in it?',
      'What does the visitor analytics page show?',
      'What is Focus view, and how do I switch to the classic scrolling page?',
      'How does the site track visitors without storing IP addresses?',
    ],
  },
  {
    id: 'data',
    label: 'Live data',
    icon: BarChart3,
    questions: [
      'Which skill’s salary is growing the fastest?',
      'Is AI tooling on GitHub growing faster than traditional tools?',
      'How has Python’s adoption changed over the last decade?',
      'Which open-source tool has the strongest momentum right now?',
    ],
  },
  {
    id: 'insights',
    label: 'Research & news',
    icon: Newspaper,
    questions: [
      'What are the most cited recent papers on AI and data engineering?',
      'Which Python packages were downloaded the most last month?',
      'Which data engineering topics get the most news coverage?',
      'Which country is the most AI-leaning on GitHub?',
    ],
  },
]

class ChatError extends Error {}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

function loadSaved() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((m) => m && m.id && m.role && typeof m.text === 'string') : []
  } catch {
    return []
  }
}

function buildHistory(messages, skipLastUserText) {
  const usable = messages.filter((m) => !m.error)
  if (skipLastUserText && usable.length && usable[usable.length - 1].role === 'user'
      && usable[usable.length - 1].text === skipLastUserText) {
    usable.pop()
  }
  return usable.slice(-MAX_HISTORY).map((m) => ({ role: m.role, text: m.text }))
}

// Put the big SQL clauses on their own lines so the query is readable.
function prettySql(sql) {
  return (sql || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|UNION ALL|LEFT JOIN|INNER JOIN|JOIN)\s/gi, '\n$1 ')
    .trim()
}

// The backend asks the model for "• Label → value" bullets; Markdown only
// renders real lists for "- ", so convert them (otherwise they run together).
function normalizeBullets(text) {
  return (text || '').replace(/^[ \t]*[•●▪◦‣]\s+/gm, '- ')
}

const markdownComponents = {
  a: ({ href, children }) => {
    const external = /^https?:\/\//i.test(href || '')
    return (
      <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
        {children}
      </a>
    )
  },
}

function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false)
  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      setTimeout(() => setDone(false), 1600)
    } catch {
      /* clipboard unavailable (e.g. insecure context) - ignore */
    }
  }
  return (
    <button type="button" className="ca-icon-btn ca-icon-btn-sm" onClick={onClick}
            aria-label={done ? 'Copied' : label} title={done ? 'Copied' : label}>
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  )
}

function Avatar() {
  return (
    <div className="ca-avatar" aria-hidden="true">
      <img src="/favicon.svg" alt="" width="26" height="26" />
    </div>
  )
}

function Welcome({ onAsk }) {
  const [catId, setCatId] = useState(CATEGORIES[0].id)
  const active = CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0]
  return (
    <div className="ca-welcome">
      <div className="ca-hero">
        <img className="ca-hero-mark" src="/favicon.svg" alt="" width="52" height="52" />
        <h2>Hi, I’m Aakash’s AI assistant</h2>
        <p>Ask about his career, how this site is built, or explore the live data behind it.</p>
      </div>

      <div className="ca-tabs" role="tablist" aria-label="Question categories">
        {CATEGORIES.map((c) => {
          const Icon = c.icon
          return (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === catId}
                    className={'ca-tab' + (c.id === catId ? ' is-active' : '')}
                    onClick={() => setCatId(c.id)}>
              <Icon size={13} /> {c.label}
            </button>
          )
        })}
      </div>

      <div className="ca-starters" role="tabpanel">
        {active.questions.map((q) => (
          <button key={q} type="button" className="ca-starter" onClick={() => onAsk(q)}>
            <span>{q}</span>
            <ArrowUpRight size={15} className="ca-starter-arrow" />
          </button>
        ))}
      </div>

      <p className="ca-trust">
        Data answers come from live SQL on the site’s warehouse; career and site answers come from documented sources.
        If I don’t know, I’ll say so.
      </p>
    </div>
  )
}

function AssistantMessage({ msg, isLast, onFollowup, onRetry }) {
  const [showSql, setShowSql] = useState(false)

  if (msg.error) {
    return (
      <div className="ca-row ca-row-bot">
        <Avatar />
        <div className="ca-col">
          <div className="ca-bubble ca-bubble-error" role="alert">
            <p>{msg.text}</p>
            {msg.retry && (
              <button type="button" className="ca-retry" onClick={() => onRetry(msg.retry)}>
                <RefreshCw size={12} /> Try again
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="ca-row ca-row-bot">
      <Avatar />
      <div className="ca-col">
        <div className="ca-bubble ca-bubble-bot">
          <div className="ca-md">
            <Suspense fallback={<p>{msg.text}</p>}><ReactMarkdown components={markdownComponents}>{normalizeBullets(msg.text)}</ReactMarkdown></Suspense>
          </div>
        </div>

        <div className="ca-meta">
          {msg.route === 'analytics' && (
            <span className="ca-badge ca-badge-data"><Database size={11} /> Live data</span>
          )}
          {msg.route === 'project' && (
            <span className="ca-badge ca-badge-docs"><FileText size={11} /> Site &amp; career docs</span>
          )}
          <CopyButton text={msg.text} label="Copy answer" />
          {msg.sql && (
            <button type="button" className="ca-link-btn" aria-expanded={showSql}
                    onClick={() => setShowSql((v) => !v)}>
              <Code2 size={12} /> How I got this
              <ChevronDown size={12} className={showSql ? 'ca-rot' : ''} />
            </button>
          )}
        </div>

        {showSql && msg.sql && (
          <div className="ca-sql">
            {msg.tables && msg.tables.length > 0 && (
              <div className="ca-tables">
                {msg.tables.map((t) => <code key={t}>{t}</code>)}
              </div>
            )}
            <div className="ca-sql-code">
              <pre><code>{prettySql(msg.sql)}</code></pre>
              <CopyButton text={msg.sql} label="Copy SQL" />
            </div>
            <p className="ca-sql-note">A single read-only query, run against the site’s own warehouse.</p>
          </div>
        )}

        {msg.sources && msg.sources.length > 0 && (
          <div className="ca-sources">
            <span className="ca-sources-label">Sources</span>
            {msg.sources.map((s) => (
              s.url ? (
                <a key={s.label} className="ca-source" href={s.url}>
                  {s.label} <ExternalLink size={10} />
                </a>
              ) : (
                <span key={s.label} className="ca-source">{s.label}</span>
              )
            ))}
          </div>
        )}

        {isLast && msg.followups && msg.followups.length > 0 && (
          <div className="ca-followups" aria-label="Suggested follow-up questions">
            {msg.followups.map((q) => (
              <button key={q} type="button" className="ca-followup" onClick={() => onFollowup(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Typing({ stage }) {
  return (
    <div className="ca-row ca-row-bot" aria-live="polite">
      <Avatar />
      <div className="ca-col">
        <div className="ca-bubble ca-bubble-bot ca-typing">
          <span className="ca-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="ca-typing-text">{STAGES[stage]}</span>
        </div>
      </div>
    </div>
  )
}

function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const { pathname } = useLocation()
  // On phones the floating button steps aside while the hero's own "Talk to Assistant" button is on screen,
  // so it never covers the first screen; it comes back as soon as that button scrolls away.
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    if (pathname !== '/' || !('IntersectionObserver' in window)) return undefined
    const phone = window.matchMedia('(max-width: 640px)')
    let io
    const t = setTimeout(() => {
      const cta = document.querySelector('.hx-cta')
      if (!cta) return
      io = new IntersectionObserver(([e]) => {
        setTucked(e.isIntersecting && phone.matches && document.documentElement.getAttribute('data-view') !== 'focus')
      })
      io.observe(cta)
    }, 0)
    return () => { clearTimeout(t); if (io) io.disconnect(); setTucked(false) }
  }, [pathname])
  const [expanded, setExpanded] = useState(false)
  const [messages, setMessages] = useState(loadSaved)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [stage, setStage] = useState(0)
  const [showHook, setShowHook] = useState(false)
  const [pendingAsk, setPendingAsk] = useState(null)

  const messagesRef = useRef(messages)
  const loadingRef = useRef(false)
  const scrollRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { messagesRef.current = messages }, [messages])

  // Remember the conversation for this browser tab only.
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch { /* storage unavailable - fine */ }
  }, [messages])

  // Let other parts of the site open the assistant, optionally with a question:
  // window.dispatchEvent(new CustomEvent('open-chat-widget', { detail: { question: '...' } }))
  useEffect(() => {
    const handler = (e) => {
      setIsOpen(true)
      setShowHook(false)
      const q = e && e.detail && e.detail.question
      if (q) setPendingAsk(String(q))
    }
    window.addEventListener('open-chat-widget', handler)
    return () => window.removeEventListener('open-chat-widget', handler)
  }, [])

  // One-time friendly nudge per browser session.
  useEffect(() => {
    let shown = false
    try { shown = !!sessionStorage.getItem(HOOK_KEY) } catch { /* ignore */ }
    if (shown) return undefined
    const timer = setTimeout(() => {
      setShowHook(true)
      try { sessionStorage.setItem(HOOK_KEY, 'true') } catch { /* ignore */ }
    }, 4000)
    return () => clearTimeout(timer)
  }, [])

  // Progress text while waiting.
  useEffect(() => {
    if (!loading) { setStage(0); return undefined }
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2400)
    return () => clearInterval(t)
  }, [loading])

  // Keep the newest content in view.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, loading, isOpen])

  // Focus the input on open; Esc closes; lock page scroll behind the full-screen sheet on phones.
  useEffect(() => {
    if (!isOpen) return undefined
    const onEsc = (e) => { if (e.key === 'Escape') setIsOpen(false) }
    document.addEventListener('keydown', onEsc)
    const opener = document.activeElement
    const focusTimer = setTimeout(() => inputRef.current && inputRef.current.focus(), 80)
    const mobile = window.matchMedia && window.matchMedia('(max-width: 640px)').matches
    const prev = document.body.style.overflow
    if (mobile) document.body.style.overflow = 'hidden'
    document.body.classList.add('chat-open')
    return () => {
      document.body.classList.remove('chat-open')
      document.removeEventListener('keydown', onEsc)
      clearTimeout(focusTimer)
      // the launcher button is unmounted while the chat is open, so look it up again once it is back
      setTimeout(() => {
        const el = opener && document.contains(opener) && opener !== document.body ? opener : document.querySelector('.ca-fab')
        if (el && el.focus) el.focus()
      }, 60)
      document.body.style.overflow = prev
    }
  }, [isOpen])

  const sendMessage = useCallback(async (text, opts = {}) => {
    const question = (text || '').trim().slice(0, MAX_LEN)
    if (!question || loadingRef.current) return

    const history = buildHistory(messagesRef.current, opts.retry ? question : null)
    const userMsg = { id: uid(), role: 'user', text: question }

    setMessages((prev) => {
      const copy = [...prev]
      if (opts.retry) {
        while (copy.length && copy[copy.length - 1].error) copy.pop()
        if (copy.length && copy[copy.length - 1].role === 'user' && copy[copy.length - 1].text === question) copy.pop()
      }
      return [...copy, userMsg]
    })
    setInput('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    loadingRef.current = true
    setLoading(true)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
      const res = await fetch(`${API_BASE}/api/ask/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
        signal: controller.signal,
      })
      let data = {}
      try { data = await res.json() } catch { /* non-JSON error page */ }
      if (res.status === 429) {
        throw new ChatError('You’re asking quickly. Please wait a few seconds and try again.')
      }
      if (!res.ok || !data.answer) {
        throw new ChatError(data.error || 'Something went wrong reaching the assistant.')
      }
      setMessages((prev) => [...prev, {
        id: uid(),
        role: 'assistant',
        text: data.answer,
        route: data.route || data.classification || null,
        sql: data.sql || null,
        tables: data.tables || [],
        sources: data.sources || [],
        followups: data.followups || [],
      }])
    } catch (err) {
      const message = err && err.name === 'AbortError'
        ? 'That took too long. Please try again.'
        : err instanceof ChatError
          ? err.message
          : 'I couldn’t reach the assistant. Check your connection and try again.'
      setMessages((prev) => [...prev, { id: uid(), role: 'assistant', error: true, text: message, retry: question }])
    } finally {
      clearTimeout(timer)
      loadingRef.current = false
      setLoading(false)
    }
  }, [])

  // A question handed over through the 'open-chat-widget' event.
  useEffect(() => {
    if (pendingAsk && isOpen) {
      sendMessage(pendingAsk)
      setPendingAsk(null)
    }
  }, [pendingAsk, isOpen, sendMessage])

  const onSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  const onInputChange = (e) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = Math.min(e.target.scrollHeight, 112) + 'px'
  }

  const newChat = () => {
    if (loadingRef.current) return
    setMessages([])
    setInput('')
    if (inputRef.current) inputRef.current.focus()
  }

  const lastAssistantId = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant' && !messages[i].error) return messages[i].id
    }
    return null
  })()

  return (
    <>
      {showHook && !isOpen && (
        <div className={'ca-hook' + (tucked ? ' is-tucked' : '')} role="status">
          <button type="button" className="ca-hook-body" onClick={() => { setIsOpen(true); setShowHook(false) }}>
            <Sparkles size={14} />
            <span>Ask about Aakash’s work, this site, or the live data behind it.</span>
          </button>
          <button type="button" className="ca-hook-close" aria-label="Dismiss" onClick={() => setShowHook(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      {!isOpen && (
        <button type="button" className={'ca-fab' + (tucked ? ' is-tucked' : '')} aria-label="Open AI assistant"
                onClick={() => { setIsOpen(true); setShowHook(false) }}>
          <Sparkles size={20} />
          <span className="ca-fab-label">Ask AI</span>
        </button>
      )}

      {isOpen && (
        <div className={'ca-panel' + (expanded ? ' is-expanded' : '')} role="dialog" aria-label="AI assistant">
          <header className="ca-header">
            <div className="ca-brand">
              <img className="ca-brand-mark" src="/favicon.svg" alt="" width="34" height="34" />
              <div>
                <div className="ca-title">Aakash’s AI assistant</div>
                <div className="ca-status"><span className="ca-dot" /> Grounded in live site data</div>
              </div>
            </div>
            <div className="ca-actions">
              {messages.length > 0 && (
                <button type="button" className="ca-icon-btn" onClick={newChat} aria-label="Start a new chat" title="New chat">
                  <RotateCcw size={16} />
                </button>
              )}
              <button type="button" className="ca-icon-btn ca-hide-mobile" onClick={() => setExpanded((v) => !v)}
                      aria-label={expanded ? 'Shrink window' : 'Expand window'} title={expanded ? 'Shrink' : 'Expand'}>
                {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button type="button" className="ca-icon-btn" onClick={() => setIsOpen(false)} aria-label="Close assistant" title="Close">
                <X size={18} />
              </button>
            </div>
          </header>

          <div className="ca-scroll" ref={scrollRef}>
            {messages.length === 0 && !loading ? (
              <Welcome onAsk={(q) => sendMessage(q)} />
            ) : (
              <div className="ca-thread">
                {messages.map((m) => (
                  m.role === 'user' ? (
                    <div className="ca-row ca-row-user" key={m.id}>
                      <div className="ca-bubble ca-bubble-user">{m.text}</div>
                    </div>
                  ) : (
                    <AssistantMessage key={m.id} msg={m} isLast={m.id === lastAssistantId && !loading}
                                      onFollowup={(q) => sendMessage(q)}
                                      onRetry={(q) => sendMessage(q, { retry: true })} />
                  )
                ))}
                {loading && <Typing stage={stage} />}
              </div>
            )}
          </div>

          <form className="ca-composer" onSubmit={onSubmit}>
            <div className="ca-input-wrap">
              <textarea
                ref={inputRef}
                rows={1}
                maxLength={MAX_LEN}
                value={input}
                placeholder="Ask me anything…"
                aria-label="Your question"
                onChange={onInputChange}
                onKeyDown={onKeyDown}
              />
              <button type="submit" className="ca-send" disabled={!input.trim() || loading} aria-label="Send question">
                <ArrowUp size={17} />
              </button>
            </div>
            <div className="ca-foot">
              <span>AI can make mistakes. Check key facts.</span>
              {input.length > 400 && <span>{input.length}/{MAX_LEN}</span>}
            </div>
          </form>
        </div>
      )}
    </>
  )
}

export default ChatWidget
