import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, expect, test, vi, onTestFinished } from "@chord/com.npmjs.vite-plus/test";

const execaSync = vi.fn();
vi.doMock("@chord/com.npmjs.execa", () => ({ execaSync }));
const { checkNativeArtifacts } = await import("#check-native-artifacts");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  execaSync.mockReset();
});

test("skips native tools outside macOS", () => {
  vi.stubGlobal("process", { ...process, platform: "linux" });
  expect(checkNativeArtifacts()).toBe(0);
  expect(execaSync).not.toHaveBeenCalled();
});

const MENU = "@keychord/chords-menu";
const TRIPLE = "aarch64-apple-darwin";
const BUILT = `${MENU}/target/${TRIPLE}/menu/menu.node`;
const BUNDLED = `${MENU}/js/native/${TRIPLE}/menu/menu-0123456789ab.node`;
const REBUNDLED = `${MENU}/js/native/${TRIPLE}/menu/menu-ba9876543210.node`;
const VENDORED = [`@keychord/chords-app/target/${BUILT}`, `@keychord/chords-app/js/${BUNDLED}`];

/**
 * Check a fixture whose files hold their machine code as `<build>:<code>`. moon relinks only
 * chords-menu, which gives its bundled copy a new name even when the code is the same.
 */
function checkFixture(committed: Record<string, string>, rebuiltCode: string) {
  vi.stubGlobal("process", { ...process, platform: "darwin" });
  const root = mkdtempSync(join(tmpdir(), "native-check-test-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const write = (file: string, content: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  };
  for (const [file, code] of Object.entries(committed)) write(file, `local:${code}`);
  write(`${MENU}/js/menu.js`, "local handler");
  write("pkg/Package.swift", "fixture");
  const run = vi.fn((command: string, args: string[]) => {
    if (command === "git" && args[0] === "ls-files")
      return {
        stdout:
          args.at(-1) === "*/Package.swift"
            ? "retired/Package.swift\0pkg/Package.swift\0"
            : ["retired/retired.node", ...Object.keys(committed), ""].join("\0"),
      };
    if (command === "swift") {
      return {
        stdout: JSON.stringify({
          products: [{ name: "ANativeA", type: { library: ["dynamic"] } }],
        }),
      };
    }
    if (command === "git" && args[0] === "show")
      return {
        stdout: Buffer.from(`committed:${committed[args[1]!.slice("HEAD:".length)]}`),
        failed: false,
      };
    if (command === "moon") {
      rmSync(join(root, MENU, "js"), { recursive: true });
      write(`${MENU}/js/menu.js`, "rebuilt handler");
      write(BUILT, `rebuilt:${rebuiltCode}`);
      write(REBUNDLED, `rebuilt:${rebuiltCode}`);
      return { stdout: "" };
    }
    if (command === "otool") {
      const code = readFileSync(resolve(root, args[1]!), "utf8").split(":")[1];
      return { stdout: `${args[1]}:\n${code}` };
    }
    throw new Error(`Unexpected command: ${command} ${args.join(" ")}`);
  });
  execaSync.mockImplementation((command: unknown) =>
    typeof command === "string" ? { stdout: root } : run,
  );
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const status = checkNativeArtifacts();
  const reported = errors.mock.calls.flat().join("\n");
  const stale = Object.keys(committed).filter((file) => reported.includes(`  ${file}`));
  return { root, status, stale };
}

const allWith = (code: string) =>
  Object.fromEntries([BUILT, BUNDLED, ...VENDORED].map((file) => [file, code]));

test("passes and puts the local files back when a relink changes no machine code", () => {
  const { root, status, stale } = checkFixture(allWith("same"), "same");
  expect(stale).toEqual([]);
  expect(status).toBe(0);
  expect(readFileSync(join(root, BUILT), "utf8")).toBe("local:same");
  expect(readFileSync(join(root, BUNDLED), "utf8")).toBe("local:same");
  expect(readFileSync(join(root, MENU, "js/menu.js"), "utf8")).toBe("local handler");
  expect(existsSync(join(root, REBUNDLED))).toBe(false);
});

test("reports every copy and keeps the rebuild when the machine code changed", () => {
  const { root, status, stale } = checkFixture(allWith("old"), "new");
  expect(status).toBe(1);
  expect(stale).toEqual([BUILT, BUNDLED, ...VENDORED]);
  expect(readFileSync(join(root, BUILT), "utf8")).toBe("rebuilt:new");
});

test("reports vendored copies that are older than the add-on they were copied from", () => {
  const { status, stale } = checkFixture(
    { [BUILT]: "new", [BUNDLED]: "new", [VENDORED[0]!]: "old", [VENDORED[1]!]: "old" },
    "new",
  );
  expect(status).toBe(1);
  expect(stale).toEqual(VENDORED);
});

test("fails when two packages declare the same native module", () => {
  vi.stubGlobal("process", { ...process, platform: "darwin" });
  const root = mkdtempSync(join(tmpdir(), "native-check-test-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  for (const pkg of ["one", "two"]) {
    mkdirSync(join(root, pkg));
    writeFileSync(join(root, pkg, "Package.swift"), "fixture");
  }
  const dumped = {
    stdout: JSON.stringify({ products: [{ name: "Clash", type: { library: ["dynamic"] } }] }),
  };
  const run = vi.fn((command: string, args: string[]) => {
    if (command === "git" && args[0] === "ls-files")
      return { stdout: "one/Package.swift\0two/Package.swift\0" };
    if (command === "swift") return dumped;
    throw new Error(`Unexpected command: ${command} ${args.join(" ")}`);
  });
  execaSync.mockImplementation((command: unknown) =>
    typeof command === "string" ? { stdout: root } : run,
  );
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(checkNativeArtifacts()).toBe(1);
  expect(errors.mock.calls.flat().join("\n")).toContain("Clash");
  // The duplicate check runs before any rebuild.
  expect(run).not.toHaveBeenCalledWith("moon", expect.anything(), expect.anything());
});

test("moon rebuilds every package with native code, so none is checked against itself", () => {
  const root = new URL("../../../../../../../", import.meta.url);
  const listed = readFileSync(new URL(".moon/workspace.yml", root), "utf8");
  const native = readdirSync(new URL("@keychord/", root)).filter((name) =>
    existsSync(new URL(`@keychord/${name}/Package.swift`, root)),
  );
  expect(native.length).toBeGreaterThan(0);
  for (const name of native) {
    expect(listed).toContain(`"@keychord/${name}"`);
    const task = readFileSync(new URL(`@keychord/${name}/moon.yml`, root), "utf8");
    // Without these inputs, moon would skip the rebuild after a change to them.
    expect(task).toContain('"rex/**/*"');
    if (existsSync(new URL(`@keychord/${name}/Package.resolved`, root)))
      expect(task).toContain('"Package.resolved"');
  }
});
