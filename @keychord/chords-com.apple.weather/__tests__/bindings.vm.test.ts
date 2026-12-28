import { expect, test } from "bun:test";
import {
  flattenAX,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
  type ChordApp,
  type MacOSProbe,
} from "@keychord/chordtest";
import {
  collectFailures,
  expectMenuToggle,
  expectSearchFocus,
  expectWindow,
  testBindingCoverage,
} from "@keychord/chordtest/behavior";

const bundle = "com.apple.weather";

type Behavior = (app: ChordApp, probe: MacOSProbe, key: string) => Promise<void>;

const controls = async (probe: MacOSProbe, depth = 5) =>
  flattenAX([await probe.window(bundle, depth)]);

const menu = (probe: MacOSProbe, ...path: string[]) =>
  probe.menu(bundle, ...path).catch(() => undefined);

async function dismiss(probe: MacOSProbe, labels: string[]) {
  const button = (await controls(probe, 8)).find(
    (node) =>
      node.role === "AXButton" &&
      labels.some((label) => [node.title, node.description].includes(label)),
  );
  if (!button) return false;
  await probe.pressControl(bundle, "AXButton", button.title || button.description!);
  return true;
}

const units = ["Celsius", "Fahrenheit"];

function temperatureUnit(unit: string): Behavior {
  return async (app, probe, key) => {
    const selected = async (name: string) => (await menu(probe, "View", name))?.mark;
    const original = await waitFor(async () => {
      for (const candidate of units) {
        if (await selected(candidate)) return candidate;
      }
    });
    if (original === unit) {
      await probe.press(
        bundle,
        "View",
        units.find((candidate) => candidate !== unit)!,
      );
    }
    try {
      await waitFor(async () => ((await selected(unit)) ? undefined : true));
      await app.runChecked(key);
      await waitFor(() => selected(unit));
    } finally {
      await probe.press(bundle, "View", original);
      await waitFor(() => selected(original));
    }
  };
}

async function addLocation(app: ChordApp, probe: MacOSProbe, key: string) {
  // The initial fixture has no preview to add. Check the real disabled menu item.
  const item = await waitFor(() => menu(probe, "File", "Add Location to List"));
  expect(item.enabled).toBe(false);
  await app.expectFailure(key, /Add Location to List.*is disabled/);
}

async function openMap(app: ChordApp, probe: MacOSProbe, key: string) {
  const expanded = () => menu(probe, "View", "Collapse Map");
  const collapsed = () => menu(probe, "View", "Expand Map");
  if (await expanded()) await probe.press(bundle, "View", "Collapse Map");
  await waitFor(collapsed);
  try {
    await app.runChecked(key);
    await waitFor(expanded, 15_000);
    await waitFor(async () =>
      (await controls(probe, 10)).find(
        (node) => node.role === "AXGroup" && /^Weather map[: ]/.test(node.description ?? ""),
      ),
    );
  } finally {
    if (await expanded()) {
      await probe.press(bundle, "View", "Collapse Map");
      await waitFor(collapsed);
    }
  }
}

const cases: Record<string, Behavior> = {
  js: (app, probe, key) => expectSearchFocus(app, probe, bundle, key),
  vs: (app, probe, key) =>
    expectMenuToggle(app, probe, bundle, key, "View", /^(Show|Hide) Sidebar$/),
  uc: temperatureUnit("Celsius"),
  uf: temperatureUnit("Fahrenheit"),
  la: addLocation,
  mo: openMap,
  sa: (app, probe, key) => expectWindow(app, probe, bundle, key, /^Weather Settings$/),
};

testBindingCoverage(import.meta.url, Object.keys(cases));

test.skipIf(!macOSUITestsEnabled)(
  "Weather chords change real application state",
  async () => {
    await withChordPackage(import.meta.url, (app) =>
      withMacOSProbe(async (probe) => {
        await probe.activate(bundle);
        await waitFor(async () => {
          if (await dismiss(probe, ["Continue", "Not Now", "Don’t Allow"])) return;
          return (await menu(probe, "View", "Celsius"))?.enabled ? true : undefined;
        }, 30_000);
        const { check, finish } = collectFailures("Weather");
        for (const [key, behavior] of Object.entries(cases))
          await check(key, () => behavior(app, probe, key));
        finish();
      }),
    );
  },
  300_000,
);
