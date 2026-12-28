import { test } from "bun:test";
import {
  launchMacOSFixture,
  macOSUITestsEnabled,
  runChordScript,
  runCommand,
  testMacOSPackage,
  testWindowShortcuts,
} from "@keychord/chordtest";
import { expect } from "bun:test";

test.skipIf(!macOSUITestsEnabled)(
  "@keychord/chords-menu: production package loads in the macOS VM",
  () => testMacOSPackage(import.meta.url, { prebuilt: true }),
  300_000,
);

test.skipIf(!macOSUITestsEnabled)(
  ";bwh, ;bwm and ;bwq hide, minimize and quit TextEdit",
  () => testWindowShortcuts(import.meta.url, ";bw"),
  90_000,
);

if (macOSUITestsEnabled) await import("./tray-native.test");

test.skipIf(!macOSUITestsEnabled)(
  "native menu handler invokes items in a controlled AppKit app",
  async () => {
    const fixture = await launchMacOSFixture(
      new URL("./MenuFixture.swift", import.meta.url),
      "dev.keychord.menu-fixture",
    );
    try {
      const result = await runChordScript(new URL("./menu.integration.ts", import.meta.url), [], {
        MENU_FIXTURE_OUTPUT: fixture.output,
      });
      expect(result.stdout).toContain("menu integration passed");
    } finally {
      await fixture.close();
    }
  },
  60_000,
);

test.skipIf(!macOSUITestsEnabled)(
  "menu and menu-bar handlers act on a frontmost bare executable",
  async () => {
    const fixture = await launchMacOSFixture(
      new URL("./MenuFixture.swift", import.meta.url),
      "dev.keychord.menu-bundled-fixture",
    );
    // Outside its .app, macOS reports the same program without a bundle identifier.
    const executable = `${fixture.directory}/BareMenuFixture`;
    const output = `${fixture.directory}/bare-events.txt`;
    await runCommand([
      "/bin/cp",
      `${fixture.directory}/MenuFixture.app/Contents/MacOS/MenuFixture`,
      executable,
    ]);
    const bare = Bun.spawn([executable], {
      env: { ...process.env, MENU_FIXTURE_OUTPUT: output },
      stdout: "inherit",
      stderr: "inherit",
    });
    try {
      const result = await runChordScript(
        new URL("./bare-executable.integration.ts", import.meta.url),
        [],
        { MENU_FIXTURE_OUTPUT: output },
      );
      expect(result.stdout).toContain("bare executable integration passed");
    } finally {
      bare.kill();
      await bare.exited;
      await fixture.close();
    }
  },
  60_000,
);
