# Harness Markdown Studio

为 DeepSeek Harness 提供原生右侧栏 Markdown 写作窗口。

> 非官方社区插件，与 DeepSeek 无隶属或背书关系。当前版本仅兼容 DeepSeek Harness `0.2.2-rc.3`。

## 功能

- Markdown 源码和所见即所得两种可编辑模式。
- Obsidian 风格独立标题行、Live Preview、快捷键、列表续写和缩进。
- 标题与标签联动，标签显示“日期 标题”，悬停可查看完整标题。
- 每个写作标签拥有独立草稿；新建写作器始终从空白页面开始。
- 从 Obsidian 等应用粘贴时保留 Markdown 纯文本，不带入 HTML 样式。
- 跟随 Harness 明暗主题，并隔离插件异常，避免影响宿主界面。
- 文件读取和保存交给 Harness 现有工具处理，插件不额外申请文件系统权限。

详细使用说明见 [`packages/markdown-studio/README.md`](packages/markdown-studio/README.md)。

## 环境要求

- DeepSeek Harness：`0.2.2-rc.3`
- Node.js：`>=22`
- pnpm：`10.28.1`

插件采用精确宿主版本约束。不要为不兼容的 Harness 版本授予跨版本例外。

## 开发

```bash
pnpm install --frozen-lockfile
pnpm test -- --run --no-file-parallelism
pnpm typecheck
pnpm build
```

当前测试基线：19 个测试文件、83 项测试。

## 打包

```bash
pnpm build
pnpm pack:plugin
```

生成的 `.tgz` 文件可通过 Harness 插件管理器进行本地安装。安装、禁用和卸载均应使用 Harness 提供的插件管理入口，不要手工修改 profile。

## 安全与隐私

- 仓库不包含用户草稿、对话数据、API Key 或本机配置。
- 崩溃恢复草稿仅保存在用户本机的 Harness 数据目录。
- 插件不包含遥测、账号系统或独立网络服务。
- 发现安全问题时，请通过 GitHub Security Advisory 私下报告，不要在公开 Issue 中粘贴密钥、日志或个人文稿。

## 许可证

[MIT](LICENSE)
