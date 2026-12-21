// package.json
var name = "@keychord/chords-spotify";
var displayName = "Spotify";
var version = "0.0.1";
var description = "Chords for the Spotify desktop app.";
var categories = ["Media"];
var repository = {
  type: "git",
  url: "https://github.com/KeyChord/chords-spotify",
};
var type = "module";
var scripts = { test: "bun test --isolate" };
var devDependencies = {
  "@chord/com.npmjs.types__node": "workspace:*",
  "@keychord/chordtest": "workspace:*",
  "@keychord/config": "catalog:",
  "@keychord/tsconfig": "catalog:",
  "@types/bun": "^1.4.3",
  "happy-dom": "^21.0.1",
};
var packageManager = "pnpm@12.11.2";
var chords = {
  com: {
    spotify: {
      client: {
        "linux.toml": {
          name: "Spotify",
          executables: ["spotify", "spotify-client", "com.spotify.Client"],
          import: [{ file: "spotify.desktop.toml" }],
        },
        "macos.toml": {
          name: "Spotify",
          on: { spotify: { file: "spotify.js" } },
          chords: {
            "?g": { name: "Goto" },
            "g/": {
              name: "Goto: Search",
              shortcut: "cmd+k",
            },
            gh: {
              name: "Goto: Home",
              shortcut: "alt+shift+h",
            },
            gls: {
              name: "Goto: Liked Songs",
              "@input:spotify": ["LIKED_SONGS"],
            },
            gl: {
              name: "Goto: Library",
              shortcut: "alt+shift+0",
            },
            glpl: {
              name: "Goto: Library > Playlists",
              shortcut: "alt+shift+1",
            },
            glpo: {
              name: "Goto: Library > Podcasts",
              shortcut: "alt+shift+2",
            },
            glal: {
              name: "Goto: Library > Albums",
              shortcut: "alt+shift+4",
            },
            glar: {
              name: "Goto: Library > Artists",
              shortcut: "alt+shift+3",
            },
            "?l": { name: "Library (Sidebar)" },
            lv: {
              name: "Library: Toggle sidebar",
              shortcut: "alt+shift+l",
            },
            "?p": { name: "Playlist" },
            "p/": {
              name: "Playlist: Search",
              shortcut: "cmd+f",
            },
            "pm(\\d+)": {
              name: "Playlist: More @ #$1",
              "@input:spotify": ["MORE", "$1"],
            },
            "pr(\\d+)": {
              name: "Playlist: Remove @ #$1",
              "@input:spotify": ["REMOVE", "$1"],
            },
            "pa(\\d+)": {
              name: "Playlist: Add (to queue) @ #$1",
              "@input:spotify": ["QUEUE", "$1"],
            },
            "pe(\\d+)": {
              name: "Playlist: Exclude (from taste profile) @ #$1",
              "@input:spotify": ["EXCLUDE", "$1"],
            },
            "?psj": { name: "Playlist: Start Jam" },
            "psj(\\d+)": {
              name: "Playlist: Start Jam @ #$1",
              "@input:spotify": ["JAM", "$1"],
            },
            "?pg": { name: "Playlist: Goto" },
            "pgsr(\\d+)": {
              name: "Playlist: Goto Song Radio @ #$1",
              "@input:spotify": ["SONG_RADIO", "$1"],
            },
            "pgar(\\d+)": {
              name: "Playlist: Goto Artist @ #$1",
              "@input:spotify": ["ARTIST", "$1"],
            },
            "pgal(\\d+)": {
              name: "Playlist: Goto Album @ #$1",
              "@input:spotify": ["ALBUM", "$1"],
            },
            "?pv": { name: "Playlist: View Credits" },
            "pvc(\\d+)": {
              name: "Playlist: View Credits @ #$1",
              "@input:spotify": ["CREDITS", "$1"],
            },
            "?ps": { name: "Playlist: Share" },
            "psc(\\d+)": {
              name: "Playlist: Share > Copy (link to Song) @ #$1",
              "@input:spotify": ["COPY_LINK", "$1"],
            },
            "pse(\\d+)": {
              name: "Playlist: #$1 > Share > Embed (track)",
              "@input:spotify": ["EMBED", "$1"],
            },
            "?b": { name: "Bar (Player)" },
            "b[": {
              name: "Bar: Previous",
              "@input:spotify": ["BAR_PREVIOUS"],
            },
            "b]": {
              name: "Bar: Next",
              "@input:spotify": ["BAR_NEXT"],
            },
            bp: {
              name: "Bar: Play",
              "@input:spotify": ["BAR_PLAY"],
            },
            bh: {
              name: "Bar: Halt",
              "@input:spotify": ["BAR_HALT"],
            },
            br: {
              name: "Bar: Repeat",
              "@input:spotify": ["BAR_REPEAT"],
            },
            bl: {
              name: "Bar: Lyrics",
              "@input:spotify": ["BAR_LYRICS"],
            },
            bq: {
              name: "Bar: Queue",
              "@input:spotify": ["BAR_QUEUE"],
            },
            bc: {
              name: "Bar: Connect (to device)",
              "@input:spotify": ["BAR_CONNECT"],
            },
            bm: {
              name: "Bar: Miniplayer",
              "@input:spotify": ["BAR_MINIPLAYER"],
            },
            bf: {
              name: "Bar: Fullscreen",
              "@input:spotify": ["BAR_FULLSCREEN"],
            },
            "?bs": { name: "Bar: Shuffle / Scrub" },
            bs: {
              name: "Bar: Shuffle",
              "@input:spotify": ["BAR_SHUFFLE"],
            },
            "bs(\\d+)": {
              name: "Bar: Scrub (to second)",
              "@input:spotify": ["BAR_SCRUB", "$1"],
            },
            "?np": { name: "Now Playing" },
            npv: {
              name: "Now Playing: Vary (Toggle Hidden)",
              "@input:spotify": ["NP_TOGGLE"],
            },
            npx: {
              name: "Now Playing: X (Hide)",
              "@input:spotify": ["NP_HIDE"],
            },
            npf: {
              name: "Now Playing: Fullscreen (Expand)",
              "@input:spotify": ["NP_EXPAND"],
            },
            npm: {
              name: "Now Playing: Minimize",
              "@input:spotify": ["NP_MINIMIZE"],
            },
            npa: {
              name: "Now Playing: Artwork (View)",
              "@input:spotify": ["NP_ARTWORK"],
            },
            npc: {
              name: "Now Playing: Canvas (View)",
              "@input:spotify": ["NP_CANVAS"],
            },
            npi: {
              name: "Now Playing: Image (Artist Image View)",
              "@input:spotify": ["NP_ARTIST_IMAGE"],
            },
            npl: {
              name: "Now Playing: Lyrics (View)",
              "@input:spotify": ["NP_LYRICS"],
            },
          },
        },
        "windows.toml": {
          name: "Spotify",
          executables: ["Spotify.exe"],
          import: [{ file: "spotify.desktop.toml" }],
          chords: {
            "b[": {
              name: "Bar: Previous track",
              shortcut: "ctrl+left",
            },
            "b]": {
              name: "Bar: Next track",
              shortcut: "ctrl+right",
            },
          },
        },
      },
    },
  },
  "spotify.desktop.toml": {
    name: "Spotify Linux and Windows Shortcuts",
    chords: {
      "?g": { name: "Goto" },
      "g/": {
        name: "Goto: Search",
        shortcut: "ctrl+k",
      },
      gh: {
        name: "Goto: Home",
        shortcut: "alt+shift+h",
      },
      gl: {
        name: "Goto: Library",
        shortcut: "alt+shift+0",
      },
      gls: {
        name: "Goto: Liked Songs",
        shortcut: "alt+shift+s",
      },
      glpl: {
        name: "Goto: Library > Playlists",
        shortcut: "alt+shift+1",
      },
      glpo: {
        name: "Goto: Library > Podcasts",
        shortcut: "alt+shift+2",
      },
      glal: {
        name: "Goto: Library > Albums",
        shortcut: "alt+shift+4",
      },
      glar: {
        name: "Goto: Library > Artists",
        shortcut: "alt+shift+3",
      },
      "?l": { name: "Library (Sidebar)" },
      lv: {
        name: "Library: Toggle sidebar",
        shortcut: "alt+shift+l",
      },
      "?p": { name: "Playlist" },
      "p/": {
        name: "Playlist: Filter",
        shortcut: "ctrl+f",
      },
      "?b": { name: "Bar (Player)" },
      bt: {
        name: "Bar: Play / Pause",
        shortcut: "space",
      },
      br: {
        name: "Bar: Repeat",
        shortcut: "ctrl+r",
      },
      bq: {
        name: "Bar: Go to queue",
        shortcut: "alt+shift+q",
      },
      bs: {
        name: "Bar: Shuffle",
        shortcut: "ctrl+s",
      },
      "?np": { name: "Now Playing" },
      npv: {
        name: "Now Playing: Toggle sidebar",
        shortcut: "alt+shift+r",
      },
    },
  },
};
var package_default = {
  name,
  displayName,
  version,
  description,
  categories,
  repository,
  type,
  scripts,
  devDependencies,
  packageManager,
  chords,
};
export {
  categories,
  chords,
  package_default as default,
  description,
  devDependencies,
  displayName,
  name,
  packageManager,
  repository,
  scripts,
  type,
  version,
};
