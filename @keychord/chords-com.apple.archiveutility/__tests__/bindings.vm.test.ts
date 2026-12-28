import { expect, test } from "bun:test";

import {
  flattenAX,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { testBindingCoverage } from "@keychord/chordtest/behavior";

const bundleId = "com.apple.archiveutility";
const dialogs = {
  fc: "Archive",
  fe: "Expand",
};

testBindingCoverage(import.meta.url, [...Object.keys(dialogs), "gc"]);

test.skipIf(!macOSUITestsEnabled)(
  "Archive Utility opens its two file choosers and settings",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        const windows = async () => flattenAX(await probe.windows(bundleId, 6));
        const hasButton = async (title: string) =>
          (await windows()).some((node) => node.role === "AXButton" && node.title === title);
        const pickerClosed = async (title: string) =>
          !(await probe.running(bundleId)) || !(await hasButton(title)) || undefined;

        for (const [sequence, button] of Object.entries(dialogs)) {
          await probe.activate(bundleId);
          await waitFor(() => probe.menu(bundleId, "File").catch(() => undefined), 12_000);
          expect(await hasButton(button)).toBe(false);
          await app.runChecked(sequence);
          await waitFor(async () => ((await hasButton(button)) ? true : undefined), 12_000);
          // Always cancel the picker so neither action touches an existing archive.
          await probe.pressControl(bundleId, "AXButton", "Cancel");
          await waitFor(() => pickerClosed(button));
        }

        await probe.activate(bundleId);
        await app.runChecked("gc");
        await waitFor(async () =>
          (await windows()).find(
            (node) => node.role === "AXCheckBox" && node.title === "Reveal archive in Finder",
          ),
        );
        await probe.key(13, 1 << 20); // Command-W
      }),
    );
  },
  120_000,
);
