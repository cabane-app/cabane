import { useSyncExternalStore } from "react";

export type GraphicsQuality = "auto" | "low";

// Device capability is independent of the current home and its visual style.
const key = "cabane.graphics-quality.v1";
const listeners = new Set<() => void>();
let unsaved: GraphicsQuality | undefined;

function read(): GraphicsQuality {
  if (unsaved) return unsaved;
  try {
    return window.localStorage.getItem(key) === "low" ? "low" : "auto";
  } catch {
    return "auto";
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  const target = typeof window === "undefined" ? undefined : window;
  target?.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    target?.removeEventListener("storage", notify);
  };
}

export function useGraphicsQuality() {
  return useSyncExternalStore(subscribe, read, (): GraphicsQuality => "auto");
}

export function setGraphicsQuality(quality: GraphicsQuality) {
  try {
    window.localStorage.setItem(key, quality);
    unsaved = undefined;
  } catch {
    // Sandboxed panels may only be able to keep the choice for this session.
    unsaved = quality;
  }
  listeners.forEach((notify) => notify());
}
