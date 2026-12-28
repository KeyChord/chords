import { clickPoints, type ClickBounds } from "@keychord/chords-click";
import { mouse } from "chord";
import type { ClickPoint, ScreenBounds } from "@keychord/chords-click/sequence";
import { loadScreenContinuity } from "../generated/screenContinuity.ts";
import { clampDevicePoints } from "./screen-continuity-points";

export type MirroredScreen = ClickBounds & { windowBounds: ScreenBounds };

export async function getMirroredScreen(): Promise<MirroredScreen> {
  return JSON.parse(await loadScreenContinuity().getScreenBounds());
}

export async function clickMirroredScreen(
  screen: MirroredScreen,
  points: ClickPoint[],
  hover: boolean,
) {
  // Hover must not continue a button held by an earlier tap/drag sequence.
  if (hover) await mouse({ action: "up" });
  // Points use the device rectangle; native routing and movement checks use
  // the containing window, including its toolbar and bezel.
  await clickPoints(
    { ...screen.windowBounds, windowId: screen.windowId },
    hover
      ? points.map(({ x, y }) => ({ x, y, click: "MOVE" as const }))
      : clampDevicePoints(points, screen),
    () => loadScreenContinuity().validateScreenBounds(JSON.stringify(screen)),
  );
}
