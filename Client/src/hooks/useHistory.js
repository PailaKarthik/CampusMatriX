import { useRef, useState } from 'react'

/**
 * Generic undo/redo stacks for editor operations.
 * Each command is { label, undo(), redo() } where the callbacks
 * return false when the operation could not run (e.g. busy) so the
 * stacks stay in sync with what actually happened.
 */
export default function useHistory(limit = 50) {
  const stacks = useRef({ past: [], future: [] })
  const applying = useRef(false)
  const [, setTick] = useState(0)

  function push(label, undo, redo) {
    if (applying.current) return
    stacks.current.past.push({ label, undo, redo })
    if (stacks.current.past.length > limit) stacks.current.past.shift()
    stacks.current.future = []
    setTick((value) => value + 1)
  }

  async function undo() {
    const command = stacks.current.past[stacks.current.past.length - 1]
    if (!command) return false
    applying.current = true
    let ok = true
    try {
      ok = await command.undo()
    } finally {
      applying.current = false
    }
    if (ok === false) return false
    stacks.current.past.pop()
    stacks.current.future.push(command)
    setTick((value) => value + 1)
    return true
  }

  async function redo() {
    const command = stacks.current.future[stacks.current.future.length - 1]
    if (!command) return false
    applying.current = true
    let ok = true
    try {
      ok = await command.redo()
    } finally {
      applying.current = false
    }
    if (ok === false) return false
    stacks.current.future.pop()
    stacks.current.past.push(command)
    setTick((value) => value + 1)
    return true
  }

  const past = stacks.current.past
  const future = stacks.current.future
  return {
    push, undo, redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoLabel: past.length ? past[past.length - 1].label : '',
    redoLabel: future.length ? future[future.length - 1].label : '',
  }
}
