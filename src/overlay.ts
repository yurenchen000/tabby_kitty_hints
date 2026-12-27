import { Terminal as XTermTerminal } from '@xterm/xterm'
import { HintKind, HintResult, HOTKEYS, SELKEYS, generateHints } from './hints'
import OVERLAY_CSS from 'overlay.css'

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
        const charWidth = this.measureCharWidth(fontSize, fontFamily)

        const screen = document.createElement('div')
        screen.className = 'kh-screen'
        screen.style.fontSize = `${fontSize}px`
        screen.style.fontFamily = fontFamily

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
            const lineMatches = (byLine.get(i) ?? []).slice().sort((a, b) => a.col - b.col)
            let cursor = 0
            for (const m of lineMatches) {
                const end = Math.min(m.col + m.text.length, text.length)
                if (m.col > cursor) {
                    lineEl.appendChild(document.createTextNode(text.slice(cursor, m.col)))
                }
                const seg = document.createElement('span')
                seg.className = this.highlighted === m.key ? 'kh-match kh-hl' : 'kh-match'
                seg.textContent = text.slice(m.col, end)
                lineEl.appendChild(seg)
                cursor = end

                const badge = document.createElement('span')
                badge.className = 'kh-badge'
                if (this.highlighted) {
                    badge.classList.add(m.key === this.highlighted ? 'kh-active' : 'kh-faded')
                }
                badge.textContent = m.key
                badge.style.left = `${m.col * charWidth + fontSize / 4}px`
                badge.style.top = '1px'
                lineEl.appendChild(badge)
            }
            lineEl.appendChild(document.createTextNode(text.slice(cursor) || (lineMatches.length ? '' : ' ')))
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

    private measureCharWidth (fontSize: number, fontFamily: string): number {
        const probe = document.createElement('span')
        probe.textContent = '0'.repeat(100)
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-size:${fontSize}px;font-family:${fontFamily};`
        document.body.appendChild(probe)
        const w = probe.getBoundingClientRect().width / 100
        probe.remove()
        return w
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
