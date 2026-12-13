import { config } from "@keychord/config";

const raycast = config();

export default {
  ...raycast,
  pack: raycast.pack.map((entry) => ({
    ...entry,
    inputOptions: { experimental: { importDefer: true } },
  })),
};
