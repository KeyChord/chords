// oxlint-disable-next-line typescript/triple-slash-reference -- each importing package needs these types
/// <reference path="./chord.d.ts" />
import { onAppLaunch, onAppTerminate, setAppNeedsRelaunch } from "chord";

type ObservedApp = { pid: number; bundleId: string };

async function run(command: string[], allowedExitCodes = [0]): Promise<string> {
  const child = Bun.spawn(command, {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5000,
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if (!allowedExitCodes.includes(exitCode)) {
    throw new Error(stderr.trim() || `${command[0]} failed (exit ${exitCode}).`);
  }
  return stdout;
}

/**
 * Restarts a running or newly launched app once if it lacks the debugging port. An app that
 * the user quits stays closed.
 */
export function configureDebugging({
  bundleId,
  processName,
  port,
  extraArguments = [],
  customProfileError,
  extraInstancesError,
}: {
  bundleId: string;
  processName: string;
  port: number;
  extraArguments?: string[];
  customProfileError: string;
  extraInstancesError: string;
}): Promise<void> {
  let pendingRestartPid: number | null = null;
  let restartDeadline = 0;
  let checks: Promise<void> = Promise.resolve();

  const check = (app: ObservedApp) => {
    const pending = checks.then(async () => {
      if (pendingRestartPid !== null && Date.now() <= restartDeadline) return;
      pendingRestartPid = null;
      const command = await run(["/bin/ps", "-p", String(app.pid), "-o", "command="], [0, 1]);
      // The app can exit between its launch notification and this check.
      if (!command.trim()) return;
      const debuggingPort = /(?:^|\s)--remote-debugging-port(?:=|\s+)(\d+)(?=\s|$)/.exec(command);
      const needsRelaunch = Number(debuggingPort?.[1]) !== port;
      setAppNeedsRelaunch(bundleId, needsRelaunch);
      if (!needsRelaunch) return;
      if (command.includes("--user-data-dir")) {
        throw new Error(customProfileError);
      }

      // Set this before signaling: the termination event can arrive immediately.
      pendingRestartPid = app.pid;
      restartDeadline = Date.now() + 10_000;
      try {
        await run(["/bin/kill", "-TERM", String(app.pid)]);
      } catch (error) {
        pendingRestartPid = null;
        throw error;
      }
    });
    checks = pending.catch(() => undefined);
    return pending;
  };

  onAppTerminate(bundleId, async (app: ObservedApp) => {
    setAppNeedsRelaunch(bundleId, true);
    if (app.pid !== pendingRestartPid) return;
    // A normal quit must stay quit, and duplicate events must not open more instances.
    pendingRestartPid = null;
    // A refused or stalled graceful quit must not turn a later user quit into a restart.
    if (Date.now() > restartDeadline) return;
    await run([
      "/usr/bin/open",
      "-n",
      "-b",
      bundleId,
      "--args",
      `--remote-debugging-port=${port}`,
      ...extraArguments,
    ]);
  });
  onAppLaunch(bundleId, check);

  return (async () => {
    const pids = (await run(["/usr/bin/pgrep", "-x", processName], [0, 1]))
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(Number);
    if (!pids.length) {
      setAppNeedsRelaunch(bundleId, true);
      return;
    }
    // Avoid terminating multiple instances and reopening the wrong profile.
    if (pids.length !== 1 || !Number.isSafeInteger(pids[0]) || pids[0] <= 0) {
      setAppNeedsRelaunch(bundleId, true);
      throw new Error(extraInstancesError);
    }
    await check({ pid: pids[0], bundleId });
  })();
}
