# @keychord/chords-web

> [!NOTE]
> This document is largely AI-written, so parts of it may not be fully accurate. It will be replaced with a hand-written version when I get the time.

Web Chords scrolls the active Chromium browser tab in four directions. To install it, see
[Installing packages](https://github.com/KeyChord/chords#installing-packages).

## Linux (X11) and Windows

Web Chords uses Chrome DevTools Protocol with Chrome, Chromium, Brave, Edge, Opera,
or Vivaldi. Launch the browser with both of these flags:

```text
--remote-debugging-port=9222 --user-data-dir=<separate-profile-directory>
```

Use a dedicated profile and keep the debugging endpoint on its default loopback
address. Chrome 136 and later require a non-default profile for the debugging
flags. Focus the webpage itself before using a chord. Web Chords only sends scroll
commands to a tab with document focus, so it leaves background tabs alone.

| Chord | Result                  |
| ----- | ----------------------- |
| `/bn` | Scroll up 100 pixels    |
| `/bs` | Scroll down 100 pixels  |
| `/be` | Scroll right 100 pixels |
| `/bw` | Scroll left 100 pixels  |

`/b` comes from the default global symbol and the package's `b` placeholder. Change
it from Settings → Chords → Placeholders. Linux and Windows require Chord 0.3.4 or later.

## macOS

Web Chords has no macOS chords.
