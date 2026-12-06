# 草稿自动保存与关闭恢复

## 目标与方案

修复关闭 Markdown Studio 标签后恢复稿被空白稿覆盖的问题。继续使用插件自有 `~/.dsh/markdown-studio/recovery.json` 与原子写入，不自动写入 Obsidian。保留现有 250 ms 停顿保存；标签关闭时冲刷待提交内容、等待编辑完成；页面隐藏时尝试提交。重新打开写作器或模型调用 show 时，若没有其他打开的写作标签，恢复最近一篇草稿。明确调用 new 仍新建空白稿。

## 变更

- `src/index.ts`：关闭保留恢复副本、普通入口与 show 恢复、空白标签保护、串行写盘。
- `src/client/controller.ts`：关闭前回调和编辑队列等待。
- `src/client/MarkdownStudioTab.tsx`：注册冲刷回调与 pagehide 监听。
- 对应回归测试、版本契约及 CHANGELOG。

## 验证和边界

测试覆盖关闭重开、重新创建运行时、真实恢复文件、Obsidian 路径未被写入、空白标签保护、立即重开、写盘顺序和关闭前最后一次编辑。原编辑与阅读模式、目录树、正式保存、排版同步测试继续运行。

仍沿用单篇最近草稿恢复，不提供多篇历史列表。pagehide 的异步提交不能保证应对强制结束进程或突然断电；正常停顿后的内容已在恢复文件中。磁盘写入失败仍显示错误，不能当作已保存。未重启用户现有 Harness，运行窗口尚未确认加载新版。

## 运行与恢复

独立 worktree：`/Users/liuhao/.codex/worktrees/autosave/markdown-studio`，分支 `feat/autosave-close-recovery`，基线 `a286d4b`。沿用现有依赖，无新增服务、数据库、账号、API Key 或费用。

安装到 desktop profile，版本 `0.2.2-rc.5.compat.24`。保留现有窗口，用户下次重启生效。安装前配置、锁文件和插件备份在本任务 `work/autosave-backup/`。恢复时先退出 Harness，以备份的 package.json、锁文件和旧插件包恢复；不得在应用运行中覆盖正在编辑的内容。新版本保留原恢复文件格式。

仅建议在此功能验证范围内合并；本次不修改其他开发分支，不发布远程版本。

## 最终检查结果

101 项测试通过；类型检查和生产构建通过。最终版本契约单独通过。已安装 lib 与构建逐字节一致。desktop profile 仅写作器依赖及对应锁文件段落变化，其他 bundle 与依赖版本不变。安装器报告 peer dependency 警告，本次未单独诊断。

安装包 SHA-256：`7c6e956fe41923906fde797578f3d90910369975d9b02ac2329ca80f22fa7847`。仅完成本机安装校验；iCloud 同步不涉及。真实用户窗口尚未重新加载新版，不作实机验收完成声明。
