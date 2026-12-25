import { useEffect } from "react";
import { trackMouseDrag } from "@/shared/utils/trackMouseDrag";

const scrollers = ".horizontal-scroll, .detail-jump > div, .browse-tabs";

/** Where a row should rest: at the start of the card nearest to the given position. */
const alignToCard = (row: HTMLElement, position: number) => {
  const limit = row.scrollWidth - row.clientWidth;
  const cards = [...row.querySelectorAll(".movie-rail-cards > *")];
  if (position <= 0 || position >= limit || !cards.length) return Math.min(Math.max(position, 0), limit);
  const origin = row.getBoundingClientRect().left + (parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0) - row.scrollLeft;
  const starts = cards.map((card) => card.getBoundingClientRect().left - origin);
  const nearest = starts.reduce((best, start) => Math.abs(start - position) < Math.abs(best - position) ? start : best);
  return Math.min(Math.max(nearest, 0), limit);
};

/** Lets every sideways row be held and dragged with the mouse. Touch already scrolls them. */
export const useDragScroll = () => {
  useEffect(() => {
    let settle: (() => void) | undefined;

    const press = (event: PointerEvent) => {
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>(scrollers) : null;
      if (!row || row.scrollWidth <= row.clientWidth + 2) return;
      const onScrollbar = event.clientY > row.getBoundingClientRect().top + row.clientTop + row.clientHeight;
      if (onScrollbar) return;
      let start = 0;

      trackMouseDrag(event, {
        onStart: () => {
          settle?.();
          row.style.scrollSnapType = "none";
          start = row.scrollLeft;
        },
        onMove: (distance) => row.scrollTo({ left: start - distance, behavior: "instant" }),
        onEnd: (_, speed) => {
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const target = alignToCard(row, row.scrollLeft - (reduced ? 0 : speed * 320));
          row.scrollTo({ left: target, behavior: reduced ? "instant" : "smooth" });
          // Snapping stays off until the row has come to rest, or it would jump there.
          const restore = () => {
            window.clearTimeout(timer);
            row.removeEventListener("scrollend", restore);
            row.style.scrollSnapType = "";
            settle = undefined;
          };
          const timer = window.setTimeout(restore, 1200);
          row.addEventListener("scrollend", restore);
          settle = restore;
        },
      });
    };

    document.addEventListener("pointerdown", press);
    return () => {
      document.removeEventListener("pointerdown", press);
      settle?.();
    };
  }, []);
};
