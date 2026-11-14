# DSH 写作器（markdown-studio）交接记录

日期：2026-11-13（Asia/Shanghai）
记录人：DeepSeek Harness（丫头）
交接对象：明天接手修复的 Codex

## 一、背景

- 插件：`@wall/dsh-markdown-studio`，源码 worktree：
  `/Users/liuhao/Documents/Codex/2026-11-12/bo-s/work/dsh-markdown-studio-feature`
- 宿主：DeepSeek Harness `0.2.2-rc.3`
- 插件版本：`0.2.2-rc.3`；profile 以 link 方式安装，`~/.dsh/profiles/desktop/node_modules/@wall/dsh-markdown-studio` 指向源码目录
- 今天从 Codex 交给 DSH 会话继续修改。墙哥的核心要求：
  1. 写作窗口的编辑体验尽量与 Obsidian 一致
  2. 保留 Markdown 语法，不因样式破坏原文
  3. 选中文字的样式要与 DSH 对话框一致

## 二、今天已经完成的修改

1. **版本兼容修复**：宿主升级到 `0.2.2-rc.3` 后插件被判 `incompatible-version`。把插件 `version`、`engines.dsh`、全部 Harness peer/dev 依赖统一到 `0.2.2-rc.3`，更新版本契约测试，重新构建并在插件管理器启用。
2. **标签标题**：显示“日期 + 标题”（无标题时只有日期），实时跟随正文标题；注册 `sidebar.right.pane.tab.title` 槽位；标签悬停显示完整标题。
3. **工具栏**：源码/所见即所得改成铅笔、书本图标；删除路径行和保存状态行；右侧状态文字依次改为“写作窗口”→“Writing”；字号与侧栏一致（14px）。
4. **底色**：写作器整体改用 `--dsw-alias-bg-layer-1`，与左侧栏一致。
5. **行号**：先做过“标题行不编号”的格式，后按墙哥要求整列隐藏（`display:none`）。
6. **标题栏**：曾加到写作器顶部，后又按墙哥要求删除。
7. **Live Preview**（部分 Obsidian 行为）：非光标行渲染标题、粗体、斜体、删除线、行内代码、链接、无序/有序列表、引用、代码块、任务清单；光标行保留样式但显示 Markdown 符号。
8. **编辑按键**：`Mod+B` 粗体、`Mod+I` 斜体、`Mod+K` 链接、`Enter` 续列表（有序递增、任务补 `[ ] `、空项退出）、`Tab`/`Shift+Tab` 缩进。
9. **选中样式**：多轮调整，仍未解决，见下。

## 三、未解决的问题（明天优先处理）

### 问题 1：选中文字样式与对话框不一致（重点）

墙哥多次反馈，现象按时间变化：

- 一轮：选中时蓝色，鼠标移开、编辑器失焦后变灰。
- 一轮：选中时整段出现灰色底，同时编辑器左右边缘各出现一条蓝色竖条。
- 一轮：拖动选择的过程中显示浅紫/浅色底（几乎看不清字），松开鼠标后变蓝。
- 最新反馈：“问题依然没有解决”，选中样式仍和对话框不一致。

已经做过的尝试（避免重复）：

1. 用 `--dsw-alias-bg-document-selection`（蓝 40% 透明）→ 反馈“太蓝/太淡”。
2. 改成系统 `Highlight` / `HighlightText` → 显示灰色。
3. CodeMirror 自绘层 `.cm-selectionBackground` 设为 `rgba(59,130,246,.5)` → 聚焦蓝、失焦灰。
4. 追加 `&:not(.cm-focused) .cm-selectionBackground` → 失焦也蓝，但出现整段灰底 + 左右蓝条。
5. 去掉 `.cm-activeLine` 灰底和选中矩形圆角 → 又出现拖动时浅紫。
6. 最终又给 `.cm-content ::selection` 设蓝色 → 墙哥反馈仍未解决。

当前实现位置：

- `packages/markdown-studio/src/client/SourceEditor.tsx` 的 `harnessTheme`：
  - `.cm-selectionBackground, &.cm-focused ..., &:not(.cm-focused) ...` → `rgba(59,130,246,.35)`
  - `.cm-activeLine` → `transparent`
  - `.cm-content ::selection` → `rgba(59,130,246,.35)` + 白字
- `packages/markdown-studio/src/client/styles.ts`：`.markdownStudioSource .cm-gutters{display:none!important}` 等

建议排查方向：

- CodeMirror `drawSelection` 自绘层与浏览器原生 `::selection` 的切换时机；拖动过程中原生 selection 会短暂可见。
- 检查宿主是否有全局 `::selection` 或 `.cm-selectionBackground` 规则覆盖插件样式（用 DevTools 看 computed style）。
- 对比 DSH 对话框（聊天消息区）实际使用的选中色值，直接取同一个颜色。
- 可能需要在 `EditorView.theme` 的 `::selection` 上提高优先级，或关闭 `drawSelection` 改用原生选中。
- 墙哥要求的效果：和对话框选中一致——蓝色高亮、文字可读、无灰底、无左右竖条、拖动和失焦都不变色。

### 问题 2：从 Obsidian 粘贴内容的格式处理

墙哥原话：“这段文字是我从 obsidian 中拷贝过来的，并且我的要求是要保留原有的 markdown 语法。”

- 要求：粘贴后保留 `#`、`**`、`- ` 等 Markdown 语法，不要带入 Obsidian 的 HTML 样式（字体、背景、行内样式）。
- 观察：粘贴后曾出现灰色底（需确认是选中态还是粘贴带进来的富文本格式）。
- 建议实现：监听 `paste` 事件，只取 `clipboardData.getData('text/plain')`，用 `view.dispatch(state.replaceSelection(plain))` 插入；不解析 HTML。
- 注意：不要为了清理格式而删掉或改写 Markdown 符号。

## 四、关键文件

- `src/client/SourceEditor.tsx`：CodeMirror 主题、Live Preview 扩展接入、选中样式
- `src/client/live-preview.ts`：Live Preview 装饰（标题/列表/任务/链接等）
- `src/client/markdown-editing.ts`：快捷键、回车续列表、缩进
- `src/client/MarkdownStudioTab.tsx`：工具栏、模式图标、编辑器容器
- `src/client/StudioTitle.tsx`：标签标题组件
- `src/client/label.ts`：标签文字（日期 + 标题）
- `src/client/styles.ts`：插件 CSS（写作器底色、gutter 隐藏等）
- `tests/`：现有 70 个测试，`pnpm test` 全过

## 五、构建与验证

```bash
cd /Users/liuhao/Documents/Codex/2026-11-12/bo-s/work/dsh-markdown-studio-feature
pnpm typecheck
pnpm test
pnpm build
```

- 插件是 link 安装，build 后需要让客户端加载新模块。
- **重要**：DSH 客户端模块带版本号，普通刷新可能仍拿到旧构建；改完样式类问题务必 `Cmd + Q` 完全退出 DSH 再打开。
- 打开写作器：调用 `markdown_studio` 工具，`action=show`。

## 六、给 Codex 的说明

- 选中样式问题反复多轮，建议先用 DevTools 实际检查选中时 `.cm-selectionBackground`、`.cm-content ::selection` 的计算样式和 DOM 层级，再改，不要继续猜。
- 对话框（聊天区）的选中效果是基准，直接对齐它的颜色和行为。
- 粘贴处理要单独做，保留 Markdown 语法，不能破坏原文。
- 墙哥明确表示“不用这么复杂”，优先修好这两个问题，不要扩大功能范围。

## 七、2026-11-14 收尾结果

- 写作器现已使用 Obsidian 风格独立标题行：第一行编辑标题，正文从下一行开始；标题以 `2em`、700 字重显示，不再依赖把第一行写成 Markdown H1。
- 标题行和标签已联动：标签格式为“YYYY-MM-DD 标题”，鼠标悬停显示完整标题。
- 已移除插件对 Harness 原生开始页的自动替换；点击“＋”先进入开始页，再由用户选择 Markdown 写作器或其他工具。
- 选区问题已解决：只显示 CodeMirror 自绘层，背景使用 Harness 的 `--dsw-alias-bg-document-selection`，原生临时选区保持透明且不改文字颜色；亮色主题正文与光标也改用 Harness 主文字色。
- Obsidian 粘贴已核实并增加真实回归测试：CodeMirror 只读取 `text/plain`，保留 `#`、`**` 等 Markdown 语法，不带入 HTML 字体或背景样式。
- 标签日期改为当前本地日期，不再沿用恢复草稿的旧修改日；模型工具增加可选 `title` 参数，明确标题可以在空白正文时直接进入标签。
- 开始页入口下方说明已精简为“写作器”。
- 后续又修复多标签问题：标签栏“＋”保留官方开始界面；从开始界面选择写作器后得到独立空白标签；关闭含内容标签后再次选择不会恢复刚关闭文章。
- 全量测试（19 个测试文件、83 项测试）、类型检查、生产构建、安装包内容检查及 Harness 重启实机验收均通过；标题联动、悬停浮层、原生开始页和新建空白写作器均已确认，本记录中的问题现已关闭。
