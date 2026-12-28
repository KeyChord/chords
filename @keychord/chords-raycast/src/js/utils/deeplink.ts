export function commandDeeplink(value: string): string {
  const url = new URL(value);
  if (
    url.protocol !== "raycast:" ||
    url.hostname !== "extensions" ||
    url.pathname.split("/").filter(Boolean).length !== 3 ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new TypeError(
      "Expected a Raycast command deeplink: raycast://extensions/owner/extension/command",
    );
  return url.href;
}
