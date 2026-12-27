# 004 - 覆盖层与终端的像素对齐

目标：唤起 overlay 时观感与终端原文一致（不突兀），徽章精确压在匹配起点上。
覆盖层结构：`.kitty-hints-overlay`（absolute inset 0，挂在
`tab.content.nativeElement` 上）→ `.kh-screen`（逐行 `.kh-line`）+ `.kh-tips`
（absolute 贴底，不占行高，保证行数与终端一致）。

测量入口：Tabby 用 **canvas renderer**，DOM 里没有 `.xterm-rows` 可量；
xterm 实例的内部尺寸在 `(xterm as any)._renderService.dimensions.css.cell`
（`overlay.ts:269-291`），含宽高两个值，是所有对齐计算的基准。

## 迭代 1：行高

硬编码 `line-height: 1em`（14px），但 xterm 行高是 17px，覆盖层明显比终端"挤"。
改读 `dimensions.css.cell.height`，逐行设 `height/line-height`
（`overlay.ts:145,155,169-170`），fallback 为 DOM 行高或 `fontSize*1.2*lineHeight`。

## 迭代 2：字符比终端宽

**测量**：cellWidth = 7px（108 cols × 7 = 756px = `.xterm-screen` 宽），
而 Consolas 14px 的自然 advance = 7.697px。xterm 把测得字宽**向下取整**进 cell 网格，
overlay 走自然流式排布就宽约 10%。

**修复**：`letter-spacing = cellWidth - naturalWidth` 把自然 advance 压回网格
（`overlay.ts:146-149`）。实测 overlay advance 7.0005px vs cell 7px。

## 迭代 3：中文比终端窄

全局 letter-spacing（-0.697px）按 code point 生效，CJK 字符自然 advance 本已是
14px（2 cell），被压成 13.3px。

**修复**（commit `a2a6d7b`）：每个 run 再切成 narrow/wide 段，分段设
`lsNarrow = cellWidth - narrowWidth`、`lsWide = 2*cellWidth - wideWidth`
（`overlay.ts:148-149,178-184`）；两种字宽各用一个探针测量
（`overlay.ts:142-143,259-267`，样本 `'0'` 与 `'中'`）。
实测 narrow 7.000/char、wide 14.000/char。

## 防漂移：绝对定位分段

每段 `position:absolute; left = visualCol * cellWidth`（`overlay.ts:182`），
段起点永远落在网格上；即使某段自然宽度与名义宽度有微小出入也不会累积到后续段。
视觉列用 `visualCol()`（`overlay.ts:44-55`）处理 CJK 双 cell。

## 背景色与原点偏移

- xterm `theme.background` 是透明的（`#00000000`），真实背景在 Tabby 的 CSS 里；
  `overlay.ts:293-303` 从 xterm 元素向上找第一个非透明 `backgroundColor` 用作
  overlay 背景，避免色差
- `overlay.ts:305-317` 用 `.xterm-screen` 相对 host 的偏移设 screen 的 padding，
  保证第 1 行压在终端第 1 行上

## 验证方式

CDP 读 `dimensions` + `getBoundingClientRect()` 对比（见 `006-test-harness.md`）；
关键数字：行高 17px、narrow 7px、wide 14px、badge 与 match 左缘 delta 0。
