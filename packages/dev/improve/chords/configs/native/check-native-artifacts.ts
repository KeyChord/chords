import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execaSync } from "@chord/com.npmjs.execa";

type Run = ReturnType<typeof execaSync>;

/**
 * Chord loads add-ons from several packages into one process, so two packages declaring the same
 * Swift module would register duplicate Swift/Objective-C classes at runtime. Each package's
 * `Package.swift` is authored independently and cannot see the others, so uniqueness is only
 * checkable here, across the whole workspace.
 */
function checkModuleNamesAreUnique(root: string, run: Run): number {
  const manifests = run("git", [
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
    "*/Package.swift",
  ])
    .stdout.split("\0")
    .filter((file) => file && existsSync(join(root, file)));
  const owners = new Map<string, string>();
  const clashes: string[] = [];

  for (const manifest of manifests) {
    const dumped = JSON.parse(
      run("swift", ["package", "dump-package"], { cwd: join(root, dirname(manifest)) }).stdout,
    );
    for (const product of dumped.products ?? []) {
      if (!product.type?.library?.includes("dynamic")) continue;
      const existing = owners.get(product.name);
      if (existing) clashes.push(`  ${product.name}: ${existing} and ${manifest}`);
      else owners.set(product.name, manifest);
    }
  }

  if (clashes.length) {
    console.error("::error::Two packages declare the same native Swift module.");
    console.error(
      `Chord loads add-ons into one process, so module names must be unique:\n${clashes.join("\n")}`,
    );
    return 1;
  }
  return 0;
}

/**
 * The `target/` file that a committed add-on is a copy of. `vp pack` bundles each add-on under
 * `js/native/` with a content hash in its name, and copies a vendored package's add-ons under the
 * vendoring package's `js/` and `target/`, which moon doesn't rebuild.
 */
function builtAddonOf(addon: string): string {
  return addon
    .replace(/^.*\/(?:js|target)\/(?=@keychord\/)/, "")
    .replace(/\/js\/native\/(.+)-[0-9a-f]{12}\.node$/, "/target/$1.node");
}

export function checkNativeArtifacts(): number {
  if (process.platform !== "darwin") {
    console.log("[native-check] not macOS, skipping native artifact check");
    return 0;
  }

  const root = execaSync("git", ["rev-parse", "--show-toplevel"]).stdout;
  const run = execaSync({ cwd: root });
  const duplicates = checkModuleNamesAreUnique(root, run);
  if (duplicates !== 0) return duplicates;
  const addons = run("git", [
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
    "*.node",
  ])
    .stdout.split("\0")
    .filter((file) => file && existsSync(join(root, file)));
  const temporary = mkdtempSync(join(tmpdir(), "chords-native-"));
  // Mach-O UUIDs/signatures change on every build. Compare disassembled code,
  // removing otool's first line, which contains the input filename.
  const codeOf = (path: string) =>
    run("otool", ["-tV", path]).stdout.split("\n").slice(1).join("\n");
  const committedCode = new Map<string, string>();
  // A rebuild replaces all of a package's js/ and target/, and its js/ files name the hashed addons.
  const outputs = new Set(
    addons.flatMap((addon) => {
      const owner = builtAddonOf(addon).split("/target/")[0];
      return [`${owner}/js`, `${owner}/target`];
    }),
  );

  try {
    for (const addon of addons) {
      const committed = run("git", ["show", `HEAD:${addon}`], {
        encoding: "buffer",
        reject: false,
      });
      if (committed.failed) continue; // Newly added addons have no HEAD version.
      const path = join(temporary, "committed.node");
      writeFileSync(path, committed.stdout);
      committedCode.set(addon, codeOf(path));
    }
    for (const output of outputs)
      cpSync(join(root, output), join(temporary, output), { recursive: true });

    run("moon", ["run", ":build-native"], { stdio: "inherit" });
    const rebuiltCode = new Map<string, string | undefined>();
    for (const built of new Set([...committedCode.keys()].map(builtAddonOf)))
      rebuiltCode.set(built, existsSync(join(root, built)) ? codeOf(built) : undefined);
    const stale = [...committedCode]
      .filter(([addon, code]) => rebuiltCode.get(builtAddonOf(addon)) !== code)
      .map(([addon]) => addon);
    if (stale.length) {
      console.error(
        "::error::Committed native artifacts are out of date with their Swift sources.",
      );
      console.error(
        `Rebuilding produced different machine code for:\n${stale.map((addon) => `  ${addon}`).join("\n")}`,
      );
      console.error(
        "Rebuild the packages that vendor them too, then commit the results:\n    vp run build\n    git add @keychord/*/js @keychord/*/target",
      );
      return 1;
    }

    // Put back the pre-check files, preserving any local edits.
    for (const output of outputs) {
      rmSync(join(root, output), { recursive: true });
      cpSync(join(temporary, output), join(root, output), { recursive: true });
    }
    console.log("[native-check] native artifacts are up to date");
    return 0;
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
