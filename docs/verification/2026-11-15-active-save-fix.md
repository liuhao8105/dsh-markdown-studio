# 当前写作器保存修复与安装验证

- 日期：2026-11-15（Asia/Shanghai）
- 分支：`fix/active-editor-save`
- 插件：`@wall/dsh-markdown-studio@0.2.2-rc.3`
- Harness：`0.2.2-rc.3`
- 目标：无明确保存对象时保存当前活动写作器；普通保存和排版后保存均直接写文件，不新建或另开写作窗口。

## 修改前备份

- 备份目录：`/Users/liuhao/.dsh/backups/markdown-studio-active-save-20261115-0935/`
- profile `package.json` SHA-256：`3f6856ff50ab0704e8c9f2c407cc2995b07e38aa0a20ae4d08e584fbf312086f`
- profile `pnpm-lock.yaml` SHA-256：`d6c1510a4c4c64413677bee2e1ac9ed2dd6e5071f034ce581b6e1c3859c511ac`
- 旧安装包 SHA-256：`cbf9f91166667a6713da86342a3634069139563dee8b60a7c326ebb66a49726d`
- 内部恢复草稿在存在时另存为 `recovery.json.before`，未改动用户已保存的 Markdown 文件或对话数据。

## 实际变更

- 编辑器焦点离开写作区时立即提交尚在 250ms 防抖队列中的标题和正文。
- 新增 `save_current` 动作，固定返回当前活动标签的完整 Markdown、标题、路径和修订号。
- 保存结果明确返回 `openWindow: false`；新草稿返回 `requiresPath: true`，已有文件路径返回 `requiresPath: false`。
- 保存或排版后保存不得调用 `show`、`new`、`open`，不得新建窗口或另行展示正文。
- 用户指定路径时直接写入；未指定时复用当前路径；两者都没有时只询问保存路径。
- 普通原样保存成功后才能 `mark_saved`；排版改变正文但未同步当前编辑器时不得把原草稿误标为已保存。

## 自动化验证

- 测试先行：新增测试在实现前分别因缺少即时提交和不支持 `save_current` 而失败。
- 全量测试：19 个测试文件、88 项测试全部通过。
- TypeScript 类型检查通过。
- 生产构建通过。
- 安装包只包含清单、说明、兼容补丁和生产 `lib` 文件，不含测试或源码目录。
- 新安装包 SHA-256：`19be22286444bd06bb14bc8b35d44988e1da5d145b5ab22e86863c9a02dce35d`。

## 固定安装与冷启动

- 下载目录安装包：`/Users/liuhao/Downloads/wall-dsh-markdown-studio-0.2.2-rc.3.tgz`。
- 先退出 Harness，再使用其随附 pnpm 从本地 tarball 离线移除并重新安装同版本插件；冻结锁文件离线安装检查通过。
- 安装后 profile `package.json` SHA-256：`3f6856ff50ab0704e8c9f2c407cc2995b07e38aa0a20ae4d08e584fbf312086f`。
- 安装后 profile `pnpm-lock.yaml` SHA-256：`c6b7f586ad3e9857abf522de47feefa06aa6e96c22a5bed8239bff06833203d8`。
- 已安装 `lib/index.js` SHA-256：`18a9971a29ae7b1342b7bf000a938e77252f6404ad462c1955c16120bf711fa1`，与通过测试的构建一致。
- 已安装 `lib/client.js` SHA-256：`9bdbd16d22b1c8ee7ef85dbd25a795102ab9fb380d252c3949662f66378f9cd8`，与通过测试的构建一致。
- 引擎约束仍精确为 `dsh: 0.2.2-rc.3`；未增加依赖、账号、API Key、数据库、服务器或付费服务。
- 冷启动后主进程 PID `57582`、Host PID `57633` 连续观察超过 30 秒未变化，没有循环重启。
- 实际界面恢复原写作器、标题和正文，插件入口正常，未出现版本警告或启动错误对话框。

## 诊断记录

- 通过普通 Node 直接导入已安装 Host 包的附加检查失败，因为 Harness 的运行时 peer 依赖由宿主注入，普通 Node 解析不到 `@deepseek-ai/dsh-typert-protocol`。该检查未修改 profile 或用户数据；生产构建哈希比对、Harness 实际激活、自动化测试和冷启动验证均已通过。
- `pnpm peers check` 不是当前随附 pnpm 的可用命令，因此未作为交付证据；实际安装过程只报告 peer 警告，没有解析或安装失败。

## Git 交付

- 内部修复提交：`fbd1d78 fix: save current active writing draft`。
- 内部验证提交：`1063b05 docs: record active save verification`，已通过 `--ff-only` 合并到内部 `main`。
- 公开仓库仅同步源码、测试和公开说明，没有同步本机路径、备份位置、验证记录、对话或文章内容。
- 公开仓库完成敏感信息扫描、88 项测试、类型检查和生产构建后推送；远端 `main` 为 `b4b724b3e711382568c52139f2d3f086e464b5c9`。

## 恢复方法

若新包出现问题，先退出 Harness，再从备份目录恢复 `package.json.before`、`pnpm-lock.yaml.before`、`plugin.before/` 和旧 tarball；不要授予跨版本豁免。恢复草稿另有 `recovery.json.before` 可供核对。
