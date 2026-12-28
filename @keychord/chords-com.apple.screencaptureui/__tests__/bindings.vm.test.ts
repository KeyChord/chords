import { test } from "bun:test";
import { macOSUITestsEnabled } from "@keychord/chordtest";
import { testBindingCoverage } from "@keychord/chordtest/behavior";
import { markupSequences, verifyScreenshotMarkup } from "./markup-fixture";

testBindingCoverage(import.meta.url, Object.values(markupSequences));

test.skipIf(!macOSUITestsEnabled)(
  "Screenshot Markup saves the image",
  () => verifyScreenshotMarkup(import.meta.url, "save"),
  150_000,
);
