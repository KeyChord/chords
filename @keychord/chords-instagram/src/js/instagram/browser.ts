import { configureDebugging } from "@chord/dev.improve.chords.devtools/relaunch";

/** The installed Instagram app is a shim; its browser owns the debugging endpoint. */
export function configureBraveDebugging(port: number): Promise<void> {
  return configureDebugging({
    bundleId: "com.brave.Browser",
    processName: "Brave Browser",
    port,
    extraArguments: ["--restore-last-session"],
    customProfileError:
      "Start Brave's custom user-data directory with the Instagram debugging port manually.",
    extraInstancesError: "Close extra Brave Browser instances before enabling Instagram debugging.",
  });
}
