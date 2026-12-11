# 工具栏提示遮挡修复（compat.30，待安装）

根因：提示横向延伸至相邻按钮区域；禁用按钮的整体opacity还让提示所在堆叠上下文与提示文字一起变淡。修改styles.ts：提示显示于按钮下方8px；悬停/聚焦按钮提高层级；toolbar建立层级；禁用状态仅图标淡化，提示保留完整不透明度。无功能、工具调用或存储行为修改，无新增依赖。

最终亲自执行类型检查、115项测试、构建及打包，均通过。包内文件核验通过（清单按JSON语义，其余逐字节）。真实Chrome隔离页面在900、420px宽度逐一悬停编辑、阅读、撤销、重做、恢复按钮，验证提示位于按钮下方、可见、不透明、处于可视宽度内；截图目视确认文字完整且未被图标遮挡。截图：悬停提示修复预览.png。测试不读取正式Vault/profile，正式Harness实机验收尚未执行。此次不改模型行为，不重复模型测试；此前自然语言关闭的原生UI和真实模型集成验证仍未完成。

未安装；正式插件保持compat.29。未启动正式Harness，未恢复或修改文章。
worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支feat/autosave-close-recovery，基线f234bb3。
修改：styles.ts、版本与CHANGELOG；原功能回归通过，建议确认实机效果后整合。备份：work/tooltip-backup/source.bundle。
SHA-256：7b32996046d2c538ffeb3d5ab9c60e11e7d4b442cf9da0ba92fc6d803eeb13ff
