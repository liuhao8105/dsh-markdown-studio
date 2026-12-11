import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

// One text history survives editor mode switches. Native editor history is
// bypassed only for undo/redo shortcuts within this editor's section.
export function useTextHistory(value: string, apply: (text: string) => void, identity: string | undefined) {
  const state = useRef({ identity, current: value, past: [] as string[], future: [] as string[] })
  const [, refresh] = useState(0)
  useEffect(() => {
    const held = state.current
    if (held.identity !== identity) state.current = { identity, current: value, past: [], future: [] }
    else if (held.current !== value) {
      held.past.push(held.current)
      if (held.past.length > 100) held.past.shift()
      held.current = value
      held.future = []
    } else return
    refresh(n => n + 1)
  }, [value, identity])
  const change = (next: string) => {
    const held = state.current
    if (next === held.current) return
    held.past.push(held.current)
    // Bound retained history; no persistent article copies are created.
    if (held.past.length > 100) held.past.shift()
    held.current = next
    held.future = []
    apply(next)
    refresh(n => n + 1)
  }
  const move = (redo: boolean) => {
    const held = state.current
    const from = redo ? held.future : held.past
    const next = from.pop()
    if (next === undefined) return
    ;(redo ? held.past : held.future).push(held.current)
    held.current = next
    apply(next)
    refresh(n => n + 1)
  }
  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
    if (event.nativeEvent.isComposing || !(event.metaKey || event.ctrlKey) || event.altKey) return
    const key = event.key.toLowerCase()
    if (key !== 'z' && !(key === 'y' && event.ctrlKey)) return
    event.preventDefault()
    event.stopPropagation()
    move(event.shiftKey || key === 'y')
  }
  return { change, undo: () => move(false), redo: () => move(true), keyDown, canUndo: state.current.past.length > 0, canRedo: state.current.future.length > 0 }
}

export function UndoIcon({ redo = false }: { redo?: boolean }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g transform={redo ? 'translate(24 0) scale(-1 1)' : undefined}><path d="M3 10a9 9 0 1 1 2.7 8.4" /><path d="M3 3v7h7" /></g></svg>
}
