import { rm } from "node:fs/promises";
import { outdent } from "outdent";

export default function buildAction(ideBinPath: string) {
  // Chord calls this builder eagerly while compiling every chords file that declares
  // `[on.command]` — including `chords/base.toml`, which is compiled in its own right even
  // though it only exists to be imported. Its `[meta]` placeholder `'$execPath'` is empty, so
  // this runs with no bin path on every load. Return a throwing stub rather than throwing here:
  // throwing would abort handler registration and make Chord skip base.toml entirely, taking
  // every `@input:command` chord in all the importing IDEs down with it.
  if (!ideBinPath) {
    return () => {
      throw new Error("IDE binpath must be provided");
    };
  }

  const tmp = Bun.env.TMPDIR ?? "/tmp";

  // This function makes it possible to programmatically execute IntelliJ commands
  return async function action(commandId: string): Promise<void> {
    const id = crypto.randomUUID();
    const scriptPath = `${tmp}/jetbrains_action_${id}.groovy`;
    const resultPath = `${tmp}/jetbrains_action_${id}.txt`;

    // The script leaves its error message in the result file, which is empty if it worked.
    const script = outdent`
      import com.intellij.openapi.actionSystem.ActionManager

      def actionManager = ActionManager.getInstance()
      def resultFile = new File(${JSON.stringify(resultPath)})

      IDE.application.invokeAndWait {
        try {
          def action = actionManager.getAction(${JSON.stringify(commandId)})
          if (action == null) {
            resultFile.text = "This IDE has no action with that name."
            return
          }

          def result = actionManager.tryToExecute(action, null, null, null, false)
          resultFile.text = result.rejected ? "It isn't available right now." : ""
        } catch (Throwable error) {
          resultFile.text = error.toString()
        }
      }
    `;

    try {
      await Bun.write(scriptPath, script);
      const subprocess = Bun.spawn([ideBinPath, "ideScript", scriptPath], {
        stdout: "ignore",
        stderr: "pipe",
      });
      const [output] = await Promise.all([subprocess.stderr.text(), subprocess.exited]);
      const result = Bun.file(resultPath);
      const failure = (await result.exists())
        ? await result.text()
        : output.trim() || "The IDE didn't run Chord's script.";
      if (failure) throw new Error(`${commandId} failed: ${failure}`);
    } finally {
      await Promise.all([rm(scriptPath, { force: true }), rm(resultPath, { force: true })]);
    }
  };
}
