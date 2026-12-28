# Chord's (conventional) chords

## Global Conventions

`'` Reserved for entering "insert mode"\
`\` Reserved for escape characters\
`0` Reserved for Chord\
`` ` `` Conventionally used for for "config" (e.g. ``3`d2,i1`/w]`` waits 200 ms, then runs `/w]` (next window) three times, 100 ms apart)
`/` Recommended for launcher apps\
`;` Default prefix for all other global actions (can be overriden)

All other non-alphanumeric keys are free to be assigned to any global chords.

> Define global chords and their hints in the package's root `chords/macos.toml`
> (for example, `@keychord/chords-betterdisplay/chords/macos.toml`), with any
> handlers they use. Keep application-specific alphanumeric chords in nested
> application/bundle-ID folders. Package builds reject global chords outside the
> root file.

### Package prefixes

Packages that declare a prefix letter use **Default Global Prefix for Placeholders** under Settings → Chords. To change one package's prefix, open its **Placeholders** section.

| Default prefix | Package or actions                                                      |
| -------------- | ----------------------------------------------------------------------- |
| `/`            | Finder (`/f`), System Settings (`/,`), and launcher search (`/<query>`) |
| `;a`           | AeroSpace                                                               |
| `;b`           | Menu bar, tray, Window menu, and system actions                         |
| `;c`           | Click and mouse movement                                                |
| `;d`           | Dock                                                                    |
| `;k`           | Modifier keys                                                           |
| `;m`           | Monitors and BetterDisplay                                              |
| `;n`           | Navigation                                                              |
| `;r`           | Rift                                                                    |
| `;s`           | Spaces                                                                  |
| `;w`           | Native window commands                                                  |

To change a chord's suffix or action, link a local copy of the package using
**Link Local Folder** on its repo, then edit the chord there.

## Local Conventions

`l` Left\
`r` Right\
`u` Up\
`d` Down

`n` North / New\
`e` East / End\
`s` South / Start\
`w` West

> We typically assign the cardinal directions to distinguish between actions with a "move" equivalent. For example, "move pane left" would typically be assigned `pl` (pane left) while "focus pane left" would be assigned `pw` (pane west).

`t` Top\
`m` Middle\
`c` Center\
`b` Bottom

`f` Front / Forward\
`k` Back / Backward\
`a` First\
`z` Last

`g` Go to\
`q` Quit\
`p` Play\
`h` Halt (i.e. pause)\
`i` In / Inner / Inside\
`o` Out / Outer / Outside

`v` Vary (i.e. toggle, on/off)\
`x` No\
`y` Yes\
`j` Jump (i.e. focus)

`[` Previous\
`]` Next\
`-` Decrease\
`=` Increase\
`,` Settings\
`.` Left Click\
`.,` Right Click\
`..` Double Click\
`.;` Middle Click (Rare)\
`/` Search

> [!NOTE]
> This section is largely AI-written, so parts of it may not be fully accurate. It will be replaced with a hand-written version when I get the time.

Always single-quote binding keys in TOML `[chords]` tables, even when quotes are
optional (for example, `'fr' = { name = 'Find and Replace' }`). `vp fmt` preserves
these quotes.

In TOML chord keys, only parenthesized sections use regex syntax; all surrounding keys are literal. Write `hs.(\d+)` to match `hs.12` and pass `12` as `$1`. Dots outside parentheses need no backslash; dots inside a regex section still use `\.` when they must match literally. Chord patterns match the complete entered sequence automatically.

## Installing packages

In Chord, open **Settings → Chords**, choose **Browse Chords**, and install the package from
its page. Chord then keeps it up to date.

To use this repository's current version of the packages instead, or one that isn't listed
there, link a checkout into Chord's packages folder and restart Chord:

```sh
git clone https://github.com/KeyChord/chords
ln -s "$PWD/chords" ~/.chord/packages/chords
```

Its packages then appear in **Settings → Chords**, waiting for your approval. The [built-in macOS package list](./@keychord/chords-com.apple)
links each app to its package.

## Linux and Windows

Use Chord 0.3.4 or later. Chord selects the current platform's TOML files at runtime. Linux bindings run in X11 sessions. Desktop shortcuts follow the defaults of the named window manager or application.

| Package                                                           | Linux                                                    | Windows                                                          |
| ----------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| Chord Controls, Click, Modifiers, Navigation                      | Built-in controls, pointer actions, and shortcuts        | Built-in controls, pointer actions, and shortcuts                |
| Dock, Finder, Menu, Monitors, Spaces, Windows, System Preferences | GNOME or X11 desktop tools as documented by each package | Taskbar, File Explorer, Settings, monitors, and virtual desktops |
| Chromium, JetBrains, Spotify, Terminal, VS Code, Warp             | App-specific shortcuts                                   | App-specific shortcuts                                           |
| Instagram, LiveSplit One, Web, YouTube                            | Dedicated browser profiles                               | Dedicated browser profiles or WebView2                           |
| WhatsApp                                                          | Dedicated Chromium app window                            | WhatsApp for Windows                                             |
| AeroSpace, Apple Music, Apple TV, Raycast, Screenshot             | —                                                        | The documented Windows apps or port                              |

The other Apple app packages use macOS apps or Accessibility and Swift APIs. BetterDisplay and Rift use their macOS apps. Each port's README lists the features and any setup it requires.

## Development

> [!NOTE]
> This section is largely AI-written, so parts of it may not be fully accurate. It will be replaced with a hand-written version when I get the time.

### Setup

You need macOS on Apple Silicon, [Vite+](https://viteplus.dev/) (the global `vp`
CLI, which drives Bun for this workspace), [Bun](https://bun.sh/) for tests, and a
Swift 6.2+ toolchain (Xcode) to rebuild native add-ons. Chord runs handlers under Bun, so
package tests do too.

```sh
git clone https://github.com/KeyChord/chords
cd chords && vp install
```

`@keychord/config` comes from npm. To work on it alongside the packages, clone
[KeyChord/config](https://github.com/KeyChord/config) next to this repository and build it
(`vp install && vp pack` there, and `vp pack` again after each change). Then add this to the
root `package.json` and run `vp install` here, without committing the change or its
`bun.lock`:

```json
"overrides": { "@keychord/config": "link:../config" }
```

- `vp check` runs format, lint and type checks.
- `vp run test` runs every package's Bun tests (`bun test --isolate`);
  `vp run --filter @keychord/chords-click test` runs one package. Don't use
  `vp test`, which runs Vitest under Node.
- `vp pack` in a package directory builds its `js/` output and native add-ons;
  `vp run build` from the root builds every package.

To try a local checkout in Chord, link it under Settings → Chords → **Chord
Monorepos** → Local monorepos and tick the packages you're working on. Reload
with `0,r` after rebuilding.

Chord packages normally use `export default config()` from `@keychord/config` in
`vite.config.ts`. Tests and their fixtures live in each package's `__tests__/`
directory.

All chord packages have a macOS VM smoke test. Run `vp run test:macos:setup`
once, then `vp run test:macos` for the full suite or
`vp run test:macos -- @keychord/chords-click` for one package. Each run uses a fresh
Tart clone of a pinned, prepared macOS image. Shared helpers and fixture apps are
exported by [`@keychord/chordtest`](./@keychord/chordtest/readme.md).

### Running tests on GitHub

When the Mac is too busy to test, [`test-ci.yml`](.github/workflows/test-ci.yml) runs tests on GitHub's standard
runners. They are free, because this repository is public. The command needs only Bun and a signed-in `gh`, and
works from any checkout or worktree, without installed dependencies:

```sh
bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run                              # all suites
bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run @keychord/chords-click       # packages
bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run @keychord/chords-menu/__tests__/tray.test.ts
bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run --suite macos
bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run --suite tooling
```

- `packages`: `bun test --isolate` in every `@keychord/*` package, or in the named ones, on Linux. Tests that need macOS
  are skipped.
- `macos`: on macOS (`macos-15`), the tests that Linux skips and that need no installed app, permission or person: the
  Swift tray add-on of `chords-menu`, and the Swift layout code of `chords-monitors` and
  `chords-com.apple.ScreenContinuity`. It also takes the names of packages or files. For the add-on it installs
  Swift 6.4.4 on the runner, because Rex 0.5.3 does not compile with the Swift 6.2 of the runner's newest Xcode.
- `tooling`: the Vitest tests of the workspace's own commands, under `packages/dev`, on Linux.

It sends the tracked files as they are on disk, unpushed commits and uncommitted changes included, as one commit on a
temporary branch `test-ci/<id>`, and deletes the branch after the run. It leaves the working copy, index, stash and
branch alone. Ignored files are never sent. Untracked files are listed and left out; `--add <path>` sends one. It
sends nothing if a changed file looks like it has a secret in it. It then waits, prints the failed tests with their
messages and the link, and exits with an error unless every chosen suite ran and passed. After `--timeout` minutes
(60 by default) or Ctrl-C it cancels the run. If it is killed outright, delete the branch by hand.

**Everything it sends is public.** Anyone can see the code and the logs, and may keep them after the branch is gone.

Leon approves every run. `--dry-run` sends nothing, and prints what would be sent and an approval ID. The command only
starts with `--leon-approved <id>`, and refuses an ID that is for other code or tests, or that was used before. This is
a reminder, not a lock: an agent that has Leon's GitHub login can pass the flag, or start the workflow, without asking.

It cannot run the tests that drive the desktop: all `*.vm.test.ts` and three in `tray-native.test.ts`. They need the
Accessibility permission and a Tart virtual machine (`vp run test:macos`), and stay skipped. So do the live AeroSpace
and Rift tests, which need those apps. The bridge test of `chords-livesplit` compares machine code with a library that
Xcode 27 built, and the runner's newest Xcode is 26.3, so run that one on a Mac with the same Xcode.

The workflow always runs as it is on `trunk`, so changes to it count only once they are there. A failed run therefore
shows up as a failed check on the latest commit of `trunk`, though it tested other code.

### Version control

This repository uses colocated Jujutsu (`jj`) and Git, following Haniverse's
workflow with `trunk` as the integration branch. The checked-in `.jj.toml` provides
repository-specific aliases.

To enable the same setup in a fresh Git checkout:

```sh
jj --config-file .jj.toml git init --colocate
cp .jj.toml "$(jj config path --repo)"
jj bookmark track trunk --remote origin
```

The config allows new files up to 10 MB, matching Haniverse and accommodating the
native addons and generated bundles committed here. Re-run the `cp` command after
changing `.jj.toml` to update the active local config.

```sh
jj --no-pager status
jj --no-pager diff --git
jj --no-pager log
jj gf                              # fetch without rebasing
jj describe -m "Describe the change"
jj push                            # advance trunk and push to origin
```

`jj push` selects the latest described, non-empty commit in the current working
copy's ancestry and leaves working files in place. It forwards arguments to
`jj git push`; `jj push --dry-run` previews the remote update but still advances
the local `trunk` bookmark.

`jj pull` fetches `origin`, resets the local `trunk` bookmark to `trunk@origin`, and
rebases current work onto it. Coordinate before running it in a shared checkout.
Describing and pushing the current working copy includes all edits in that
revision, so review them first. Jujutsu does not run Git hooks; run `vp check` and
`vp run test` (Bun tests in every package) before pushing.

A pre-commit hook formats staged JS, TS, TSX, JSON, and TOML files. To enable the
hooks in a fresh Git clone:

```sh
vp config --hooks-dir .vite-hooks
```

### Native add-ons

Packages with a `Package.swift` at their root ship
[Rex](https://github.com/ImproveLabs/Rex) add-ons built from their Swift sources (usually
`Sources/`). Each add-on's members are declared in Rust, in the package's `rex/` crate;
rex-codegen writes the Swift protocol the module implements (its `generated/` folder) and
the typed loader in `src/js/generated/`. `vp pack` in such a package compiles them through
`@keychord/config`, stages them in `target/<triple>/`, and bundles hashed copies with
the libraries they load under `js/native/`. They can only be compiled on macOS, so
the built files are committed. Mirrors copy all committed files, including JS and
native artifacts, as-is. Build and commit generated handlers before pushing changes
to their source.

With [moon](https://moonrepo.dev/) installed, `moon run ':build-native'` rebuilds
the packages listed in `.moon/workspace.yml`.
Native artifact checks are manual because rebuilding addons can be slow:
`vp run native:check` checks that Swift module names are unique across packages,
rebuilds with moon, and fails if any committed `.node` file's machine code differs
from the rebuild. Commit the rebuilt `target/` and `js/` files when it does.

> Mach-O output is not byte-reproducible -- the linker mints a fresh `LC_UUID`
> each run -- so the check compares disassembled machine code rather than file
> hashes, and every genuine rebuild rewrites the binaries.

### Display names

Like a VS Code extension, every chord package declares the name Chord lists it under in
its `package.json` `displayName`: the app's name for an app package (`"Safari"`, not
`com.apple.Safari`), without a trailing "Chords". Chord shows it in place of the package
name and falls back to a name derived from the package name when it is missing.

### Repository mirrors

The Sync workflow mirrors every directory `@keychord/<name>` to
`https://github.com/KeyChord/<name>`, including private workspace packages such as
`chordtest`. No list or manifest opt-in is required, and `repository.url` does not
control mirroring. Missing repositories are created as public repositories. Not
every package has a mirror at the moment; install those through the monorepo (see
[Installing packages](#installing-packages)).

`KeyChord/chords` is the source of truth. The Sync workflow force-replaces each
mirror's `trunk`, `staging` and `production` with an independent snapshot of the same
branch here of the committed package directory;
mirror-only commits and files are discarded. Uncommitted files, local build
outputs and `node_modules` never enter a snapshot. Committed executable modes
and symlinks are preserved. Replaying the same source produces the same commit.
Tags on the source commit named `<name>-js-v<version>` are force-synced as
`v<version>` even on a repeat run, from `trunk` only. Older mirror release tags are retained.

### Releasing packages

`trunk` is development. Chord installs a package from its mirror's `production` branch,
or from `staging` for repos the user switched to pre-releases in Settings, and checks
for new releases at launch and every hour (Chord after 0.4.2). To release, promote
`trunk` the same way Chord does:

```sh
jj bookmark set staging -r trunk@origin && jj git push -b staging      # pre-release
jj bookmark set production -r staging@origin && jj git push -b production
```

A mirror's branch moves only when its package's files changed, and a branch whose
contents match the mirror's `trunk` takes `trunk`'s commit, so Chord reinstalls only
packages that changed.

Mirrors are read-only distribution repositories: contribute changes here.
The workflow sets their description and homepage to point here and disables
issues, projects, discussions and wikis. It runs on every push to `trunk`, `staging`
or `production` for that branch, and hourly and through manual dispatch for all three.
Runs are serialized and always check out the branch's latest commit. There is no sync from a mirror back into this repo.

The existing `ORG_KEYCHORD_BOT_PAT` Actions secret must have permission to create
public repositories in the KeyChord organization, push (including force pushes)
to all mirrors, and update repository settings. A classic PAT needs `public_repo`
(or `repo`); organization policies must also permit repository creation and force
pushes. Newly created mirrors must be accessible to the same token.

Mirror tooling lives in two private workspace packages under
`packages/dev/improve/chords/configs/mirrors`:

- `@chord/dev.improve.chords.configs.mirrors.list` in `list/` discovers destinations
  and provides the `_list-mirrors` command. Run `vp run mirrors:list` from the
  repository root to inspect destinations.
- `@chord/dev.improve.chords.configs.mirrors.sync` in `sync/` depends on the list
  package and provides the `_sync-mirrors` command. The Sync workflow calls it
  through the root `mirrors:sync` script. With `CI` unset, it creates temporary
  local snapshots without contacting GitHub or changing package directories:

  ```sh
  env -u CI BUILD_BASE="$PWD/@keychord" SYNC_BRANCH=main GITHUB_SHA=HEAD vp run mirrors:sync
  ```

The workflow is authored in
`packages/dev/improve/chords/configs/mirrors/sync/sync.wac.ts`, using
`github-actions-workflow-ts` as in Haniverse. Run `vp run workflows:build` after
editing it and commit the generated `.github/workflows/sync.yml`. `vp install`
also regenerates workflows through the root postinstall. Do not edit generated
YAML directly; the workflow checks that regeneration leaves it unchanged.

The native artifact checker lives in `packages/dev/improve/chords/configs/native`.
All three tooling packages run TypeScript directly on Node.js 22.18 or newer.
Third-party runtime helpers are accessed through wrappers in
`packages/com/npmjs/`; scoped names use `scope__name` directory names.
