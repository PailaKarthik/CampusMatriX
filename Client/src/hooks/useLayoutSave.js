import { useEffect, useRef, useState } from 'react'

export default function useLayoutSave(write, apply) {
  const queue = useRef(new Map())
  const [state, setState] = useState({ pending: false, error: '', changed: false })

  function refresh() {
    const edits = [...queue.current.values()]
    setState({ pending: edits.some((edit) => edit.running), error: edits.find((edit) => edit.error)?.error || '', changed: true })
  }

  async function send(id, edit) {
    edit.running = true
    edit.error = ''
    refresh()
    while (true) {
      const snapshot = edit.geometry
      try {
        const result = await write(id, snapshot)
        if (!result.success) throw new Error(result.error || 'The campus service could not save this edit.')
      } catch (error) {
        if (edit.geometry !== snapshot) continue
        edit.error = error.message
        break
      }
      if (edit.geometry === snapshot) {
        queue.current.delete(id)
        break
      }
    }
    edit.running = false
    refresh()
  }

  function change(entry, updates) {
    // Always persist the FULL spatial state. Earlier versions sent only
    // x/y/width/height plus the delta, so rotation/curve were silently
    // omitted from move/resize PUTs — any writer that defaults missing
    // fields reset angles to 0 and refreshes showed unrotated blocks.
    const carry = {}
    if (entry.rotation !== undefined) carry.rotation = entry.rotation
    if (entry.curve !== undefined) carry.curve = entry.curve
    const geometry = { x: entry.x, y: entry.y, width: entry.width, height: entry.height, ...carry, ...updates }
    const edit = queue.current.get(entry.id) || { running: false, error: '' }
    edit.geometry = geometry
    queue.current.set(entry.id, edit)
    apply((entries) => entries.map((item) => item.id === entry.id ? { ...item, ...geometry } : item))
    if (!edit.running) void send(entry.id, edit)
  }

  useEffect(() => {
    if (!state.pending && !state.error) return
    function preventLoss(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', preventLoss)
    return () => window.removeEventListener('beforeunload', preventLoss)
  }, [state.pending, state.error])

  return { ...state, change, retry() {
    for (const [id, edit] of queue.current) if (!edit.running) void send(id, edit)
  } }
}
