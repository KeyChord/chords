import { runLiveSplitDevTools, type LiveSplitTarget } from "./devtools";
import { buildActionQueue } from "./queue";

export function buildDevToolsHandler(port: number, mode: LiveSplitTarget) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("The LiveSplit One debugging port must be an integer between 1 and 65535.");
  }
  return buildActionQueue((body) => runLiveSplitDevTools(body, port, mode));
}
