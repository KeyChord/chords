// Run with a Chord binary that services MainActor on its CLI main thread:
// bun __tests__/check.ts <chord>
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const chord = process.argv[2];
if (!chord) throw new Error("usage: bun __tests__/check.ts <chord>");
const directory = mkdtempSync(join(tmpdir(), "chord-menu-test-"));
const app = join(directory, "MenuFixture.app");
const binary = join(app, "Contents/MacOS/MenuFixture");
const output = join(directory, "result.txt");
const run = (command: string[], timeout?: number) => {
  const result = Bun.spawnSync(command, {
    env: { ...process.env, MENU_FIXTURE_OUTPUT: output },
    stdio: ["ignore", "inherit", "inherit"],
    timeout,
  });
  if (!result.success) throw new Error(`${command[0]} failed`);
};

try {
  mkdirSync(join(app, "Contents/MacOS"), { recursive: true });
  const info = {
    CFBundleIdentifier: "dev.keychord.menu-fixture",
    CFBundleName: "MenuFixture",
    CFBundleExecutable: "MenuFixture",
    CFBundlePackageType: "APPL",
  };
  await Bun.write(
    join(app, "Contents/Info.plist"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict>${Object.entries(info)
      .map(([key, value]) => `<key>${key}</key><string>${value}</string>`)
      .join("")}</dict></plist>\n`,
  );
  const fixture = join(import.meta.dir, "MenuFixture.swift");
  run(["swiftc", "-parse-as-library", fixture, "-o", binary]);
  const opened = Bun.spawn(["open", "-W", "-n", "--env", `MENU_FIXTURE_OUTPUT=${output}`, app]);
  try {
    for (let i = 0; i < 100 && !(await Bun.file(output).exists()); i++) {
      if (opened.exitCode !== null) throw new Error("fixture exited before becoming ready");
      await Bun.sleep(50);
    }
    run([resolve(chord), "bun", join(import.meta.dir, "menu.integration.ts")], 30_000);
  } finally {
    const pid = Bun.file(`${output}.pid`);
    if (await pid.exists()) process.kill(Number(await pid.text()), "SIGTERM");
    await Promise.race([opened.exited, Bun.sleep(5_000)]);
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
