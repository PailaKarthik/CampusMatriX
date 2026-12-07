import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { assistantStatus, askAssistant } from '@/api/assistantApi'

const QUICK = ['What class is on now?', 'Which rooms are free today?', 'Take me to VDLH-1']

function localDayTime() {
  const now = new Date()
  return {
    day: now.toLocaleDateString('en-US', { weekday: 'long' }),
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  }
}

/** Floating Ask-campus assistant: grounded Q&A over real rooms + timetables. */
export default function AskCampus({ token, onNavigate }) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState([])
  const listRef = useRef(null)

  useEffect(() => {
    let live = true
    assistantStatus().then((enabled) => { if (live) setReady(enabled) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = '' }
    }
    return undefined
  }, [open ])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, busy])

  async function send(text) {
    const question = String(text || input).trim()
    if (!question || busy) return
    setInput('')
    setMessages((current) => [...current, { role: 'user', text: question }])
    setBusy(true)
    try {
      const { day, time } = localDayTime()
      const result = await askAssistant(token, question, day, time)
      setMessages((current) => [...current, { role: 'ai', text: result.answer, target: result.target }])
    } catch (error) {
      setMessages((current) => [...current, { role: 'ai', text: error.message || 'The assistant is unavailable right now.', error: true }])
    } finally {
      setBusy(false)
    }
  }

  if (!ready) return null
  return (
    <>
      <button type="button" className="viewer-ask-fab" onClick={() => setOpen(true)} aria-label="Ask the campus assistant" title="Ask about rooms, classes, free slots">
        <span aria-hidden="true">✨</span><span className="viewer-ask-label">Ask</span>
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="viewer-ask-backdrop" onClick={() => setOpen(false)}>
          <div className="viewer-ask-dialog" role="dialog" aria-modal="true" aria-label="Campus assistant"
            onClick={(event) => event.stopPropagation()}>
            <div className="viewer-ask-head">
              <div><strong>Campus assistant</strong><span>Answers from this campus map</span></div>
              <button type="button" className="viewer-target-clear" onClick={() => setOpen(false)} aria-label="Close assistant">✕</button>
            </div>
            <div className="viewer-ask-list" ref={listRef} role="log" aria-live="polite" aria-label="Conversation">
              {messages.length === 0 && (
                <div className="viewer-ask-hint">
                  <p>Ask about rooms, classes, staff, or free slots.</p>
                  <div className="viewer-ask-chips">
                    {QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}
                  </div>
                </div>
              )}
              {messages.map((message, index) => (
                <div key={index} className={`viewer-ask-msg ${message.role}${message.error ? ' is-error' : ''}`}>
                  <p>{message.text}</p>
                  {message.target && (
                    <button type="button" className="viewer-button viewer-ask-go"
                      onClick={() => { onNavigate?.(message.target); setOpen(false) }}>
                      Show {message.target.label} on map <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              ))}
              {busy && <div className="viewer-ask-msg ai"><p className="viewer-ask-typing" aria-label="Thinking"><i /><i /><i /></p></div>}
            </div>
            <form className="viewer-ask-form" onSubmit={(event) => { event.preventDefault(); send() }}>
              <input value={input} onChange={(event) => setInput(event.target.value)}
                placeholder="Where is my next class?" aria-label="Ask about this campus" maxLength={500} />
              <button type="submit" disabled={busy || !input.trim()} aria-label="Send question">↑</button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
