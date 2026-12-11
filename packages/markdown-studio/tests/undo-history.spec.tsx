// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useTextHistory } from '../src/client/use-text-history.tsx'
it('retains exactly 100 undo steps and drops redo after a new edit', () => {
 const apply=vi.fn()
 const {result}=renderHook(()=>useTextHistory('',apply,'article'))
 for(let i=1;i<=105;i++)act(()=>result.current.change(String(i)))
 for(let i=0;i<100;i++)act(()=>result.current.undo())
 expect(apply).toHaveBeenLastCalledWith('5')
 expect(result.current.canUndo).toBe(false)
 act(()=>result.current.redo())
 expect(apply).toHaveBeenLastCalledWith('6')
 act(()=>result.current.change('new branch'))
 expect(result.current.canRedo).toBe(false)
})
