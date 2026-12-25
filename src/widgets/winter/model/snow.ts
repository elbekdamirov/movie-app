import { useSyncExternalStore } from "react";

const storageKey = "snow";
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(storageKey) !== "off";
  } catch {
    return true;
  }
};
let snowing = read();

export const toggleSnow = () => {
  snowing = !snowing;
  try {
    localStorage.setItem(storageKey, snowing ? "on" : "off");
  } catch {
    // The choice still applies until the page is closed.
  }
  listeners.forEach((listener) => listener());
};

export const useSnow = () => useSyncExternalStore(
  (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  () => snowing,
);

const fireworksEvent = "winter:fireworks";

/** Bursts over the given point of the window, drawn by the snow canvas. */
export const launchFireworks = (x: number, y: number) =>
  window.dispatchEvent(new CustomEvent(fireworksEvent, { detail: { x, y } }));

export const onFireworks = (handler: (x: number, y: number) => void) => {
  const listener = (event: Event) => {
    const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail;
    handler(x, y);
  };
  window.addEventListener(fireworksEvent, listener);
  return () => window.removeEventListener(fireworksEvent, listener);
};
