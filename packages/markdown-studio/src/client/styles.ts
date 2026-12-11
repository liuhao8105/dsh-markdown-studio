const STYLE_ID = '@wall/dsh-markdown-studio/styles'
let users = 0
let style: HTMLStyleElement | null = null

const CSS = `
.studioFolderList,.studioNoteText{overflow:auto;padding:0 14px 12px;min-height:0}
.markdownStudioRoot.studioFolder{font-family:inherit}
.markdownStudioHome{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:inherit;cursor:pointer}
.studioObsidianIcon{fill:#9974f8}
@media(prefers-color-scheme:dark){.studioObsidianIcon{fill:#a88bfa}}
[data-studio-hint]{position:relative}
[data-studio-hint]::after{content:attr(data-studio-hint);position:absolute;z-index:20;left:0;top:calc(100% + 8px);transform:none;box-sizing:border-box;width:max-content;max-width:min(50vw,calc(100vw - 24px));padding:3px 7px;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-primary,#1b1b1c);border:0;box-shadow:none;font:inherit;font-size:13px;line-height:20px;white-space:pre-line;overflow-wrap:break-word;pointer-events:none;visibility:hidden}
[data-studio-hint]:hover,[data-studio-hint]:focus-visible{z-index:30}
[data-studio-hint]:hover::after,[data-studio-hint]:focus-visible::after{visibility:visible}
.markdownStudioHome:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.studioFolderNav,.studioFolderList{font-size:var(--dsh-content-font-size-secondary, 13px);line-height:1.5}
.studioFolderPath,.studioFolderNav button{font:inherit}
.studioFolderPath{min-width:0;flex:1;font-size:calc(var(--dsh-content-font-size-secondary, 13px) - 2px)}
.studioFolderPathText{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.studioFolderNav{position:relative}
.studioFolderPath:is(:hover,:focus-visible)::after{content:attr(data-path);position:absolute;z-index:20;top:100%;right:8px;max-width:calc(100% - 16px);box-sizing:border-box;padding:5px 8px;border-radius:5px;white-space:normal;overflow-wrap:anywhere;background:var(--dsw-alias-bg-layer-2,#333);color:var(--dsw-alias-label-primary,#fff);box-shadow:0 1px 5px #0004;font-size:12px;pointer-events:none}
.studioFolderList ul{list-style:none;margin:0;padding:0}.studioFolderList ul ul{padding-inline-start:16px}.studioFolder .studioNoteText,.studioFolderList{flex:1}.studioFolderNav{flex:none}.studioFolderRow{display:flex;align-items:center}.studioFolderRow button:first-child{width:28px;flex:none;text-align:center}
.studioFolderList button{display:block;width:100%;padding:6px 2px;border:0;background:transparent;color:inherit;text-align:left;font:inherit;font-size:14px;line-height:1.4;overflow-wrap:anywhere;cursor:pointer}
.studioFolderList button:hover{background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.12))}
.studioNoteText{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}

.markdownStudioRoot{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1b1b1c);font-family:var(--ds-font-family-text,system-ui,sans-serif)}
.markdownStudioToolbar{position:relative;z-index:2;display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#fff)}
.markdownStudioDocumentTitle{box-sizing:border-box;width:100%;flex:0 0 auto;border:0;border-radius:0;padding:18px 20px 12px;background:transparent;color:var(--dsw-alias-label-primary,#1b1b1c);font:700 1.5em/1.25 var(--ds-font-family-text,system-ui,sans-serif);outline:none}
.markdownStudioDocumentTitle::placeholder{color:var(--dsw-alias-label-tertiary,#8a8d91)}
.markdownStudioDocumentTitle:focus{box-shadow:none}
.markdownStudioTabs{display:flex;gap:4px;padding:3px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,rgba(0,0,0,.04))}
.markdownStudioMode{border:0;border-radius:6px;padding:6px 8px;min-width:32px;display:inline-flex;align-items:center;justify-content:center;background:transparent;color:var(--dsw-alias-label-secondary,#545557);font:inherit;cursor:pointer}
.markdownStudioRecover{flex:none;border-radius:8px;padding:9px 11px;background:var(--dsw-alias-bg-module-platform,rgba(0,0,0,.04))}
.markdownStudioRecover:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.markdownStudioRecover:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.markdownStudioMode:disabled{cursor:default;color:var(--dsw-alias-label-tertiary,#8a8d91)}
.markdownStudioMode:disabled svg{opacity:.55}
.markdownStudioRecover:disabled[aria-busy=true]{cursor:wait}
.markdownStudioRecoveryNotice{margin:8px 12px 0;color:var(--dsw-alias-label-secondary,#545557);font-size:12px;line-height:1.5}
.markdownStudioMode svg{display:block}
.markdownStudioMode[aria-selected=true]{background:var(--dsw-alias-button-elevated-fill,#fff);color:var(--dsw-alias-label-primary,#1b1b1c);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.markdownStudioTabTitle{display:block;width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:inherit;font-size:14px;font-weight:400}
.markdownStudioTabTip{position:fixed;z-index:2147483000;max-width:420px;padding:6px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#2b2c2f);color:var(--dsw-alias-label-primary,#f0f0f0);font-size:12px;line-height:1.5;box-shadow:0 6px 20px rgba(0,0,0,.35);pointer-events:none;white-space:normal;word-break:break-all}
.markdownStudioStatus{font-weight:700;margin-left:auto;font-size:14px}
.markdownStudioAlert{margin:8px 12px 0;padding:8px 10px;border:1px solid var(--dsw-static-red-400,#ef4444);border-radius:8px;background:var(--dsw-static-red-50,#fef2f2);color:var(--dsw-static-red-600,#b91c1c);font-size:12px}
.markdownStudioEditor{position:relative;flex:1;min-height:0;overflow:hidden}
.markdownStudioSource,.markdownStudioSource>.cm-editor{height:100%}
.markdownStudioSource .cm-gutters{display:none!important}
.markdownStudioSource .cm-editor{border:0!important;box-shadow:none!important}
.markdownStudioWysiwyg{height:100%;overflow:auto;background:var(--dsw-alias-bg-layer-1,#fff)}
.markdownStudioWysiwyg>.editor,.markdownStudioWysiwyg .ProseMirror{box-sizing:border-box;min-height:100%;padding:20px 22px;outline:none;color:var(--dsw-alias-label-primary,#1b1b1c);font:15px/1.75 var(--ds-font-family-text,system-ui,sans-serif);caret-color:var(--dsw-alias-label-primary,#1b1b1c)}
.markdownStudioWysiwyg .ProseMirror>*:first-child{margin-top:0}
.markdownStudioWysiwyg .ProseMirror h1,.markdownStudioWysiwyg .ProseMirror h2,.markdownStudioWysiwyg .ProseMirror h3{line-height:1.3;margin:1.35em 0 .55em;font-weight:650}
.markdownStudioWysiwyg .ProseMirror h1{font-size:1.8em}.markdownStudioWysiwyg .ProseMirror h2{font-size:1.45em}.markdownStudioWysiwyg .ProseMirror h3{font-size:1.2em}
.markdownStudioWysiwyg .ProseMirror p{margin:.7em 0}.markdownStudioWysiwyg .ProseMirror ul,.markdownStudioWysiwyg .ProseMirror ol{padding-left:1.6em}
.markdownStudioWysiwyg .ProseMirror blockquote{margin:1em 0;padding:.1em 1em;border-left:3px solid var(--dsw-alias-border-l2,rgba(0,0,0,.16));color:var(--dsw-alias-label-secondary,#545557)}
.markdownStudioWysiwyg .ProseMirror code{border-radius:4px;padding:.12em .3em;background:var(--dsw-alias-bg-module-platform,rgba(0,0,0,.05));font-family:var(--ds-font-family-code,ui-monospace,monospace)}
.markdownStudioWysiwyg .ProseMirror pre{overflow:auto;border-radius:8px;padding:12px;background:var(--dsw-alias-bg-module-platform,rgba(0,0,0,.05))}.markdownStudioWysiwyg .ProseMirror pre code{padding:0;background:transparent}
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
