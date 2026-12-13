import { basename } from "node:path";
import { config } from "@keychord/config";

const raycast = config();

export default {
  ...raycast,
  // The native API is internal. Only the handlers need their own bundles.
  pack: raycast.pack
    .filter(({ entry }) => typeof entry !== "string" || basename(entry) !== "raycast.ts")
    .map((entry) => ({
      ...entry,
      inputOptions: { experimental: { importDefer: true } },
    })),
};
