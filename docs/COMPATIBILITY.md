# Harness 兼容性维护

## 约定

- `packages/markdown-studio/package.json` 的 `engines.dsh` 是唯一的兼容性门槛（DSH 明确：存在 `engines.dsh` 时忽略 DSH peer 依赖）。当前为 `^0.3.0-rc.2`，下界就是最后一次实际验证的 DSH 版本。
- DSH 用 `semver.satisfies(version, range, { includePrerelease: true })` 判断。`^0.3.0-rc.2` 接受 0.3.0-rc.2 及之后所有 0.3.x（含预发布版），拒绝 0.3.0-rc.1、0.4.0 及之后版本。不要把下界固定成一个精确版本：那会在每次 DSH 升级时再次被拦。
- 修改 `engines.dsh` 时把所有 `@deepseek-ai/dsh-*` peerDependencies 改成同一个范围；devDependencies 用已验证版本精确锁定（当前 `0.3.0-rc.2`），Cordis peer 保持与当前宿主一致的 `~4.2.0`。
- `pnpm check:host [目标版本]` 检查声明是否接受目标 DSH 版本；`pnpm test --run` 的 `package-contract.spec.ts` 会检查下界、0.3.x 覆盖范围及拒绝 0.4。

## DSH 升级后的流程

1. 读当前 DSH 安装里的 `docs/upgrade-guide/README.md`，按“旧实测版本 → 新版本”逐步读相关 guide（`v<T>/` 是离开 vT 的迁移项）。同时可用 `dsh-upgrade-plugin`、`dsh-doc` 技能核查。
2. 把 `devDependencies` 中所有 `@deepseek-ai/dsh-*` 从实测版本升到目标版本，再 `pnpm install` 更新锁文件；Cordis 按宿主声明的 peer 检查是否需要升。
3. 依次执行：`pnpm typecheck`、`pnpm test --run`、`pnpm build`。类型或行为失败时先按升级指南改代码，不要改用版本豁免绕过。
4. 用目标 DSH 的隔离 profile / 独立 `DSH_HOME` 跑真实加载验证（插件可加载、Markdown 写作器能打开、输入、保存、恢复草稿），再更新 CHANGELOG、README 和 `docs/verification/`。
5. 如果目标仍是 0.3.x 且已经实测通过：范围不需要改（`^0.3.0-rc.2` 已放行 0.3.x）。如果换成 0.4 或更大版本：把 `engines.dsh` 与 DSH peer 改为以新实测版本为下界的范围，再递减检查旧版本是否仍被覆盖。
6. 用 `pnpm check:host <目标版本>` 确认，再 `pnpm pack:plugin` 打包；备份正式 profile 后安装新 tarball。安装完只需提醒用户手动重启 DSH，不要自动重启。

## 注意

`^0.3.0-rc.2` 能避免未来同系列版本的“精确版本号误拦”，但不代表宿主 API 永不变化。若升级指南列出的改动触及本插件使用的 Client、Gateway、Typert、Tools 等表面，仍以先读指南和重新验证为准；未验收的 0.4 及以上不要提前放行。
