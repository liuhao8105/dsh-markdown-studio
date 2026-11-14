import { useSyncExternalStore } from 'react'
import type { StudioController } from './controller.ts'
import { studioLabel } from './label.ts'

/**
 * 标签芯片标题：订阅 controller，跟随正文标题与日期实时变化。
 * 注册在 `sidebar.right.pane.tab.title` 槽位下，由右侧栏按会话分发。
 */
export function StudioTitle({ controller }: { readonly controller: StudioController }) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const label = studioLabel(view.draft)
  return <span className="markdownStudioTabTitle" title={label} aria-label={label}>{label}</span>
}
