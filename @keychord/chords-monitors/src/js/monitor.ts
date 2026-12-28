import { loadMonitor } from "./generated/monitor.ts";

export default function buildMonitorHandler() {
  let pending = Promise.resolve();
  return function monitor(target: string): Promise<void> {
    if (
      typeof target !== "string" ||
      !/^(?:[1-9]\d*|PREVIOUS|NEXT|LEFT|RIGHT|UP|DOWN)$/.test(target) ||
      (/^\d/.test(target) && !Number.isSafeInteger(Number(target)))
    ) {
      return Promise.reject(new TypeError("Expected a positive monitor number or direction"));
    }

    const result = pending.then(() => loadMonitor().focusMonitor(target));
    pending = result.catch(() => {});
    return result;
  };
}
