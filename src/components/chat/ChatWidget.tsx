'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'

import { ArrowUp, Close, Sparkle } from '@/components/ui/icons'
import type { Messages } from '@/i18n/messages/pt'
import { cn } from '@/lib/utils'

type ChatLabels = Messages['chat']

interface ChatEntry {
  id: number
  role: 'user' | 'assistant'
  content: string
  error?: boolean
}

const LINK_PATTERN =
  /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|(\+?\d[\d\s().-]{8,}\d)/g

const LINK_CLASS =
  'font-medium text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent'

function renderTextWithLinks(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let matchIndex = 0

  for (const match of text.matchAll(LINK_PATTERN)) {
    const raw = match[0]
    const start = match.index ?? 0
    if (start > lastIndex) nodes.push(text.slice(lastIndex, start))

    const key = `${keyPrefix}-${matchIndex}`
    matchIndex += 1

    if (match[1]) {
      nodes.push(
        <a
          key={key}
          href={raw}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK_CLASS}
        >
          {raw}
        </a>,
      )
    } else if (match[2]) {
      nodes.push(
        <a key={key} href={`mailto:${raw}`} className={LINK_CLASS}>
          {raw}
        </a>,
      )
    } else {
      const digits = raw.replace(/\D/g, '')
      if (digits.length < 10 || digits.length > 13) {
        nodes.push(raw)
      } else {
        const href = raw.trim().startsWith('+')
          ? `tel:+${digits}`
          : `tel:${digits}`
        nodes.push(
          <a key={key} href={href} className={LINK_CLASS}>
            {raw}
          </a>,
        )
      }
    }

    lastIndex = start + raw.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={`${keyPrefix}-${index}`} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return (
      <span key={`${keyPrefix}-${index}`}>
        {renderTextWithLinks(part, `${keyPrefix}-${index}`)}
      </span>
    )
  })
}

function formatAnswer(text: string, keyPrefix: string) {
  const normalized = text.replace(/^\s*[-*]\s+/gm, '• ')
  return renderInline(normalized, keyPrefix)
}

export function ChatWidget({
  apiUrl,
  labels,
}: {
  apiUrl: string
  labels: ChatLabels
}) {
  const [open, setOpen] = useState(false)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [question, setQuestion] = useState('')
  const [name, setName] = useState('')
  const [nameConfirmed, setNameConfirmed] = useState(false)
  const [loading, setLoading] = useState(false)

  const panelId = useId()
  const titleId = useId()
  const nameId = useId()
  const questionId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  const endpoint = apiUrl.replace(/\/+$/, '')

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  })

  if (!endpoint) return null

  function confirmName() {
    const trimmed = name.trim().slice(0, 50)
    if (!trimmed) return
    setName(trimmed)
    setNameConfirmed(true)
    try {
      window.localStorage.setItem('alfred:user-name', trimmed)
    } catch {
      // ignora falha ao salvar o nome localmente
    }
  }

  function openPanel() {
    setOpen(true)
    if (name) return
    try {
      const saved = window.localStorage.getItem('alfred:user-name')
      if (saved) {
        setName(saved)
        setNameConfirmed(true)
      }
    } catch {
      // localStorage indisponível (modo privado restrito); segue sem nome salvo.
    }
  }

  function pushEntry(entry: Omit<ChatEntry, 'id'>) {
    const id = nextId.current
    nextId.current += 1
    setEntries((current) => [...current, { ...entry, id }])
  }

  async function sendQuestion(raw: string) {
    const text = raw.trim()
    if (!text || loading) return

    const userName = name.trim().slice(0, 50)
    if (userName) {
      setNameConfirmed(true)
      try {
        window.localStorage.setItem('alfred:user-name', userName)
      } catch {
        // ignora falha ao salvar o nome localmente
      }
    }

    pushEntry({ role: 'user', content: text })
    setQuestion('')
    setLoading(true)

    try {
      const response = await fetch(`${endpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text.slice(0, 500),
          user_name: userName || 'Visitante',
        }),
      })
      const data = (await response.json().catch(() => ({}))) as {
        answer?: unknown
        detail?: unknown
      }

      if (!response.ok) {
        const fallback =
          response.status === 429 ? labels.errorBusy : labels.error
        const detail =
          typeof data.detail === 'string' ? data.detail : fallback
        pushEntry({ role: 'assistant', content: detail, error: true })
        return
      }

      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        pushEntry({ role: 'assistant', content: labels.error, error: true })
        return
      }

      pushEntry({ role: 'assistant', content: data.answer.trim() })
    } catch {
      pushEntry({ role: 'assistant', content: labels.error, error: true })
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendQuestion(question)
  }

  function closePanel() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <>
      {open ? (
        <aside
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="chat-panel fixed bottom-20 left-4 right-4 z-[60] flex h-[min(34rem,calc(100dvh-9rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/20 sm:left-auto sm:right-5 sm:w-[23.5rem] md:bottom-24 md:right-8"
        >
          <div className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
            >
              <Sparkle className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id={titleId}
                className="font-display text-sm font-semibold tracking-tight text-fg"
              >
                {labels.title}
              </h2>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                {labels.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={closePanel}
              aria-label={labels.close}
              className="grid size-8 cursor-pointer place-items-center rounded-full border border-line/70 text-muted transition-colors hover:border-accent/50 hover:text-fg"
            >
              <Close className="size-3.5" />
            </button>
          </div>

          <div
            ref={scrollRef}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-line/70 bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg">
              {labels.intro}
            </div>

            {entries.map((entry) => (
              <div
                key={entry.id}
                className={cn(
                  'max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                  entry.role === 'user'
                    ? 'ml-auto rounded-br-md bg-fg text-canvas'
                    : 'rounded-bl-md border border-line/70 bg-surface-2 text-fg',
                  entry.error && 'border-line text-muted italic',
                )}
              >
                {entry.role === 'assistant' && !entry.error
                  ? formatAnswer(entry.content, `msg-${entry.id}`)
                  : entry.error
                    ? entry.content
                    : renderTextWithLinks(entry.content, `msg-${entry.id}`)}
              </div>
            ))}

            {loading ? (
              <div className="inline-flex max-w-[88%] items-center gap-2 rounded-2xl rounded-bl-md border border-line/70 bg-surface-2 px-3.5 py-2.5 text-sm text-muted">
                <span aria-hidden="true" className="flex gap-1">
                  <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                  <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                  <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
                </span>
                <span className="sr-only">{labels.thinking}</span>
              </div>
            ) : null}

            {entries.length === 0 && !loading ? (
              <div className="pt-1">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                  {labels.suggestionsLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {labels.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendQuestion(suggestion)}
                      className="cursor-pointer rounded-full border border-line/80 bg-surface-2/60 px-3 py-1.5 text-left text-xs text-muted transition-colors hover:border-accent/60 hover:bg-accent-soft hover:text-fg"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-line/70 p-3"
          >
            {nameConfirmed ? null : (
              <>
                <label htmlFor={nameId} className="sr-only">
                  {labels.nameLabel}
                </label>
                <input
                  id={nameId}
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !name.trim()) return
                    event.preventDefault()
                    confirmName()
                    inputRef.current?.focus()
                  }}
                  maxLength={50}
                  autoComplete="given-name"
                  placeholder={labels.namePlaceholder}
                  className="mb-2 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-fg placeholder:text-faint"
                />
              </>
            )}

            <div className="flex items-center gap-2">
              <label htmlFor={questionId} className="sr-only">
                {labels.questionLabel}
              </label>
              <input
                ref={inputRef}
                id={questionId}
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={500}
                disabled={loading}
                autoComplete="off"
                placeholder={labels.questionPlaceholder}
                className="min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg placeholder:text-faint disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                aria-label={labels.send}
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-fg text-canvas transition-colors hover:bg-fg/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp className="size-4" />
              </button>
            </div>

            <p className="mt-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.08em] text-faint">
              {labels.disclaimer}
            </p>
          </form>
        </aside>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) setOpen(false)
          else openPanel()
        }}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.close : labels.launcherAria}
        className={cn(
          'group fixed bottom-5 right-5 z-40 inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-line/80 bg-surface/90 py-2 pl-2 pr-4 text-sm font-medium text-fg shadow-lg shadow-black/10 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/60 md:bottom-8 md:right-8 print:hidden',
          open && 'border-accent/60 bg-surface',
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full bg-accent-soft text-accent transition-transform duration-300 group-hover:rotate-12"
        >
          <Sparkle className="size-3.5" />
        </span>
        <span className="whitespace-nowrap">{labels.launcher}</span>
      </button>
    </>
  )
}
