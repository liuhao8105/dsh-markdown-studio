# 左右箭头图标（compat.29，待安装）

撤销改为直线左箭头，重做改为镜像直线右箭头。位置、功能、快捷键、禁用光标保持compat.28的修正，不新增依赖。

亲自执行最终类型检查、115项测试、构建、打包，全部通过。包内文件核验通过（manifest按JSON语义，其余逐字节）。独立Chrome页面确认左右箭头方向并保存工具栏截图，目视确认；不替代Harness实机验收。

未安装或启动正式Harness，未改文章。先前自然语言关闭的真实模型与原生UI集成验收仍待完成。本次只修改图标，不重复进行模型测试。

worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支feat/autosave-close-recovery；基线54cbe08。
修改：use-text-history.tsx、版本文件、CHANGELOG；原功能回归通过，建议用户确认体验后整合。
备份：work/straight-arrows-backup/source.bundle。
SHA-256：4ecb5df1e50eb6cbc82f127b4f778b3e49dd7f6c8a0fdab557612c13b3ad8373
