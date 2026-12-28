import { loadWindow } from "./generated/window.ts";
import { parseWindowDimensions, type WindowAction } from "./utils/window-dimensions";

export type WindowHandlerAction = WindowAction | "CYCLE" | "SPACE";
/** The single dimension (`WIDTH`, `HEIGHT`) or coordinate (`X`, `Y`) a named axis chord sets. */
export type WindowAxis = "WIDTH" | "HEIGHT" | "X" | "Y";

type WindowHandlerThis = { focusedAppId?: string; focusedWindowId?: number | null; input?: string };

export default function buildWindowHandler() {
  let pending = Promise.resolve();
  const enqueue = (operation: () => Promise<void>) => {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  };
  return function window(
    this: WindowHandlerThis | void,
    action: WindowHandlerAction,
    expression: string,
    axis?: WindowAxis,
  ): Promise<void> {
    let request: string;
    const appId = this?.focusedAppId;
    // Chord selects the window once per run, so every repetition of `3=ws]` or `3=wd=`
    // acts on it even after the first move shifts focus or the user switches windows.
    const windowId = this?.focusedWindowId ?? null;
    try {
      if (windowId !== null && (!Number.isSafeInteger(windowId) || windowId < 0))
        throw new TypeError("Expected a window number");
      if (action === "SPACE") {
        if (
          expression !== "NEXT" &&
          expression !== "PREVIOUS" &&
          (!/^[1-9]\d*$/.test(expression) || !Number.isSafeInteger(Number(expression)))
        )
          throw new TypeError("Expected a positive Space number, NEXT, or PREVIOUS");
        return enqueue(() => loadWindow().moveWindowToSpace(appId, windowId, expression));
      }
      if (action === "CYCLE") {
        if (expression !== "NEXT" && expression !== "PREVIOUS")
          throw new TypeError("Unknown window cycle direction");
        // Each repetition cycles on from the window the previous one focused.
        return enqueue(() => loadWindow().cycleWindows(appId, expression));
      }
      // Named axis chords pass their axis from the TOML, because the prefix before the typed
      // input is the user's choice in Settings and can't be parsed back out of it.
      if (axis !== undefined) {
        const position = action === "POSITION";
        const dimensions =
          action === "DIMENSIONS" ||
          action === "DIMENSIONS_INCREASE" ||
          action === "DIMENSIONS_DECREASE";
        if (
          !(position
            ? axis === "X" || axis === "Y"
            : dimensions && (axis === "WIDTH" || axis === "HEIGHT"))
        )
          throw new TypeError(`Unknown ${action} axis ${JSON.stringify(axis)}`);
        const { height: value } = parseWindowDimensions(action, `h${expression}`);
        request = JSON.stringify(
          axis === "WIDTH" || axis === "X" ? { width: value } : { height: value },
        );
      } else request = JSON.stringify(parseWindowDimensions(action, expression));
    } catch (error) {
      if (error instanceof TypeError) {
        error.message += ` (received ${JSON.stringify(this?.input ?? expression)})`;
      }
      return Promise.reject(error);
    }
    return enqueue(() => loadWindow().runWindowAction(appId, windowId, action, request));
  };
}
