export type HintKind = 'p' | 'n' | 'l' | 'h' | 'd' | 'i' | 'u' | 'w'

export interface HintMatch {
    text: string
    key: string
    line: number
    col: number
}

export interface HintResult {
    lines: string[]
    matches: HintMatch[]
}

export const HOTKEYS = 'pnhdlwiu'

// same selection key set as the terminator version: digits+letters minus the kind hotkeys
const SELKEYS_BASE = '1234567890abcdefghijklmnopqrstuvwxyz'
export const SELKEYS = SELKEYS_BASE.split('').filter(c => !HOTKEYS.includes(c)).join('')

const PATTERNS: Record<HintKind, RegExp> = {
    // \p{L}\p{N} so CJK (and other non-latin) path components don't truncate the match
    p: /(~?[\p{L}\p{N}/._-]+\/[\p{L}\p{N}/._-]+)/gu,
    n: /([\p{L}\p{N}/._-]+?:\d+)/gu,
    l: /^[ \f\t]*(.*\S.*)[ \f\t]*$/gm,
    w: /([\w.-]{4,})/g,
    h: /\b([0-9a-fA-F]{6,})\b/g,
    d: /(\d{3,})/g,
    i: /(\d+(?:\.\d+){3}(?::\d+)?)/g,
    // url pattern from https://stackoverflow.com/a/72358332/4896468
    u: /([A-Za-z0-9]+:\/\/[A-Za-z0-9%\-_]+(?:\/[A-Za-z0-9%\-_])*(?:#|\\?)[A-Za-z0-9%\-_&=]*)/g,
}

export function generateHints (lines: string[], kind: HintKind): HintResult {
    const pattern = PATTERNS[kind]
    if (!pattern) {
        return { lines, matches: [] }
    }
    const text = lines.join('\n')

    const found: { value: string, abs: number }[] = []
    let m: RegExpExecArray | null
    // eslint-disable-next-line no-cond-assign
    while ((m = pattern.exec(text)) !== null) {
        const value = m[1] ?? m[0]
        if (value) {
            found.push({ value, abs: m.index + m[0].indexOf(value) })
        }
        if (m.index === pattern.lastIndex) {
            pattern.lastIndex++ // zero-length match guard
        }
    }

    // DENSE RANK from the bottom: matches closer to the last line get smaller keys,
    // identical strings share one key (same as the terminator version)
    const rank = new Map<string, number>()
    for (let i = found.length - 1; i >= 0; i--) {
        if (!rank.has(found[i].value)) {
            rank.set(found[i].value, rank.size)
        }
    }

    const matches: HintMatch[] = []
    for (const f of found) {
        const r = rank.get(f.value)!
        if (r >= SELKEYS.length) {
            continue // keys depleted, give up on this match
        }
        const pos = absoluteToLineCol(text, f.abs)
        matches.push({ text: f.value, key: SELKEYS[r], line: pos.line, col: pos.col })
    }

    return { lines, matches }
}

function absoluteToLineCol (text: string, abs: number): { line: number, col: number } {
    let line = 0
    let lineStart = 0
    for (let i = 0; i < abs && i < text.length; i++) {
        if (text[i] === '\n') {
            line++
            lineStart = i + 1
        }
    }
    return { line, col: abs - lineStart }
}
