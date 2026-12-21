# @keychord/chords-warp

Chord package for the [Warp](https://www.warp.dev/) terminal. For other terminals, see
[`chords-terminal`](../chords-terminal).

> [!NOTE]
> This section is largely AI-written, so parts of it may not be fully accurate. It will be replaced with a hand-written version when I get the time.

## Chords

- [Warp on macOS](./chords/dev/warp/Warp-Stable/macos.toml) (`dev.warp.Warp-Stable`): chords for find (`f`),
  blocks (`b`), commands (`c`), bookmarks (`m`), tabs (`t`), splits and scrolling (`s`), pane
  resizing (`r`), font size and full screen (`z`), panels (`p`), and input (`i`).
- [Warp on Linux](./chords/dev/warp/Warp-Stable/linux.toml) and
  [Warp on Windows](./chords/dev/warp/Warp-Stable/windows.toml) share the same chords for find,
  blocks, commands, bookmarks, tabs, panes, scrolling, font size, Warp Drive, and terminal input.

On every platform, Chord reads [Warp's keybindings file](https://docs.warp.dev/terminal/settings/file-locations)
when you run a chord and falls back to [Warp's defaults](https://docs.warp.dev/getting-started/keyboard-shortcuts)
for actions you haven't remapped. It never changes that file.

Some actions have no default shortcut, and their chords ask you to assign one in Warp's
**Settings → Keyboard Shortcuts**: single-line scrolling (`slu`, `sld`) and mouse reporting (`im`)
everywhere; closing other tabs (`tqo`, `tqr`), splitting up or left (`su`, `sl`) and full screen
(`zf`) on macOS; and the block menu (`bm`) and pane resizing (`ru`, `rd`, `rl`, `rr`) on Linux and
Windows.

## Install

In [Chord](https://github.com/KeyChord/Chord), open Settings → Chords → **Chord Monorepos** →
**Add Monorepo**, enter `KeyChord/chords`, then tick `@keychord/chords-warp` under
**Packages to use**. That loads the version documented here. Settings → Browse also lists this
package, but that adds its standalone repository, which can be older than this readme.

## Development

Run `vp pack` to build the `js/` directory:

```shell
vp pack
```
