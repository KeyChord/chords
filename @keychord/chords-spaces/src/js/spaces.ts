import { loadSpaces } from "./generated/spaces.ts";

export default function buildSpaceHandler() {
  let previous = Promise.resolve();
  return (command: string) => {
    const action = previous.then(() => loadSpaces().switchSpace(command));
    previous = action.catch(() => {});
    return action;
  };
}
