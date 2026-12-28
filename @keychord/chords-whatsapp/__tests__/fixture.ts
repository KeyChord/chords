import { waitFor } from "@keychord/chordtest/macos";

/** Drives the target WhatsAppFixture through `output`, with a second one covering it. */
export function fixtureDriver(
  output: string,
  coverOutput: string,
  cover: (action: "VIEW_CHATS") => Promise<void>,
) {
  let token = 0;
  return {
    async reset(mode = "DEFAULT") {
      await Bun.write(output + ".request", JSON.stringify({ token: ++token, mode }));
      await waitFor(async () => {
        const state = await Bun.file(output).json();
        return state.request === token && state.action === "READY" ? true : undefined;
      });
    },
    async recorded(action: string) {
      try {
        await waitFor(async () => {
          const state = await Bun.file(output).json();
          return state.action === action && state.active === true ? true : undefined;
        });
      } catch (cause) {
        throw new Error(`Expected ${action}; observed ${await Bun.file(output).text()}`, { cause });
      }
    },
    /** Brings the covering app forward and returns its state. */
    async coverTarget() {
      const { sequence } = await Bun.file(coverOutput).json();
      await cover("VIEW_CHATS");
      return waitFor(async () => {
        const state = await Bun.file(coverOutput).json();
        return state.sequence > sequence && state.action === "chats" && state.active === true
          ? state
          : undefined;
      });
    },
  };
}
