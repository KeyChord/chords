import { loadMenu } from "./generated/menu.ts";

type MediaKey = "BRIGHTNESS_UP" | "BRIGHTNESS_DOWN" | "VOLUME_UP" | "VOLUME_DOWN" | "VOLUME_MUTE";

export default function buildMediaKeyHandler() {
  return function media(key: MediaKey): Promise<void> {
    return loadMenu().pressMediaKey(key);
  };
}
