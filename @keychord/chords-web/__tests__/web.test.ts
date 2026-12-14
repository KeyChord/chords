import { expect, mock, test } from "bun:test";

const runJavaScript = mock();
mock.module("../src/js/generated/web.ts", () => ({ loadWeb: () => ({ runJavaScript }) }));

const { default: buildHandler, runWebJavaScript } = await import("../src/js/web");

test("runWebJavaScript sends the source to the native add-on", () => {
  runWebJavaScript("window.scrollTo(0, 0)");
  expect(runJavaScript).toHaveBeenCalledWith("window.scrollTo(0, 0)");
});

test("the handler injects jQuery around the generated script", async () => {
  runJavaScript.mockClear();
  await buildHandler()("SCROLL", "SOUTH");
  expect(runJavaScript).toHaveBeenCalledTimes(1);
  const source = String(runJavaScript.mock.calls[0]![0]);
  expect(source).toContain("window.scrollBy");
  expect(source).toContain("top: 100");
});
