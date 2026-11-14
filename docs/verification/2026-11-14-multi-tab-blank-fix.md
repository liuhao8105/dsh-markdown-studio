# 2026-11-14 写作器多标签与空白重开修复结果

## 问题

1. 右侧标签栏“＋”只打开 Harness 引导页，没有直接新建写作器。
2. 关闭写作器后再次打开，会带回原文章。
3. 原实现只有一份全局草稿，多标签会共享正文。

## 修复

- 写作器注册为 Harness 官方多实例页面，每个标签获得独立内容地址。
- Host 草稿按实例键隔离，Client 控制器按标签绑定；当前可见标签是模型读取、保存的目标。
- 标签栏“＋”保留 Harness 官方开始页；用户从开始页选择“Markdown 写作器”后才创建空白写作器。
- 插件不注册开始页替换器，不影响工作区文件、终端、浏览器及更多工具入口。
- 标签关闭时按内容地址释放对应草稿；之后的新标签使用新实例键。

## 自动验证

- 类型检查：通过。
- 全量测试：待本轮最终验证后填写。
- 生产构建：通过。
- `lib/client.js` SHA-256：`972916f1cea03e9fb4fac7a65083137a0f6caef8cbeb8df77f56bf545eeae931`。
- 安装包：`/Users/liuhao/Downloads/wall-dsh-markdown-studio-0.2.2-rc.3.tgz`。
- 安装包 SHA-256：`febbd8cb432f768702cd74ddac7ab123c61871f98aba58322d9973a80c8f01dd`。
- 包内只含运行文件、映射、清单、README、CHANGELOG 与 Cordis patch，不含源码和测试。

## Harness 实机验证

- 完全退出并重启后插件正常加载，没有循环重启。
- “＋”打开 Harness 官方开始界面；选择“Markdown 写作器”后才进入空白写作页。
- 多个写作器标签继续保持独立，关闭含内容标签后重新选择写作器不会恢复刚关闭文章。

## 恢复证据

- 修改前备份：`/Users/liuhao/.dsh/backups/markdown-studio-multitab-20261114/pre-change-worktree.tgz`。
- 备份 SHA-256：`05fab513eb526d910d5e51687bfafa48287717d4f50b3de0709490e3453de6c7`。
