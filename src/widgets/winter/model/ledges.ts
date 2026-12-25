import { clamp, preparePen, wander } from "./paint";

const selector = ".action, .media-card-art, .continue-card-art, .episode-card-art, .header-search-toggle, .app-select select, .mobile-bottom-navigation";
const step = 3;
const room = 26;
/** Snow keeps out of these: they are covered, or belong to the player. */
const skipped = "dialog, .player-screen, .header-language, .media-card--loading";

interface Ledge {
  element: Element;
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D | null;
  /** Place in the window. */
  x: number;
  y: number;
  width: number;
  fixed: boolean;
  visible: boolean;
  heights: Float32Array;
  limits: Float32Array;
  /** How far the rounded corner drops away under each column. */
  curve: Float32Array;
  seed: number;
  changed: boolean;
}

export interface Powder { x: number; y: number; vx: number; vy: number; size: number; life: number }

/** The hero rebuilds its buttons for every slide, so their snow belongs to the place and not the element. */
const getKey = (element: Element): Element | string => {
  const actions = element.closest(".hero .hero-actions");
  return actions ? `hero-${[...actions.children].indexOf(element)}` : element;
};

/** Snow lying on top of buttons, posters and fields. Each pile has its own small canvas that scrolls with the page. */
export class Ledges {
  private piles = new Map<Element | string, Ledge>();
  private count = 0;
  private page: HTMLElement;
  private pinned: HTMLElement;
  private isDark: boolean;

  constructor(page: HTMLElement, pinned: HTMLElement, isDark: boolean) {
    this.page = page;
    this.pinned = pinned;
    this.isDark = isDark;
  }

  private create(element: Element, box: DOMRect): Ledge {
    const canvas = document.createElement("canvas");
    const fixed = !!element.closest(".site-header, .mobile-bottom-navigation");
    (fixed ? this.pinned : this.page).append(canvas);
    const ledge: Ledge = {
      element, canvas, fixed, pen: null, x: 0, y: 0, width: 0, visible: false, changed: true, seed: this.count++ * 1.7,
      heights: new Float32Array(), limits: new Float32Array(), curve: new Float32Array(),
    };
    this.shape(ledge, box);
    return ledge;
  }

  private shape(ledge: Ledge, box: DOMRect) {
    const columns = Math.ceil(box.width / step) + 1;
    const corner = Math.min(parseFloat(getComputedStyle(ledge.element).borderTopLeftRadius) || 0, box.height / 2, box.width / 2);
    const most = clamp(6 + box.width * .05, 8, 17);
    const heights = new Float32Array(columns);
    for (let i = 0; i < columns; i++) heights[i] = ledge.heights[Math.round((i / columns) * ledge.heights.length)] || 0;
    ledge.width = box.width;
    ledge.heights = heights;
    ledge.curve = heights.map((_, i) => {
      const inset = Math.min(i * step, Math.max(box.width - i * step, 0));
      return inset < corner ? corner - Math.sqrt(corner ** 2 - (corner - inset) ** 2) : 0;
    });
    ledge.limits = heights.map((_, i) => {
      const inset = Math.min(i * step, Math.max(box.width - i * step, 0));
      const slope = corner ? clamp(inset / corner, 0, 1) : 1;
      // Little stays on a steep corner, and the middle is never quite level.
      return most * clamp(inset / 9, 0, 1) ** .6 * clamp((slope - .12) * 2, 0, 1) * (.72 + wander(i * step * 2.2, ledge.seed) * .4);
    });
    ledge.canvas.style.width = `${box.width + 12}px`;
    ledge.canvas.style.height = `${room + corner + 8}px`;
    ledge.pen = preparePen(ledge.canvas, box.width + 12, room + corner + 8);
    ledge.changed = true;
  }

  /** Finds what is on screen and moves every pile to where its element is now. */
  locate() {
    const seen = new Set<Element | string>();
    for (const element of document.querySelectorAll(selector)) {
      const box = element.getBoundingClientRect();
      if (box.width < 40 || box.bottom < -60 || box.top > window.innerHeight + 60 || element.closest(skipped)) continue;
      if (element.matches(".header-search-toggle") && box.width < 120) continue;
      const key = getKey(element);
      seen.add(key);
      let ledge = this.piles.get(key);
      if (!ledge) this.piles.set(key, ledge = this.create(element, box));
      else if (ledge.element !== element) {
        ledge.element = element;
        // Wait out the new slide's entrance before showing the pile on it again.
        ledge.canvas.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 1300);
      }
      if (Math.abs(ledge.width - box.width) > 1) this.shape(ledge, box);
      ledge.x = box.left;
      ledge.y = box.top;
      const track = element.closest(".movie-rail-track")?.getBoundingClientRect();
      ledge.visible = !track || (box.right > track.left + 4 && box.left < track.right - 4);
      const { style } = ledge.canvas;
      style.display = ledge.visible ? "" : "none";
      style.transform = `translate(${box.left - 6 + (ledge.fixed ? 0 : window.scrollX)}px, ${box.top - room + (ledge.fixed ? 0 : window.scrollY)}px)`;
      style.clipPath = track ? `inset(0 ${Math.max(0, box.right + 6 - track.right)}px 0 ${Math.max(0, track.left - box.left + 6)}px)` : "";
    }
    for (const [key, ledge] of this.piles) {
      if (seen.has(key)) continue;
      ledge.visible = false;
      if (!ledge.element.isConnected) ledge.canvas.style.display = "none";
      if (!ledge.element.isConnected && typeof key !== "string") {
        ledge.canvas.remove();
        this.piles.delete(key);
      }
    }
  }

  private add(ledge: Ledge, column: number, amount: number) {
    const { heights, limits } = ledge;
    for (let i = Math.max(0, column - 4); i <= Math.min(heights.length - 1, column + 4); i++) {
      heights[i] = Math.min(limits[i], heights[i] + amount * Math.exp(-((i - column) ** 2) / 4.5));
    }
    ledge.changed = true;
  }

  /** Catches a flake that has just crossed the top of a pile. */
  catches(x: number, before: number, after: number) {
    for (const ledge of this.piles.values()) {
      if (!ledge.visible || x < ledge.x || x > ledge.x + ledge.width) continue;
      const column = Math.round((x - ledge.x) / step);
      const top = ledge.y + ledge.curve[column] - ledge.heights[column];
      if (before > top || after < top) continue;
      this.add(ledge, column, 1.1);
      return true;
    }
    return false;
  }

  /** The fine snow nobody sees falling. */
  settle(amount: number) {
    for (const ledge of this.piles.values()) {
      if (!ledge.visible) continue;
      for (let i = 0; i < ledge.width / 36; i++) {
        const column = Math.floor(Math.random() * ledge.heights.length);
        if (ledge.heights[column] < ledge.limits[column] - .05) this.add(ledge, column, amount);
      }
    }
  }

  fill(share: number) {
    for (const ledge of this.piles.values()) {
      ledge.heights = ledge.limits.map((limit) => limit * share);
      ledge.changed = true;
    }
  }

  /** Sweeps snow away around the mouse and returns what flies off. */
  brush(x: number, y: number, push: number) {
    const powder: Powder[] = [];
    for (const ledge of this.piles.values()) {
      if (!ledge.visible || x < ledge.x - 8 || x > ledge.x + ledge.width + 8 || y < ledge.y - 16 || y > ledge.y + 5) continue;
      const middle = Math.round((x - ledge.x) / step);
      for (let i = Math.max(0, middle - 3); i <= Math.min(ledge.heights.length - 1, middle + 3); i++) {
        const taken = ledge.heights[i] * .55;
        if (taken < .25) continue;
        ledge.heights[i] -= taken;
        ledge.changed = true;
        powder.push(...this.scatter(ledge, i, taken, push));
      }
      if (powder.length) this.draw(ledge);
    }
    return powder;
  }

  /** Drops the whole pile of a pressed button. */
  shake(target: Element) {
    const powder: Powder[] = [];
    for (const ledge of this.piles.values()) {
      if (!ledge.visible || ledge.element !== target.closest(selector)) continue;
      ledge.heights.forEach((height, i) => {
        if (height > .4) powder.push(...this.scatter(ledge, i, height, (Math.random() - .5) * 1.4));
        ledge.heights[i] = height * .06;
      });
      this.draw(ledge);
    }
    return powder;
  }

  private scatter(ledge: Ledge, column: number, taken: number, push: number): Powder[] {
    return Array.from({ length: Math.min(3, Math.ceil(taken / 3)) }, () => ({
      x: ledge.x + column * step + (Math.random() - .5) * 4,
      y: ledge.y + ledge.curve[column] - Math.random() * taken,
      vx: push * (.4 + Math.random() * .6) + (Math.random() - .5) * .8, vy: -Math.random() * 1.1,
      size: .6 + Math.random() * 1.5, life: 1,
    }));
  }

  drawChanged() {
    for (const ledge of this.piles.values()) if (ledge.visible && ledge.changed) this.draw(ledge);
  }

  private draw(ledge: Ledge) {
    const { pen, heights, curve, width, seed } = ledge;
    ledge.changed = false;
    if (!pen) return;
    pen.clearRect(0, 0, width + 12, ledge.canvas.height);
    const tallest = Math.max(...heights);
    if (tallest < .3) return;

    pen.save();
    pen.translate(6, room);
    const body = pen.createLinearGradient(0, -tallest, 0, 5);
    body.addColorStop(0, "#fff");
    body.addColorStop(.55, this.isDark ? "#edf4fb" : "#f3f8fd");
    body.addColorStop(1, this.isDark ? "#a9c1da" : "#a8c2dc");
    pen.fillStyle = body;
    pen.shadowColor = this.isDark ? "rgba(4,12,26,.55)" : "rgba(48,84,122,.45)";
    pen.shadowBlur = 4;
    pen.shadowOffsetY = 2;
    // Smoothed over neighbors: fallen snow has no steps in it.
    const level = (i: number) => {
      const at = (j: number) => heights[clamp(j, 0, heights.length - 1)];
      return (at(i - 2) + at(i - 1) * 2 + at(i) * 3 + at(i + 1) * 2 + at(i + 2)) / 9;
    };
    pen.beginPath();
    let last = heights.length - 1;
    while (last > 0 && heights[last] < .2) last--;
    let first = 0;
    while (first < last && heights[first] < .2) first++;
    pen.moveTo(first * step, curve[first]);
    for (let i = first; i <= last; i++) pen.lineTo(Math.min(i * step, width), curve[i] - level(i));
    // The front hangs a little over the edge, more where the snow is deep.
    for (let i = last; i >= first; i--) pen.lineTo(Math.min(i * step, width), curve[i] + level(i) * (.24 + wander(i * step * 3, seed + 2) * .16));
    pen.closePath();
    pen.fill();
    pen.restore();
  }

  clear() {
    for (const { canvas } of this.piles.values()) canvas.remove();
    this.piles.clear();
  }
}
