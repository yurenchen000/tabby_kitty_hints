# 003 - 匹配与选择语义

## 匹配类型

`hints.ts:21-31` 的 `PATTERNS`，与 terminator 版同源，overlay 内按 kind 键切换
（`overlay.ts:334-340`），底部提示条显示当前 kind：

- `p` path、`n` file:line、`l` 整行、`h` hex、`d` 数字、`i` IP、`u` URL、`w` 单词

## 选择键

`hints.ts:18-19`：数字+小写字母去掉 kind 热键（`pnhdlwiu`），得
`1234567890abcefgjkmoqrstvxyz`。按下的键经 `overlay.ts:379-382` `selectionKeyFor()`
映射回选择键。

## 编号分配

`hints.ts:53-60`：**自底向上密集排名**——越靠近屏幕底部的匹配编号越小
（手不用离开 home row 太远），rank 相同者共享编号的前提是字符串完全相同
（`hints.ts:56-59` 按 value 去重）。超出选择键数量的匹配直接放弃（`hints.ts:65-67`）。

## 提交语义（hesitate）

- keydown 编号键 → 高亮该候选（`overlay.ts:342-346`）
- 仍按住其它键时松开 → 只移动高亮不提交（`overlay.ts:366-371`）
- 最后一个松开的键即最终选择 → `commit(match.text)`（`overlay.ts:372-376`）
  → `tab.sendInput()` 打入终端
- ESC → `commit(null)` 取消

## 问题：中文路径提前断开

**现象**：`p` 类型下 `./xhg2_cmcc/AGENT.md` 正常，
`./xhg2_cmcc/916_处理敏感文件.md` 只匹配到 `./xhg2_cmcc/916_`。

**根因**：原正则字符类是 ASCII 的 `\w`，中文字符不在其中，匹配在中文字符处终止。

**修复**（commit `aeb2b1c`，`hints.ts:22-24`）：`p`/`n` 改用 unicode 属性类 +
`u` flag：`[\p{L}\p{N}/._-]+`。验证：整条中文路径成为单个候选。

## 宽字符列号

匹配的 `col` 是 UTF-16 code unit 偏移，但 xterm 里 CJK 占 2 个 cell。
徽章/分段定位必须用视觉列：`overlay.ts:44-55` `visualCol()` 按
`overlay.ts:29-42` `isWide()` 累加 1/2 cell。详见 `004-overlay-metrics.md`。
