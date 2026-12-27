# 006 - 隔离验证实例与 CDP 测量方法

插件效果全是"像素级"断言（行高、字宽、徽章对齐），靠肉眼看截图不够，
需要可重复的自动化测量；同时**绝不能动用户正在运行的 Tabby**。

## 隔离实例

- 便携版 Tabby 1.0.215：`D:/down_2024/tabby-1.0.215-portable-x64/Tabby.exe`
- 独立 profile + 调试端口：
  `--user-data-dir="D:\_dat\tools\tabby-test" --remote-debugging-port=9223`
- 插件装入测试 profile：拷 `dist/` 到
  `D:/_dat/tools/tabby-test/plugins/node_modules/tabby-kitty-hints/dist/`
- 杀进程只杀 CommandLine 含 `tabby-test` 的 Tabby.exe（PowerShell
  `Get-CimInstance Win32_Process` 过滤），用户实例按 CommandLine 判定为 REAL 不碰
- 重启后才加载新 dist（插件启动时加载，无热更新）

## CDP 驱动

脚本在 `D:/_dat/tools/`（`verify-badges.js`、`verify2/3/4.js`、`measure2.js`、
`cdp-shot.js` 等），Node 便携版 v20.18.1 + `ws`：

- `Runtime.evaluate` 读 DOM/几何/computed style
- `Input.dispatchKeyEvent` 发**可信**按键：合成 `KeyboardEvent` 不走 Tabby
  HotkeysService，触发不了热键；可信事件才能复现真实链路
- `Input.insertText` 往 shell 打字造候选；`Page.captureScreenshot` 出图肉眼复核

## 测量技巧

- cell 尺寸：`(xterm as any)._renderService.dimensions.css.cell`（canvas renderer
  下 DOM 无 `.xterm-rows` 可量）；临时在 `show()` 里挂 `window.__kh_xterm`
  供脚本读取，量完即删
- 字符 advance：对 overlay 内一行用 `Range` 量已知子串宽度 / 字符数；
  与 cellWidth 对比（7.0005 vs 7、wide 14.000）
- 对齐：badge 与 match span 的 `getBoundingClientRect().left` 差值

## 踩过的坑

- **旧 bundle**：重建后忘拷 dist 或忘重启，量到的是旧代码——先拷再重启再验
- **残留 overlay**：上一个脚本没发 ESC，overlay 保持打开并吞掉后续所有键
  （含热键），下一个脚本量到空结果；脚本开头先发一次 ESC
- **profile 会恢复布局**：测试中误触的热键（如 split）被 tabby-test profile 记住，
  下次启动是分裂布局；overlay 只盖自己那个 pane 属正常行为，别误判为 bug
- **Tabby 自身噪声**：1.0.215 启动期有 `TypeError … reading 'clear'`
  （tabby-terminal 内部），与插件无关，别追着修
- **ASI 陷阱**：表达式文件里上一行无分号、下一行以 `[` 开头会 SyntaxError，
  行首补 `;`

## 网络

npm 用 `registry.npmmirror.com` 直连；不行再 `all_proxy=socks5h://localhost:9909`
（curl 需写 `socks5://`）；GitHub 可走 ssh 克隆。
