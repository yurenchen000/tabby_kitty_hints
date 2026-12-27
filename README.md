# Tabby Kitty Hints Plugin

A [Tabby](https://github.com/Eugeny/tabby) plugin implementing
[Kitty Hints](https://sw.kovidgoyal.net/kitty/kittens/hints/)-like text picking,
ported from [terminator-hints-plugin](https://github.com/yurenchen000/terminator-hints-plugin).

Avoid the inefficient mouse select → copy → paste workflow: press a hotkey,
press a kind key, press a selection key, and the matched text is typed into
the terminal for you.

## Usage

Press `Ctrl+Shift+P` (default, configurable in Tabby Settings → Hotkeys as
"Toggle kitty-style hints") over a terminal tab, then press a kind key:

- `p`: match path (default)
- `n`: match file:line
- `l`: match whole line
- `h`: match hex
- `d`: match dec
- `i`: match ip[:port]
- `u`: match url
- `w`: match word

Matches are labeled with selection keys. Press a selection key to highlight
that match, release all keys to type it into the terminal.

- `ESC`: give up
- Hesitate choice: hold a key to highlight, press another key to change the
  choice (the last key released is the final choice)
- Identical matches share the same selection key
- Matches nearest the bottom of the screen get the smallest keys

Only the currently visible screen content is scanned.

## Build

```sh
npm install
npm run build     # outputs dist/index.js
```

## Install

The plugin directory name must start with `tabby-`:

1. Build (see above).
2. Copy this whole directory (or just `package.json` + `dist/`) into Tabby's
   plugin directory as `tabby-kitty-hints`:
   - Windows: `%APPDATA%\tabby\plugins\tabby-kitty-hints`
   - Linux: `~/.config/tabby/plugins/tabby-kitty-hints`
   - macOS: `~/Library/Application Support/tabby/plugins/tabby-kitty-hints`
3. Restart Tabby.

Alternatively, set `TABBY_PLUGINS` env var to a directory containing the
plugin folder.

## Notes

- Behavior is not exactly the same as kitty hints (same spirit as the
  terminator version).
- Requires the xterm frontend (Tabby's default).
- Verified end-to-end on Tabby 1.0.215 (portable, Windows): hotkey opens the
  overlay, kind switching, highlight, hesitate choice and typing the picked
  text into the shell all work, including inside split panes.

## Design docs

Implementation notes, problems hit and iteration history, one topic per file:

- [docs/000-overview.md](docs/000-overview.md) — feature overview and code map
- [docs/001-plugin-packaging.md](docs/001-plugin-packaging.md) — plugin packaging, discovery and build pitfalls
- [docs/002-hotkey-and-takeover.md](docs/002-hotkey-and-takeover.md) — hotkey trigger and keyboard takeover
- [docs/003-hint-matching.md](docs/003-hint-matching.md) — matching and selection semantics (incl. CJK truncation)
- [docs/004-overlay-metrics.md](docs/004-overlay-metrics.md) — pixel-aligning the overlay with the terminal
- [docs/005-hint-badges.md](docs/005-hint-badges.md) — badge visual iterations
- [docs/006-test-harness.md](docs/006-test-harness.md) — isolated test instance and CDP measurement

## License

GPLv2 (same as the original terminator plugin)
