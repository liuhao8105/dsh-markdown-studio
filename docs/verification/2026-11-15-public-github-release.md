# GitHub 公开仓库发布记录

- 日期：2026-11-15（Asia/Shanghai）
- GitHub 账号：`liuhao8105`
- 公开仓库：`https://github.com/liuhao8105/dsh-markdown-studio`
- 可见性：`PUBLIC`
- 默认分支：`main`
- 许可证：MIT
- 公开根提交：`69edd3e225d33ead09ac22843e7a7cb2a7f20429`
- 内部来源基线：`4b14294 docs: record fixed package installation`

## 发布方式

没有推送内部仓库或重写内部历史。发布时另建独立干净仓库，仅复制源码、测试、构建配置和面向公众的说明文件，并建立单一根提交。

## 公开范围

- 插件源码和测试
- pnpm workspace 与锁文件
- README、CHANGELOG、MIT LICENSE
- 构建脚本和 Harness 插件清单

以下内容未公开：

- 内部 `docs/`、交接记录、设计计划和验证事务
- 用户草稿、对话数据和 Harness profile
- 本机绝对路径、备份目录和安装记录
- 安装包、构建产物、`node_modules` 和日志

## 敏感信息检查

公开前分别对工作目录、Git 暂存区和最终提交进行了扫描：

- `/Users/`、Codex 工作目录、`.dsh/backups`、Obsidian 路径：零命中
- 邮箱地址：零命中
- GitHub token、API Key、access token、client secret、password 和私钥头：零命中
- GitHub 远程树复核：仅包含54个预期公开文件

## 构建与测试

在独立公开目录中从锁文件安装依赖后重新验证：

- 19个测试文件、83项测试全部通过
- TypeScript 类型检查通过
- 生产构建通过
- 插件打包通过
- tarball 仅包含运行文件、README、CHANGELOG、插件清单和许可证

## 远程核验

- GitHub 返回仓库 `visibility: PUBLIC`
- GitHub 识别许可证为 `MIT License`
- 远程 `main` 指向 `69edd3e225d33ead09ac22843e7a7cb2a7f20429`
- 本地公开仓库状态干净并跟踪 `origin/main`
