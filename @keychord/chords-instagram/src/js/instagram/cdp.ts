import { evaluateInPage } from "@chord/dev.improve.chords.devtools/evaluate";

type Target = { type: string; url: string; webSocketDebuggerUrl?: string };

function isInstagramTarget(target: Target): boolean {
  if (target.type !== "page" || !target.webSocketDebuggerUrl) return false;
  try {
    const { hostname } = new URL(target.url);
    return hostname === "instagram.com" || hostname.endsWith(".instagram.com");
  } catch {
    return false;
  }
}

function desktopEndpoint(target: Target, port: number): string | undefined {
  if (!isInstagramTarget(target) || new URL(target.url).protocol !== "https:") return;
  const endpoint = URL.parse(target.webSocketDebuggerUrl!);
  if (
    endpoint?.protocol === "ws:" &&
    endpoint.hostname === "127.0.0.1" &&
    Number(endpoint.port || 80) === port &&
    !endpoint.username &&
    !endpoint.password &&
    endpoint.pathname.startsWith("/devtools/page/")
  ) {
    return endpoint.href;
  }
}

function evaluate(target: Target, expression: string): Promise<unknown> {
  return evaluateInPage(target.webSocketDebuggerUrl!, expression, {
    unresponsive: "The Instagram app did not respond to the command.",
    unreachable: "Could not connect to the Instagram app.",
    closed: "The Instagram app closed before the command completed.",
    timeout: 10_000,
    userGesture: true,
  });
}

// The first focused page wins, so a closed or unresponsive page cannot hold up the chord.
async function findFocusedTarget(targets: Target[]): Promise<Target | undefined> {
  try {
    return await Promise.any(
      targets.map(async (target) => {
        if (await evaluate(target, "document.hasFocus()")) return target;
        throw new Error("This Instagram page is not focused.");
      }),
    );
  } catch {
    return undefined;
  }
}

async function listTargets(port: number, unavailable: string): Promise<Target[]> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(2000),
      redirect: "error",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const targets = await response.json();
    if (!Array.isArray(targets)) throw new Error("Invalid browser target list.");
    return targets;
  } catch (error) {
    throw new Error(unavailable, { cause: error });
  }
}

export async function runInstagramJavaScript(source: string, port: number): Promise<unknown> {
  const targets = (
    await listTargets(
      port,
      `Brave's debugging endpoint on port ${port} is unavailable. If Brave is relaunching, try the chord again once Instagram is open. Otherwise use Chord's Brave Browser relaunch button or start Brave with --remote-debugging-port=${port}.`,
    )
  ).filter(isInstagramTarget);
  if (!targets.length) throw new Error("Open the Instagram app before using Instagram chords.");

  const target = targets.length === 1 ? targets[0] : await findFocusedTarget(targets);
  if (!target) throw new Error("Focus the Instagram app before using Instagram chords.");
  return evaluate(target, source);
}

// Check inside the page as well because a debugging target can navigate without changing
// its connection. Evaluation checks again immediately before running the action.
const pageHasFocus = `(
  location.protocol === "https:" &&
  (location.hostname === "instagram.com" || location.hostname.endsWith(".instagram.com")) &&
  document.hasFocus()
)`;

export async function runDesktopInstagramJavaScript(
  source: string,
  port: number,
): Promise<unknown> {
  const targets = await listTargets(
    port,
    `Start Brave with --remote-debugging-port=${port} and a dedicated profile. See the Instagram Chords README.`,
  );
  const viable = targets.flatMap((target) => {
    const endpoint = target && desktopEndpoint(target, port);
    return endpoint ? [{ ...target, webSocketDebuggerUrl: endpoint }] : [];
  });
  const focused = await Promise.all(
    viable.map(async (target) => {
      try {
        return (await evaluate(target, pageHasFocus)) === true ? target : null;
      } catch {
        return null;
      }
    }),
  );
  const pages = focused.filter((target) => target !== null);
  if (pages.length !== 1) {
    throw new Error("Focus one Instagram page in Brave before using Instagram chords.");
  }
  return evaluate(
    pages[0]!,
    `(() => {
      if (!${pageHasFocus}) throw new Error("The Instagram page lost focus.");
      return ${source};
    })()`,
  );
}
