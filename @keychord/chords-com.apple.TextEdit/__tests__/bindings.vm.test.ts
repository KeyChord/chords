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

const id = "com.apple.TextEdit";
const escape = 53;
const command = 1 << 20;
const caseKeys = ["fn", "fo", "fs", "fe", "sf", "sr", "tp", "tr", "tv", "tw", "ta"] as const;

function behavior(
  app: ChordApp,
  probe: MacOSProbe,
): Record<(typeof caseKeys)[number], () => Promise<void>> {
  const newDocument = () => probe.press(id, "File", "New");
  const control = async (role: string, label: RegExp) =>
    flattenAX(await probe.windows(id, 6)).find(
      (node) => node.role === role && label.test(node.title ?? node.description ?? ""),
    );
  const replaceControls = async () => {
    const buttons = flattenAX(await probe.windows(id, 8)).filter(
      (node) => node.role === "AXButton" && node.subrole === "AXSegment",
    );
    return ["Replace", "All"].every((label) => buttons.some((node) => node.description === label));
  };
  const search = async (sequence: "sf" | "sr", ready: () => Promise<boolean>) => {
    expect(await control("AXButton", /^Done$/)).toBeUndefined();
    await app.runChecked(sequence);
    try {
      await waitFor(async () => ((await ready()) ? true : undefined));
    } finally {
      if (await control("AXButton", /^Done$/)) await probe.pressControl(id, "AXButton", "Done");
      await waitFor(async () => (!(await control("AXButton", /^Done$/)) ? true : undefined));
    }
  };
  const searchFocused = (node: AXNode) =>
    node.subrole === "AXSearchField" ||
    (node.role === "AXTextField" && /find|search/i.test(node.description ?? node.title ?? ""));
  const formatItem = (title: string) => probe.menu(id, "Format", title).catch(() => undefined);
  const setBefore = async (before: string, after: string) => {
    if (!(await formatItem(before))?.enabled) await probe.press(id, "Format", after);
    await waitFor(async () => ((await formatItem(before))?.enabled ? true : undefined));
  };
  const changeFormat = async (sequence: string, before: string, after: string) => {
    await setBefore(before, after);
    expect((await formatItem(after))?.enabled).toBeFalsy();
    try {
      await app.runChecked(sequence);
      await waitFor(async () => ((await formatItem(after))?.enabled ? true : undefined));
    } finally {
      await setBefore(before, after);
    }
  };
  const textMode = (sequence: string, before: string, after: string) =>
    withUntitledDocument(probe, id, newDocument, () => changeFormat(sequence, before, after));

  return {
    fn: () => withUntitledDocument(probe, id, () => app.runChecked("fn")),
    fo: () => expectPanel(app, probe, id, "fo", /^Open$/),
    fs: () =>
      withUntitledDocument(probe, id, newDocument, () =>
        expectPanel(app, probe, id, "fs", /^Save$/),
      ),
    fe: () => expectPanel(app, probe, id, "fe", /^Save$/),
    sf: () => search("sf", async () => searchFocused(await probe.focus(id))),
    sr: () => search("sr", replaceControls),
    tp: () => textMode("tp", "Make Plain Text", "Make Rich Text"),
    tr: () => textMode("tr", "Make Rich Text", "Make Plain Text"),
    tv: () => changeFormat("tv", "Prevent Editing", "Allow Editing"),
    tw: () => changeFormat("tw", "Wrap to Window", "Wrap to Page"),
    ta: () => changeFormat("ta", "Wrap to Page", "Wrap to Window"),
  };
}

testBindingCoverage(import.meta.url, [...caseKeys]);

test.skipIf(!macOSUITestsEnabled)(
  "TextEdit chords operate on a local document",
  async () => {
    const guestVersion = Bun.spawnSync(["sw_vers", "-productVersion"]).stdout.toString().trim();
    expect(guestVersion).toMatch(/^27\./);
    const directory = await mkdtemp(join(tmpdir(), "chordtest-textedit-"));
    const fixture = join(directory, "Chordtest TextEdit.rtf");
    try {
      await Bun.write(fixture, String.raw`{\rtf1\ansi Chordtest document\par Second line\par}`);
      await withChordPackage(import.meta.url, (app) =>
        withMacOSProbe(async (probe) => {
          await probe.activate(id, fixture);
          await waitFor(
            async () =>
              (await probe.window(id)).title?.includes("Chordtest TextEdit") ? true : undefined,
            12_000,
          );
          try {
            for (const [sequence, run] of Object.entries(behavior(app, probe))) {
              try {
                await run();
                console.log(`TextEdit ${sequence} passed`);
              } catch (cause) {
                throw new Error(`TextEdit ${sequence} failed`, { cause });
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
