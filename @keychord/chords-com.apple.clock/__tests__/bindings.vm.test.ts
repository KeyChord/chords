import { flattenAX, until, waitFor, type MacOSProbe } from "@keychord/chordtest";
import { expectMenuChoices, testScenarios, type Scenario } from "@keychord/chordtest/behavior";

const bundleId = "com.apple.clock";

async function nodes(probe: MacOSProbe) {
  return flattenAX(await probe.windows(bundleId, 8));
}

async function prepare(probe: MacOSProbe) {
  if (
    (await nodes(probe)).some((node) => [node.title, node.value].includes("What’s New in Clock"))
  ) {
    await probe.pressControl(bundleId, "AXButton", "Continue");
  }
  await until(
    async () => (await probe.menu(bundleId, "View", "World Clock")).enabled === true,
    "the Clock view menu",
  );
}

const tabs = { gw: "World Clock", ga: "Alarms", gs: "Stopwatch", gt: "Timers" };
const faces = { va: "View Analog Stopwatch", vd: "View Digital Stopwatch" };

async function activeTab(probe: MacOSProbe) {
  return flattenAX([await probe.menu(bundleId, "View")]).find(
    (node) => node.mark && Object.values(tabs).includes(node.title ?? ""),
  )?.title;
}

const scenarios: Record<string, Scenario> = {
  "switches between all four tabs": {
    keys: Object.keys(tabs),
    async run(app, probe) {
      const labels = Object.values(tabs);
      const current = () => activeTab(probe);
      const original = await waitFor(current, 10_000);
      try {
        for (const [key, label] of Object.entries(tabs)) {
          if ((await current()) === label) {
            const other = labels.find((candidate) => candidate !== label)!;
            await probe.press(bundleId, "View", other);
            await until(async () => (await current()) === other, other + " to be active");
          }
          await app.runChecked(key);
          await until(async () => (await current()) === label, label + " to be active");
        }
      } finally {
        await probe.press(bundleId, "View", original);
        await until(async () => (await current()) === original, original + " to be restored");
      }
    },
  },
  "switches between analog and digital stopwatch faces": {
    keys: Object.keys(faces),
    async run(app, probe) {
      const originalTab = await waitFor(() => activeTab(probe));
      await probe.press(bundleId, "View", "Stopwatch");
      await until(async () => (await activeTab(probe)) === "Stopwatch", "the Stopwatch tab");
      try {
        await expectMenuChoices(app, probe, bundleId, ["View"], faces);
      } finally {
        await probe.press(bundleId, "View", originalTab);
        await until(async () => (await activeTab(probe)) === originalTab, "the original tab");
      }
    },
  },
};

testScenarios(import.meta.url, bundleId, prepare, scenarios);
