# Markdown 写作器固定安装与冷启动记录

- 日期：2026-11-15（Asia/Shanghai）
- 插件：`@wall/dsh-markdown-studio@0.2.2-rc.3`
- Harness：`0.2.2-rc.3`
- 安装包：`/Users/liuhao/Downloads/wall-dsh-markdown-studio-0.2.2-rc.3.tgz`
- 安装包 SHA-256：`cbf9f91166667a6713da86342a3634069139563dee8b60a7c326ebb66a49726d`

## 修改前快照

- 备份目录：`/Users/liuhao/.dsh/backups/markdown-studio-fixed-package-20261115/`
- profile `package.json` SHA-256：`42f32f5c12260aee8deeb5901725cc52746fbe3db6ac3f125d3c79842f3bc630`
- profile `pnpm-lock.yaml` SHA-256：`810888ef7ed9f553e969155f8763689ef580da8fac33f0439c6ccb0ded6d100e`
- 修改前安装来源：`link:/Users/liuhao/Documents/Codex/2026-11-12/bo-s/work/dsh-markdown-studio-feature/packages/markdown-studio`
- 修改前 Git 基线：`56e4b296c75d56b32aeb5f6e2151027d19b7559e`

## 实际变更

profile 中的插件依赖改为：

`file:/Users/liuhao/Downloads/wall-dsh-markdown-studio-0.2.2-rc.3.tgz`

安装后的 `node_modules/@wall/dsh-markdown-studio` 是固定目录，不再是指向开发 worktree 的软链接。官方 bundle 列表及其他已登记插件未修改。

## 安装过程记录

1. Harness 自带 `runtime/bin/node` 包装器首次执行失败，错误为 `exec: : not found`；profile 尚未发生变化。
2. 改用 Harness 已识别的 `/opt/homebrew/bin/node` 执行同一份官方 pnpm 脚本。
3. 因插件版本号相同，首次 `pnpm add` 只更新依赖声明，旧 `link:` 解析仍留在 lockfile；冻结安装据此拒绝继续。
4. 依据备份和明确目标，移除该插件依赖后从本地 tarball 重新添加。pnpm 随后生成 tarball 完整性记录并建立固定安装目录。
5. 解析依赖时镜像站曾出现一次 `ECONNRESET`，pnpm 自动重试后完成；最终冻结、离线安装检查通过。

## 修改后证据

- profile `package.json` SHA-256：`3f6856ff50ab0704e8c9f2c407cc2995b07e38aa0a20ae4d08e584fbf312086f`
- profile `pnpm-lock.yaml` SHA-256：`d6c1510a4c4c64413677bee2e1ac9ed2dd6e5071f034ce581b6e1c3859c511ac`
- 已安装 `lib/client.js` SHA-256：`878d4ff062a235b7f6fb5d1b35c8a3e2a6db43602691ab02b37b98395f444eaf`
- 上述 client 哈希与已通过 83 项测试的生产构建一致。
- `pnpm install --offline --frozen-lockfile` 通过。
- 安装包引擎约束保持精确：`dsh: 0.2.2-rc.3`、`node: >=22`。

## 冷启动与实机验证

- Harness 完全退出后冷启动成功。
- 主进程 PID `49438`、Host PID `49485` 连续观察 30 秒均未变化。
- 未发现新的崩溃、致命错误、版本不兼容或重启日志。
- 完整测试稿、标题、属性和正文恢复正常。
- 源码与所见即所得模式切换正常。
- Harness 原生开始页及“Markdown 写作器”入口正常。
- 标签悬停显示完整标题。

## Git 交付

- `feature/markdown-studio` 已通过 `--ff-only` 合并到 `main`。
- 合并点：`10da62c docs: record fixed install verification`。
- 未强制覆盖、未删除用户文章、未修改插件依赖版本或 Harness 其他 bundle。

## 恢复方法

若固定安装后出现问题，先退出 Harness，然后使用备份目录中的 `package.json.before`、`pnpm-lock.yaml.before` 和 `plugin-link.before.txt` 恢复修改前状态；或在插件管理器中禁用 `@wall/dsh-markdown-studio`。不要授予跨版本豁免。
