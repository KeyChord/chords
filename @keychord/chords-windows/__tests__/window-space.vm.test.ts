import { expect, test } from "bun:test";
import {
  launchMacOSFixture,
  macOSUITestsEnabled,
  runChordScript,
  withMacOSProbe,
} from "@keychord/chordtest";

test.skipIf(!macOSUITestsEnabled)(
  "window Space chords move only the captured window without switching desktops",
  async () => {
    await withMacOSProbe((probe) => probe.prepareDesktops(3));
    const target = await launchMacOSFixture(
      new URL("./WindowSpaceFixture.swift", import.meta.url),
      "dev.keychord.window-space-fixture",
    );
    try {
      const cover = await launchMacOSFixture(
        new URL("./WindowFixture.swift", import.meta.url),
        "dev.keychord.window-space-cover",
      );
      try {
        const result = await runChordScript(
          new URL("./window-space.integration.ts", import.meta.url),
          [target.bundleId, target.output, cover.bundleId],
        );
        expect(result.stdout).toContain("window-space-ok");
      } finally {
        await cover.close();
      }
    } finally {
      await target.close();
    }
  },
  120_000,
);
