import { join } from "node:path";
import { expect, test } from "bun:test";
import { chordPattern, expandPlaceholders, type ChordPlaceholders } from "../patterns";

type Action = Record<string, unknown> & { name?: string };
type ChordsFile = {
  name?: string;
  import?: { file: string }[];
  placeholders?: ChordPlaceholders;
  on?: Record<string, { file?: string }>;
  chords?: Record<string, Action | Action[]>;
};
type Chord = { key: string; raw: string; action: Action };
/** Event name to the script that handles it. */
type Handlers = Map<string, string | undefined>;

const root = Bun.fileURLToPath(new URL("../../../../", import.meta.url));
const paths = [...new Bun.Glob("@keychord/*/chords/**/*.toml").scanSync({ cwd: root })]
  .map((path) => path.replaceAll("\\", "/"))
  // Another package's chords, linked in so they can be imported.
  .filter((path) => !path.includes("/chords/@"))
  .sort();
const files = new Map<string, ChordsFile>();
const unreadable: string[] = [];
await Promise.all(
  paths.map(async (path) => {
    try {
      files.set(path, Bun.TOML.parse(await Bun.file(join(root, path)).text()) as ChordsFile);
    } catch (error) {
      unreadable.push(`${path}: ${error}`);
    }
  }),
);

const packageOf = (path: string) => path.split("/").slice(0, 2).join("/");
/** Files for one app load on their own; others are only imported by those. */
const isShared = (path: string) => !/\/(?:macos|windows|linux)\.toml$/.test(path);

/** A file's chords and handlers with those of the files it imports, as Chord merges them. */
function resolve(path: string, problems: string[] = [], seen = new Set<string>()) {
  const chords = new Map<string, Chord>();
  const handlers: Handlers = new Map();
  const file = files.get(path);
  if (!file || seen.has(path)) return { chords, handlers };
  seen.add(path);
  for (const { file: imported } of file.import ?? []) {
    const target = `${packageOf(path)}/chords/${imported}`;
    if (!files.has(target)) problems.push(`${path}: imports ${imported}, which doesn't exist`);
    const merged = resolve(target, problems, seen);
    for (const [key, chord] of merged.chords) chords.set(key, chord);
    for (const [event, script] of merged.handlers) handlers.set(event, script);
  }
  for (const [event, handler] of Object.entries(file.on ?? {})) handlers.set(event, handler.file);
  for (const [raw, value] of Object.entries(file.chords ?? {})) {
    const action = Array.isArray(value) ? value[0] : value;
    if (!action || typeof action !== "object") {
      problems.push(`${path}: ${raw} is not a table`);
      continue;
    }
    const key = expandPlaceholders(raw, file.placeholders);
    chords.set(key, { key, raw, action });
  }
  return { chords, handlers };
}

/** What `check` finds in every chord that Chord could load. */
function problemsOf(check: (chord: Chord, handlers: Handlers, path: string) => string[]) {
  const problems: string[] = [];
  for (const path of files.keys()) {
    const { chords, handlers } = resolve(path);
    for (const chord of chords.values()) {
      if (chord.raw.startsWith("?")) continue;
      for (const problem of check(chord, handlers, path))
        problems.push(`${path}: ${chord.raw}: ${problem}`);
    }
  }
  return problems;
}

test("every chords file parses, has a name and imports files that exist", () => {
  expect(paths.length).toBeGreaterThan(300);
  expect(unreadable).toEqual([]);
  const problems = new Set<string>();
  for (const [path, file] of files) {
    if (!file.name && !isShared(path)) problems.add(`${path}: has no name`);
    const found: string[] = [];
    resolve(path, found);
    for (const problem of found) problems.add(problem);
  }
  expect([...problems]).toEqual([]);
});

test("every chord has a name and does something", () => {
  const problems = problemsOf(({ action }) => {
    const acts = Object.keys(action).some(
      (property) => ["shortcut", "shell", "builtin"].includes(property) || property[0] === "@",
    );
    return [
      ...(action.name ? [] : ["has no name"]),
      ...(acts ? [] : ["has no action, so it would do nothing"]),
    ];
  });
  expect(problems).toEqual([]);
});

test("every handler that a chord calls is declared and has its script", async () => {
  const scripts = new Set<string>();
  for (const path of files.keys())
    for (const script of resolve(path).handlers.values())
      if (script) scripts.add(`${packageOf(path)}/js/${script}`);
  const missing = new Set<string>();
  await Promise.all(
    [...scripts].map(async (script) => {
      if (!(await Bun.file(join(root, script)).exists())) missing.add(script);
    }),
  );
  const problems = problemsOf(({ action }, handlers, path) =>
    Object.entries(action).flatMap(([property, args]) => {
      if (property[0] !== "@") return [];
      const event = /^@(?:input|init|keydown|keyup|keypress):([^=]+)(?:=.+)?$/.exec(property)?.[1];
      if (!event) return [`${property} is not an event that Chord knows`];
      if (!Array.isArray(args)) return [`${property} must be an array of arguments`];
      // The files that import a shared file may declare its handlers.
      if (!handlers.has(event)) return isShared(path) ? [] : [`nothing handles ${property}`];
      const script = `${packageOf(path)}/js/${handlers.get(event)}`;
      return missing.has(script) ? [`${property} needs ${script}, which doesn't exist`] : [];
    }),
  );
  expect(problems).toEqual([]);
});

test("captures refer to groups that the chord's key has", () => {
  const problems = problemsOf(({ key, action }) => {
    let groups: number;
    try {
      groups = new RegExp(`${chordPattern(key).source}|`).exec("")!.length - 1;
    } catch {
      return ["is not a valid pattern"];
    }
    return Object.entries(action).flatMap(([property, args]) => {
      if (property === "shortcut" && /\$\d/.test(String(args)))
        return [`a shortcut can't use captures (${args})`];
      if (property[0] !== "@" || !Array.isArray(args)) return [];
      return args.flatMap((arg) => {
        const capture = typeof arg === "string" ? /\$(\d+)/.exec(arg) : null;
        if (!capture) return [];
        // Chord only replaces an argument that is a capture and nothing else.
        if (capture[0] !== arg) return [`${JSON.stringify(arg)} would be passed as it is`];
        return Number(capture[1]) > groups ? [`${arg} has no group in the key`] : [];
      });
    });
  });
  expect(problems).toEqual([]);
});

test("every package's committed js/package.json.js matches its package.json and chords", async () => {
  const outdated: string[] = [];
  const bundles = [...new Bun.Glob("@keychord/*/js/package.json.js").scanSync({ cwd: root })];
  expect(bundles.length).toBeGreaterThan(90);
  for (const bundle of bundles) {
    const directory = join(root, bundle, "../..");
    const chords: Record<string, any> = {};
    for (const path of new Bun.Glob("**/*.toml").scanSync({ cwd: join(directory, "chords") })) {
      const folders = path.replaceAll("\\", "/").split("/");
      const file = folders.pop()!;
      let folder = chords;
      for (const name of folders) folder = folder[name] ??= {};
      folder[file] = Bun.TOML.parse(await Bun.file(join(directory, "chords", path)).text());
    }
    const packageJson = await Bun.file(join(directory, "package.json")).json();
    const { default: bundled } = await import(join(root, bundle));
    // Rebuild these with `vp pack`, or all of them with `vp run build`.
    if (!Bun.deepEquals(bundled, { ...packageJson, chords })) outdated.push(bundle);
  }
  expect(outdated).toEqual([]);
});
