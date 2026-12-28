import { expect } from "bun:test";
import {
  flattenAX,
  hasLabel,
  until,
  waitFor,
  type AXNode,
  type ChordApp,
  type MacOSProbe,
} from "@keychord/chordtest";
import {
  expectMenuChoices,
  expectMenuToggle,
  expectPanel,
  testScenarios,
  type Scenario,
} from "@keychord/chordtest/behavior";

const bundleId = "com.apple.reminders";

async function nodes(probe: MacOSProbe) {
  return flattenAX(await probe.windows(bundleId, 8));
}

const fixture = "Pim";
const menu = (probe: MacOSProbe, ...path: string[]) => probe.menu(bundleId, ...path);
const press = (probe: MacOSProbe, ...path: string[]) => probe.press(bundleId, ...path);
const completedToggle = async (probe: MacOSProbe) =>
  flattenAX([await menu(probe, "View")]).find((node) =>
    ["Show Completed", "Hide Completed"].includes(node.title ?? ""),
  )?.title;

async function prepare(probe: MacOSProbe) {
  await until(async () => {
    const current = await nodes(probe);
    if (current.some((node) => node.value === "Enable iCloud Syncing?")) {
      await probe.pressControl(bundleId, "AXButton", "Not Now");
      return false;
    }
    const welcome = current.some((node) =>
      hasLabel(node, /Welcome to Reminders|What’s New in Reminders|Never Miss a Reminder/i),
    );
    if (welcome) {
      const button = current.find(
        (node) =>
          node.role === "AXButton" &&
          ["Continue", "Get Started", "Done"].includes(node.title ?? ""),
      );
      if (button?.position && button.size && button.enabled !== false) {
        await probe.clickNode(button);
      }
      return false;
    }
    return (await menu(probe, "File", "New Reminder").catch(() => undefined))?.enabled === true;
  }, "a writable reminder list");
}

const layouts = { vl: "as List", vb: "as Columns" };
const sorts = { sd: "Due Date", st: "Title" };

async function selectModes(
  app: ChordApp,
  probe: MacOSProbe,
  path: string[],
  choices: Record<string, string>,
) {
  const options = Object.values(choices);
  const available = flattenAX([await menu(probe, ...path)]).filter((node) =>
    options.includes(node.title ?? ""),
  );
  if (available.length === options.length && available.every((node) => node.enabled === false)) {
    for (const key of Object.keys(choices))
      await app.expectFailure(key, /Menu item .* is disabled/);
    return;
  }
  await expectMenuChoices(app, probe, bundleId, path, choices);
}

const scenarios: Record<string, Scenario> = {
  "opens the list composer and focuses search": {
    keys: ["nl", "jr"],
    async run(app, probe) {
      await expectPanel(app, probe, bundleId, "nl");

      const focused = async () => (await probe.focus(bundleId)).subrole === "AXSearchField";
      expect(await focused()).toBe(false);
      await app.runChecked("jr");
      try {
        await until(focused, "the search field to receive focus");
      } finally {
        await probe.key(53);
      }
    },
  },
  "changes layout and sort order": {
    keys: [...Object.keys(layouts), ...Object.keys(sorts)],
    async run(app, probe) {
      await selectModes(app, probe, ["View"], layouts);
      await selectModes(app, probe, ["View", "Sort By"], sorts);
    },
  },
  "shows completed reminders and toggles the sidebar": {
    keys: ["vc", "vs"],
    async run(app, probe) {
      const original = await waitFor(() => completedToggle(probe));
      if (original === "Hide Completed") await press(probe, "View", original);
      await until(
        async () => (await completedToggle(probe)) === "Show Completed",
        "completed items to be hidden",
      );
      try {
        await app.runChecked("vc");
        await until(
          async () => (await completedToggle(probe)) === "Hide Completed",
          "completed items to be shown",
        );
      } finally {
        const current = await completedToggle(probe);
        if (current && current !== original) await press(probe, "View", current);
      }
      await expectMenuToggle(app, probe, bundleId, "vs", "View", /^(Show|Hide) Sidebar$/);
    },
  },
  "creates, schedules, completes and deletes a local reminder": {
    keys: ["nr", "ed", "ec", "ex"],
    async run(app, probe) {
      const reminder = async () =>
        (await nodes(probe)).find(
          (node) =>
            node.role === "AXRow" &&
            flattenAX(node.children ?? []).some((child) =>
              [child.title, child.value].includes(fixture),
            ),
        );
      const rowExists = async () => Boolean(await reminder());
      const selectReminder = async () => {
        const target = await waitFor(async () => {
          const row = await reminder();
          return row?.position && row.size ? row : undefined;
        });
        await probe.clickNode(target);
        await until(async () => {
          const row = await reminder();
          return Boolean(
            row && (row.selected || flattenAX(row.children ?? []).some((node) => node.focused)),
          );
        }, "the fixture reminder to receive focus");
      };
      const cancelListRemoval = async () => {
        if (
          !(await nodes(probe)).some(
            ({ value }) => value === "This will delete all reminders in this list.",
          )
        )
          return false;
        await probe.clickControl(bundleId, "AXButton", "Cancel");
        return true;
      };
      const toggle = () => completedToggle(probe);
      const original = await waitFor(toggle);
      if (original === "Hide Completed") await press(probe, "View", original);
      await until(
        async () => (await toggle()) === "Show Completed",
        "completed reminders to be hidden",
      );
      expect(await rowExists()).toBe(false);
      try {
        await app.runChecked("nr");
        await until(
          async () => (await probe.focus(bundleId)).role === "AXTextField",
          "the new reminder title editor",
        );
        await probe.typeText(fixture);
        const titleEntered = async () =>
          (await probe.focus(bundleId)).value === fixture || undefined;
        if (!(await waitFor(titleEntered, 1_500).catch(() => undefined))) {
          await probe.copyText(fixture);
          if ((await probe.focus(bundleId)).value) await press(probe, "Edit", "Select All");
          await press(probe, "Edit", "Paste");
          await until(
            async () => (await titleEntered()) === true,
            "the fixture title in the editor",
          );
        }
        await probe.key(36);
        await until(rowExists, "the fixture reminder");
        await prepare(probe);
        await selectReminder();

        await app.runChecked("ed");
        await until(async () => {
          const row = await reminder();
          return flattenAX(row ? [row] : []).some((node) => hasLabel(node, /\bToday\b/));
        }, "the reminder to display a due date of Today");

        const dismissSchedulingPrompt = async () => {
          if ((await probe.front()) !== bundleId) return false;
          const focus = await probe.focus(bundleId);
          if (
            focus.role !== "AXButton" ||
            focus.title !== "Continue" ||
            !focus.enabled ||
            !focus.focused ||
            !focus.position ||
            !focus.size
          )
            return false;
          await probe.clickNode(focus);
          await until(
            async () => (await probe.focus(bundleId)).title !== "Continue",
            "the scheduling prompt to close",
          );
          await selectReminder();
          await probe.selectRow(bundleId, fixture);
          return true;
        };
        if (!(await dismissSchedulingPrompt())) await selectReminder();
        const canComplete = async () =>
          (await menu(probe, "Edit", "Mark as Completed")).enabled === true;
        if (!(await canComplete()) && (await probe.focus(bundleId)).role === "AXTextField") {
          await probe.key(53);
        }
        let enabledSince = 0;
        const completionReady = async () => {
          if ((await dismissSchedulingPrompt()) || !(await canComplete())) {
            enabledSince = 0;
            return false;
          }
          if (!enabledSince) enabledSince = Date.now();
          return Date.now() - enabledSince >= 350;
        };
        if (!(await canComplete())) await probe.selectRow(bundleId, fixture);
        await until(completionReady, "Mark as Completed for the selected reminder").catch(
          async (cause) => {
            throw new Error(
              "The fixture reminder is not ready to complete: " +
                JSON.stringify({
                  focus: await probe.focus(bundleId),
                  row: await reminder(),
                }),
              { cause },
            );
          },
        );
        try {
          await app.runChecked("ec");
        } catch (error) {
          if (
            !(error instanceof Error) ||
            !/Menu item "Mark as Completed".*is disabled/.test(error.message) ||
            !(await rowExists())
          )
            throw error;
          // Chord did not dispatch the disabled command. Re-select the same reminder.
          await selectReminder();
          await probe.selectRow(bundleId, fixture);
          enabledSince = 0;
          await until(completionReady, "Mark as Completed after reselecting the fixture");
          await app.runChecked("ec");
        }
        const completed = (row: AXNode) =>
          flattenAX([row]).some(({ description }) =>
            /^Completed(?:,|$)|^Mark as Incomplete$/.test(description ?? ""),
          );
        await until(async () => {
          const row = await reminder();
          return !row || completed(row);
        }, "the fixture reminder to become completed").catch(async (cause) => {
          throw new Error(
            "Reminders did not complete the fixture: " +
              JSON.stringify({ row: await reminder(), completedView: await toggle() }),
            { cause },
          );
        });
        if ((await toggle()) === "Show Completed") await press(probe, "View", "Show Completed");
        await until(async () => {
          const row = await reminder();
          return Boolean(row && completed(row));
        }, "the completed reminder to be visible");
        await selectReminder();
        await app.runChecked("ex");
        await until(async () => {
          if (await cancelListRemoval()) throw new Error("Delete targeted the reminder list");
          return !(await rowExists());
        }, "the deleted reminder to leave the completed list");
      } finally {
        await cancelListRemoval();
        if (await rowExists()) await prepare(probe);
        if ((await toggle()) === "Show Completed") await press(probe, "View", "Show Completed");
        if (await rowExists()) {
          await selectReminder();
          await press(probe, "Edit", "Delete");
          await until(async () => {
            if (await cancelListRemoval()) throw new Error("Cleanup targeted the reminder list");
            return !(await rowExists());
          }, "fixture reminder cleanup");
        }
        const current = await toggle();
        if (current && current !== original) await press(probe, "View", current);
      }
    },
  },
};

testScenarios(import.meta.url, bundleId, prepare, scenarios);
