import { buildSpotifyBarJavaScript, type SpotifyBarAction } from "./now-playing";
import { buildSpotifyNavigationJavaScript, type SpotifyNavigationAction } from "./navigation";
import { buildSpotifyNowPlayingJavaScript, type SpotifyNowPlayingAction } from "./now-playing-view";
import { domSource, type Dom } from "./spotify/dom";

const ACTIONS = [
  "MORE",
  "REMOVE",
  "QUEUE",
  "EXCLUDE",
  "JAM",
  "SONG_RADIO",
  "ARTIST",
  "ALBUM",
  "CREDITS",
  "COPY_LINK",
  "EMBED",
] as const;
export type SpotifyTrackAction = (typeof ACTIONS)[number];

// Serialized into Spotify's renderer; keep every dependency inside this function.
async function runInPage(
  action: SpotifyTrackAction,
  index: number,
  { visible, waitFor }: Dom,
): Promise<string> {
  try {
    if (location.hostname !== "xpui.app.spotify.com") {
      throw new Error("The selected page is not the Spotify desktop app.");
    }

    function available(element: HTMLElement | undefined, label: string): HTMLElement {
      if (
        !element ||
        !visible(element) ||
        element.hasAttribute("disabled") ||
        element.getAttribute("aria-disabled") === "true"
      ) {
        throw new Error(`The ${label} action is unavailable for playlist track #${index}.`);
      }
      return element;
    }

    const menus = () =>
      [...document.querySelectorAll<HTMLElement>('[role="menu"]')].filter(visible);
    const items = (menu: HTMLElement) =>
      [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter(
        (item) => item.closest('[role="menu"]') === menu,
      );
    const label = (item: HTMLElement) => item.textContent?.replace(/\s+/g, " ").trim();

    const list = document.querySelector<HTMLElement>(
      'main [data-testid="playlist-page"] [data-testid="track-list"]',
    );
    if (!list || !visible(list)) {
      throw new Error("Open a Spotify playlist before using playlist chords.");
    }
    const row = [...list.querySelectorAll<HTMLElement>('[data-testid="tracklist-row"]')].find(
      // Spotify counts the column header as row 1, even when tracks are virtualized.
      (track) =>
        Number(track.closest('[role="row"][aria-rowindex]')?.getAttribute("aria-rowindex")) ===
        index + 1,
    );
    if (!row || !visible(row)) {
      throw new Error(`Playlist track #${index} is not loaded. Scroll it into view first.`);
    }

    // Dismiss any previous track's menu before opening this track's menu.
    for (const menu of menus().reverse()) {
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    }
    await waitFor(
      () => (menus().length === 0 ? true : undefined),
      "Could not dismiss the previous Spotify menu.",
    );
    row.scrollIntoView({ block: "nearest" });
    available(
      row.querySelector<HTMLElement>('[data-testid="more-button"]') ?? undefined,
      "More",
    ).click();
    const menu = await waitFor(
      () => menus().find((candidate) => items(candidate).length > 0),
      `Spotify did not open the menu for playlist track #${index}.`,
    );
    if (action === "MORE") return JSON.stringify({ ok: true });

    const labels: Record<Exclude<SpotifyTrackAction, "MORE">, string[]> = {
      REMOVE: [
        "Remove from this playlist",
        "Remove from playlist",
        ...(list.getAttribute("aria-label") === "Liked Songs"
          ? ["Remove from Liked Songs", "Remove from your Liked Songs"]
          : []),
      ],
      QUEUE: ["Add to queue"],
      EXCLUDE: ["Exclude from your taste profile"],
      JAM: ["Start a Jam"],
      SONG_RADIO: ["Go to song radio"],
      ARTIST: ["Go to artist"],
      ALBUM: ["Go to album"],
      CREDITS: ["View credits"],
      COPY_LINK: ["Copy link to Song", "Copy song link"],
      EMBED: ["Embed track"],
    };
    const wanted = labels[action];
    let scope = menu;
    if (action === "COPY_LINK" || action === "EMBED") {
      const share = available(
        items(menu).find((item) => label(item) === "Share"),
        "Share",
      );
      // Spotify opens submenus on hover, rather than on click.
      share.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      scope = await waitFor(
        () =>
          menus().find(
            (candidate) =>
              candidate !== menu &&
              items(candidate).some((item) => wanted.includes(label(item) ?? "")),
          ),
        `The ${wanted[0]} action is unavailable for playlist track #${index}.`,
      );
    }
    available(
      wanted.map((text) => items(scope).find((item) => label(item) === text)).find(Boolean),
      wanted[0],
    ).click();
    return JSON.stringify({ ok: true });
  } catch (error) {
    return JSON.stringify({ ok: false, error: (error as Error).message });
  }
}

export type SpotifyAction =
  | SpotifyTrackAction
  | SpotifyBarAction
  | SpotifyNavigationAction
  | SpotifyNowPlayingAction;

export function buildSpotifyJavaScript(action: SpotifyAction, index?: string | number): string {
  if (action === "LIKED_SONGS") return buildSpotifyNavigationJavaScript();
  if (action.startsWith("NP_")) {
    return buildSpotifyNowPlayingJavaScript(action as SpotifyNowPlayingAction);
  }
  if (action.startsWith("BAR_")) {
    return buildSpotifyBarJavaScript(action as SpotifyBarAction, index);
  }
  if (!(ACTIONS as readonly string[]).includes(action)) {
    throw new Error(`Unknown Spotify action: ${action}`);
  }
  if (typeof index === "string" && !/^\d+$/.test(index)) {
    throw new Error("Playlist track number must be a positive safe integer.");
  }
  const target = Number(index);
  if (!Number.isSafeInteger(target) || target < 1) {
    throw new Error("Playlist track number must be a positive safe integer.");
  }
  return `(${runInPage.toString()})(${JSON.stringify(action)}, ${target}, ${domSource})`;
}
