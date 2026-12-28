#!/usr/bin/env bun
import { testCi } from "#test-ci";

await testCi({
  repository: "KeyChord/chords",
  workflow: "test-ci.yml",
  defaultBranch: "trunk",
  command: "bun packages/dev/improve/chords/configs/check/_test-ci.ts",
  suites: {
    packages: {
      runner: "ubuntu-latest",
      minutes: 3,
      description: "the Bun tests of the chord packages",
    },
    macos: {
      runner: "xcode-27",
      minutes: 8,
      description: "the tests that need macOS, but no installed app, permission or person",
    },
    tooling: {
      runner: "ubuntu-latest",
      minutes: 2,
      description: "the Vitest tests of the workspace's own commands",
    },
  },
  suiteOf: (test) => {
    if (test.startsWith("@keychord/")) return "packages";
    return test.startsWith("packages/dev/") ? "tooling" : undefined;
  },
});
