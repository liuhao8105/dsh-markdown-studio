# 恢复草稿按钮：待确认安装

## 功能与交互

阅读模式右侧新增文字按钮“恢复草稿”。点击后请求在新标签打开最近一次自动保存的草稿副本，当前标签、正文和待提交编辑不被替换。恢复副本使用独立 documentId，避免与原稿共享修订身份。无草稿时提示“暂无可恢复的草稿”；请求期间禁用按钮，失败时显示错误并允许重试。

本次仍恢复最近一篇，不提供多篇历史列表。恢复按钮读取插件自己的恢复副本，不读取写作 AI 的独立备份目录。AI 备份需要按其单独指令取用；本次没有创建、修改或安装任何 AI 规则。

## 实现范围

- `src/index.ts`：恢复副本与新标签请求，保留当前活动稿。
- `src/remote-contract.ts`：无文件写入参数的 recoverDraft 方法及有界结果。
- `src/client/controller.ts`：恢复调用与错误传播。
- `src/client/MarkdownStudioTab.tsx`、`styles.ts`：文字按钮与反馈。
- 对应回归测试、package.json 与 CHANGELOG。

沿用现有依赖，无新增安装工具、账号、API Key、数据库、服务器、费用或外部数据发送。

## 验证

类型检查通过；22 个测试文件、110 项测试通过；生产构建通过（测试内实际执行构建）。按钮顺序、处理中防重复、无恢复稿与失败重试、恢复不改当前正文/活动目标/恢复文件均覆盖。原编辑、阅读、目录树、正式保存、排版同步及自动保存回归测试通过。

desktop profile 的 package.json、pnpm-lock.yaml 和已安装插件 package.json 与开发前哈希一致。已安装版本仍为 compat.24；未复制新包到安装目录，未执行安装、重新加载或重启。未在用户正在运行的 Harness 中做新版本目视验收。

## 交付与回滚

待安装包：wall-dsh-markdown-studio-0.2.2-rc.5.compat.25.tgz
SHA-256：7e12041279b15b211687230a53b7710dd7d781e60dfcf75b44fffcf05ca0be83

worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio
分支：feat/autosave-close-recovery；本次基线 c36b7a5。
修改前源码完整备份：本任务 work/restore-button-backup/source.bundle。
仅开发并交付，等待用户确认后安装，不发布远程版本、不合并其他分支。原保存入口与规则保留；建议在用户确认安装并完成实机验收后整合到现有开发分支。
