import { afterEach, beforeEach, expect, test } from "bun:test";
import { chmod, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import buildAction from "../src/js/jetbrains";

const originalTmpDir = Bun.env.TMPDIR;
let tmp: string;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "chords-jetbrains-test-"));
  Bun.env.TMPDIR = tmp;
});

afterEach(async () => {
  if (originalTmpDir === undefined) delete Bun.env.TMPDIR;
  else Bun.env.TMPDIR = originalTmpDir;
  await rm(tmp, { recursive: true, force: true });
});

/** Stands in for the IDE's launcher: `$2` is the script, whose result file is next to it. */
async function launcher(body: string): Promise<string> {
  const path = join(tmp, "ide");
  await Bun.write(path, `#!/bin/sh\nresult="\${2%.groovy}.txt"\n${body}\n`);
  await chmod(path, 0o755);
  return path;
}

test("runs an action and leaves no files behind", async () => {
  await buildAction(await launcher('grep -q NextTab "$2" && printf "" > "$result"'))("NextTab");
  expect(await readdir(tmp)).toEqual(["ide"]);
});

test("says why an action did not run", async () => {
  const refused = buildAction(await launcher('printf "It is not available." > "$result"'));
  await expect(refused("NextTab")).rejects.toThrow("NextTab failed: It is not available.");

  const broken = buildAction(await launcher("echo no license >&2; exit 1"));
  await expect(broken("NextTab")).rejects.toThrow("NextTab failed: no license");
  expect(await readdir(tmp)).toEqual(["ide"]);
});

test("builds without a launcher path, which only the importing files have", () => {
  expect(() => buildAction("")("NextTab")).toThrow("IDE binpath must be provided");
});
