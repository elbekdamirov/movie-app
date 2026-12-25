interface DragHandlers {
  onStart?: () => void;
  /** Distance from where the button was pressed, in pixels. */
  onMove?: (distance: number) => void;
  /** Speed in pixels per millisecond at the moment of release. */
  onEnd: (distance: number, speed: number) => void;
}

const threshold = 6;

/** Follows a held mouse button sideways. A press that barely moves stays an ordinary click. */
export const trackMouseDrag = (press: PointerEvent, { onStart, onMove, onEnd }: DragHandlers) => {
  if (press.pointerType !== "mouse" || press.button !== 0) return;
  const listeners = new AbortController();
  const { signal } = listeners;
  let dragging = false;
  let distance = 0;
  let speed = 0;
  let last = { x: press.clientX, time: press.timeStamp };

  const finish = (event?: Event) => {
    listeners.abort();
    if (!dragging) return;
    document.documentElement.classList.remove("is-dragging");
    // Letting go over a card must not open it.
    const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
    const rested = !event || event.timeStamp - last.time > 80;
    onEnd(distance, rested ? 0 : speed);
  };

  window.addEventListener("pointermove", (event) => {
    if (!(event.buttons & 1)) return finish();
    distance = event.clientX - press.clientX;
    if (!dragging) {
      if (Math.abs(distance) < threshold) return;
      dragging = true;
      document.documentElement.classList.add("is-dragging");
      window.getSelection()?.removeAllRanges();
      onStart?.();
    }
    const elapsed = event.timeStamp - last.time;
    if (elapsed > 0) speed = speed * .4 + ((event.clientX - last.x) / elapsed) * .6;
    last = { x: event.clientX, time: event.timeStamp };
    onMove?.(distance);
  }, { signal });
  window.addEventListener("pointerup", finish, { signal });
  window.addEventListener("pointercancel", () => finish(), { signal });
  window.addEventListener("blur", () => finish(), { signal });
  // Otherwise the browser picks up the link or picture itself.
  window.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
};
