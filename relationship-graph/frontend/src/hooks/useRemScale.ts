import { useSyncExternalStore } from "react";

/** How many times 16px a rem is right now; the root font size follows the screen (see index.css). */
export function remScale(): number {
  return (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
}

function onResize(callback: () => void): () => void {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

/** remScale() as state, updating when the window is resized. */
export function useRemScale(): number {
  return useSyncExternalStore(onResize, remScale);
}
