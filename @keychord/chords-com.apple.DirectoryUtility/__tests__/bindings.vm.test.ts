import { expect, test } from "bun:test";

import {
  flattenAX,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
} from "@keychord/chordtest";
import { testBindingCoverage } from "@keychord/chordtest/behavior";

const bundleId = "com.apple.DirectoryUtility";
const unavailable = {
  cd: "Disconnect",
  fs: "Save Changes",
};

testBindingCoverage(import.meta.url, ["cc", ...Object.keys(unavailable)]);

test.skipIf(!macOSUITestsEnabled)(
  "Directory Utility opens the connection prompt and guards disconnected commands",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundleId);
        await waitFor(
          () => probe.menu(bundleId, "File", "Connect…").catch(() => undefined),
          12_000,
        );
        const connectionPrompt = async () =>
          flattenAX(await probe.windows(bundleId, 6)).find(
            (node) => node.role === "AXButton" && node.title === "Connect",
          );

        for (const [sequence, title] of Object.entries(unavailable)) {
          expect((await probe.menu(bundleId, "File", title)).enabled).toBe(false);
          await app.expectFailure(sequence, /Menu item .*is disabled/);
        }

        expect(await connectionPrompt()).toBeUndefined();
        await app.runChecked("cc");
        await waitFor(connectionPrompt, 12_000);
        await probe.pressControl(bundleId, "AXButton", "Cancel");
        await waitFor(async () => (!(await connectionPrompt()) ? true : undefined));
      }),
    );
  },
  90_000,
);
