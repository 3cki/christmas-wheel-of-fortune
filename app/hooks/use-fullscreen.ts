import { useCallback, useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
}

/**
 * Fullscreen for the whole page. Modals render into <body>, so putting only
 * the game's own element in fullscreen would hide them.
 */
export function useFullscreen() {
  const isActive = useSyncExternalStore(
    subscribe,
    () => document.fullscreenElement !== null,
    () => false
  );
  const toggle = useCallback(() => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    change.catch((error) => console.error("Vollbild nicht möglich:", error));
  }, []);
  return { isActive, toggle };
}
