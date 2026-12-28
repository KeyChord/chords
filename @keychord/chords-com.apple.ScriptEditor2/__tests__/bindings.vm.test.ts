import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  flattenAX,
  macOSUITestsEnabled,
  waitFor,
  withChordPackage,
  withMacOSProbe,
  type AXNode,
  type ChordApp,
  type MacOSProbe,
} from "@keychord/chordtest";
import {
  expectPanel,
  testBindingCoverage,
  withUntitledDocument,
} from "@keychord/chordtest/behavior";

const id = "com.apple.ScriptEditor2";
const escape = 53;
const command = 1 << 20;
const resultText = "Chordtest execution result";

function behavior(app: ChordApp, probe: MacOSProbe) {
  const menu = (...path: string[]) => probe.menu(id, ...path);
  const nodes = async () => flattenAX(await probe.windows(id, 7));
  const button = async (title: RegExp) =>
    (await nodes()).find((node) => node.role === "AXButton" && title.test(node.title ?? ""));
  const editor = async () =>
    flattenAX([await probe.window(id, 7)]).find(
      (node) => node.role === "AXTextArea" && /script source/i.test(node.description ?? ""),
    );
  const replaceSource = async (text: string) => {
    const source = await waitFor(async () => {
      const value = await editor();
      if (value?.position && value.size) return value;
    });
    await probe.clickNode(source);
    await waitFor(async () =>
      /script source/i.test((await probe.focus(id)).description ?? "") ? true : undefined,
    );
    await probe.copyText(text);
    if ((await editor())?.value) await probe.press(id, "Edit", "Select All");
    await probe.press(id, "Edit", "Paste");
    await waitFor(async () => ((await editor())?.value === text ? true : undefined));
  };
  const withScript = (text: string, check: () => Promise<void>) =>
    withUntitledDocument(
      probe,
      id,
      () => probe.press(id, "File", "New"),
      async () => {
        try {
          await replaceSource(text);
          await check();
        } finally {
          if ((await menu("Script", "Stop")).enabled) await probe.press(id, "Script", "Stop");
        }
      },
    );
  const findBar = (node: AXNode) =>
    node.subrole === "AXSearchField" ||
    (node.role === "AXTextField" && /find|search/i.test(node.description ?? node.title ?? ""));
  const replaceControls = async () => {
    if (await button(/^Replace All$/)) return true;
    const segments = (await nodes()).filter(
      (node) => node.role === "AXButton" && node.subrole === "AXSegment",
    );
    return ["Replace", "All"].every((label) =>
      segments.some((node) => [node.title, node.description].includes(label)),
    );
  };
  const search = async (sequence: string, replace = false) => {
    expect(findBar(await probe.focus(id))).toBe(false);
    expect(await replaceControls()).toBe(false);
    await app.runChecked(sequence);
    try {
      await waitFor(async () =>
        (replace ? await replaceControls() : findBar(await probe.focus(id))) ? true : undefined,
      );
    } finally {
      if (await button(/^Done$/)) await probe.pressControl(id, "AXButton", "Done");
      else if ((await menu("Edit", "Find", "Hide Find Bar").catch(() => undefined))?.enabled)
        await probe.press(id, "Edit", "Find", "Hide Find Bar");
      else await probe.key(escape);
      await waitFor(async () =>
        !findBar(await probe.focus(id)) && !(await replaceControls()) ? true : undefined,
      );
    }
  };
  const hide = (label: string) => menu("View", `Hide ${label}`).catch(() => undefined);
  const showView = async (sequence: string, label: string) => {
    if (await hide(label)) await probe.press(id, "View", `Hide ${label}`);
    await waitFor(async () => (!(await hide(label)) ? true : undefined));
    try {
      await app.runChecked(sequence);
      await waitFor(() => hide(label));
    } finally {
      if (await hide(label)) await probe.press(id, "View", `Hide ${label}`);
      await waitFor(async () => (!(await hide(label)) ? true : undefined));
    }
  };
  const running = async () => (await menu("Script", "Stop")).enabled === true;

  return {
    fn: () => withUntitledDocument(probe, id, () => app.runChecked("fn")),
    fo: () => expectPanel(app, probe, id, "fo", /^Open$/),
    fe: () => expectPanel(app, probe, id, "fe", /^(Save|Export)$/),
    sf: () => search("sf"),
    sr: () => search("sr", true),
    rc: () =>
      withScript(`RETURN "${resultText}"`, async () => {
        await app.runChecked("rc");
        await waitFor(async () =>
          String((await editor())?.value).trim() === `return "${resultText}"` ? true : undefined,
        );
      }),
    rr: () =>
      withScript(`return "${resultText}"`, async () => {
        if (!(await hide("Result"))) await probe.press(id, "View", "Show Result");
        expect(
          (await nodes()).some(
            (node) =>
              String(node.value).includes(resultText) &&
              /script result/i.test(node.description ?? ""),
          ),
        ).toBe(false);
        await app.runChecked("rr");
        await waitFor(async () =>
          (await nodes()).find(
            (node) =>
              /script result/i.test(node.description ?? "") &&
              String(node.value).includes(resultText),
          ),
        );
      }),
    rs: () =>
      withScript("repeat\n  delay 1\nend repeat", async () => {
        await probe.press(id, "Script", "Run");
        await waitFor(async () => ((await running()) ? true : undefined));
        await app.runChecked("rs");
        await waitFor(async () => ((await running()) ? undefined : true));
        expect((await menu("Script", "Run")).enabled).toBe(true);
      }),
    vd: () => showView("vd", "Description"),
    vr: () => showView("vr", "Result"),
    vl: () => showView("vl", "Log"),
    vn: () => showView("vn", "Navigation Bar"),
  };
}

const caseKeys = ["fn", "fo", "fe", "sf", "sr", "rc", "rr", "rs", "vd", "vr", "vl", "vn"];

testBindingCoverage(import.meta.url, caseKeys);

test.skipIf(!macOSUITestsEnabled)(
  "Script Editor chords edit, compile and control local AppleScripts",
  async () => {
    const guestVersion = Bun.spawnSync(["sw_vers", "-productVersion"]).stdout.toString().trim();
    expect(guestVersion).toMatch(/^27\./);
    const directory = await mkdtemp(join(tmpdir(), "chordtest-script-editor-"));
    const fixture = join(directory, "Chordtest Script Editor.applescript");
    try {
      await Bun.write(fixture, 'return "Chordtest baseline"\n');
      await withChordPackage(import.meta.url, (app) =>
        withMacOSProbe(async (probe) => {
          await probe.activate(id, fixture);
          await waitFor(
            async () =>
              (await probe.window(id)).title?.includes("Chordtest Script Editor")
                ? true
                : undefined,
            12_000,
          );
          try {
            const cases = behavior(app, probe);
            expect(Object.keys(cases).sort()).toEqual([...caseKeys].sort());
            for (const [sequence, run] of Object.entries(cases)) {
              try {
                await run();
                console.log(`Script Editor ${sequence} passed`);
              } catch (cause) {
                throw new Error(`Script Editor ${sequence} failed`, { cause });
              }
            }
          } finally {
            await probe.key(escape);
            await probe.key(13, command);
          }
        }),
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
  300_000,
);
