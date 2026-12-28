import { test } from "bun:test";
import { macOSUITestsEnabled, testMacOSPackage } from "@keychord/chordtest";

test.skipIf(!macOSUITestsEnabled)(
  "@keychord/chords-web: production package loads in the macOS VM",
  () => testMacOSPackage(import.meta.url),
  300_000,
);
