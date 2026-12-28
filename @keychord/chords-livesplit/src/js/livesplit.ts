import { runLiveSplitJavaScript } from "./livesplit/bridge";
import { buildActionQueue } from "./livesplit/queue";

// Relative to the built js/livesplit.js; the bridge is committed in the package's target/.
const bridgeLibrary = Bun.fileURLToPath(
  new URL(
    "../target/aarch64-apple-darwin/livesplit-bridge/livesplit-bridge.dylib",
    import.meta.url,
  ),
);

export default function buildHandler(processName = "LiveSplit One") {
  if (typeof processName !== "string" || !processName.trim() || processName.includes("/")) {
    throw new Error("The LiveSplit One process name must be a non-empty executable name.");
  }
  return buildActionQueue((body) =>
    runLiveSplitJavaScript(body, { processName, library: bridgeLibrary }),
  );
}
