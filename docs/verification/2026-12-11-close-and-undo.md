# 自然语言关闭与撤销：候选验证记录

实现：模型工具增加 close 动作，客户端先冲刷编辑并等待保存，再调用 Harness 原生 tab.actions.close；关闭请求不冒充已关闭，不删除文章、不退出 Harness。无活动稿时拒绝。写作器及 Obsidian 笔记编辑器增加撤销按钮；正文100步历史，跨编辑/阅读模式保留。Mac ⌘Z 撤销、⌘⇧Z 重做；Windows Ctrl+Z、Ctrl+Shift+Z/Ctrl+Y。关闭后不保留撤销历史，标题框沿用原生撤销。

最终执行：pnpm typecheck、pnpm test --run（23文件114项通过）、pnpm build、pnpm --filter @wall/dsh-markdown-studio pack。包内文件核对通过（package.json 按语义比对，其余逐字节）。

实际 Chrome 隔离页面验证：真实编辑器、控制器、运行时与请求轮询，按钮撤销、快捷键重做、阅读模式撤销、跨模式及关闭前最后输入冲刷通过；不访问正式 Vault/profile。该页面使用内存存储及测试卸载回调，不能替代 Harness 原生 UI 与磁盘集成；原子磁盘保存另由回归测试覆盖。出现既有 ProseMirror white-space 警告，无页面错误。

尚未验证：正式 Harness 原生关闭集成、真实模型自然语言选用 close 工具、此版安装升级回滚。因此为候选版，不宣称最终产品交付验收通过。未安装；正式插件仍 compat.26，未改文章、未恢复文章、未发布远程版本。

worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支 feat/autosave-close-recovery，基线849bd02。
修改：tool.ts、contracts.ts、index.ts、remote-contract.ts、client/controller.ts、client/index.tsx、MarkdownStudioTab.tsx、NoteEditor.tsx、新增use-text-history.tsx及测试、版本文件。无新增依赖；原功能回归通过，建议完成实机集成验证后合并。
备份：本任务work/close-undo-backup/source.bundle。
SHA-256：08ec6e38a6a37a0480ce89facc86896b4135e083b6c60c6396217e9a69aa6bea
