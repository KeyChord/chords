import { expect, test } from "bun:test";

interface Chord {
  shortcut?: string;
  "@input:command"?: [string];
}

async function readChords(platform: string) {
  const file = new URL(`../chords/com/microsoft/VSCode/${platform}.toml`, import.meta.url);
  const { chords } = Bun.TOML.parse(await Bun.file(file).text()) as {
    chords: Record<string, Chord | Chord[]>;
  };
  return chords;
}

test.each(["linux", "macos", "windows"])(
  "each split direction has its own action on %s",
  async (platform) => {
    const chords = await readChords(platform);
    const actions = ["sl", "sr", "su", "sd", "so"].map((keys) => {
      const chord = chords[keys] as Chord;
      return chord.shortcut ?? chord["@input:command"]?.[0];
    });
    expect(new Set(actions).size).toBe(5);
  },
);

test.each(["linux", "macos", "windows"])(
  "chords send well-formed command ids on %s",
  async (platform) => {
    const chords = await readChords(platform);
    const ids = Object.values(chords)
      .flat()
      .flatMap((chord) => chord["@input:command"] ?? []);
    expect(ids).not.toBeEmpty();
    expect(ids.filter((id) => !/^[a-z][A-Za-z0-9.]*$/.test(id))).toEqual([]);
  },
);
