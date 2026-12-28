import { expect, test } from "bun:test";

interface Chord {
  shortcut?: string;
  "@input:command"?: [string];
}

async function readChords(path: string) {
  const file = new URL(`../chords/${path}`, import.meta.url);
  const { chords } = Bun.TOML.parse(await Bun.file(file).text()) as {
    chords: Record<string, Chord | Chord[]>;
  };
  return chords;
}

test.each(["vscode.desktop.toml", "com/microsoft/VSCode/macos.toml"])(
  "each split direction has its own action in %s",
  async (path) => {
    const chords = await readChords(path);
    const actions = ["sl", "sr", "su", "sd", "so"].map((keys) => {
      const chord = chords[keys] as Chord;
      return chord.shortcut ?? chord["@input:command"]?.[0];
    });
    expect(new Set(actions).size).toBe(5);
  },
);

test.each([
  "vscode.desktop.toml",
  "com/microsoft/VSCode/linux.toml",
  "com/microsoft/VSCode/macos.toml",
])("chords send well-formed command ids in %s", async (path) => {
  const chords = await readChords(path);
  const ids = Object.values(chords)
    .flat()
    .flatMap((chord) => chord["@input:command"] ?? []);
  expect(ids).not.toBeEmpty();
  expect(ids.filter((id) => !/^[a-z][A-Za-z0-9.]*$/.test(id))).toEqual([]);
});
