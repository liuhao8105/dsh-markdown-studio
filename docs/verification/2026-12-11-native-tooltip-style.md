# Harness 原生提示样式对齐（compat.31，待安装）

核对当前已安装Harness应用归档内web-frontend资源index-CSAdOBx6.css及index-Ciz7DZxv.js。原生Tooltip bubble使用background var(--dsw-alias-tooltip-bg)、color var(--dsw-alias-tooltip-label)、13px字号、20px行高、3px 7px内边距、var(--dsw-radius-sm)圆角，无额外阴影；默认间距8px。将插件提示改用上述参数，继续保留前一版按钮下方定位、层级及完整不透明度。不是导入原生Tooltip组件；快捷键仍为原有文本，定位与原生的自动翻转机制不完全相同。无新依赖或模型/存储行为变更。

亲自执行最终类型检查、115项测试、构建、打包，均通过。包内文件核验通过，JSON清单语义比对，其余逐字节。隔离Chrome页面载入从原生资源原样提取的bubble CSS作参考，通过两组明暗测试配色变量逐项比较backgroundColor、color、fontSize、lineHeight、paddingTop/Right、borderRadius、boxShadow全部一致。测试变量用于验证主题传递，不冒充实际Harness主题截图。截图目视检查完成，尚未在正式Harness实机加载本版验收。

未安装；正式插件仍compat.29，未打开或恢复正式文章。此前原生关闭与真实模型端到端验收仍未完成，本次不改工具协议，不重复模型测试。
worktree：/Users/liuhao/.codex/worktrees/autosave/markdown-studio；分支feat/autosave-close-recovery；基线d8ef3cf。修改styles.ts、版本及CHANGELOG；原功能回归通过，建议实机效果确认后整合。备份work/native-tooltip-backup/source.bundle。
SHA-256：3dfba33e81a24fff956ea589ab0ca0dfbf0a4d009ee556b07284aba2d48e0e96
