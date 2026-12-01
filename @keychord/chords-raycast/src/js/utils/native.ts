export type RaycastState = {
  bundleId?: string;
  role?: string;
  placeholder?: string;
  description?: string;
  focused?: boolean;
  value?: string;
  /** Whether Raycast has a window open; missing when that could not be read. */
  windowOpen?: boolean;
};

// Direct command launches need neither a native addon nor Accessibility access.
let addon: Promise<typeof import("./raycast.node")> | undefined;
const native = async () => (await (addon ??= import("./raycast.node"))).default;

/** Starts listening for Raycast's changes. Pair with `unwatchRaycast`. */
export async function watchRaycast(): Promise<void> {
  await (await native()).watch();
}

export async function unwatchRaycast(): Promise<void> {
  await (await native()).unwatch();
}

/**
 * Resolves `true` when Raycast next changes (its window, focus or text), or `false` once
 * `remainingMs` has passed. A change since the last call resolves at once, so none is missed
 * between reading the state and waiting.
 */
export async function nextRaycastChange(remainingMs: number): Promise<boolean> {
  return JSON.parse(await (await native()).nextChange(remainingMs));
}

/** Opens Raycast as `open -b` does, without starting a process. */
export async function openRaycast(): Promise<void> {
  await (await native()).open();
}

export async function readRaycastState(): Promise<RaycastState> {
  return JSON.parse(await (await native()).readState());
}

export async function setRaycastSearch(query: string, remainingMs: number): Promise<void> {
  await (await native()).setSearch(query, remainingMs);
}

/**
 * Presses Back in a view other than Root Search, unless that view is `previous`, the one
 * Back was last pressed in. Resolves the view's fingerprint, or `undefined` without a view
 * to leave.
 */
export async function navigateRaycastBack(
  previous: string | undefined,
  remainingMs: number,
): Promise<string | undefined> {
  return (await (await native()).navigateBack(previous ?? "", remainingMs)) || undefined;
}

/** Sends Return to Raycast while its search field holds `query`. */
export async function activateRaycastSearch(query: string, remainingMs: number): Promise<void> {
  await (await native()).activateSearch(query, remainingMs);
}
