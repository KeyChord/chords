import { expect, spyOn, test } from "bun:test";
import { collectFailures } from "../behavior";

test("a failed case does not stop later ones, and finish reports every failure", async () => {
  using _log = spyOn(console, "log").mockImplementation(() => {});
  using _error = spyOn(console, "error").mockImplementation(() => {});
  const { check, finish } = collectFailures("App");
  const cause = new Error("no window");
  const ran: string[] = [];
  await check("a", () => Promise.reject(cause));
  await check("b", async () => ran.push("b"));
  await check("c", () => Promise.reject("no menu"));
  expect(ran).toEqual(["b"]);
  expect(finish).toThrow("App a: Error: no window\nApp c: no menu");
});

test("finish passes when every case did", () => {
  expect(collectFailures("App").finish).not.toThrow();
});
