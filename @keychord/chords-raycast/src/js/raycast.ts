// Direct deeplinks do not need the native addon or Accessibility access.
import defer * as native from "./utils/native";
import type { RaycastState } from "./utils/native";

const bundleId = "com.raycast.macos";

export function isRaycastInputFocused(state: RaycastState): boolean {
  return (
    state.bundleId === bundleId &&
    state.focused === true &&
    (state.role === "AXTextField" || state.role === "AXSearchField") &&
    /^Search for apps (?:and|or) commands(?:[.\u2026]|$)/i.test(
      state.placeholder || state.description || "",
    )
  );
}

function commandDeeplink(value: string): string {
  const url = new URL(value);
  if (
    url.protocol !== "raycast:" ||
    url.hostname !== "extensions" ||
    url.pathname.split("/").filter(Boolean).length !== 3 ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new TypeError(
      "Expected a Raycast command deeplink: raycast://extensions/owner/extension/command",
    );
  return url.href;
}

/**
 * Reads Raycast's state now and after each of its changes until `ready` accepts one, and
 * resolves that state. Resolves `undefined` at the deadline. Nothing here waits on a clock:
 * Raycast says when it has changed.
 */
async function raycastState(
  deadline: number,
  ready: (state: RaycastState) => boolean,
  meanwhile?: (state: RaycastState) => Promise<void>,
): Promise<RaycastState | undefined> {
  for (;;) {
    const state = await native.readRaycastState();
    if (performance.now() >= deadline) return undefined;
    if (ready(state)) return state;
    await meanwhile?.(state);
    if (!(await native.nextRaycastChange(deadline - performance.now()))) return undefined;
  }
}

/**
 * Open Raycast's first result for `query`, as typing it into Raycast and pressing Return
 * does. `open: false` searches a Raycast that is already opening; native integration tests
 * use it.
 */
export async function searchRaycast(
  query: string,
  timeoutMs = 5_000,
  deadline = performance.now() + timeoutMs,
  { open = true }: { open?: boolean } = {},
): Promise<void> {
  // Before Raycast is opened, so its first changes are not missed.
  await native.watchRaycast();
  try {
    if (open) await native.openRaycast();

    let previousNavigation: string | undefined;
    const initial = await raycastState(deadline, isRaycastInputFocused, async (state) => {
      // Raycast reopened in the view it was left in: go back until Root Search shows.
      // Only another view's search field counts. While Raycast opens, the keyboard
      // briefly belongs to its window, and reading the whole window then would hold
      // up every launch.
      const inAnotherView =
        state.bundleId === bundleId &&
        state.focused === true &&
        (state.role === "AXTextField" || state.role === "AXSearchField");
      if (!inAnotherView) return;
      previousNavigation =
        (await native.navigateRaycastBack(previousNavigation, deadline - performance.now())) ??
        previousNavigation;
    });
    if (!initial)
      throw new Error(`Raycast's search input did not receive focus within ${timeoutMs}ms`);
    if (!query) return;

    // The search field's state, or `undefined` while Raycast is in front but names no
    // focused element, as it does for a moment whenever it redraws: its next change
    // says more. Another app or another element having the keyboard is a real loss.
    const searchField = (state: RaycastState, during: string): RaycastState | undefined => {
      if (isRaycastInputFocused(state)) return state;
      if (state.bundleId === bundleId && !state.focused) return undefined;
      throw new Error(`Raycast's search input lost focus ${during}`);
    };

    // Re-entering the same text can preserve Raycast's old row selection. See the search
    // cleared first, so the new query starts at its first ranked result.
    if (initial.value === query) {
      await native.setRaycastSearch("", deadline - performance.now());
      const cleared = await raycastState(
        deadline,
        (state) => searchField(state, "while resetting selection")?.value === "",
      );
      if (!cleared)
        throw new Error(`Raycast's previous selection did not reset within ${timeoutMs}ms`);
    }

    // One AXValue assignment replaces the entire query, avoiding races between
    // Select All and individual Unicode key events (including a dropped first letter).
    // It returns before Raycast has applied it, and a Return sent now could overtake the
    // text. Seeing the field hold the query means Raycast has started that search.
    await native.setRaycastSearch(query, deadline - performance.now());
    const entered = await raycastState(
      deadline,
      (state) => searchField(state, "before activation")?.value === query,
    );
    if (!entered) throw new Error(`Raycast did not take the query within ${timeoutMs}ms`);

    // Raycast holds a Return that arrives during a search until that search's results are
    // in, then opens the first of them: the same guarantee it gives fast typing. It is
    // sent once. A second could run something twice.
    await native.activateRaycastSearch(query, deadline - performance.now());

    // Raycast acted once it steps aside or shows something other than Root Search.
    const acted = await raycastState(
      deadline,
      (state) =>
        state.bundleId !== bundleId ||
        state.windowOpen === false ||
        // A state read while the view is being replaced can name no focused element.
        (state.focused === true && !isRaycastInputFocused(state)),
    );
    if (!acted) {
      throw new Error(
        `Raycast did not open a result for “${query}” within ${timeoutMs}ms. It drops Return when its search takes longer than 300 ms`,
      );
    }
  } finally {
    await native.unwatchRaycast();
  }
}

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
