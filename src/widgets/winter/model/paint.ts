export type Rgb = readonly [number, number, number];

/** Repeatable random numbers, so a painting looks the same after a resize. */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

export const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
export const rgba = ([r, g, b]: Rgb, alpha = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
export const mix = (from: Rgb, to: Rgb, amount: number): Rgb =>
  [from[0] + (to[0] - from[0]) * amount, from[1] + (to[1] - from[1]) * amount, from[2] + (to[2] - from[2]) * amount];

/** A smooth uneven line between -1 and 1. */
export const wander = (x: number, seed = 0) =>
  Math.sin(x * .013 + seed) * .5 + Math.sin(x * .031 + seed * 2.3) * .3 + Math.sin(x * .083 + seed * 4.1) * .2;

/** Sizes a canvas for the screen's pixels and returns a pen that works in CSS pixels. */
export const preparePen = (canvas: HTMLCanvasElement, width: number, height: number) => {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const pen = canvas.getContext("2d");
  pen?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return pen;
};

/** For large paintings: thousands of tiny strokes are quicker without the graphics card. */
export const createPaper = (width: number, height: number) => {
  const paper = document.createElement("canvas");
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  paper.width = Math.round(width * ratio);
  paper.height = Math.round(height * ratio);
  const pen = paper.getContext("2d", { willReadFrequently: true });
  pen?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { paper, pen };
};

/** Works through a painting a few milliseconds at a time, so the page never stalls. Returns a way to stop. */
export const paintSlowly = (painting: Generator<void>, done: () => void) => {
  let timer = 0;
  const work = () => {
    const start = performance.now();
    while (performance.now() - start < 7) {
      if (painting.next().done) return done();
    }
    timer = window.setTimeout(work, 9);
  };
  timer = window.setTimeout(work);
  return () => window.clearTimeout(timer);
};

export const glow = (pen: CanvasRenderingContext2D, x: number, y: number, radius: number, color: Rgb, alpha: number) => {
  const light = pen.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, rgba(color, alpha));
  light.addColorStop(.35, rgba(color, alpha * .35));
  light.addColorStop(1, rgba(color, 0));
  pen.fillStyle = light;
  pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
};

interface Fir {
  x: number;
  base: number;
  height: number;
  seed: number;
  shade: Rgb;
  light: Rgb;
  snowColor: Rgb;
  /** 0 to 1: how much snow lies on the branches. */
  snow: number;
  /** Reach of the lowest branches as a share of the height. */
  spread?: number;
}

/** A fir built from the bottom up: whorls of drooping branches, each covered in single needles. */
export function* paintFir(pen: CanvasRenderingContext2D, { x, base, height, seed, shade, light, snowColor, snow, spread = .22 }: Fir) {
  const random = seeded(seed);
  const whorls = clamp(Math.round(height / 4.6), 12, 60);
  const perWhorl = clamp(Math.round(height / 21), 5, 16);
  const needle = clamp(height * .03, 2.2, 8);

  pen.lineCap = "round";
  pen.fillStyle = rgba(mix(shade, [38, 26, 20], .5));
  pen.beginPath();
  pen.moveTo(x - height * .014, base);
  pen.lineTo(x, base - height * .9);
  pen.lineTo(x + height * .014, base);
  pen.fill();

  for (let whorl = whorls; whorl >= 0; whorl--) {
    const down = whorl / whorls;
    const y = base - height * .07 - height * .92 * (1 - down);
    const reach = height * spread * down ** .85 * (.8 + random() * .3) + height * .008;
    const branches = Array.from({ length: perWhorl }, () => random() * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b));

    for (const angle of branches) {
      const side = Math.cos(angle);
      const front = Math.sin(angle);
      const length = reach * (.72 + random() * .4);
      const endX = side * length;
      const endY = length * (.3 + random() * .16) + front * length * .2;
      const bendX = side * length * .55;
      const bendY = length * .06 + front * length * .08;
      const lit = clamp((front + 1) * .3 + side * .16 + random() * .3, 0, 1);
      const count = Math.max(3, Math.round(length / 1.7));

      pen.strokeStyle = rgba(mix(shade, light, lit));
      pen.lineWidth = clamp(height * .0034, .5, 1.15);
      pen.beginPath();
      const tops: [number, number][] = [];
      for (let step = 1; step <= count; step++) {
        const s = step / count;
        const px = x + 2 * (1 - s) * s * bendX + s * s * endX;
        const py = y + 2 * (1 - s) * s * bendY + s * s * endY;
        const heading = Math.atan2(2 * (1 - s) * bendY + 2 * s * (endY - bendY), 2 * (1 - s) * bendX + 2 * s * (endX - bendX));
        const size = needle * (1.15 - s * .55) * (.7 + random() * .5);
        for (const turn of [-.75, .75]) {
          const way = heading + turn * (.7 + random() * .6);
          pen.moveTo(px, py);
          pen.lineTo(px + Math.cos(way) * size, py + Math.sin(way) * size + size * .18);
        }
        if (s > .25 && random() < snow) tops.push([px, py]);
      }
      pen.stroke();

      if (tops.length) {
        pen.strokeStyle = rgba(snowColor, .3 + lit * .55);
        pen.lineWidth = clamp(height * .005, .65, 1.5);
        pen.beginPath();
        for (const [px, py] of tops) {
          pen.moveTo(px - needle * .22, py - needle * .16);
          pen.lineTo(px + needle * .22, py - needle * .1);
        }
        pen.stroke();
      }
    }
    yield;
  }
}

/** Frost ferns growing in from two opposite corners, as they do on a window. */
export const paintFrost = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 450;
  const pen = canvas.getContext("2d");
  if (!pen) return "";
  const random = seeded(12);
  pen.lineCap = "round";

  const grow = (x: number, y: number, way: number, length: number, level: number) => {
    const steps = Math.max(3, Math.round(length / 5));
    for (let step = 0; step < steps; step++) {
      const left = 1 - step / steps;
      const nextX = x + Math.cos(way) * (length / steps);
      const nextY = y + Math.sin(way) * (length / steps);
      pen.strokeStyle = `rgba(232,245,255,${(.16 + left * .5) * (level ? .75 : 1)})`;
      pen.lineWidth = (level ? .5 : 1) * (.4 + left);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      if (level < 2 && step) for (const turn of [-1, 1]) grow(nextX, nextY, way + turn * (.85 + random() * .25), length * left * (level ? .22 : .3) * (.6 + random() * .6), level + 1);
      way += (random() - .5) * .12;
      x = nextX;
      y = nextY;
    }
  };
  for (const [x, y, from] of [[0, 0, 0], [300, 450, Math.PI]] as const) {
    const mist = pen.createRadialGradient(x, y, 0, x, y, 190);
    mist.addColorStop(0, "rgba(225,241,255,.55)");
    mist.addColorStop(1, "rgba(225,241,255,0)");
    pen.fillStyle = mist;
    pen.fillRect(0, 0, 300, 450);
    for (let stem = 0; stem < 8; stem++) grow(x, y, from + ((stem + .3 + random() * .4) / 8) * (Math.PI / 2), 90 + random() * 130, 0);
  }
  return canvas.toDataURL();
};
