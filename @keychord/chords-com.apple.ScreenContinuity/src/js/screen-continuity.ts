import { parseClickSequence, resolveClickSequence } from "@keychord/chords-click/sequence";
import { clickMirroredScreen, getMirroredScreen } from "./utils/screen-continuity-native";

let pending = Promise.resolve();

export default function buildScreenContinuityHandler(mode: "TAP" | "HOVER" = "TAP") {
  return function click(sequence: string): Promise<void> {
    // Validate now, including the tail, before loading native code or requesting input.
    let positions: ReturnType<typeof parseClickSequence>;
    try {
      positions =
        mode === "HOVER"
          ? parseClickSequence(sequence, "MOVE", 36)
          : sequence.startsWith("-")
            ? parseClickSequence(sequence.slice(1), "DRAG", 36)
            : parseClickSequence(sequence, undefined, 36);
      if (mode === "HOVER" && positions.some((point) => point.click !== "MOVE" || point.hold)) {
        throw new TypeError("Hover accepts coordinate pairs without click, drag or hold modifiers");
      }
    } catch (error) {
      return Promise.reject(error);
    }

    const action = pending.then(async () => {
      const screen = await getMirroredScreen();
      const points = resolveClickSequence(positions, screen, mode !== "HOVER");
      await clickMirroredScreen(screen, points, mode === "HOVER");
    });
    // A failed sequence must not prevent the next chord from running.
    pending = action.catch(() => {});
    return action;
  };
}
