import { Terminal as XTermTerminal } from '@xterm/xterm'
import { HintKind, HintResult, HOTKEYS, SELKEYS, generateHints } from './hints'
import OVERLAY_CSS from 'overlay.css'

const BADGE_PAD = 2

const KIND_LABELS: [HintKind, string][] = [
    ['h', 'ex'],
    ['d', 'ec'],
    ['w', 'ord'],
    ['l', 'ine'],
    ['n', 'um'],
    ['i', 'p'],
    ['u', 'rl'],
    ['p', 'ath'],
]

interface TabLike {
    frontend?: any
    sendInput (data: string): void
}

function getHostElement (tab: TabLike): HTMLElement | null {
    return (tab as any).content?.nativeElement ?? null
}

// xterm renders full-width (CJK) code points as two cells, so a match's visual
// column is the sum of cell widths before it, not its character offset
function isWide (cp: number): boolean {
    return (cp >= 0x1100 && cp <= 0x115F) ||
        (cp >= 0x2E80 && cp <= 0xA4CF) ||
        (cp >= 0xA960 && cp <= 0xA97F) ||
        (cp >= 0xAC00 && cp <= 0xD7A3) ||
        (cp >= 0xF900 && cp <= 0xFAFF) ||
        (cp >= 0xFE10 && cp <= 0xFE19) ||
        (cp >= 0xFE30 && cp <= 0xFE6F) ||
        (cp >= 0xFF00 && cp <= 0xFF60) ||
        (cp >= 0xFFE0 && cp <= 0xFFE6) ||
        (cp >= 0x1F300 && cp <= 0x1F64F) ||
        (cp >= 0x1F900 && cp <= 0x1F9FF) ||
        (cp >= 0x20000 && cp <= 0x3FFFD)
}

function visualCol (text: string, col: number): number {
    let units = 0
    let cells = 0
    for (const ch of text) {
        if (units >= col) {
            break
        }
        units += ch.length
        cells += isWide(ch.codePointAt(0)!) ? 2 : 1
    }
    return cells
}

export class HintsOverlay {
    private host: HTMLElement | null = null
    private overlay: HTMLElement | null = null
    private keydownHandler: ((e: KeyboardEvent) => void) | null = null
    private keyupHandler: ((e: KeyboardEvent) => void) | null = null

    private xterm: XTermTerminal
    private result: HintResult = { lines: [], matches: [] }
    private kind: HintKind = 'p'
    private highlighted: string | null = null
    private pressed = new Set<string>()

    constructor (private tab: TabLike) {
        this.xterm = tab.frontend.xterm
    }

    show (): void {
        if (this.overlay) {
            return
        }
        this.host = getHostElement(this.tab)
        if (!this.host) {
            return
        }
        this.kind = 'p'
        this.highlighted = null
        this.pressed.clear()
        this.result = generateHints(this.readVisibleLines(), this.kind)

        this.overlay = document.createElement('div')
        this.overlay.className = 'kitty-hints-overlay'
        this.overlay.style.background = this.terminalBackground()
        this.injectStyles()
        this.host.appendChild(this.overlay)
        this.render()

        // capture-phase document listeners fire before both Tabby's hotkey
        // service and xterm's own handlers, so we own the keyboard while open
        this.keydownHandler = e => this.onKeyDown(e)
        this.keyupHandler = e => this.onKeyUp(e)
        document.addEventListener('keydown', this.keydownHandler, true)
        document.addEventListener('keyup', this.keyupHandler, true)
    }

    close (): void {
        document.removeEventListener('keydown', this.keydownHandler!, true)
        document.removeEventListener('keyup', this.keyupHandler!, true)
        this.keydownHandler = null
        this.keyupHandler = null
        this.overlay?.remove()
        this.overlay = null
        this.host = null
        this.xterm.focus()
    }

    get isOpen (): boolean {
        return !!this.overlay
    }

    private commit (sel: string | null): void {
        this.close()
        if (sel) {
            this.tab.sendInput(sel)
        }
    }

    private readVisibleLines (): string[] {
        const buffer = this.xterm.buffer.active
        const start = buffer.viewportY
        const count = Math.min(this.xterm.rows, buffer.length - start)
        const lines: string[] = []
        for (let i = 0; i < count; i++) {
            lines.push(buffer.getLine(start + i)?.translateToString(true) ?? '')
        }
        return lines
    }

    private render (): void {
        if (!this.overlay) {
            return
        }
        this.overlay.textContent = ''

        const fontSize = this.xterm.options.fontSize ?? 14
        const fontFamily = this.xterm.options.fontFamily ?? 'monospace'
        const narrowWidth = this.measureCharWidth('0', fontSize, fontFamily)
        const wideWidth = this.measureCharWidth('中', fontSize, fontFamily)
        const charWidth = this.measureCellWidth(fontSize, fontFamily, narrowWidth)
        const cellHeight = this.measureCellHeight(fontSize)
        // xterm floors its measured char width into the cell grid, so natural glyph
        // advance drifts; absorb the difference per width class via letter-spacing
        const lsNarrow = charWidth - narrowWidth
        const lsWide = 2 * charWidth - wideWidth

        const screen = document.createElement('div')
        screen.className = 'kh-screen'
        screen.style.fontSize = `${fontSize}px`
        screen.style.fontFamily = fontFamily
        screen.style.lineHeight = `${cellHeight}px`
        this.alignToTerminal(screen)

        const byLine = new Map<number, typeof this.result.matches>()
        for (const m of this.result.matches) {
            if (!byLine.has(m.line)) {
                byLine.set(m.line, [])
            }
            byLine.get(m.line)!.push(m)
        }

        this.result.lines.forEach((text, i) => {
            const lineEl = document.createElement('div')
            lineEl.className = 'kh-line'
            lineEl.style.height = `${cellHeight}px`
            lineEl.style.lineHeight = `${cellHeight}px`
            const lineMatches = (byLine.get(i) ?? []).slice().sort((a, b) => a.col - b.col)
            // runs are absolutely positioned at their cell-grid x and split into
            // narrow/wide segments, each letter-spaced onto its exact cell span
            const put = (s: string, start: number, cls: string) => {
                if (!s) {
                    return
                }
                const emit = (seg: string, col: number, wide: boolean) => {
                    const span = document.createElement('span')
                    span.className = cls
                    span.textContent = seg
                    span.style.left = `${visualCol(text, col) * charWidth}px`
                    span.style.letterSpacing = `${wide ? lsWide : lsNarrow}px`
                    lineEl.appendChild(span)
                }
                let unit = 0
                let col = start
                let pending = 0
                let segWide = isWide(s.codePointAt(0)!)
                for (const ch of s) {
                    const w = isWide(ch.codePointAt(0)!)
                    if (w !== segWide) {
                        emit(s.slice(unit, unit + pending), col, segWide)
                        unit += pending
                        col += pending
                        pending = 0
                        segWide = w
                    }
                    pending += ch.length
                }
                emit(s.slice(unit), col, segWide)
            }
            let cursor = 0
            for (const m of lineMatches) {
                const end = Math.min(m.col + m.text.length, text.length)
                put(text.slice(cursor, m.col), cursor, 'kh-run')
                put(text.slice(m.col, end), m.col, this.highlighted === m.key ? 'kh-match kh-hl' : 'kh-match')
                cursor = end

                const badge = document.createElement('span')
                badge.className = 'kh-badge'
                if (this.highlighted) {
                    badge.classList.add(m.key === this.highlighted ? 'kh-active' : 'kh-faded')
                }
                badge.textContent = m.key
                // symmetric padding, box shifted left by it so the glyph itself
                // stays left-aligned with the match's first character
                badge.style.padding = `0 ${BADGE_PAD}px`
                badge.style.left = `${visualCol(text, m.col) * charWidth - BADGE_PAD}px`
                badge.style.top = `${Math.max(0, Math.round((cellHeight - fontSize) / 2))}px`
                lineEl.appendChild(badge)
            }
            put(text.slice(cursor), cursor, 'kh-run')
            screen.appendChild(lineEl)
        })
        this.overlay.appendChild(screen)

        const tips = document.createElement('div')
        tips.className = 'kh-tips'
        for (const [kind, label] of KIND_LABELS) {
            const item = document.createElement('span')
            item.className = 'kh-tip'
            if (kind === this.kind) {
                item.classList.add('kh-tip-active')
            }
            const k = document.createElement('b')
            k.textContent = kind
            item.appendChild(k)
            item.appendChild(document.createTextNode(label))
            tips.appendChild(item)
        }
        const esc = document.createElement('span')
        esc.className = 'kh-tip'
        esc.textContent = 'ESC cancel'
        tips.appendChild(esc)
        this.overlay.appendChild(tips)
    }

    private injectStyles (): void {
        if (document.getElementById('kitty-hints-overlay-style')) {
            return
        }
        const style = document.createElement('style')
        style.id = 'kitty-hints-overlay-style'
        style.textContent = OVERLAY_CSS
        document.head.appendChild(style)
    }

    private measureCharWidth (sample: string, fontSize: number, fontFamily: string): number {
        const probe = document.createElement('span')
        probe.textContent = sample.repeat(100)
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-size:${fontSize}px;font-family:${fontFamily};`
        document.body.appendChild(probe)
        const w = probe.getBoundingClientRect().width / 100
        probe.remove()
        return w
    }

    private measureCellWidth (fontSize: number, fontFamily: string, naturalWidth: number): number {
        const x = this.xterm as any
        const w = (x._renderService?.dimensions ?? x._core?._renderService?.dimensions)?.css?.cell?.width
        if (w > 0) {
            return w
        }
        return naturalWidth + (this.xterm.options.letterSpacing ?? 0)
    }

    private measureCellHeight (fontSize: number): number {
        const x = this.xterm as any
        const dims = x._renderService?.dimensions ?? x._core?._renderService?.dimensions
        const h = dims?.css?.cell?.height
        if (h > 0) {
            return h
        }
        const row = this.xterm.element?.querySelector('.xterm-rows > div') as HTMLElement | null
        const rh = row?.getBoundingClientRect().height
        if (rh && rh > 0) {
            return rh
        }
        return Math.round(fontSize * 1.2 * (this.xterm.options.lineHeight ?? 1))
    }

    private terminalBackground (): string {
        let el: HTMLElement | null = this.xterm.element
        while (el) {
            const bg = getComputedStyle(el).backgroundColor
            if (bg && bg !== 'transparent' && !/, 0\)$/.test(bg)) {
                return bg
            }
            el = el.parentElement
        }
        return '#1a1a1a'
    }

    private alignToTerminal (screen: HTMLElement): void {
        if (!this.host) {
            return
        }
        const rows = this.xterm.element?.querySelector('.xterm-screen') as HTMLElement | null
        if (!rows) {
            return
        }
        const hostRect = this.host.getBoundingClientRect()
        const rowsRect = rows.getBoundingClientRect()
        screen.style.paddingTop = `${Math.round(rowsRect.top - hostRect.top)}px`
        screen.style.paddingLeft = `${Math.round(rowsRect.left - hostRect.left)}px`
    }

    private onKeyDown (e: KeyboardEvent): void {
        e.preventDefault()
        e.stopPropagation()
        const key = e.key

        if (key === 'Escape') {
            this.commit(null)
            return
        }
        if (key.length !== 1) {
            return
        }
        const k = key.toLowerCase()
        this.pressed.add(k)

        if (HOTKEYS.includes(k)) {
            this.kind = k as HintKind
            this.highlighted = null
            this.result = generateHints(this.readVisibleLines(), this.kind)
            this.render()
            return
        }

        const selKey = this.selectionKeyFor(key)
        if (selKey && this.result.matches.some(m => m.key === selKey)) {
            this.highlighted = selKey
            this.render()
        }
    }

    private onKeyUp (e: KeyboardEvent): void {
        e.preventDefault()
        e.stopPropagation()
        const key = e.key
        if (key.length !== 1) {
            if (key !== 'Shift') {
                this.pressed.delete(key.toLowerCase())
            }
            return
        }
        const k = key.toLowerCase()
        this.pressed.delete(k)

        const selKey = this.selectionKeyFor(key)
        if (!selKey) {
            return
        }
        if (this.pressed.size > 0) {
            // hesitate choice: other keys still held, just move the highlight
            this.highlighted = selKey
            this.render()
            return
        }
        // last key released is the final choice
        const match = this.result.matches.find(m => m.key === selKey)
        if (match) {
            this.commit(match.text)
        }
    }

    private selectionKeyFor (key: string): string | null {
        const k = key.toLowerCase()
        return SELKEYS.includes(k) ? k : null
    }
}
