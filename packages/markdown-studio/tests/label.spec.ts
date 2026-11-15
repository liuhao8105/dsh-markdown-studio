import { describe, expect, it } from 'vitest'
import { extractTitle, localDate, studioLabel } from '../src/client/label.ts'
import type { StudioRemoteSnapshot } from '../src/index.ts'

function draft(overrides: Partial<StudioRemoteSnapshot> = {}): StudioRemoteSnapshot {
  return {
    documentId: 'doc-1',
    revision: 1,
    stateVersion: 1,
    openRequestId: 0,
    path: null,
    title: '未命名',
    content: '',
    dirty: true,
    updatedAt: new Date(2026, 10, 13, 9, 30).getTime(),
    ...overrides,
  }
}

const november13 = new Date(2026, 10, 13, 12, 0).getTime()
const labelFor = (value: StudioRemoteSnapshot): string => studioLabel(value, november13)

describe('studioLabel', () => {
  it('没有标题时只显示当天日期', () => {
    expect(labelFor(draft())).toBe('2026-11-13')
  })

  it('正文一级标题形成“日期 标题”', () => {
    expect(labelFor(draft({ content: '# 秋天的南京\n\n正文' }))).toBe('2026-11-13 秋天的南京')
  })

  it('标题变化后标签跟着变化', () => {
    expect(labelFor(draft({ content: '# 旧标题' }))).toBe('2026-11-13 旧标题')
    expect(labelFor(draft({ content: '# 新标题' }))).toBe('2026-11-13 新标题')
  })

  it('独立标题行优先并驱动标签更新', () => {
    expect(labelFor(draft({ title: '标题行内容', content: '# 正文里的旧标题' }))).toBe('2026-11-13 标题行内容')
    expect(labelFor(draft({ title: '修改后的标题', content: '# 正文里的旧标题' }))).toBe('2026-11-13 修改后的标题')
  })

  it('标题自带日期时替换为当天日期，不重复', () => {
    expect(labelFor(draft({ content: '# 2026-11-12 旧日期标题' }))).toBe('2026-11-13 旧日期标题')
  })

  it('frontmatter 的 title 优先于正文标题', () => {
    expect(labelFor(draft({ content: '---\ntitle: 属性标题\n---\n\n# 正文标题' }))).toBe('2026-11-13 属性标题')
  })

  it('没有正文标题时使用文件名', () => {
    expect(labelFor(draft({ path: '/vault/2026-11-13 文件名标题.md', content: '正文' }))).toBe('2026-11-13 文件名标题')
  })

  it('代码围栏里的井号不算标题', () => {
    expect(labelFor(draft({ content: '```\n# 不是标题\n```' }))).toBe('2026-11-13')
  })

  it('恢复草稿仍显示当天日期，不沿用最后修改日', () => {
    const older = new Date(2026, 10, 12, 23, 10).getTime()
    const today = new Date(2026, 10, 14, 9, 0).getTime()
    expect(studioLabel(draft({ updatedAt: older }), today)).toBe('2026-11-14')
  })

  it('没有正文标题时使用模型明确传入的标题', () => {
    const today = new Date(2026, 10, 14, 9, 0).getTime()
    expect(studioLabel(draft({ title: '对话里的标题', content: '' }), today)).toBe('2026-11-14 对话里的标题')
    expect(studioLabel(draft({ title: '生/死之间', content: '' }), today)).toBe('2026-11-14 生/死之间')
  })

  it('去掉中文日期标题前缀，避免日期重复', () => {
    const today = new Date(2026, 10, 14, 9, 0).getTime()
    expect(studioLabel(draft({ title: '2026年11月13日 旧标题' }), today)).toBe('2026-11-14 旧标题')
  })

  it('null 草稿用当前日期', () => {
    expect(studioLabel(null, new Date(2026, 10, 13, 12, 0).getTime())).toBe('2026-11-13')
  })
})

describe('extractTitle', () => {
  it('跳过二级标题，取第一个一级标题', () => {
    expect(extractTitle('## 二级\n\n# 一级\n')).toBe('一级')
  })

  it('没有标题返回 null', () => {
    expect(extractTitle('只有正文\n')).toBeNull()
  })
})

describe('localDate', () => {
  it('月和日补零', () => {
    expect(localDate(new Date(2026, 0, 5).getTime())).toBe('2026-01-05')
  })
})
