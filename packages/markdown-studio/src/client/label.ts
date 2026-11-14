import type { StudioRemoteSnapshot } from '../index.ts'

/** `YYYY-MM-DD` 前缀，用于避免日期重复。 */
const DATE_PREFIX = /^(?:\d{4}-\d{2}-\d{2}|\d{4}年\d{1,2}月\d{1,2}日)\s*/

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** 本地时区的年月日。 */
export function localDate(ms: number): string {
  const date = new Date(ms)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length >= 2 && (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

/**
 * 从正文提取标题：优先 YAML 的 `title`，其次第一个一级标题 `# ...`。
 * 代码围栏里的 `#` 不算标题。
 */
export function extractTitle(content: string): string | null {
  const lines = content.split(/\r?\n/)
  if (lines[0]?.trim() === '---') {
    const end = lines.indexOf('---', 1)
    if (end > 0) {
      for (let index = 1; index < end; index += 1) {
        const match = /^title:\s*(.+?)\s*$/.exec(lines[index] ?? '')
        if (match !== null) {
          const value = unquote(match[1] ?? '')
          if (value.length > 0) return value
        }
      }
    }
  }
  let inFence = false
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const match = /^#\s+(.+?)\s*$/.exec(line)
    if (match !== null) {
      const value = (match[1] ?? '').trim()
      if (value.length > 0) return value
    }
  }
  return null
}

function withoutMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, '').trim()
}

function pathTitle(path: string): string {
  const base = path.split('/').pop() ?? path
  return withoutMarkdownExtension(base)
}

/**
 * 写作器标签文字：默认当天日期；有明确标题时为“日期 标题”。
 * 标题里的旧日期前缀会被当天日期替换，避免出现两个日期。
 */
export function studioLabel(draft: StudioRemoteSnapshot | null, now = Date.now()): string {
  const date = localDate(now)
  const stateTitle = draft?.title === '未命名' ? '' : draft?.title ?? ''
  const fallbackTitle = stateTitle.length > 0 ? withoutMarkdownExtension(stateTitle) : draft?.path ? pathTitle(draft.path) : ''
  const raw = stateTitle.length > 0
    ? fallbackTitle
    : (draft === null ? null : extractTitle(draft.content)) ?? fallbackTitle
  const title = raw.replace(DATE_PREFIX, '').trim()
  return title.length === 0 ? date : `${date} ${title}`
}
