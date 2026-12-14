import { loadSafari } from "./generated/safari.ts";

export default function buildTabHandler() {
  let previous = Promise.resolve();
  return function tab(direction: "LEFT" | "RIGHT", target: "TAB" | "GROUP" = "TAB") {
    const action = previous.then(() =>
      target === "GROUP" ? loadSafari().moveTabGroup(direction) : loadSafari().moveTab(direction),
    );
    previous = action.catch(() => {});
    return action;
  };
}
