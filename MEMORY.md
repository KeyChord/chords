# Project Environment

Argent environment inspection (confirmed 2026-10-16) identified a TypeScript chord-package monorepo for macOS, including desktop Chromium apps. `is_react_native`, `is_native_ios`, and `is_native_android` are all false. There is no Metro server.

Use Vite+ wrappers with pnpm@12.11.2: `vp install` and `vp check`. Tests run under Bun, like Chord's handlers: `vp run test` in a package runs `bun test --isolate` with the `@keychord/chordtest/preload` from its `bunfig.toml`, and `vp run test` at the root runs every package's tests. Never use `vp test`, which runs Vitest under Node. Build all packages with `vp run build`, or a single package with `vp pack` in its directory. macOS VM checks are available through `vp run test:macos`. Chord's embedded runtime is available through the sibling `../Chord/apps/chord-tauri/chord` CLI.

```json
{
  "is_react_native": false,
  "is_native_ios": false,
  "is_native_android": false,
  "project_type": "TypeScript chord-package monorepo with native macOS Swift Rex add-ons",
  "platform_support": ["macOS", "desktop Chromium"],
  "metro_port": null,
  "package_manager": "pnpm@12.11.2 via Vite+",
  "tools": { "bun": "1.4.3", "node": "24.22.0" },
  "commands": {
    "install": "vp install",
    "check": "vp check",
    "test": "vp run test",
    "build_all": "vp run build",
    "build_package": "vp pack (within package directory)",
    "build_menu": "vp pack (within @keychord/chords-menu)",
    "macos_test_setup": "vp run test:macos:setup",
    "macos_tests": "vp run test:macos",
    "menu_tray_macos_tests": "vp run test:macos -- @keychord/chords-menu",
    "native_artifact_check": "vp run native:check"
  }
}
```

## macOS VM testing

The shared `@keychord/chordtest` package exports VM lifecycle/discovery helpers, native build helpers, `testMacOSPackage`, `launchMacOSFixture`, `runChordScript`, and observable-state waits. Every `@keychord/*` package has `__tests__/macos.vm.test.ts`; discovery and the host VM runner unit test enforce coverage when new packages are added.

Use `vp run test:macos:setup` once, then `vp run test:macos` or `vp run test:macos -- @keychord/chords-click`. `vp run test:macos:list` lists selectors. The runner uses openai/tart 2.40.1, a digest-pinned macOS 27 Golden Gate image (`ghcr.io/cirruslabs/macos-golden-gate-base@sha256:4859ea94...`), a frozen source snapshot and a disposable clone per run. The baseline is `chords-testing-golden-gate-4859ea94` (the default since 2026-11-23, at the user's request). The macOS 26 baseline `chords-testing-tahoe-87f3aa5c` (`ghcr.io/cirruslabs/macos-tahoe-base@sha256:87f3aa5c...`) is preserved; select it with `CHORD_TESTING_VM_NAME` and `CHORD_TESTING_VM_IMAGE`.

The real Chord executable and embedded Bun dylib are staged from the sibling build, or `CHORD_TESTING_HOST` / `CHORD_TESTING_BUN_LIBRARY` overrides. VM logs and fixture event recordings are saved in `.chord-testing/results/`. Test runs hold `.chord-testing/vm.lock`; do not take over another live process's VM. UI helpers refuse physical Mac hardware. Outside the VM, `bun test` skips the `*.vm.test.ts` UI tests.

Selected VM runs build only the selected packages and their workspace dependencies; a full run still builds all chord packages. Shipped `target/` artifacts are copied into the guest, whose JavaScript build uses `CHORD_SKIP_NATIVE=1`.

`chords-navigation` owns global macOS `[[` (back/cancel), `]]` (default/next), `[x` (dismiss the nested dialog stack), and `](\d+)` (visible options in visual order). It uses accessibility relationships, roles, and bounds without matching labels or app IDs. `[x` requires a modal dialog and never closes ordinary app windows. WhatsApp's `g[` / `g]` and `cgc[` / `cgc]` are replaced by these globals. Its VM regression reuses the WhatsApp AppKit fixture and verifies group/preview navigation, real default/cancel hints, numbering, nested close, and process-targeted Escape; shipped builds passed on 2026-10-16.

`chords-tray` is merged into `chords-menu`, including numeric selection, system tray actions and visibility, with one shared `menu.node` addon. `=/<text>` searches literal menu titles/paths; `=[<letters>.` retains abbreviations, and `=w` invokes Window-menu paths. Wi-Fi moved to `=wi` / `=wiv`.

Window geometry in `chords-windows` uses signed single-digit shorthand. Positive values divide display extents; negative dimension values within combined bounds use `(n + 1)` extents, while position `-n` uses `-1/n` extents. `/wd` sets window dimensions; `/wd=` and `/wd-` adjust both current dimensions by 10% by default, with digits `1`–`9` selecting 10%–90% and `0` selecting 100% (a 100% decrease is rejected). `/wdw` and `/wdh` select one axis, including relative adjustments. `/w1100` fills the display; zero size axes in `/w` preserve size while positional zero selects the origin. `/wdw`, `/wdh`, `/wpx`, `/wpy` infer their named axis from Chord's input context. This package also owns `/wh`, `/wm`, `/wq`. `/ws<number>`, `/ws]`, and `/ws[` move the captured window between desktop Spaces, preserving the visible Space; numbers use ordinary desktop order across displays, while next/previous stay on the source display without wrapping. Native movement uses the modern bridged SkyLight operation when available and verifies membership afterward. Space and geometry actions target `this.focusedWindowId` (Chord's once-per-run selection) through `WindowTarget.swift`: the owner comes from Core Graphics, and a selected window moved off the visible Space has no AX element, so only the SkyLight checks apply to it; cycling still follows live focus. `chords-monitors` owns monitor focusing and the native monitor addon; `chords-spaces` owns Mission Control shortcuts. Dock commands remain in `chords-dock`. `/mdWIDTHxHEIGHT` belongs to `chords-betterdisplay`.

Native add-ons are Rex modules (`@improvelabs/rex` from npm): a package's `rex/` crate declares the members in a `#[rex::module]` trait, rex-codegen writes the Swift Spec into the target's `generated/`, the `@RexModule` class implements it, and `@keychord/config` builds the product with Rex's prebuilt macros and writes the lazy loader `src/js/generated/<name>.ts`. Accessibility add-ons import `AXorcistRuntime` from `@keychord/config`'s Swift package (`.package(path: "node_modules/@keychord/config")`); every package must use the same release because add-ons in one process share the first `libAXorcistRuntime.dylib` dyld loads. This dynamic product re-exports AXorcist (pinned to a released version) and includes a consistently pinned swift-log; linking AXorcist statically into several add-ons registers duplicate Objective-C classes, so `libAXorcistRuntime.dylib` ships beside each add-on that links it. Main-actor members are `#[rex(main_actor)] async fn`s, which start on the main actor directly. The Apple addons now require macOS 14 / Swift 6.2. Raycast retains one raw AX attribute reader because AXorcist's optional accessors discard error codes needed to distinguish revoked permission from transient WebKit proxies. Ordered menu/chat discovery reads `AXChildren` through typed attributes because `children()` adds extra relationships. The Control Center test probe intentionally uses direct system APIs to verify production independently. Read AXValue through typed String/NSNumber attributes; the pinned AXorcist Any-returning value accessors can lose native values during generic conversion.

Menu selection and Raycast label collection use Swift Algorithms 1.2.1 for ordered deduplication. Safari and Chromium browser interfaces are generated at build time by swift-scripting-bridge, pinned to `1934001eaccb2fe15fb8dbf71b570b8805432326`; later upstream manifests declare a missing `SystemEventsScripting` target. The checked-in `SafariBrowser.sdef` and `Chromium.sdef` contain the interfaces used here, so builds do not need installed browsers. Keep generated filenames distinct from authored Swift files even when ignoring case (`Safari.swift` collides with `safari.swift` in SwiftPM's native build system). Chromium's tab-level `executeJavascript:` selector needs a small handwritten protocol because the generator treats receiver commands as application commands. The bindings use Apple's system ScriptingBridge framework; the package is a build-time dependency only. Apple-event failures go through a delegate and retain the 60-second timeout (3,600 Apple-event ticks).

The Swift package trial passed 947 unit tests, native builds, the menu VM fixture, and real Safari/Chrome execution plus deliberately denied Automation access. The temporary browser harness and logs are archived under `.chord-testing/results/swift-packages-trial/`. In a Tart VM, Apple-event requests are attributed to the resolved `tart-guest-agent` executable: grant that process access in the guest's TCC database, with its code requirement and the browser's indirect code identity. Granting only the child Chord/Bun executable is insufficient. Launch newly installed Chrome by its absolute application path until Launch Services registers its name. Safari returns an empty result for JavaScript exceptions; use an actual Apple-event failure such as revoked Automation permission to test error propagation.

`chords-livesplit` (`v,tm`) toggles every time accuracy in LiveSplit One's layout by running JavaScript in its uninspectable Tauri `WKWebView`. `native/livesplit-bridge.m` is a plain Objective-C dylib, not a NodeSwift addon, so it has no `Package.swift`; `vp run build:bridge` (also moon `build-native`) rebuilds the committed `target/` artifact with a fixed install name, and a unit test compares its disassembly with a fresh build. The handler loads it into the running app with `lldb process load` (the release binary is ad-hoc signed without the hardened runtime); users can instead launch with `DYLD_INSERT_LIBRARIES`. It serves `keychord-livesplit-<pid>.sock` in `DARWIN_USER_TEMP_DIR`. The release app is a bare executable that macOS reports without a bundle identifier (its ad-hoc signing identifier `livesplit_one` is just the link-time file name), so `chords/org/livesplit/one/macos.toml` uses the `.app` bundle's ID and claims the executable with `executables = ['LiveSplit One']`, which Chord resolves (see "App IDs" in Chord's `scripting.md`). Test against a copy of the binary under another name, which gets its own `~/Library/WebKit/<name>` storage.

Apple app bindings are split by exact bundle ID into `chords-com.apple.AccessibilityInspector`, `chords-com.apple.ActivityMonitor`, `chords-com.apple.Safari`, `chords-com.apple.ScreenContinuity`, `chords-com.apple.systempreferences`, and `chords-com.apple.finder` (renamed from `chords-finder`); Terminal lives in `chords-terminal` with other basic terminals, and Warp in `chords-warp`. `chords-com.apple` retains the 233 empty app stubs. Safari and ScreenContinuity own separate Swift manifests; native product names are preserved. Global launch bindings belong to their app packages. Chord's pinned default packages (`apps/chord-tauri/data/default-packages.toml` in Chord) remain historical until refreshed after mirror publication.
