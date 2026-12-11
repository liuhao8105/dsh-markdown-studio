# 撤销重做工具栏修正（compat.28 待安装）

修复原因：撤销按钮复用了恢复按钮的 disabled cursor:wait 样式，导致没有历史时出现等待光标。现将普通禁用状态设为 default，只有真正恢复请求的 aria-busy=true 状态使用 wait。

撤销改为逆时针圆弧箭头，与返回图标区分；新增镜像顺时针重做按钮。工具栏顺序：编辑/阅读 → 撤销 → 重做 → 恢复上次保存。Obsidian笔记编辑器同步增加重做按钮。保留既有快捷键、100步历史和保存行为。

最终亲自执行：类型检查、115项测试（23文件）、生产构建及打包通过。包内文件与最终构建核对通过，清单按JSON语义比对。实际Chrome隔离页面检查：按钮顺序、无历史禁用、禁用悬停光标default、真实输入后按钮撤销/重做均通过；保存截图见同目录“撤销重做工具栏预览.png”。测试页面不读取正式Vault/profile，不能代替Harness实机安装后验收；此版没有改模型协议，不额外重测真实模型行为。先前自然语言关闭的Harness与真实模型集成验证仍未完成。

未安装；正式插件仍compat.27。未启动正式Harness，未打开或恢复正式文章。无新增依赖、费用或服务；备份位于work/undo-redo-toolbar-backup/source.bundle。
worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支feat/autosave-close-recovery，基线d108bdc。
修改：use-text-history.tsx、MarkdownStudioTab.tsx、NoteEditor.tsx、styles.ts、按钮测试、版本与CHANGELOG。原功能回归通过；建议实机体验确认后整合，未做远程发布。
包SHA-256：8432006f40f9657ef3b902585ac0a32fc631072e32af6064f8b156da2e39060a
