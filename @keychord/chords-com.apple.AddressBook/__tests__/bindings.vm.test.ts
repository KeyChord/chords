import { expect } from "bun:test";
import { flattenAX, hasLabel, until, waitFor, type MacOSProbe } from "@keychord/chordtest";
import {
  expectMenuToggle,
  expectPanel,
  testScenarios,
  type Scenario,
} from "@keychord/chordtest/behavior";

const bundleId = "com.apple.AddressBook";

async function nodes(probe: MacOSProbe) {
  return flattenAX(await probe.windows(bundleId, 8));
}

const first = "Pim";
const second = "Pimx";
const menu = (probe: MacOSProbe, ...path: string[]) => probe.menu(bundleId, ...path);
const press = (probe: MacOSProbe, ...path: string[]) => probe.press(bundleId, ...path);

const searchFocused = async (probe: MacOSProbe) =>
  (await probe.focus(bundleId)).subrole === "AXSearchField";

async function leaveSearch(probe: MacOSProbe) {
  if (!(await searchFocused(probe))) return;
  await probe.key(53);
  if (!(await searchFocused(probe))) return;
  const panel = await waitFor(async () =>
    (await nodes(probe)).find(
      (node) =>
        node.role === "AXOutline" &&
        node.title === "Contact List" &&
        node.position &&
        node.size?.every((dimension) => dimension > 0),
    ),
  );
  await probe.clickNode(panel);
  if (await searchFocused(probe)) await probe.key(48);
  await until(async () => !(await searchFocused(probe)), "focus to leave the contact search field");
}

async function listsTitle(probe: MacOSProbe) {
  return flattenAX([await menu(probe, "View")]).find((node) =>
    /^(Show|Hide) Lists$/.test(node.title ?? ""),
  )?.title;
}

async function prepare(probe: MacOSProbe) {
  if (
    (await nodes(probe)).some((node) =>
      hasLabel(node, /Welcome to Contacts|What’s New in Contacts/i),
    )
  ) {
    await probe.pressControl(bundleId, "AXButton", "Continue");
  }
  await until(
    async () => (await menu(probe, "File", "New Card")).enabled === true,
    "the contacts list",
  );
}

const files = {
  fi: /^(Import|Open)$/,
  xa: /^(Save|Export)$/,
};

const scenarios: Record<string, Scenario> = {
  "creates, edits, navigates, opens, exports and deletes local contacts": {
    keys: ["nc", "ee", "g[", "g]", "vw", "xc", "ex"],
    async run(app, probe) {
      const row = (name: string) => async () =>
        (await nodes(probe)).find(
          (node) =>
            node.role === "AXRow" &&
            flattenAX(node.children ?? []).some((child) =>
              [child.title, child.value].includes(name),
            ),
        );
      const edit = async () =>
        (await nodes(probe)).some(
          (node) => node.role === "AXTextField" && node.description === "First",
        );
      const selected = async (name: string) => (await row(name)())?.selected === true;
      const nameCard = async (name: string) => {
        await until(edit, "the contact editor");
        await until(
          async () => (await probe.focus(bundleId)).description === "First",
          "the new card name field",
        );
        await probe.typeText(name);
        await probe.pressControl(bundleId, "AXButton", "Done");
        await waitFor(row(name), 10_000);
      };
      const confirmDelete = async () => {
        const confirm = (await nodes(probe)).some(
          (node) => node.role === "AXButton" && node.title === "Delete",
        );
        if (confirm) await probe.pressControl(bundleId, "AXButton", "Delete");
      };
      expect(await row(first)()).toBeUndefined();
      expect(await row(second)()).toBeUndefined();
      try {
        await app.runChecked("nc");
        await nameCard(first);
        expect(await edit()).toBe(false);

        await app.runChecked("ee");
        await until(edit, "the selected card's editor");
        await probe.pressControl(bundleId, "AXButton", "Done");
        await until(async () => !(await edit()), "the card editor to close");

        await press(probe, "File", "New Card");
        await nameCard(second);
        await until(() => selected(second), "the second fixture contact to be selected");
        await app.runChecked("g[");
        await until(() => selected(first), "the previous card to become selected");
        await app.runChecked("g]");
        await until(() => selected(second), "the next card to become selected");

        const windows = (await probe.windows(bundleId)).length;
        await app.runChecked("vw");
        await until(
          async () => (await probe.windows(bundleId)).length === windows + 1,
          "a separate contact window",
        );
        const title = (await probe.window(bundleId)).title;
        expect(title).toBeTruthy();
        await probe.closeWindow(bundleId, title!);
        await until(
          async () => (await probe.windows(bundleId)).length === windows,
          "the separate contact window to close",
        );

        await expectPanel(app, probe, bundleId, "xc", /^(Save|Export)$/);

        await app.runChecked("ex");
        await confirmDelete();
        await until(async () => !(await row(second)()), "the selected contact to be deleted");
      } finally {
        await probe.key(53);
        for (const name of [first, second]) {
          if (!(await row(name)())) continue;
          await probe.selectRow(bundleId, name);
          await press(probe, "Edit", "Delete Card");
          await confirmDelete();
          await until(async () => !(await row(name)()), "fixture contact cleanup");
        }
      }
    },
  },
  "creates a list and opens the smart list composer": {
    keys: ["nl", "ns"],
    async run(app, probe) {
      const original = await waitFor(() => listsTitle(probe));
      if (original.startsWith("Show ")) await press(probe, "View", original);
      const isNewList = async () => {
        const focused = await probe.focus(bundleId);
        return (
          focused.role === "AXTextField" &&
          /untitled|new list/i.test(String(focused.value ?? focused.title ?? ""))
        );
      };
      try {
        const sidebarRows = async () =>
          (await nodes(probe))
            .find((node) => node.role === "AXOutline" && node.id === "groupList")
            ?.children?.filter((node) => node.role === "AXRow");
        const originalRows = await waitFor(sidebarRows);
        expect(await isNewList()).toBe(false);
        await app.runChecked("nl");
        await until(isNewList, "the new list name editor");
        await probe.clickControl(bundleId, "AXStaticText", "Managed via Tart");
        await until(async () => !(await isNewList()), "the new list editor to close");
        // The sidebar can omit cell labels for an empty list.
        await until(async () => {
          const rows = await sidebarRows();
          return rows?.length === originalRows.length + 1 && rows.some((row) => row.selected);
        }, "the sidebar to contain the additional list");

        await expectPanel(app, probe, bundleId, "ns");
      } finally {
        await probe.key(53);
        const current = await listsTitle(probe);
        if (current && original !== current) await press(probe, "View", current);
      }
    },
  },
  "toggles lists and focuses contact search": {
    keys: ["vl", "jc"],
    async run(app, probe) {
      await expectMenuToggle(app, probe, bundleId, "vl", "View", /^(Show|Hide) Lists$/);

      await leaveSearch(probe);
      expect(await searchFocused(probe)).toBe(false);
      await app.runChecked("jc");
      try {
        await until(() => searchFocused(probe), "the contact search field");
      } finally {
        await leaveSearch(probe);
      }
    },
  },
  "opens the import and Contacts archive panels": {
    keys: Object.keys(files),
    async run(app, probe) {
      for (const [key, button] of Object.entries(files)) {
        const path = key === "fi" ? ["File", "Import…"] : ["File", "Export", "Contacts Archive…"];
        await leaveSearch(probe);
        await until(async () => (await menu(probe, ...path)).enabled === true, path.join(" > "));
        await expectPanel(app, probe, bundleId, key, button);
      }
    },
  },
};

testScenarios(import.meta.url, bundleId, prepare, scenarios);
