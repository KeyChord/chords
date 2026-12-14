import { expect, mock, test } from "bun:test";

const switchSpace = mock(async (_command: string) => {});
mock.module("../src/js/generated/spaces.ts", () => ({ loadSpaces: () => ({ switchSpace }) }));

const { default: buildSpaceHandler } = await import("../src/js/spaces");

test("each command goes to the native add-on, one at a time and in order", async () => {
  const order: string[] = [];
  switchSpace.mockImplementation(async (command: string) => {
    order.push(`start ${command}`);
    await Promise.resolve();
    order.push(`end ${command}`);
  });
  const handler = buildSpaceHandler();
  await Promise.all([handler("NEXT"), handler("3")]);
  expect(order).toEqual(["start NEXT", "end NEXT", "start 3", "end 3"]);
});

test("a failed switch rejects its own call and does not stop the next one", async () => {
  switchSpace.mockReset();
  switchSpace.mockRejectedValueOnce(new Error("Desktop 9 does not exist"));
  switchSpace.mockResolvedValueOnce(undefined);
  const handler = buildSpaceHandler();
  const failed = handler("9");
  const next = handler("PREVIOUS");
  await expect(failed).rejects.toThrow("Desktop 9 does not exist");
  await next;
  expect(switchSpace.mock.calls.map(([command]) => command)).toEqual(["9", "PREVIOUS"]);
});
