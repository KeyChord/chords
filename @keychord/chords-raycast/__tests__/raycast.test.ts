import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { chordPattern, type ChordPlaceholders } from "@keychord/chordtest/patterns";
import {
  advanceTimersByTimeAsync,
  runAllTimersAsync,
  useFakeTimers,
  useRealTimers,
} from "@keychord/chordtest/test";

// Bun's `expect(promise).rejects` blocks until the promise settles, so tests that must advance
// fake timers first mark the pending action as handled and assert once it has settled.

const readState = mock();
const setSearch = mock();
const activateSearch = mock();
const navigateBack = mock();
const nextChange = mock();
const openRaycast = mock();
const watch = mock();
const unwatch = mock();
mock.module("../src/js/raycast", () => ({
  readRaycastState: readState,
  setRaycastSearch: setSearch,
  activateRaycastSearch: activateSearch,
  navigateRaycastBack: navigateBack,
  nextRaycastChange: nextChange,
  openRaycast,
  watchRaycast: watch,
  unwatchRaycast: unwatch,
}));

// Register the mock before Bun links the deferred native import.
const { default: buildRaycastHandler } = await import("../src/js/handler");
const { isRaycastInputFocused, searchRaycast } = await import("../src/js/utils/search");

const ready = {
  bundleId: "com.raycast.macos",
  role: "AXTextField",
  placeholder: "Search for apps or commands…",
  focused: true,
  value: "",
  windowOpen: true,
};
const launched = { bundleId: "com.apple.calculator", windowOpen: false };
let state: Record<string, unknown>;
const spawn = mock();
let restoreSpies: Array<() => void> = [];
const calls: string[] = [];

// Raycast's change stream, as the addon gives it: `change` is Raycast posting a
// notification, and a wait resolves with the next one or `false` at its deadline. A change
// nobody was waiting for is kept for the next wait.
let unseenChange = false;
let waiter: ((changed: boolean) => void) | undefined;
function change(mutate?: () => void) {
  mutate?.();
  if (!waiter) {
    unseenChange = true;
    return;
  }
  const resolve = waiter;
  waiter = undefined;
  resolve(true);
}

function launchResult(exitCode = 0, stderr = "") {
  return { exited: Promise.resolve(exitCode), stderr: new Response(stderr).body };
}

beforeEach(() => {
  // Fakes performance.now() too, which the handler uses for deadlines.
  useFakeTimers();
  const spies = [
    spyOn(Bun, "spawn").mockImplementation(((...args: unknown[]) => spawn(...args)) as never),
  ];
  restoreSpies = spies.map((spy) => () => spy.mockRestore());
  spawn.mockReset().mockImplementation(() => launchResult());
  state = { ...ready };
  calls.length = 0;
  unseenChange = false;
  waiter = undefined;
  watch.mockReset().mockImplementation(async () => void calls.push("watch"));
  unwatch.mockReset().mockImplementation(async () => void calls.push("unwatch"));
  openRaycast.mockReset().mockImplementation(async () => void calls.push("open"));
  readState.mockReset().mockImplementation(async () => state);
  nextChange.mockReset().mockImplementation(
    (remainingMs: number) =>
      new Promise<boolean>((resolve) => {
        if (unseenChange) {
          unseenChange = false;
          resolve(true);
          return;
        }
        const deadline = setTimeout(() => {
          waiter = undefined;
          resolve(false);
        }, remainingMs);
        waiter = (changed) => {
          clearTimeout(deadline);
          resolve(changed);
        };
      }),
  );
  navigateBack.mockReset().mockResolvedValue(undefined);
  // Raycast applies the text some time after the setter returns, and says so.
  setSearch.mockReset().mockImplementation(async (query: string) => {
    calls.push(`set ${JSON.stringify(query)}`);
    change(() => {
      state = { ...ready, value: query };
    });
  });
  // Return opens the first result, and Raycast steps aside.
  activateSearch.mockReset().mockImplementation(async (query: string) => {
    calls.push(`return ${JSON.stringify(query)}`);
    change(() => {
      state = { ...launched };
    });
  });
});

afterEach(() => {
  restoreSpies.forEach((restore) => restore());
  useRealTimers();
});

test("/ captures the entire query as a fallback and loads the TypeScript handler's generated module", async () => {
  const source = await Bun.file(new URL("../chords/macos.toml", import.meta.url)).text();
  const { on, placeholders, chords } = Bun.TOML.parse(source) as {
    on: Record<string, { file: string }>;
    placeholders: ChordPlaceholders;
    chords: Record<string, unknown>;
  };
  expect(on.raycast.file).toBe("handler.js");
  expect(chords["<>(.*)"]).toMatchObject({ fallback: true, "@input:raycast": ["$1"] });
  const pattern = chordPattern("<>(.*)", placeholders);
  const remapped = chordPattern("<>(.*)", { ...placeholders, "<>": ";" });
  expect(remapped.exec(";calculator")?.[1]).toBe("calculator");
  expect(remapped.test("/calculator")).toBe(false);
  for (const query of ["", "calculator", "1+2", "foo/bar.(baz)", "'quoted'", "café 🧮", "/clips"]) {
    expect(pattern.exec(`/${query}`)?.[1]).toBe(query);
  }
  for (const input of ["calculator", "x/calculator", ""]) {
    expect(pattern.test(input)).toBe(false);
  }
  expect(source).not.toContain("shell =");
});

test("opening Raycast leaves the Promise pending until the search input gets focus", async () => {
  state = { bundleId: "com.raycast.macos" };
  const settled = mock();
  const action = buildRaycastHandler()().then(settled);
  await advanceTimersByTimeAsync(0);
  expect(settled).not.toHaveBeenCalled();
  // Its window takes the keyboard first, then the search field does.
  change(() => {
    state = { ...ready, role: "AXGroup", placeholder: undefined };
  });
  await advanceTimersByTimeAsync(0);
  expect(settled).not.toHaveBeenCalled();
  change(() => {
    state = { ...ready };
  });
  await action;
  expect(settled).toHaveBeenCalledOnce();
  expect(openRaycast).toHaveBeenCalledOnce();
  // No process is started to open Raycast, and no clock is waited on.
  expect(spawn).not.toHaveBeenCalled();
  expect(navigateBack).not.toHaveBeenCalled();
});

test("focus on another app or Raycast's settings input does not count as readiness", () => {
  expect(isRaycastInputFocused({ ...ready, bundleId: "com.apple.finder" })).toBe(false);
  expect(isRaycastInputFocused({ ...ready, placeholder: "Search Settings" })).toBe(false);
  expect(isRaycastInputFocused({ ...ready, placeholder: undefined })).toBe(false);
  expect(isRaycastInputFocused({ ...ready, role: "AXStaticText" })).toBe(false);
  expect(isRaycastInputFocused({ ...ready, focused: false })).toBe(false);
  expect(
    isRaycastInputFocused({
      bundleId: ready.bundleId,
      role: "AXSearchField",
      description: "Search for apps and commands...",
      focused: true,
    }),
  ).toBe(true);
});

test("an already focused input resolves without waiting for anything", async () => {
  await expect(buildRaycastHandler()()).resolves.toBeUndefined();
  expect(readState).toHaveBeenCalledOnce();
  expect(nextChange).not.toHaveBeenCalled();
  expect(setSearch).not.toHaveBeenCalled();
  expect(activateSearch).not.toHaveBeenCalled();
});

test("Raycast's WebKit input exposes its label as a description with an empty placeholder", async () => {
  state = { ...ready, placeholder: "", description: "Search for apps or commands…" };
  await expect(buildRaycastHandler()()).resolves.toBeUndefined();
  expect(readState).toHaveBeenCalledOnce();
});

test("listening starts before Raycast is opened and stops when the search ends, however it ends", async () => {
  await buildRaycastHandler()("calculator");
  expect(calls).toEqual(["watch", "open", 'set "calculator"', 'return "calculator"', "unwatch"]);

  calls.length = 0;
  state = { ...ready };
  setSearch.mockRejectedValueOnce(new Error("AX write failed"));
  await expect(buildRaycastHandler()("calculator")).rejects.toThrow("AX write failed");
  expect(calls).toEqual(["watch", "open", "unwatch"]);
});

test("the deadline rejects when focus never arrives", async () => {
  state = {};
  const rejected = buildRaycastHandler(200)();
  rejected.catch(() => {});
  await advanceTimersByTimeAsync(199);
  expect(nextChange).toHaveBeenCalledOnce();
  await advanceTimersByTimeAsync(1);
  await expect(rejected).rejects.toThrow("did not receive focus within 200ms");
  expect(setSearch).not.toHaveBeenCalled();
});

test("each wait gets only what is left of the deadline", async () => {
  state = {};
  const rejected = buildRaycastHandler(200)();
  rejected.catch(() => {});
  await advanceTimersByTimeAsync(150);
  change();
  await advanceTimersByTimeAsync(0);
  expect(nextChange).toHaveBeenCalledTimes(2);
  expect(nextChange.mock.calls[1][0]).toBeLessThanOrEqual(50);
  await advanceTimersByTimeAsync(50);
  await expect(rejected).rejects.toThrow("within 200ms");
});

test("failures to open Raycast and to read it reject instead of reporting success", async () => {
  openRaycast.mockRejectedValueOnce(new Error("Raycast is not installed"));
  const handler = buildRaycastHandler();
  await expect(handler()).rejects.toThrow("Raycast is not installed");
  expect(readState).not.toHaveBeenCalled();
  readState.mockRejectedValueOnce(new Error("Chord needs Accessibility access"));
  await expect(handler()).rejects.toThrow("Chord needs Accessibility access");
  await expect(handler()).resolves.toBeUndefined();
});

test("concurrent invocations share a launch and later invocations can launch again", async () => {
  state = {};
  const handler = buildRaycastHandler();
  const first = handler();
  const second = handler();
  expect(first).toBe(second);
  await advanceTimersByTimeAsync(0);
  expect(openRaycast).toHaveBeenCalledOnce();
  change(() => {
    state = { ...ready };
  });
  await Promise.all([first, second]);
  await handler();
  expect(openRaycast).toHaveBeenCalledTimes(2);
});

test.each([0, -1, 1.5, NaN, Infinity])("rejects an invalid focus timeout: %s", (timeout) => {
  expect(() => buildRaycastHandler(timeout)).toThrow("positive integer");
});

test("Return follows the text as soon as Raycast holds it, without a wait for results", async () => {
  const query = "foo/bar.(baz)'🧮";
  await buildRaycastHandler()(query);
  expect(setSearch).toHaveBeenCalledTimes(1);
  expect(setSearch).toHaveBeenCalledWith(query, expect.any(Number));
  expect(activateSearch).toHaveBeenCalledTimes(1);
  expect(activateSearch).toHaveBeenCalledWith(query, expect.any(Number));
  // The focus read, the read that shows the text, and the read that shows Raycast acted.
  expect(readState).toHaveBeenCalledTimes(3);
});

test("Return is not sent before Raycast has applied the text", async () => {
  // The setter returns at once; Raycast applies the edit later.
  setSearch.mockImplementation(async () => {});
  const action = buildRaycastHandler()("calculator");
  await advanceTimersByTimeAsync(0);
  expect(activateSearch).not.toHaveBeenCalled();
  // Raycast drawing something is not the text arriving.
  change();
  await advanceTimersByTimeAsync(0);
  expect(activateSearch).not.toHaveBeenCalled();
  change(() => {
    state = { ...ready, value: "calculator" };
  });
  await action;
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("repeating an already populated query resets the previous result selection", async () => {
  state = { ...ready, value: "calculator" };
  await buildRaycastHandler()("calculator");
  expect(calls).toEqual([
    "watch",
    "open",
    'set ""',
    'set "calculator"',
    'return "calculator"',
    "unwatch",
  ]);
  expect(activateSearch).toHaveBeenCalledTimes(1);
});

test("a command view appearing inside Raycast confirms activation", async () => {
  activateSearch.mockImplementation(async () => {
    change(() => {
      state = { ...ready, placeholder: "Search Calculator History" };
    });
  });
  await buildRaycastHandler()("calculator history");
});

test("Raycast closing its window while still in front confirms activation", async () => {
  activateSearch.mockImplementation(async () => {
    change(() => {
      state = { bundleId: "com.raycast.macos", focused: false, windowOpen: false };
    });
  });
  await buildRaycastHandler()("calculator");
});

test("a Return that Raycast drops is reported, and never sent twice", async () => {
  // Raycast draws its results late and does nothing with the key.
  activateSearch.mockImplementation(async () => {});
  const rejected = buildRaycastHandler(300)("calculator");
  rejected.catch(() => {});
  await advanceTimersByTimeAsync(100);
  change();
  await advanceTimersByTimeAsync(200);
  await expect(rejected).rejects.toThrow("did not open a result for “calculator” within 300ms");
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("a state with nothing readable in focus is not mistaken for activation", async () => {
  activateSearch.mockImplementation(async () => {
    change(() => {
      state = { bundleId: "com.raycast.macos" };
    });
  });
  const rejected = buildRaycastHandler(300)("calculator");
  rejected.catch(() => {});
  await runAllTimersAsync();
  await expect(rejected).rejects.toThrow("did not open a result");
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("a slow native read cannot dispatch text after the overall deadline", async () => {
  readState.mockImplementation(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    return ready;
  });
  const rejected = buildRaycastHandler(200)("calculator");
  rejected.catch(() => {});
  await runAllTimersAsync();
  await expect(rejected).rejects.toThrow("within 200ms");
  expect(setSearch).not.toHaveBeenCalled();
  expect(activateSearch).not.toHaveBeenCalled();
});

test("losing focus after the query is set rejects before activating", async () => {
  setSearch.mockImplementation(async () => {
    change(() => {
      state = { bundleId: "com.apple.finder" };
    });
  });
  await expect(buildRaycastHandler()("calculator")).rejects.toThrow("lost focus");
  expect(activateSearch).not.toHaveBeenCalled();
});

test("Raycast naming no focused element while it redraws is not a lost focus", async () => {
  setSearch.mockImplementation(async () => {
    change(() => {
      state = { bundleId: "com.raycast.macos", focused: false, windowOpen: true };
    });
  });
  const action = buildRaycastHandler()("calculator");
  await advanceTimersByTimeAsync(0);
  expect(activateSearch).not.toHaveBeenCalled();
  change(() => {
    state = { ...ready, value: "calculator" };
  });
  await action;
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("another element of Raycast taking the keyboard is a lost focus", async () => {
  setSearch.mockImplementation(async () => {
    change(() => {
      state = { ...ready, role: "AXButton", placeholder: undefined };
    });
  });
  await expect(buildRaycastHandler()("calculator")).rejects.toThrow("lost focus before activation");
  expect(activateSearch).not.toHaveBeenCalled();
});

test("a missing letter never launches the wrong query", async () => {
  setSearch.mockImplementation(async () => {
    change(() => {
      state = { ...ready, value: "alculator" };
    });
  });
  const rejected = buildRaycastHandler(200)("calculator");
  rejected.catch(() => {});
  await advanceTimersByTimeAsync(200);
  await expect(rejected).rejects.toThrow("did not take the query");
  expect(activateSearch).not.toHaveBeenCalled();
});

test("duplicate queries share an action and different queries run in order", async () => {
  const handler = buildRaycastHandler();
  // Each open puts Raycast back in the foreground.
  openRaycast.mockImplementation(async () => {
    state = { ...ready };
  });
  const first = handler("calculator");
  expect(handler("calculator")).toBe(first);
  const second = handler("calendar");
  await Promise.all([first, second]);
  expect(setSearch).toHaveBeenNthCalledWith(1, "calculator", expect.any(Number));
  expect(setSearch).toHaveBeenNthCalledWith(2, "calendar", expect.any(Number));
  expect(activateSearch).toHaveBeenCalledTimes(2);
});

test("native failures propagate and a queued query can recover", async () => {
  setSearch.mockRejectedValueOnce(new Error("AX write failed"));
  const handler = buildRaycastHandler();
  const rejected = handler("calculator");
  rejected.catch(() => {});
  const next = handler("calendar");
  await expect(rejected).rejects.toThrow("AX write failed");
  await next;
  expect(activateSearch).toHaveBeenCalledTimes(1);
  expect(activateSearch).toHaveBeenCalledWith("calendar", expect.any(Number));
});

test("a search of a Raycast that is already opening does not open it again", async () => {
  await searchRaycast("calculator", 5_000, performance.now() + 5_000, { open: false });
  expect(openRaycast).not.toHaveBeenCalled();
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("a configured command uses the official deeplink without loading the Accessibility path", async () => {
  const link =
    "raycast://extensions/raycast/clipboard-history/clipboard-history?launchType=background";
  await buildRaycastHandler(5_000, { clips: link })("clips");
  expect(spawn).toHaveBeenCalledTimes(1);
  expect(spawn).toHaveBeenCalledWith(
    ["/usr/bin/open", link],
    expect.objectContaining({ timeout: 5_000 }),
  );
  expect(readState).not.toHaveBeenCalled();
  expect(setSearch).not.toHaveBeenCalled();
  expect(activateSearch).not.toHaveBeenCalled();
});

test("an explicit Raycast command URL launches directly with encoded arguments preserved", async () => {
  const link =
    "raycast://extensions/owner/extension/command?arguments=%7B%22query%22%3A%22a%26b%22%7D";
  await buildRaycastHandler()(link);
  expect(spawn).toHaveBeenCalledWith(["/usr/bin/open", link], expect.anything());
  expect(readState).not.toHaveBeenCalled();
});

test("direct launch failures reject without a UI fallback that could execute twice", async () => {
  spawn.mockImplementation(() => launchResult(1, "URL delivery failed"));
  await expect(buildRaycastHandler()("raycast://extensions/a/b/c")).rejects.toThrow(
    "URL delivery failed",
  );
  expect(readState).not.toHaveBeenCalled();
});

test.each([
  "https://example.com",
  "raycast://search/query",
  "raycast://extensions/a/b",
  "raycast://user@extensions/a/b/c",
])("invalid direct command mappings reject before launching: %s", (link) => {
  expect(() => buildRaycastHandler(5_000, { test: link })).toThrow("command deeplink");
  expect(spawn).not.toHaveBeenCalled();
});

test("invalid query arguments reject before opening Raycast", async () => {
  await expect(buildRaycastHandler()(123 as unknown as string)).rejects.toThrow("must be a string");
  expect(spawn).not.toHaveBeenCalled();
});

test("an existing command view returns to Root Search before entering the query", async () => {
  state = { ...ready, description: "Calculator History", placeholder: "Do math..." };
  navigateBack.mockImplementation(async () => {
    change(() => {
      state = { ...ready };
    });
    return "history view";
  });
  await buildRaycastHandler()("calculator");
  expect(navigateBack).toHaveBeenCalledTimes(1);
  expect(navigateBack).toHaveBeenCalledWith(undefined, expect.any(Number));
  expect(setSearch).toHaveBeenCalledTimes(1);
  expect(setSearch).toHaveBeenCalledWith("calculator", expect.any(Number));
  expect(activateSearch).toHaveBeenCalledOnce();
});

test("Back is asked for again only with the view it was already pressed in", async () => {
  state = { ...ready, placeholder: "Do math..." };
  navigateBack.mockResolvedValue("history view");
  const rejected = buildRaycastHandler(200)("calculator");
  rejected.catch(() => {});
  await advanceTimersByTimeAsync(50);
  // The view draws again without leaving: the addon is told which view Back was pressed in,
  // and does not press it a second time.
  change();
  await runAllTimersAsync();
  await expect(rejected).rejects.toThrow("within 200ms");
  expect(navigateBack).toHaveBeenNthCalledWith(1, undefined, expect.any(Number));
  expect(navigateBack).toHaveBeenNthCalledWith(2, "history view", expect.any(Number));
  expect(setSearch).not.toHaveBeenCalled();
});
