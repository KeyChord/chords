import { expect, test } from "bun:test";
import {
  flattenAX,
  hasLabel,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { expectMenuToggle, testBindingCoverage } from "@keychord/chordtest/behavior";

const bundleId = "com.apple.Image_Capture";
const toggles = { vs: "Sidebar", vt: "Toolbar" };
const deviceActions = { el: "Rotate Left", ed: "Delete" };

testBindingCoverage(import.meta.url, [...Object.keys(toggles), ...Object.keys(deviceActions)]);

test.skipIf(!macOSUITestsEnabled)(
  "Image Capture changes view controls and reports unavailable device actions",
  () =>
    withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundleId);
        await waitFor(
          async () =>
            flattenAX(await probe.windows(bundleId, 7)).find((node) =>
              hasLabel(node, /^No camera or scanner (connected|selected)\.?$/i),
            ),
          15_000,
        );
        for (const [sequence, label] of Object.entries(toggles)) {
          const title = new RegExp(`^(Show|Hide) ${label}$`);
          const item = await waitFor(async () =>
            flattenAX([await probe.menu(bundleId, "View")]).find((node) =>
              title.test(node.title ?? ""),
            ),
          );
          if (item.enabled === false) {
            await app.expectFailure(sequence, /Menu item .*is disabled/);
            continue;
          }
          await expectMenuToggle(app, probe, bundleId, sequence, "View", title);
        }

        for (const [sequence, title] of Object.entries(deviceActions)) {
          expect((await probe.menu(bundleId, "Edit", title)).enabled).toBe(false);
          await app.expectFailure(sequence, /Menu item .*is disabled/);
        }
      }),
    ),
  90_000,
);
