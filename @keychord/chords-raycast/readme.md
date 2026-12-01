# @keychord/chords-raycast

> [!NOTE]
> This document is largely AI-written, so parts of it may not be fully accurate. It will be replaced with a hand-written version when I get the time.

Chords for [Raycast](https://www.raycast.com/), which must be installed. To install this
package, in [Chord](https://github.com/KeyChord/Chord) open Settings → Chords →
**Chord Monorepos** → **Add Monorepo**, enter `KeyChord/chords`, then tick
`@keychord/chords-raycast` under **Packages to use**.

On macOS, use `/<query>` to activate Raycast's first result. For example, `/calculator`
searches for `calculator` and opens its first match. Complete the chord using
Chord's usual completion key. `/` alone opens Raycast.

This launcher is a fallback chord: the other `/` chords, `/f` for Finder and `/,` for
System Settings, still run instead. Because installed packages override Chord's
built-in ones, it also takes over `/<query>` from the built-in Spotlight launcher.

While Raycast is focused, these chords press its keyboard shortcuts:

| Chord       | Result                                              |
| ----------- | --------------------------------------------------- |
| `nn` / `ns` | Navigate north / south (Up / Down)                  |
| `nw` / `ne` | Navigate west / east (Left / Right)                 |
| `p[` / `p]` | Previous / next page (Option-Up / Option-Down)      |
| `s[` / `s]` | Previous / next section (Command-Up / Command-Down) |

## Windows

Install [Raycast for Windows](https://www.raycast.com/windows) and use Chord 0.3.4
or newer. `/` opens Raycast using its registered URL protocol. The same
navigation chords are available when Raycast is focused. Page navigation
uses Alt-Up and Alt-Down, and section navigation uses Ctrl-Up and Ctrl-Down.
[Raycast keyboard shortcuts](https://manual.raycast.com/keyboard-shortcuts)

Use a command deeplink from Raycast's **Copy Deeplink** action to open a specific
command. You can also use a deeplink as the argument to the `raycast` handler in
a local copy of the package's Windows Chords file. For example, replace the URL
below with the one Raycast copied for your command.

```toml
[chords]
'<>clips' = { name = 'Clipboard History', '@input:raycast' = [
  'raycast://extensions/raycast/clipboard-history/clipboard-history',
] }
```

Raycast handles any confirmation prompt. The automatic first-result activation
described below uses macOS Accessibility. For arbitrary queries on Windows, open
Raycast with `/` and choose the result in Root Search.
[Raycast command deeplinks](https://developers.raycast.com/information/lifecycle/deeplinks)

Raycast is available for macOS and Windows. This package depends on Raycast's
installed desktop app. [Raycast platform availability](https://www.raycast.com/faq)

## Direct command launches

Raycast's supported external launch interface is a command deeplink:
`raycast://extensions/<owner>/<extension>/<command>`. Its extension SDK also
provides `launchCommand`, but neither interface resolves an arbitrary Root Search
query to its ranked first match. The Raycast CLI builds and develops extensions;
it is not a Root Search launcher. The installed app has no AppleScript dictionary.

An explicit command deeplink is opened directly. You can also configure exact
query-to-deeplink mappings as the handler's second argument:

```toml
[on.raycast]
file = "raycast.js"
args = [5000, { clips = "raycast://extensions/raycast/clipboard-history/clipboard-history" }]
```

`/clips` then uses Raycast's URL handler without opening Root Search or loading
our Accessibility addon. Copy a command's canonical URL using Raycast's Copy
Deeplink action. Arguments, context, fallback text and launch type in the URL are
preserved. Raycast may show its own launch-confirmation prompt. URL delivery
confirms dispatch, not completion of the target command; failures never trigger
an automatic UI retry that could execute a command twice.

References: [Deeplinks](https://developers.raycast.com/information/lifecycle/deeplinks),
[launchCommand](https://developers.raycast.com/api-reference/command), and
[CLI](https://developers.raycast.com/information/developer-tools/cli).

## Arbitrary queries

When there is no explicit direct route, the handler uses macOS Accessibility. It waits
on Raycast's own accessibility notifications, never on a timer, and reads only the
focused element after each one:

1. Open Raycast through LaunchServices. Return from an open command view through its
   Back control, and wait for Raycast's main search input to own focus.
2. Reset a previously identical query's selection, then assign the full query
   through `AXValue` in a single edit.
3. Wait for Raycast to report that the field holds the query. The setter returns
   before the edit is applied, so a key sent earlier could overtake the text.
4. Send Return to Raycast's process only. Raycast holds a Return that arrives during
   a search until that search's results are in, then opens the first of them; this is
   what makes typing a query and pressing Return quickly work by hand.
5. Confirm that Raycast steps aside, closes its window or navigates to the command's
   view.

This leaves the clipboard intact and sends no Select All or text keystrokes; Return
cannot reach another app. There is no delay after typing and no wait for results in
Chord. Raycast drops a Return when its search takes longer than 300 ms; nothing is
opened then, the Promise rejects, and Return is never sent twice. If activation cannot
be confirmed, the Promise rejects instead of silently reporting success.

Chord needs Accessibility access for this fallback. The main-input check currently
recognizes the English `Search for apps and commands…` and `Search for apps or
commands…` labels, so an incompatible Raycast UI fails with a focus error. The timeout
covers opening, the text being applied and activation confirmation; it defaults to
five seconds and is the handler's first argument. Duplicate concurrent queries share an
action and different queries run in order.

Build JavaScript and the Swift addon with `vp pack`. Run unit tests with `vp run test`
(`bun test --isolate`) in this directory. Run the production search flow against a
controlled WebKit fixture with `vp run test:macos -- @keychord/chords-raycast` from the
monorepo root; the fixture delivers results after the text and holds Return for them, as
Raycast does, and verifies exact Unicode queries, that each activation opened the results
for its own query, and one activation per query.
