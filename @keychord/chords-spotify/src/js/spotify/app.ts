import { configureDebugging } from "@chord/dev.improve.chords.devtools/relaunch";

export function configureSpotifyDebugging(port: number): Promise<void> {
  return configureDebugging({
    bundleId: "com.spotify.client",
    processName: "Spotify",
    port,
    customProfileError:
      "Start Spotify's custom user-data directory with the debugging port manually.",
    extraInstancesError: "Close extra Spotify instances before enabling debugging.",
  });
}
