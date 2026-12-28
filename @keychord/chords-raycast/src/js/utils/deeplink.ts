export function commandDeeplink(value: string): string {
  const url = URL.parse(value);
  if (
    url?.protocol !== "raycast:" ||
    url.hostname !== "extensions" ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    !/^\/[^/]+\/[^/]+\/[^/]+$/.test(url.pathname)
  )
    throw new TypeError(
      "Expected a Raycast command deeplink: raycast://extensions/owner/extension/command",
    );
  return url.href;
}
