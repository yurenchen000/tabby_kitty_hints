# 000 - 功能总览与代码结构

把 terminator-hints-plugin 的 kitty-hints 工作流移植到 Tabby：
`Ctrl-Shift-P` 在当前终端 pane 上唤起覆盖层，对可见 buffer 做正则匹配，
按编号键高亮候选、松开即把文本打入终端，免除鼠标选择复制粘贴。

## 代码结构

- `src/index.ts:9-18` — Angular NgModule，注册三个 multi provider：
  `TerminalDecorator`、`ConfigProvider`、`HotkeyProvider`
- `src/decorator.ts:8` — `HintsDecorator`：订阅 hotkey、解析目标 pane、创建/销毁 overlay
- `src/overlay.ts:57` — `HintsOverlay`：读 buffer、渲染覆盖层、接管键盘、提交选择
- `src/hints.ts:33` — `generateHints(lines, kind)`：纯函数，正则匹配 + 编号分配
- `src/config.ts:3` / `src/hotkeys.ts:5` — 默认快捷键 `Ctrl-Shift-P` 与设置页描述
- `src/overlay.css` — 覆盖层样式，构建期以字符串导入（见 001）

## 数据流

1. `HotkeysService.hotkey$` 发出 `toggle-hints` → `decorator.ts:18` 订阅回调 → `toggle()`
2. `toggle()` 解析出 `BaseTerminalTabComponent` 且 frontend 为 `XTermFrontend`
3. `new HintsOverlay(tab).show()`：`overlay.ts:123` `readVisibleLines()` 取
   `buffer.active` 从 `viewportY` 起的可见行
4. `generateHints()` 产出 `{lines, matches}`，`render()` 生成 DOM
5. 键盘事件由 `overlay.ts:95-98` 的 capture 阶段监听接管
6. 松开编号键 → `commit()` → `overlay.ts:119` `tab.sendInput(text)` 打入终端

## 移植自 kitty 的语义

详见 `003-hint-matching.md`：八种匹配类型、选择键集合、自底向上密集排名、
相同字符串共享编号、hesitate（多键按住时高亮跟随、最后松开的键提交）、ESC 取消。

## 文档索引

- `001-plugin-packaging.md` — 插件打包、发现机制与构建坑
- `002-hotkey-and-takeover.md` — 快捷键触发与键盘接管
- `003-hint-matching.md` — 匹配与选择语义（含中文截断问题）
- `004-overlay-metrics.md` — 覆盖层与终端的像素对齐迭代
- `005-hint-badges.md` — 编号徽章的五轮视觉迭代
- `006-test-harness.md` — 隔离验证实例与 CDP 测量方法
