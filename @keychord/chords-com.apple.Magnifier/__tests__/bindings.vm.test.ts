import { expect, test } from "bun:test";
import {
  flattenAX,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { testBindingCoverage } from "@keychord/chordtest/behavior";

import { activateMagnifier, bundle, zoom } from "./magnifier";

testBindingCoverage(import.meta.url, ["fn", "fo", ...Object.keys(zoom)]);

test.skipIf(!macOSUITestsEnabled)(
  "Magnifier chords create a window and open the document picker",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await activateMagnifier(probe);
        const count = async () => (await probe.windows(bundle)).length;

        const originalWindows = await probe.windows(bundle);
        const existingWindows = new Set(originalWindows.map(({ id, title }) => id ?? title));
        const newWindow = async () =>
          (await probe.windows(bundle)).find(({ id, title }) => !existingWindows.has(id ?? title));
        const before = originalWindows.length;
        try {
          await app.runChecked("fn");
          await waitFor(async () => ((await count()) === before + 1 ? true : undefined), 12_000);
        } finally {
          const window = await newWindow();
          const identifier = window?.id ?? window?.title;
          if (identifier) await probe.closeWindow(bundle, identifier);
          await waitFor(async () => ((await count()) === before ? true : undefined));
        }

        const picker = async () =>
          flattenAX(await probe.windows(bundle, 8)).find(
            (node) => node.role === "AXButton" && [node.title, node.description].includes("Open"),
          );
        expect(await picker()).toBeUndefined();
        try {
          await app.runChecked("fo");
          await waitFor(picker, 12_000);
        } finally {
          if (await picker()) await probe.pressControl(bundle, "AXButton", "Cancel");
          await waitFor(async () => ((await picker()) ? undefined : true));
        }
      }),
    );
  },
  120_000,
);
