import assert from "node:assert/strict";
import { waitFor } from "@keychord/chordtest/macos";
import builtMenuHandler from "../js/menu.js";
import buildSelectionHandler from "../js/selection.js";

// Exercise the production bundle with the source API's overloads.
const buildMenuHandler = builtMenuHandler as typeof import("../src/js/menu").default;

const output = process.env.MENU_FIXTURE_OUTPUT!;
// Chord takes this ID from a chords file's `executables`, so macOS knows no app by it.
const focusedAppId = "dev.keychord.bare-menu-fixture";
async function recorded(expected: string) {
  await waitFor(async () => ((await Bun.file(output).text()) === expected ? true : undefined));
}

await waitFor(async () => ((await Bun.file(output).exists()) ? true : undefined));
const menu = buildMenuHandler();
// The handler rejects until the fixture has become frontmost.
let failure: unknown;
await waitFor(() =>
  menu.call({ focusedAppId }, "BY_PATH", ["Format", "Fixture Action"]).then(
    () => true,
    (error) => void (failure = error),
  ),
).catch(() => {
  throw failure;
});
await recorded("Fixture Action");
// An app named by the chord is never replaced with the frontmost one.
await assert.rejects(
  buildMenuHandler(focusedAppId)("BY_PATH", ["Format", "Fixture Action"]),
  /could not be launched/,
);
await buildSelectionHandler().call({ focusedAppId, event: null }, "INPUT", "[2.");
await recorded("opened:File");
console.log("bare executable integration passed");
