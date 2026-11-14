# 2026-11-14 Harness 开始页行为纠正

## 用户要求

- 打开右侧栏或点击标签栏“＋”时显示 Harness 的“开始”界面。
- 用户在开始界面中选择工作区文件、终端、浏览器、Markdown 写作器或其他工具。
- 选择 Markdown 写作器后打开独立空白写作页。

## 根因

插件注册了 `sidebar.right.tab.guide` 替换器：检测到当前会话已有写作器时，它会把新打开的官方开始页自动替换为写作器。这与用户需要先选择工具的流程冲突。

## 修改

- 删除开始页替换器及其注册。
- 保留 `multiple: true` 和按标签实例隔离草稿的实现。
- 标签栏“＋”恢复 Harness 官方行为；选择“Markdown 写作器”后仍创建新的空白实例。

## 恢复证据

- 修改前备份：`/Users/liuhao/.dsh/backups/markdown-studio-start-page-20261114/pre-change-worktree.tgz`。
- 备份 SHA-256：`9b370bac06c4dcd061edea40000eeb871f6071d685081cfda0990deb54a40d01`。

## 验证结果

- 自动测试：19 个测试文件、83 项测试全部通过。
- TypeScript 类型检查：通过。
- 生产构建：通过。
- Harness 实机：完全退出并重启后，右侧栏显示原生“开始”页；从开始页选择“Markdown 写作器”后打开空白写作器。
- 最终安装包与标题行实机验证证据见同日收尾记录。
