# 002 - 快捷键触发与键盘接管

## 注册与默认绑定

- `src/hotkeys.ts:6-12` — `HotkeyProvider.provide()` 声明 id `toggle-hints`，
  使其出现在设置页热键列表、可被用户改绑
- `src/config.ts:4-8` — `ConfigProvider.defaults` 给默认笔画 `Ctrl-Shift-P`
  （Tabby 笔画格式：`Ctrl-Shift-P`）

## 触发路径

`decorator.ts:18-22` 订阅 `HotkeysService.hotkey$`，收到 `toggle-hints` 调
`toggle()`（`decorator.ts:38`）：已开则关，否则解析 pane 并 `new HintsOverlay(tab).show()`。

## 问题：Ctrl-Shift-P 无反应

**现象**：插件已加载、热键已匹配（日志 `Matched hotkey toggle-hints`），但 overlay 不出现。

**根因**：`AppService.activeTab` 即使只有一个终端也是 `SplitTabComponent`
（分裂容器），不是 `BaseTerminalTabComponent`，`instanceof` 检查直接 return。

**修复**（`decorator.ts:46-49`）：

```ts
if (tab instanceof SplitTabComponent) {
    tab = tab.getFocusedTab() ?? tab.getAllTabs().find(t => t instanceof BaseTerminalTabComponent) ?? null
}
```

先取聚焦 pane，退而取容器内第一个终端 pane。

## 键盘接管

overlay 打开期间必须独占键盘，否则按键会同时触发 Tabby 热键和 xterm 输入。
做法（`overlay.ts:95-98`）：在 `document` 上以 **capture 阶段** 挂 keydown/keyup，
回调里 `preventDefault() + stopPropagation()`（`overlay.ts:320-321,350-351`）。
capture 先于 Tabby HotkeysService（document 冒泡阶段）和 xterm 的 textarea 监听。

## 行为副作用（有意为之）

- overlay 打开时**所有**键都被吞掉，包括 `Ctrl-Shift-P` 本身；
  关闭只能 ESC（取消）或松开编号键（提交）
- 因此自动化脚本连续运行时，若上一个脚本没发 ESC，overlay 会保持打开并吞掉
  后续热键——脚本开头应先发一次 ESC（见 `006-test-harness.md`）
- `close()`（`overlay.ts:101-110`）移除监听、删 DOM、`xterm.focus()` 归还焦点
