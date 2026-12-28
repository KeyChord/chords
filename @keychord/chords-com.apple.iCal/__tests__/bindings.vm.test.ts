import { expect } from "bun:test";
import { flattenAX, hasLabel, until, waitFor, type MacOSProbe } from "@keychord/chordtest";
import {
  expectMenuToggle,
  expectPanel,
  testScenarios,
  type Scenario,
} from "@keychord/chordtest/behavior";

const bundleId = "com.apple.iCal";

async function nodes(probe: MacOSProbe) {
  return flattenAX(await probe.windows(bundleId, 8));
}

const fixture = "Pim";
const menu = (probe: MacOSProbe, ...path: string[]) => probe.menu(bundleId, ...path);
const press = (probe: MacOSProbe, ...path: string[]) => probe.press(bundleId, ...path);

async function prepare(probe: MacOSProbe) {
  if (
    (await nodes(probe)).some((node) =>
      hasLabel(node, /Welcome to Calendar|What’s New in Calendar/i),
    )
  ) {
    await probe.pressControl(bundleId, "AXButton", "Continue");
  }
  await until(
    async () => (await menu(probe, "View", "By Month")).enabled === true,
    "the calendar views",
  );
}

const views = { vd: "By Day", vw: "By Week", vm: "By Month", vy: "By Year" };
const panels = { vs: "Calendar List", vn: "Notifications" };
const files = {
  fi: /^(Import|Open)$/,
  xa: /^(Save|Export)$/,
};

async function currentView(probe: MacOSProbe) {
  const view = await menu(probe, "View").catch((error: unknown) => {
    if (error instanceof Error && error.message.includes("The app has no menu bar")) return;
    throw error;
  });
  if (!view) return;
  const choices = Object.values(views);
  return flattenAX([view]).find((node) => node.mark && choices.includes(node.title ?? ""))?.title;
}

const scenarios: Record<string, Scenario> = {
  "selects day, week, month and year views": {
    keys: Object.keys(views),
    async run(app, probe) {
      const choices = Object.values(views);
      const current = () => currentView(probe);
      const original = await waitFor(current);
      try {
        for (const [key, label] of Object.entries(views)) {
          if ((await current()) === label) {
            const other = choices.find((choice) => choice !== label)!;
            await press(probe, "View", other);
            await until(async () => (await current()) === other, other);
          }
          await app.runChecked(key);
          await until(async () => (await current()) === label, label);
        }
      } finally {
        await press(probe, "View", original);
      }
    },
  },
  "navigates to the previous and next months, today and the date picker": {
    keys: ["g[", "g]", "gt", "gd"],
    async run(app, probe) {
      const original = await waitFor(() => currentView(probe));
      const today = new Date();
      const showsMonth = async (offset: number) => {
        const date = new Date(today.getFullYear(), today.getMonth() + offset, 1);
        const month = date.toLocaleString("en-US", { month: "long" });
        const year = String(date.getFullYear());
        return (await nodes(probe)).some(
          (node) =>
            ["AXStaticText", "AXHeading", "AXWindow"].includes(node.role ?? "") &&
            [node.title, node.value, node.description].some(
              (text) => text === month || text === month + " " + year,
            ),
        );
      };
      await press(probe, "View", "By Month");
      await press(probe, "View", "Go to Today");
      await until(() => showsMonth(0), "the current month in the month view");
      const datePicker = async () =>
        (await probe.focus(bundleId)).role === "AXDateTimeArea" ||
        (await nodes(probe)).some((node) => node.role === "AXDateField");
      const closeDatePicker = async () => {
        if (await datePicker()) await probe.pressControl(bundleId, "AXButton", "Cancel");
      };
      try {
        for (const [key, offset] of [
          ["g[", -1],
          ["g]", 0],
          ["g]", 1],
          ["gt", 0],
        ] as const) {
          await app.runChecked(key);
          await until(() => showsMonth(offset), "month offset " + offset + " after " + key);
        }
        await app.runChecked("gd");
        await until(datePicker, "the Go to Date picker");
        await closeDatePicker();
        await until(async () => !(await datePicker()), "the date picker to close");
      } finally {
        await closeDatePicker();
        await press(probe, "View", "Go to Today");
        await press(probe, "View", original);
      }
    },
  },
  "creates, inspects and deletes a local event": {
    keys: ["ne", "ei", "ex"],
    async run(app, probe) {
      const event = async () =>
        (await nodes(probe)).find(
          (node) => node.role === "AXStaticText" && node.description?.startsWith(fixture + ". "),
        );
      const floatingInfo = async () =>
        (await probe.windows(bundleId, 8)).find(
          (window) =>
            window.subrole === "AXUnknown" &&
            flattenAX([window]).some(({ id, value }) => id === "title-field" && value === fixture),
        );
      const closeEventInfo = async () => {
        const window = await floatingInfo();
        if (window) {
          const close = window.children?.find(
            ({ role, description }) => role === "AXButton" && description === "Close Window",
          );
          if (!close) throw new Error("The event info window has no close button");
          await probe.clickNode(close);
          await until(
            async () => !(await floatingInfo()),
            "the floating event info window to close",
          );
        }
        if ((await probe.focus(bundleId)).id === "title-field") await probe.key(53);
      };
      const selectEvent = async (action: string) => {
        const item = await waitFor(async () => {
          const found = await event();
          return found?.position && found.size ? found : undefined;
        });
        await probe.clickNode(item);
        await until(async () => Boolean((await menu(probe, "Edit", action)).enabled), action);
      };
      const original = await waitFor(() => currentView(probe));
      await press(probe, "View", "By Day");
      await press(probe, "View", "Go to Today");
      expect(await event()).toBeUndefined();
      try {
        await app.runChecked("ne");
        await until(
          async () => (await probe.focus(bundleId)).id === "QuickEventCell",
          "the quick event entry",
        );
        const quickEntry = fixture + " today at 3pm";
        const entered = async () => (await probe.focus(bundleId)).value === quickEntry || undefined;
        await probe.typeText(quickEntry);
        if (!(await waitFor(entered, 1_500).catch(() => undefined))) {
          expect((await probe.focus(bundleId)).id).toBe("QuickEventCell");
          await probe.setFocusedText(bundleId, quickEntry);
        }
        await until(async () => Boolean(await entered()), "the entered event description");
        await probe.key(36);
        await until(async () => Boolean(await event()), "the event titled " + fixture);
        await closeEventInfo();

        await selectEvent("Get Info");
        await app.runChecked("ei");
        await until(async () => Boolean(await floatingInfo()), "the selected event's info window");
        await closeEventInfo();

        await selectEvent("Delete");
        await app.runChecked("ex");
        await until(async () => !(await event()), "the selected event to be deleted");
      } finally {
        if (await event()) {
          await closeEventInfo();
          await selectEvent("Delete");
          await press(probe, "Edit", "Delete");
          await until(async () => !(await event()), "fixture event cleanup");
        }
        await press(probe, "View", original);
      }
    },
  },
  "toggles the calendar list and notifications and focuses search": {
    keys: [...Object.keys(panels), "je"],
    async run(app, probe) {
      for (const [key, label] of Object.entries(panels)) {
        const title = new RegExp(`^(Show|Hide) ${label}$`);
        await expectMenuToggle(app, probe, bundleId, key, "View", title);
      }

      const focused = async () => (await probe.focus(bundleId)).subrole === "AXSearchField";
      expect(await focused()).toBe(false);
      await app.runChecked("je");
      try {
        await until(focused, "the event search field");
      } finally {
        await probe.key(53);
      }
    },
  },
  "opens the import and calendar archive panels": {
    keys: Object.keys(files),
    async run(app, probe) {
      for (const [key, button] of Object.entries(files)) {
        await expectPanel(app, probe, bundleId, key, button);
      }
    },
  },
};

testScenarios(import.meta.url, bundleId, prepare, scenarios);
