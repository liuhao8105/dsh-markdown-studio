# 透明纯文字提示（compat.32，待安装）

按用户最新明确要求，覆盖前一版原生底色方案：透明背景、无边框、无阴影，仅显示文字，继续位于按钮下方8px。保持width:max-content与最大宽度限制，避免提示被按钮宽度挤压；颜色跟随应用label-primary变量。保留层级与禁用提示完整不透明度，不改任何功能、存储或工具调用。

最终亲自执行类型检查、115项测试、生产构建和打包，均通过。包内文件核验通过：manifest按JSON语义，其余逐字节。独立Chrome页面900与420px宽度逐个悬停编辑/阅读/撤销/重做/恢复按钮，确认背景rgba(0,0,0,0)、border0、shadow none、提示在按钮下方且单行26px；验证主题文字颜色变量传递；截图目视确认。正式Harness实机界面尚未加载验证。本次不改变模型行为，先前原生关闭与真实模型端到端验证仍未完成。

未安装；正式版本仍compat.29。未启动正式Harness，未打开或恢复文章。无新增依赖。
worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支feat/autosave-close-recovery；基线9ac2572。修改styles.ts、版本与CHANGELOG；原功能回归通过，建议实机确认后整合。修改前备份沿用本连续提示样式任务work/native-tooltip-backup/source.bundle。
SHA-256：ddd3a492eab3ac6209f80c6d65d4b4468e2ef1cb655391d3d7e2934b12dd77a1
