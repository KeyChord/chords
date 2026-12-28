import { runCommand } from "@keychord/chordtest/macos";

type Entry = {
  role?: string;
  identifier?: string;
  title?: string;
  description?: string;
  value?: number;
  enabled?: boolean;
  frame?: { x: number; y: number; width: number; height: number };
  x?: number;
  y?: number;
  notch?: boolean;
  autoHideMenuBar?: boolean;
  menuBarVisible?: boolean;
};

/** Compiles ControlCenterProbe.swift to `binary` and returns a function that runs it. */
export async function buildProbe(binary: string) {
  const source = Bun.fileURLToPath(new URL("./ControlCenterProbe.swift", import.meta.url));
  await runCommand(["swiftc", source, "-o", binary], { timeout: 120_000 });
  return async function probe(...args: string[]): Promise<Entry[]> {
    const { stdout } = await runCommand([binary, ...args]);
    return stdout ? JSON.parse(stdout) : [];
  };
}
