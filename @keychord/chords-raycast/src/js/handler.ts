import { commandDeeplink } from "./utils/deeplink";
import { searchRaycast } from "./utils/search";

// The native integration test exercises the packaged search implementation.
export { searchRaycast };

/** Prefer official command deeplinks; use Accessibility only for arbitrary root-search queries. */
export default function buildRaycastHandler(
  timeoutMs = 5_000,
  commands: Record<string, string> = {},
) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("Raycast's timeout must be a positive integer in milliseconds");
  }
  const directCommands = new Map(
    Object.entries(commands).map(([query, url]) => [query, commandDeeplink(url)]),
  );
  let pending: { query: string; action: Promise<void> } | undefined;

  async function open(args: string[]): Promise<void> {
    const child = Bun.spawn(["/usr/bin/open", ...args], {
      stdout: "ignore",
      stderr: "pipe",
      timeout: timeoutMs,
    });
    const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    if (exitCode !== 0)
      throw new Error(`Unable to open Raycast (exit ${exitCode}): ${stderr.trim()}`);
  }

  async function run(query: string): Promise<void> {
    const direct =
      directCommands.get(query) ?? (/^raycast:/i.test(query) ? commandDeeplink(query) : undefined);
    if (direct) {
      // URL delivery is the supported external interface. Raycast controls command
      // execution and any first-use confirmation; never fall back after delivery.
      await open([direct]);
      return;
    }
    await searchRaycast(query, timeoutMs);
  }

  return function raycast(query = ""): Promise<void> {
    if (typeof query !== "string")
      return Promise.reject(new TypeError("Raycast's query must be a string"));
    if (pending?.query === query) return pending.action;
    const previous = pending?.action;
    const action = (
      previous ? previous.catch(() => {}).then(() => run(query)) : run(query)
    ).finally(() => {
      if (pending?.action === action) pending = undefined;
    });
    pending = { query, action };
    return action;
  };
}
