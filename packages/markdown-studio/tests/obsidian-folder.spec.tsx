// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { expect, it, vi } from 'vitest'
import { frontmatterPrefix } from '../src/client/NoteEditor.tsx'
import { useVaultTitle } from '../src/client/vault-title.ts'
import { ObsidianFolder } from '../src/client/ObsidianFolder.tsx'

it('opens a full note and navigates its actual ancestors and forward trail', async () => {
  const remote = {
    vaultList: vi.fn(async ({path}: {path: string}) => ({ ok: true as const, value: path ? [{ name: '今天.md', folder: false }] : [{ name: '日记', folder: true }] })),
    vaultOpen: vi.fn(async () => ({ok: true as const, value: {content: '第一段。\n\n最后一段。', revision: 'r1', identity: 'note1'}})),
    vaultSave: vi.fn(async () => ({ok: true as const, value: 'r2'})),
  }
  const openHome = vi.fn()
  function Title({ id }: { id: string }) {
    return <output data-testid={id}>{useVaultTitle(id) ?? '草稿日期'}</output>
  }
  const {container} = render(<><Title id="one"/><Title id="other"/><ObsidianFolder tabId="one" draftScope="test" returnToDraft={() => {}} remote={remote} openHome={openHome} /></>)
  expect(screen.getByTestId('one').textContent).toBe('Obsidian')
  const button = (name: string) => screen.getByRole('button', {name})
  fireEvent.click(await screen.findByRole('button', {name: '展开 日记'}))
  fireEvent.click(await screen.findByText('今天.md'))
  await screen.findByText('第一段。')
  expect(screen.getByTestId('one').textContent).toBe('今天')
  expect(screen.getByTestId('other').textContent).toBe('草稿日期')
  const editor = EditorView.findFromDOM(container.querySelector('.cm-content')!)!
  act(() => editor.dispatch({changes: {from: 0, insert: '改稿'}}))
  expect(button('返回侧栏主页').textContent).toBe('')
  expect(button('返回侧栏主页').querySelector('svg')).toBeTruthy()
  fireEvent.click(button('返回侧栏主页'))
  expect(openHome).toHaveBeenCalledOnce()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.getByLabelText('当前位置').textContent).toBe('Obsidian / 日记 / 今天.md')
  fireEvent.click(button('返回上一级'))
  expect(await screen.findByText('今天.md')).toBeTruthy()
  expect(screen.getByTestId('one').textContent).toBe('日记')
  fireEvent.click(button('返回上一级'))
  expect(await screen.findByRole('button', {name: '日记'})).toBeTruthy()
  expect(button('返回上一级').hasAttribute('disabled')).toBe(true)
  fireEvent.click(button('前进至下一级'))
  fireEvent.click(button('前进至下一级'))
  expect(await screen.findByText('改稿第一段。')).toBeTruthy()
  fireEvent.click(button('保存到 Obsidian'))
  await screen.findByText('已同步')
  expect(remote.vaultSave).toHaveBeenCalledWith({path: '日记/今天.md', identity: 'note1', revision: 'r1', content: '改稿第一段。\n\n最后一段。'})
  fireEvent.click(button('返回上一级'))
  fireEvent.click(button('返回上一级'))
  fireEvent.click(await screen.findByRole('button', {name: '日记'}))
  expect(await screen.findByText('今天.md')).toBeTruthy()
  expect(screen.getByTestId('one').textContent).toBe('日记')
  expect(button('前进至下一级').hasAttribute('disabled')).toBe(true)
})

it('keeps empty and populated YAML separate from the editable body', () => {
  for (const header of ['---\n---\n', '\uFEFF---\r\ntags: [写作]\r\n...\r\n', '---\n---']) {
    const body = header.endsWith('\n') ? '正文\n---\n后记' : ''
    expect(frontmatterPrefix(header + body)).toBe(header)
  }
  expect(frontmatterPrefix('正文\n---\n')).toBe('')
  expect(frontmatterPrefix('---\ntags: [写作]\n')).toBe('')
})
