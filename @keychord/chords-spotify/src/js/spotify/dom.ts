// Serialized into Spotify's renderer; keep every dependency inside each function.
function visible(element: HTMLElement): boolean {
  if (!element.isConnected || element.closest('[hidden], [aria-hidden="true"], [inert]')) {
    return false;
  }
  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}

function waitFor<T>(find: () => T | undefined, message: string): Promise<T> {
  const found = find();
  if (found !== undefined) return Promise.resolve(found);
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(() => {
      const value = find();
      if (value !== undefined) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(value);
      }
    });
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error(message));
    }, 1500);
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });
}

export type Dom = { visible: typeof visible; waitFor: typeof waitFor };

/** Source of a `Dom`, for the argument of a serialized page function. */
export const domSource = `{ visible: ${visible.toString()}, waitFor: ${waitFor.toString()} }`;
