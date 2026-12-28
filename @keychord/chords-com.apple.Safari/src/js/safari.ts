/**
 * Safari handler for Chord's Bun runtime.
 *
 * Bun handles the `defaults` lookup. Safari and the Accessibility API are driven in-process by
 * `Sources/KeychordChordsComAppleNativeSafari/safari.swift`,
 * compiled by `@keychord/config` to `target/<triple>/safari/safari.node`.
 */
import { loadSafari } from "./generated/safari.ts";

export function runSafariJavaScript(source: string): void {
  loadSafari().runJavaScript(source);
}

async function allowsJavaScriptFromAppleEvents(): Promise<boolean> {
  const subprocess = Bun.spawn(
    ["/usr/bin/defaults", "read", "com.apple.Safari", "AllowJavaScriptFromAppleEvents"],
    { stdin: "ignore", stdout: "pipe", stderr: "ignore" },
  );
  const [exitCode, stdout] = await Promise.all([
    subprocess.exited,
    new Response(subprocess.stdout).text(),
  ]);
  return exitCode === 0 && stdout.trim() === "1";
}

export default function buildSafariHandler() {
  return async function safari() {
    if (!(await allowsJavaScriptFromAppleEvents())) {
      await loadSafari().openDeveloperSettings();
      return;
    }

    runSafariJavaScript("document.title;");
  };
}
