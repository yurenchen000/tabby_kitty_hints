# 005 - 编号徽章的五轮视觉迭代

徽章 = 匹配起点处的编号小方块（`.kh-badge`），是 kitty-hints 的核心 affordance。
每一轮都来自真实使用反馈，附根因与修法。

## 迭代 1：完全看不见

**根因**：徽章 `top: calc(Nem + …)` 相对其父元素 `.kh-line` 定位，而 `.kh-line`
只有 `height: 1em; overflow: hidden`（且 em 以徽章自身 0.8em 字号计算），
徽章落到行盒外被裁掉。几何 dump：badge y 81.7–92.9 vs line y 67–81。

**修复**：徽章改为行内子元素、`top` 用小常量（后改为垂直居中，见迭代 5）。

## 迭代 2：候选无高亮

**反馈**：页面里没有"匹配候选高亮"和"序号指示"。

**修复**（commit `f8181a2`）：匹配文本包进 `.kh-match`（常驻绿色高亮），
按住编号键时该候选升级 `.kh-hl`（黄）、其徽章 `kh-active`、其余 `kh-faded`
（`overlay.ts:207,212-214`）。相同字符串共享编号 → 多处同时高亮。

## 迭代 3：不显眼、字太小

**反馈**：徽章 0.8em（11.2px）且绿底，与绿色匹配文本同色系，糊在一起。

**修复**（commit `f0bd476`）：字号升为 `1em`（= 终端字号 14px）；
底色改橙 `#ff8700` 黑字，与绿色候选强对比；`kh-faded` 改灰底灰字
（`overlay.css` `.kh-badge` 段）。

## 迭代 4：与首字符不齐、露半块字符

**反馈**：徽章左缘 = `col*charWidth + fontSize/4`，匹配首字符左半边从徽章左侧露出。

**修复**：去掉 `fontSize/4` 偏移，徽章盒左缘 = 匹配首字符左缘；
实测 `badgeLeft - matchLeft = 0`（ASCII 与 CJK 均验证）。

## 迭代 5：盒内字符偏左

**反馈**：为对齐字形曾设 `padding: 0 3px 0 0`（左 0 右 3），数字在橙盒里偏左。

**修复**（commit `298f622`）：对称 padding `0 2px`（常量 `BADGE_PAD`，
`overlay.ts:5`），同时把徽章**盒**左移 `BADGE_PAD`（`overlay.ts:218-219`），
于是字形左缘仍精确落在匹配首字符上，盒内左右留白对称。

## 垂直定位

徽章高 = 字号（line-height 1），在 cell 内垂直居中：
`top = max(0, round((cellHeight - fontSize) / 2))`（`overlay.ts:220`）。

## 验证

CDP 量 `getBoundingClientRect()`：badge/match 左缘 delta、盒高、computed
font-size/background；截图肉眼复核（见 `006-test-harness.md`）。
