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

const bundle = "com.apple.MigrateAssistant";
const helpApps = ["com.apple.helpviewer", "com.apple.tips", "com.apple.Safari"];

testBindingCoverage(import.meta.url, ["ga", "gh"]);

test.skipIf(!macOSUITestsEnabled)(
  "Migration Assistant chords show version information and open its help",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundle);
        const welcome = async () =>
          flattenAX(await probe.windows(bundle, 8)).find(
            (node) =>
              node.role === "AXButton" && [node.title, node.description].includes("Continue"),
          );
        await waitFor(welcome, 15_000);

        const about = async () =>
          (await probe.windows(bundle, 5)).find((window) =>
            flattenAX([window]).some((node) => hasLabel(node, /^Version\s+\d/i)),
          );
        expect(await about()).toBeUndefined();
        try {
          await app.runChecked("ga");
          await waitFor(about, 12_000);
        } finally {
          if (await about()) await probe.key(13, 1 << 20);
          await waitFor(async () => ((await about()) ? undefined : true));
        }

        try {
          await app.runChecked("gh");
          await waitFor(async () => {
            const front = await probe.front();
            return helpApps.includes(front) && (await probe.windows(front)).length
              ? true
              : undefined;
          }, 15_000);
        } finally {
          if (helpApps.includes(await probe.front())) await probe.key(13, 1 << 20);
          await probe.activate(bundle);
          await waitFor(welcome);
        }
      }),
    );
  },
  120_000,
);
