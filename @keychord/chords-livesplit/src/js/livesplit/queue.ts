import { buildLiveSplitJavaScript, type LiveSplitAction } from "./page";

/** Finishes each command, including connecting, before the next one reads the layout. */
export function buildActionQueue(run: (body: string) => Promise<unknown>) {
  let previous: Promise<unknown> = Promise.resolve();
  return function handler(action: LiveSplitAction): Promise<boolean> {
    const pending = previous.then(async () => {
      const value = await run(buildLiveSplitJavaScript(action));
      const result = JSON.parse(String(value)) as { ok: boolean; error?: string };
      if (result.ok !== true) throw new Error(result.error ?? "LiveSplit One action failed.");
      return true;
    });
    previous = pending.catch(() => undefined);
    return pending;
  };
}
