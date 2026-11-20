import { useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { StudioController } from './controller.ts'
import { studioLabel } from './label.ts'

/**
 * 标签芯片标题：订阅 controller，跟随正文标题与日期实时变化。
 * 悬停时用 portal 渲染完整标题，避免标签宽度截断。
 */
export function StudioTitle({ controller }: { readonly controller: StudioController }) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  return <TabTitle label={studioLabel(view.draft)} />
}

export function TabTitle({ label }: { label: string }) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<{ left: number; top: number } | null>(null)

  const show = (): void => {
    const rect = anchor.current?.getBoundingClientRect()
    if (rect === undefined) return
    setTip({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 440)), top: rect.bottom + 6 })
  }

  return (
    <>
      <span
        ref={anchor}
        className="markdownStudioTabTitle"
        title={label}
        aria-label={label}
        onMouseEnter={show}
        onMouseLeave={() => setTip(null)}
      >
        {label}
      </span>
      {tip !== null && createPortal(
        <div className="markdownStudioTabTip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
          {label}
        </div>,
        document.body,
      )}
    </>
  )
}
