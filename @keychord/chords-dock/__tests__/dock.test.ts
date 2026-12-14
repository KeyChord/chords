import { expect, mock, test } from "bun:test";

const runDockItem = mock().mockResolvedValue(undefined);
mock.module("../src/js/generated/application.ts", () => ({
  loadApplication: () => ({ runDockItem }),
}));
const { default: buildDockHandler } = await import("../src/js/dock");

test("a Dock item number and action go to the native add-on as a number", async () => {
  await buildDockHandler()("3");
  await buildDockHandler()("12", "LEFT");
  expect(runDockItem.mock.calls).toEqual([
    [3, "FOCUS"],
    [12, "LEFT"],
  ]);
});

test.each(["0", "-1", "1.5", "a", "", "9007199254740992"])(
  "Dock item %p is rejected before native code",
  async (index) => {
    runDockItem.mockClear();
    await expect(buildDockHandler()(index)).rejects.toThrow(RangeError);
    expect(runDockItem).not.toHaveBeenCalled();
  },
);
