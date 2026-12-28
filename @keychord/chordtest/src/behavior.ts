/** Shared parts of the packages' behavior tests. They need `bun test`, unlike the package root. */
import { expect, test } from "bun:test";
import { basename, dirname } from "node:path";
import { withChordPackage, type ChordApp } from "./chord-app";
import { until, waitFor } from "./macos";
import { flattenAX, hasLabel, withMacOSProbe, type MacOSProbe } from "./probe";
import { macOSUITestsEnabled } from "./runtime";

/** Check that the cases cover exactly the chords of the app that the test's package is named after. */
export function testBindingCoverage(testURL: string, keys: string[]) {
  const root = dirname(dirname(Bun.fileURLToPath(testURL)));
  const app = basename(root).replace("chords-", "");
  test(`every ${app} binding has a behavior case`, async () => {
    const path = `${root}/chords/${app.replaceAll(".", "/")}/macos.toml`;
    const { chords } = Bun.TOML.parse(await Bun.file(path).text()) as { chords: object };
    const bindings = Object.keys(chords).filter((key) => !key.startsWith("?"));
    expect(keys.toSorted()).toEqual(bindings.sort());
  });
}

export type Scenario = {
  keys: string[];
  run: (app: ChordApp, probe: MacOSProbe) => Promise<void>;
};

/** Run each scenario in a fresh Chord with the app prepared, and check that they cover every chord. */
export function testScenarios(
  testURL: string,
  bundleId: string,
  prepare: (probe: MacOSProbe) => Promise<void>,
  scenarios: Record<string, Scenario>,
) {
  testBindingCoverage(
    testURL,
    Object.values(scenarios).flatMap(({ keys }) => keys),
  );
  for (const [name, { run }] of Object.entries(scenarios)) {
    test.skipIf(!macOSUITestsEnabled)(
      `${bundleId} ${name}`,
      () =>
        withChordPackage(testURL, (app) =>
          withMacOSProbe(async (probe) => {
            await probe.activate(bundleId);
            await until(async () => (await probe.windows(bundleId)).length > 0, "the main window");
            try {
              await prepare(probe);
              await run(app, probe);
            } catch (cause) {
              console.error(
                `${bundleId} windows`,
                JSON.stringify(await probe.windows(bundleId, 5).catch(() => [])).slice(0, 6_000),
              );
              throw cause;
            }
          }),
        ),
      180_000,
    );
  }
}

/** Run every case although an earlier one failed, since a VM run is slow. `finish` reports failures. */
export function collectFailures(name: string) {
  const failures: Error[] = [];
  return {
    async check(key: string, run: () => Promise<unknown>) {
      try {
        await run();
        console.log(`${name} ${key} passed`);
      } catch (cause) {
        const failure = new Error(`${name} ${key}: ${cause}`, { cause });
        console.error(failure);
        failures.push(failure);
      }
    },
    finish() {
      if (failures.length)
        throw new AggregateError(failures, failures.map(({ message }) => message).join("\n"));
    },
  };
}

/** Run a chord twice: it must change a menu item's title or mark, then change it back. */
export async function expectMenuToggle(
  app: ChordApp,
  probe: MacOSProbe,
  bundleId: string,
  key: string,
  menu: string,
  title: RegExp,
) {
  const read = async () => {
    const items = await probe.menu(bundleId, menu).catch(() => ({}));
    const item = flattenAX([items]).find((node) => node.enabled && title.test(node.title ?? ""));
    return item && `${item.title} ${item.mark ?? ""}`.trim();
  };
  let before: string | undefined;
  await until(async () => Boolean((before = await read())), `an enabled ${menu} item ${title}`);
  const changed = async () => ![undefined, before].includes(await read());
  try {
    await app.runChecked(key);
    await until(changed, `${key} to change "${before}"`);
  } finally {
    if (await changed()) await app.runChecked(key);
  }
  await until(async () => (await read()) === before, `${key} to restore "${before}"`);
}

/** Run each chord and check that it marks its item of a one-of-many menu, then restore the original. */
export async function expectMenuChoices(
  app: ChordApp,
  probe: MacOSProbe,
  bundleId: string,
  path: string[],
  choices: Record<string, string>,
) {
  const labels = Object.values(choices);
  const marked = async (label: string) =>
    Boolean((await probe.menu(bundleId, ...path, label)).mark);
  const initial = flattenAX([await probe.menu(bundleId, ...path)])
    .filter((node) => node.mark && node.title)
    .map((node) => node.title!);
  const original = initial.find((title) => labels.includes(title)) ?? initial[0];
  if (!original) throw new Error(`${path.join(" > ")} has no marked item`);
  try {
    for (const [key, label] of Object.entries(choices)) {
      if (await marked(label)) {
        await probe.press(
          bundleId,
          ...path,
          labels.find((other) => other !== label)!,
        );
        await until(async () => !(await marked(label)), `${label} to lose its mark`);
      }
      await app.runChecked(key);
      await until(() => marked(label), `${key} to mark ${label}`);
    }
  } finally {
    await probe.press(bundleId, ...path, original);
    await until(() => marked(original), `${original} to be restored`);
  }
}

/** Run a chord that focuses the app's search field, starting outside it. */
export async function expectSearchFocus(
  app: ChordApp,
  probe: MacOSProbe,
  bundleId: string,
  key: string,
) {
  const focused = async () => (await probe.focus(bundleId)).subrole === "AXSearchField";
  if (await focused()) await probe.key(48);
  await until(async () => !(await focused()), "focus outside the search field");
  try {
    await app.runChecked(key);
    await until(focused, `${key} to focus the search field`);
  } finally {
    if (await focused()) await probe.key(53);
  }
}

/** Run a chord that opens a window or dialog with this title, then close it. */
export async function expectWindow(
  app: ChordApp,
  probe: MacOSProbe,
  bundleId: string,
  key: string,
  title: RegExp,
) {
  const find = async (depth = 0) =>
    (await probe.windows(bundleId, depth)).find((window) => title.test(window.title ?? ""));
  const closed = async () => !(await find());
  expect(await find()).toBeUndefined();
  try {
    await app.runChecked(key);
    await until(async () => !(await closed()), `${key} to open a window ${title}`);
  } finally {
    const window = await find(8);
    if (window && flattenAX([window]).some((node) => node.title === "Cancel"))
      await probe.pressControl(bundleId, "AXButton", "Cancel");
    else if (window) {
      await probe.closeWindow(bundleId, window.title!);
      // TV ignores the close button of a window that is not in front.
      await waitFor(async () => (await closed()) || undefined).catch(async () => {
        await probe.raiseWindow(bundleId, window.title!);
        await probe.key(13, 1 << 20);
      });
    }
  }
  await until(closed, `the window ${title} to close`);
}

/** Run a chord that opens a panel or sheet with this button or other content, then cancel it. */
export async function expectPanel(
  app: ChordApp,
  probe: MacOSProbe,
  bundleId: string,
  key: string,
  confirm: RegExp | (() => Promise<unknown>) = /^Cancel$/,
) {
  const button = async (label: RegExp) =>
    flattenAX(await probe.windows(bundleId, 8)).some(
      (node) => node.role === "AXButton" && hasLabel(node, label),
    );
  const open = () => button(/^Cancel$/);
  const ready = async () =>
    (await open()) && Boolean(await (confirm instanceof RegExp ? button(confirm) : confirm()));
  expect(await open()).toBe(false);
  await app.runChecked(key);
  try {
    await until(
      ready,
      `${key} to open a panel${confirm instanceof RegExp ? ` with ${confirm}` : ""}`,
    );
  } finally {
    if (await open()) await probe.pressControl(bundleId, "AXButton", "Cancel");
  }
  await until(async () => !(await open()), `the ${key} panel to close`);
}

/** Open an untitled document, run the check in it, then close it without saving. */
export async function withUntitledDocument(
  probe: MacOSProbe,
  bundleId: string,
  open: () => Promise<void>,
  check?: () => Promise<void>,
) {
  const count = async () =>
    (await probe.windows(bundleId)).filter(({ subrole }) => subrole === "AXStandardWindow").length;
  const title = async () => (await probe.window(bundleId)).title ?? "";
  const before = await count();
  await open();
  await until(
    async () => (await count()) === before + 1 && (await title()).startsWith("Untitled"),
    "an untitled document",
  );
  try {
    await check?.();
  } finally {
    const document = await title();
    expect(document).toMatch(/^Untitled/);
    await probe.closeWindow(bundleId, document);
    await until(async () => {
      const window = (await probe.windows(bundleId, 8)).find((node) => node.title === document);
      const sheets = flattenAX(window ? [window] : []).filter((node) => node.role === "AXSheet");
      const discard = flattenAX(sheets).find(
        (node) => node.role === "AXButton" && /^(Delete|Don.t Save)$/.test(node.title ?? ""),
      );
      if (discard) await probe.pressControl(bundleId, "AXButton", discard.title!);
      return (await count()) === before;
    }, "the untitled document to close");
  }
}
