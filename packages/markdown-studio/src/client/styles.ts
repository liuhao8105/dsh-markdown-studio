const STYLE_ID = '@wall/dsh-markdown-studio/styles'
let users = 0
let style: HTMLStyleElement | null = null

const CSS = `
.markdownStudioRoot{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1b1b1c);font-family:var(--ds-font-family-text,system-ui,sans-serif)}
.markdownStudioToolbar{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#fff)}
.markdownStudioTabs{display:flex;gap:4px;padding:3px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,rgba(0,0,0,.04))}
.markdownStudioMode{border:0;border-radius:6px;padding:6px 10px;background:transparent;color:var(--dsw-alias-label-secondary,#545557);font:inherit;cursor:pointer}
.markdownStudioMode[aria-selected=true]{background:var(--dsw-alias-button-elevated-fill,#fff);color:var(--dsw-alias-label-primary,#1b1b1c);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.markdownStudioStatus{margin-left:auto;font-size:12px;color:var(--dsw-alias-label-tertiary,#7f8287)}
.markdownStudioMeta{display:flex;gap:10px;align-items:center;padding:7px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.04));font-size:12px;color:var(--dsw-alias-label-secondary,#545557);min-width:0}
.markdownStudioPath{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.markdownStudioDirty{flex:none;color:var(--dsw-static-orange-500,#c66a00)}
.markdownStudioSaved{flex:none;color:var(--dsw-static-green-500,#22c55e)}
.markdownStudioAlert{margin:8px 12px 0;padding:8px 10px;border:1px solid var(--dsw-static-red-400,#ef4444);border-radius:8px;background:var(--dsw-static-red-50,#fef2f2);color:var(--dsw-static-red-600,#b91c1c);font-size:12px}
.markdownStudioEditor{position:relative;flex:1;min-height:0;overflow:hidden}
.markdownStudioSource,.markdownStudioSource>.cm-editor{height:100%}
.markdownStudioPreparing{height:100%;display:grid;place-items:center;color:var(--dsw-alias-label-tertiary,#7f8287)}
.markdownStudioLoading{height:100%;display:grid;place-items:center;color:var(--dsw-alias-label-tertiary,#7f8287)}
`

export function installStyles(): () => void {
  users += 1
  if (style === null && typeof document !== 'undefined') {
    style = document.createElement('style')
    style.dataset.pluginCss = STYLE_ID
    style.textContent = CSS
    document.head.appendChild(style)
  }
  return () => {
    users = Math.max(0, users - 1)
    if (users === 0) {
      style?.remove()
      style = null
    }
  }
}
