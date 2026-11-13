# Harness Markdown Studio 安装验证

日期：2026-11-13（Asia/Shanghai）

## 安装对象

- 插件：`@wall/dsh-markdown-studio@0.2.2-rc.2`
- Harness：`0.2.2-rc.2`
- 安装包 SHA-256：`776fc959aaaea9248c3167d3eb1eeb060ed79c6a59e8fc6c614e91989d413d69`
- 安装方式：Harness 官方插件管理器，本地目录安装
- 跨版本豁免：未使用

## 修改前基线与备份

- 应用签名：`codesign --verify --deep --strict` 通过
- 修改前 profile `package.json` SHA-256：`eafc5b4ebc3e702e8aaee00f6012ae1d76ef8ea24b8bbe03a003f369c5d2934f`
- 修改前 `cordis.patch.yml` SHA-256：`a4dc5df580f44513567c615e2eb41996608bd6471750adce0592454a3483fa4d`
- 备份目录：`/Users/liuhao/.dsh/backups/markdown-studio-install-20261113-2040/`
- 修改前未发现 profile lockfile，也未发现 Host 崩溃日志和 DSH 重启 launch job。

## 构建验证

- TypeScript 类型检查通过。
- Vitest：13 个测试文件、43 项测试全部通过。
- Host、Client、Typert Host、Typert Remote Client 四个构建产物齐全。
- 打包内容不含测试和源码，不含 `0.2.1-alpha.2` 字符串。
- 安装包同时交付到项目 `outputs` 与用户“下载”文件夹。

## 安装结果

- 插件管理器显示“已安装”。
- `@wall/dsh-markdown-studio` 启用开关为开启状态。
- profile 只新增 `@wall/dsh-markdown-studio`，Harness 官方 bundle 保持不变。
- 安装后的 profile `package.json` SHA-256：`b88498d462414caf0a9943971a946538d8f1a52abf2b4bc077e2d39be1001950`
- 安装后的 `pnpm-lock.yaml` SHA-256：`fa293f395d2600e1ee4ec5694683acfd1fce7633529c05631aef8cbeafd33067`
- `cordis.patch.yml` 未发生变化。

## 稳定性结果

完成三次受控重启：

1. 主进程 `78714`、Host `78761`，连续 30 秒 PID 不变。
2. 主进程 `79065`、Host `79089`，观察期内 PID 不变。
3. 主进程 `79139`、Host `79165`，观察期内 PID 不变。

三次重启后应用均正常进入原会话，未出现崩溃警告；没有新增 Host 崩溃日志，也没有发现 `0.2.1-alpha.2`、版本豁免或反复激活错误。

## 功能验收补正

首次稳定性验收只证明 Host 未崩溃，没有证明 Client 写作窗口已经激活，验收范围不足。实际使用时，`markdown_studio new` 已在 Host 成功执行并写入恢复草稿，但右侧仍停留在“开始”页。

通过 Electron 运行时控制台复现到明确错误：`cannot get property "remote.markdownStudio" without inject`。把该命名空间直接加入静态 `inject` 又会按 Cordis 规则进入 `PENDING`，因为命名空间要由插件自身启动后才挂载。最终修复为：静态声明只依赖基础 `remote`；`$mount()` 成功后通过 `ctx.get('remote.markdownStudio')` 读取插件自有命名空间；右侧栏类型、正文、样式和控制器全部由可撤销 effect 持有。

修复后在正式 Desktop profile 中完成以下验证：

- 冷启动及页面重载时，运行时控制台没有 `entry did not activate`、`PENDING`、`import failed` 或 Markdown Studio 异常。
- “开始”页实际出现“Markdown 写作器”入口。
- 点击入口后，右侧实际出现写作器、源码/所见即所得切换、路径状态和未保存状态。
- 源码模式输入 Markdown 成功；切换到所见即所得后内容可见且可编辑；切回源码后编辑结果保留。
- 临时验收文字已清除，没有写入任何用户正式 Markdown 文件。

后续交付门槛改为：自动测试、类型检查、正式安装、冷启动、实际入口、实际编辑、两种模式、模型打开命令和重启恢复全部通过，缺一项不称为完成。

## 恢复方式

若后续出现问题，先在 Harness 插件管理器中禁用 `@wall/dsh-markdown-studio` 并重启。必要时可依据上述备份恢复安装前 profile；不要授予版本豁免。
