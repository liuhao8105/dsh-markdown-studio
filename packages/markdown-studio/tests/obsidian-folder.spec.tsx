// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ObsidianFolder } from '../src/client/ObsidianFolder.tsx'

it('shows root immediately and keeps the expanded tree visible when reading a note', async () => {
  const remote = {
    vaultList: vi.fn(async ({path}: {path: string}) => ({ ok: true as const, value: path ? [{ name: '今天.md', folder: false }] : [{ name: '日记', folder: true }] })),
    vaultRead: vi.fn(async () => ({ok: true as const, value: '今天下雨。'})),
  }
  render(<ObsidianFolder remote={remote} />)
  fireEvent.click(await screen.findByRole('button', {name: '日记'}))
  fireEvent.click(await screen.findByText('今天.md'))
  expect(await screen.findByText('今天下雨。')).toBeTruthy()
  expect(screen.getByRole('button', {name: '日记'}).getAttribute('aria-expanded')).toBe('true')
  expect(remote.vaultRead).toHaveBeenCalledWith({path: '日记/今天.md'})
})
