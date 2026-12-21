import { FAILSAFE_SCHEMA, loadAll } from "js-yaml";
import { tap } from "chord";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

/** Where Warp keeps the shortcuts its user changed. Chord only reads it. */
function configuredKeybindingsPath(): string {
  if (process.platform === "darwin") return join(homedir(), ".warp", "keybindings.yaml");
  if (process.platform === "win32") {
    const root = Bun.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
    return join(root, "warp", "Warp", "config", "keybindings.yaml");
  }
  const xdg = Bun.env.XDG_CONFIG_HOME;
  const root = xdg && isAbsolute(xdg) ? xdg : join(homedir(), ".config");
  return join(root, "warp-terminal", "keybindings.yaml");
}

// Chord injects the base key and Shift separately for shifted punctuation.
const shiftedKeys = new Map(
  Object.entries({
    "~": "`",
    "!": "1",
    "@": "2",
    "#": "3",
    $: "4",
    "%": "5",
    "^": "6",
    "&": "7",
    "*": "8",
    "(": "9",
    ")": "0",
    _: "-",
    "+": "=",
    "{": "[",
    "}": "]",
    "|": "\\",
    ":": ";",
    '"': "'",
    "<": ",",
    ">": ".",
    "?": "/",
  }),
);
const warpModifiers = new Set(["alt", "cmd", "ctrl", "meta", "shift", "super"]);

function configuredShortcut(binding: string): string {
  return binding
    .trim()
    .split(/\s+/)
    .map((keystroke) => {
      const separator = keystroke.endsWith("--")
        ? keystroke.length - 2
        : keystroke === "-"
          ? -1
          : keystroke.lastIndexOf("-");
      const modifiers = separator < 0 ? [] : keystroke.slice(0, separator).split("-");
      const key = keystroke.slice(separator + 1).toLowerCase();
      if (!key || modifiers.some((modifier) => !warpModifiers.has(modifier))) {
        throw new Error(`Invalid Warp shortcut: ${binding}`);
      }
      const unshifted = shiftedKeys.get(key);
      if (unshifted && !modifiers.includes("shift")) modifiers.push("shift");
      return [...modifiers, unshifted ?? (key === "numpadenter" ? "NumpadEnter" : key)].join("+");
    })
    .join(" ");
}

function configuredWarpHandler(keybindingsPath: string) {
  return async function command(action: string, defaultShortcut?: string): Promise<boolean> {
    const contents = await Bun.file(keybindingsPath)
      .text()
      .catch((error: unknown) => {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return "";
        throw error;
      });
    const documents = loadAll(contents, null, { schema: FAILSAFE_SCHEMA });
    const keybindings = documents[0];
    if (
      documents.length > 1 ||
      (keybindings && (typeof keybindings !== "object" || Array.isArray(keybindings)))
    ) {
      throw new Error(`Invalid Warp keybindings file: ${keybindingsPath}`);
    }
    const binding =
      keybindings && Object.hasOwn(keybindings, action)
        ? (keybindings as Record<string, unknown>)[action]
        : undefined;
    if (binding !== undefined && typeof binding !== "string") {
      throw new Error(`Invalid Warp keybinding for ${action}`);
    }
    const shortcut =
      binding === undefined
        ? defaultShortcut
        : binding === "none"
          ? undefined
          : configuredShortcut(binding);
    if (!shortcut) throw new Error(`Assign a keyboard shortcut to ${action} in Warp's settings.`);
    await tap(shortcut);
    return true;
  };
}

export default function buildWarpHandler(keybindingsPath = configuredKeybindingsPath()) {
  return configuredWarpHandler(keybindingsPath);
}
