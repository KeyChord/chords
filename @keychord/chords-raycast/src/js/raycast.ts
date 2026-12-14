import { loadRaycast, type RaycastState as NativeRaycastState } from "./generated/raycast.ts";

/**
 * What has the keyboard in Raycast (Swift's `RaycastState` record). A field Swift leaves `nil` is
 * missing here, as it was when the state crossed as JSON.
 */
export type RaycastState = {
  [Key in keyof NativeRaycastState]?: NonNullable<NativeRaycastState[Key]>;
};

const native = loadRaycast();

/** Starts listening for Raycast's changes. Pair with `unwatchRaycast`. */
export async function watchRaycast(): Promise<void> {
  await native.watch();
}

export async function unwatchRaycast(): Promise<void> {
  await native.unwatch();
}

/**
 * Resolves `true` when Raycast next changes (its window, focus or text), or `false` once
 * `remainingMs` has passed. A change since the last call resolves at once, so none is missed
 * between reading the state and waiting.
 */
export async function nextRaycastChange(remainingMs: number): Promise<boolean> {
  return native.nextChange(remainingMs);
}

/** Opens Raycast as `open -b` does, without starting a process. */
export async function openRaycast(): Promise<void> {
  await native.open();
}

export async function readRaycastState(): Promise<RaycastState> {
  const state = await native.readState();
  return Object.fromEntries(
    Object.entries(state).filter(([, value]) => value !== null),
  ) as RaycastState;
}

export async function setRaycastSearch(query: string, remainingMs: number): Promise<void> {
  await native.setSearch(query, remainingMs);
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
  return (await native.navigateBack(previous ?? null, remainingMs)) ?? undefined;
}

/** Sends Return to Raycast while its search field holds `query`. */
export async function activateRaycastSearch(query: string, remainingMs: number): Promise<void> {
  await native.activateSearch(query, remainingMs);
}
