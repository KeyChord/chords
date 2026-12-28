import { expect, test } from "bun:test";
import {
  flattenAX,
  hasLabel,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { testBindingCoverage } from "@keychord/chordtest/behavior";

const bundleId = "com.apple.mobilephone";

testBindingCoverage(import.meta.url, ["g,", "vm"]);

test.skipIf(!macOSUITestsEnabled)(
  "Phone chords open settings and report unavailable calling controls",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundleId);
        const windows = async () => await probe.windows(bundleId, 7);
        // A signed-out guest can expose the native menu bar without a main window.
        await waitFor(async () => {
          const nodes = flattenAX(await windows().catch(() => []));
          const welcome = nodes.some((node) => hasLabel(node, "Welcome to Phone"));
          if (welcome) {
            const next = nodes.find(
              ({ role, title, description, enabled }) =>
                role === "AXButton" && enabled && [title, description].includes("Continue"),
            );
            if (next?.position && next.size) {
              await probe.clickNode(next);
            }
            return;
          }
          return probe.menu(bundleId, "Phone", "Settings…").catch(() => undefined);
        }, 15_000);

        const menu = (...path: string[]) =>
          waitFor(() => probe.menu(bundleId, ...path).catch(() => undefined), 10_000);
        const settings = await menu("Phone", "Settings…");
        if (settings.enabled === false) {
          await app.expectFailure("g,", /Menu item "Settings…".*is disabled/);
        } else {
          const settingsVisible = async () =>
            (await windows()).some(
              (window) =>
                /Settings|General/.test(window.title ?? "") ||
                flattenAX([window]).some((node) => hasLabel(node, "Blocked")),
            );
          expect(await settingsVisible()).toBe(false);
          await app.runChecked("g,");
          try {
            await waitFor(async () => ((await settingsVisible()) ? true : undefined), 10_000);
          } finally {
            await probe.key(13, 1 << 20);
            await waitFor(async () => ((await settingsVisible()) ? undefined : true));
          }
        }

        expect((await menu("Audio", "Mute")).enabled).toBe(false);
        await app.expectFailure("vm", /Menu item "Mute".*is disabled/);
      }),
    );
  },
  120_000,
);
