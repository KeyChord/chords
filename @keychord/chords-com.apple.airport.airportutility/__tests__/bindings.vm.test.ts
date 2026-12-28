import { expect, test } from "bun:test";
import {
  flattenAX,
  hasLabel,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { expectWindow, testBindingCoverage } from "@keychord/chordtest/behavior";

const bundle = "com.apple.airport.airportutility";
const dialogs = {
  fc: { path: ["File", "Configure Other..."], label: /^Enter the address and password/ },
  fi: { path: ["File", "Import Configuration File..."], label: /^(Open|Import|Choose)$/ },
  fe: { path: ["File", "Export Configuration File..."], label: /^Save$/ },
};

testBindingCoverage(import.meta.url, [...Object.keys(dialogs), "gs"]);

test.skipIf(!macOSUITestsEnabled)(
  "AirPort Utility chords open configuration dialogs and settings",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundle);
        await waitFor(
          () => probe.menu(bundle, "File", "Configure Other...").catch(() => undefined),
          15_000,
        );
        for (const [sequence, { path, label }] of Object.entries(dialogs)) {
          const item = await probe.menu(bundle, ...path);
          if (sequence !== "fc" && item.enabled === false) {
            await app.expectFailure(sequence, /Menu item .* is disabled/);
            continue;
          }

          const dialog = async () =>
            flattenAX(await probe.windows(bundle, 8)).find((node) => hasLabel(node, label));
          expect(await dialog()).toBeUndefined();
          try {
            await app.runChecked(sequence);
            await waitFor(dialog, 12_000);
          } finally {
            if (await dialog()) await probe.pressControl(bundle, "AXButton", "Cancel");
            await waitFor(async () => ((await dialog()) ? undefined : true), 12_000);
          }
        }

        await expectWindow(app, probe, bundle, "gs", /^AirPort Utility Settings$/);
      }),
    );
  },
  120_000,
);
