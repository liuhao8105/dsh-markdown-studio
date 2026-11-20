// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ObsidianFolder } from '../src/client/ObsidianFolder.tsx'

it('opens a full note and navigates its actual ancestors and forward trail', async () => {
  const remote = {
    vaultList: vi.fn(async ({path}: {path: string}) => ({ ok: true as const, value: path ? [{ name: '今天.md', folder: false }] : [{ name: '日记', folder: true }] })),
    vaultRead: vi.fn(async () => ({ok: true as const, value: '第一段。\n\n最后一段。'})),
  }
  const openHome = vi.fn()
  render(<ObsidianFolder remote={remote} openHome={openHome} />)
  const button = (name: string) => screen.getByRole('button', {name})
  fireEvent.click(await screen.findByRole('button', {name: '展开 日记'}))
  fireEvent.click(await screen.findByText('今天.md'))
  expect((await screen.findByText(/第一段。/)).textContent).toBe('第一段。\n\n最后一段。')
  expect(button('返回侧栏主页').textContent).toBe('')
  expect(button('返回侧栏主页').querySelector('svg')).toBeTruthy()
  fireEvent.click(button('返回侧栏主页'))
  expect(openHome).toHaveBeenCalledOnce()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.getByLabelText('当前位置').textContent).toBe('Obsidian / 日记 / 今天.md')
  fireEvent.click(button('返回上一级'))
  expect(await screen.findByText('今天.md')).toBeTruthy()
  fireEvent.click(button('返回上一级'))
  expect(await screen.findByText('日记')).toBeTruthy()
  expect(button('返回上一级').hasAttribute('disabled')).toBe(true)
  fireEvent.click(button('前进至下一级'))
  fireEvent.click(button('前进至下一级'))
  expect(await screen.findByText(/最后一段。/)).toBeTruthy()
  fireEvent.click(button('返回上一级'))
  fireEvent.click(button('返回上一级'))
  fireEvent.click(await screen.findByRole('button', {name: '日记'}))
  expect(await screen.findByText('今天.md')).toBeTruthy()
  expect(button('前进至下一级').hasAttribute('disabled')).toBe(true)
})
