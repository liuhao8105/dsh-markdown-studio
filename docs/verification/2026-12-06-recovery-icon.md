# 恢复按钮图标化：待安装

阅读模式右侧的恢复按钮改为历史恢复线条图标，使用同一按钮基础样式、16px 尺寸、1.8 线宽与圆角端点。移除常驻文字；鼠标悬停或键盘聚焦时显示“恢复上次保存”，无障碍名称同步更新。复用现有悬停组件，避免原生 title 重复提示。恢复行为不变，仍另开副本标签并保留当前正文。

修改：MarkdownStudioTab.tsx、styles.ts、按钮测试、版本契约、package.json 和 CHANGELOG。无新依赖、服务或费用。

验证：类型检查通过；22 个文件、110 项测试通过；测试内完成生产构建。检查按钮位置、图标、提示、空文字以及既有恢复行为。未在用户 Harness 窗口里做新版目视验收。

worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio
分支：feat/autosave-close-recovery；本次基线 87f397d。
修改前源码备份：本任务 work/recovery-icon-backup/source.bundle。

安装包版本：0.2.2-rc.5.compat.26
SHA-256：8483b6f8dd1623a79aba03896a09442c6c9f4b2ed35833c265808830c6300cc5

未安装。已安装的 compat.25 及 profile 配置、锁文件哈希保持不变；未启动或恢复文章。等待用户确认后安装。无其他分支合并或远程发布，建议确认效果后整合到现有开发分支。
