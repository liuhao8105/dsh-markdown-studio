// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ObsidianFolder } from '../src/client/ObsidianFolder.tsx'

function entry(path: string, content: string) {
  const file = new File([content], path.split('/').pop()!)
  Object.defineProperty(file, 'webkitRelativePath', { value: path })
  Object.defineProperty(file, 'text', { value: vi.fn().mockResolvedValue(content) })
  return file
}

it('navigates a local folder, previews only selected notes, and resets on replacement', async () => {
  render(<ObsidianFolder />)
  const file = entry('仓库/日记/今天.MD', '今天下雨。')
  const input = screen.getByLabelText('选择文件夹')
  expect(input.hasAttribute('webkitdirectory')).toBe(true)
  fireEvent.change(input, { target: { files: [file, entry('仓库/.obsidian/隐藏.md', ''), entry('仓库/图片.jpg', '')] } })
  expect(screen.queryByText('.obsidian')).toBeNull()
  expect(screen.queryByText('图片.jpg')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '日记' }))
  expect(file.text).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('今天.MD'))
  expect(await screen.findByText('今天下雨。')).toBeTruthy()
  fireEvent.click(screen.getByText('返回目录'))
  fireEvent.click(screen.getByText('上一级'))
  expect(screen.getByRole('button', { name: '日记' })).toBeTruthy()
  fireEvent.change(input, { target: { files: [entry('其它/图片.jpg', '')] } })
  expect(screen.getByText('这个目录没有可预览的 Markdown 笔记。')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '日记' })).toBeNull()
})
