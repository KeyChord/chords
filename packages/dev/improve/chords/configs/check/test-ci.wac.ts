import { Workflow } from "@github-actions-workflow-ts/lib";

const CHECKOUT_V4 = "11d5960a326750d5838078e36cf38b85af677262";
const SETUP_BUN_V2 = "0c5077e51419868618aeaa5fe8019c62421857d6";
const SETUP_VP_V1 = "250f29ce396baf5e8f24498e17c0dfdebabc26eb";

const setup = [
  {
    uses: `actions/checkout@${CHECKOUT_V4}`,
    with: { ref: "${{ inputs.ref }}", "persist-credentials": false },
  },
  { uses: `oven-sh/setup-bun@${SETUP_BUN_V2}` },
  { uses: `voidzero-dev/setup-vp@${SETUP_VP_V1}`, with: { cache: true } },
];

// A filter that matches nothing, or only skipped tests, must not look like a pass.
const count = {
  name: "Check that a test ran",
  run: `passed="$(sed -nE 's/^ *([0-9]+) pass$/\\1/p; s/^ *Tests .*[^0-9]([0-9]+) passed.*/\\1/p' "$LOG" | awk '{ n += $1 } END { print n + 0 }')"
echo "$passed tests passed"
[ "$passed" -gt 0 ] || { echo "::error::no test ran"; exit 1; }
`,
};

const EVERY_PACKAGE = `"$(for file in @keychord/*/package.json; do jq -r 'select(.scripts.test) | .name' "$file"; done)"`;

// What Linux skips and a runner can do. The bridge test of chords-livesplit is not among them: it
// compares with a library that a newer Xcode built than the runner has.
const MACOS_TESTS = `"@keychord/chords-menu/__tests__/tray-native.test.ts
@keychord/chords-monitors/__tests__/monitor.test.ts
@keychord/chords-com.apple.ScreenContinuity/__tests__/screen-continuity-geometry.test.ts"`;

const TESTS_MENU_ADDON = "inputs.tests == '' || contains(inputs.tests, '@keychord/chords-menu')";

/** `defaults` is a word of Bash: the packages or files to test if the run names none. */
const testPackages = (defaults: string) => ({
  // What `vp run test` does, but it goes on after a package that fails.
  name: "Test",
  run: `status=0
if [ -z "$TESTS" ]; then
  TESTS=${defaults}
fi
while IFS= read -r test; do
  package="$(cut -d/ -f1,2 <<< "$test")"
  file="\${test#"$package"}"
  file="\${file#/}"
  echo "$test"
  (cd "$package" && bun test --isolate \${file:+"./$file"} < /dev/null) 2>&1 | tee -a "$LOG" || status=1
done <<< "$TESTS"
exit "$status"
`,
});

/**
 * Runs tests of a checkout on Leon's Mac, when the Mac is overloaded. Only `_test-ci.ts` starts
 * this, after Leon has approved that run: see "Running tests on GitHub" in the readme.
 *
 * It is always started as it is on trunk, with the commit to test as an input. So it works for
 * checkouts that are older than this file, and its caches serve all later runs.
 */
export const testCiWorkflow = new Workflow("test-ci", {
  name: "Test CI",
  "run-name": "test-ci ${{ inputs.id }}",
  on: {
    workflow_dispatch: {
      inputs: {
        id: {
          description: "The approval ID, by which the command finds this run",
          required: true,
          type: "string",
        },
        ref: { description: "The commit to test", required: true, type: "string" },
        suites: {
          description: "JSON array with the jobs to run",
          required: true,
          type: "string",
        },
        tests: {
          description: "Packages or paths of tests, one per line. Empty runs all.",
          default: "",
          type: "string",
        },
      },
    },
  },
  permissions: { contents: "read" },
  defaults: { run: { shell: "bash" } },
  env: { TESTS: "${{ inputs.tests }}", LOG: "/tmp/test-ci.log", NO_COLOR: "1" },
  jobs: {
    packages: {
      if: "contains(fromJSON(inputs.suites), 'packages')",
      "runs-on": "ubuntu-latest",
      "timeout-minutes": 20,
      steps: [...setup, testPackages(EVERY_PACKAGE), count],
    },
    macos: {
      if: "contains(fromJSON(inputs.suites), 'macos')",
      // Free for public repositories only; the command refuses to start it for a private one.
      "runs-on": "macos-15",
      "timeout-minutes": 30,
      // The runner's newest. Its default is Xcode 16.4.
      env: { DEVELOPER_DIR: "/Applications/Xcode_26.3.app/Contents/Developer" },
      steps: [
        ...setup,
        {
          // Rex 0.5.3, which the add-on is built with, does not compile with the Swift 6.2 of Xcode 26.3.
          name: "Install Swift 6.4.4",
          if: TESTS_MENU_ADDON,
          run: `release=swift-6.4.4-RELEASE
pkg="$RUNNER_TEMP/swift.pkg"
curl -fsSL --retry 3 -o "$pkg" "https://download.swift.org/swift-6.4.4-release/xcode/$release/$release-osx.pkg"
pkgutil --check-signature "$pkg" | grep -F "Swift Open Source (V9AUD2URP3)"
installer -pkg "$pkg" -target CurrentUserHomeDirectory
rm "$pkg"
plist="$HOME/Library/Developer/Toolchains/$release.xctoolchain/Info.plist"
TOOLCHAINS="$(plutil -extract CFBundleIdentifier raw "$plist")"
export TOOLCHAINS
swift --version 2>&1 | grep -F "Swift version 6.4.4"
echo "TOOLCHAINS=$TOOLCHAINS" >> "$GITHUB_ENV"
`,
        },
        {
          // The test builds it too, but allows five minutes, which a cold build may not meet.
          name: "Build the menu add-on",
          if: TESTS_MENU_ADDON,
          "working-directory": "@keychord/chords-menu",
          // buildNative keeps the compiler's errors to itself, so a failed build runs once more to show them.
          run: `bun -e 'import { buildNative } from "@keychord/config"; await buildNative(process.cwd(), { optimize: false, targetDir: "node_modules/.cache/chord/native/test-addon" });' && exit
macros="$(realpath node_modules/@improvelabs/rex)/apple/bin/RexMacros"
swift build --configuration debug --triple arm64-apple-macosx \\
  --scratch-path "$PWD/node_modules/.cache/chord/native/aarch64-apple-darwin" \\
  -Xswiftc -load-plugin-executable -Xswiftc "$macros#RexMacros" --product KeychordChordsMenuNativeMenu || true
exit 1
`,
        },
        // The other packages do not need the add-on.
        { ...testPackages(MACOS_TESTS), if: "!cancelled()" },
        count,
      ],
    },
    tooling: {
      if: "contains(fromJSON(inputs.suites), 'tooling')",
      "runs-on": "ubuntu-latest",
      "timeout-minutes": 15,
      steps: [
        ...setup,
        {
          name: "Test",
          run: `args=()
while IFS= read -r test; do [ -z "$test" ] || args+=("$test"); done <<< "$TESTS"
[ "\${#args[@]}" -gt 0 ] || args=(packages/dev)
vp test run "\${args[@]}" 2>&1 | tee "$LOG"
`,
        },
        count,
      ],
    },
  },
});
