import { useEffect, useRef } from "react";
import { clamp, preparePen, seeded, wander } from "../model/paint";

const storageKey = "winter-since";
const fullGrown = 6 * 60 * 1000;

/** How long this visit has lasted, so ice keeps its size from page to page. */
const readAge = () => {
  try {
    const since = Number(sessionStorage.getItem(storageKey)) || Date.now();
    sessionStorage.setItem(storageKey, String(since));
    return Date.now() - since;
  } catch {
    return performance.now();
  }
};

interface Icicle { x: number; length: number; width: number; delay: number; pace: number; lean: number; phase: number }

const plan = (width: number, longest: number, seed: number) => {
  const random = seeded(seed);
  const icicles: Icicle[] = [];
  for (let x = 4; x < width; x += 5 + random() * 15) {
    // They crowd together where water would run, and leave gaps in between.
    const crowd = wander(x * 1.7, seed) + .35;
    if (crowd < random() * .7) continue;
    const length = longest * clamp((.16 + random() ** 2.4 * .84) * (.55 + crowd * .55), .08, 1);
    icicles.push({
      x, length, width: 2 + length * .13 + random() * 1.6, delay: random() * 70, pace: 50 + random() * 110,
      lean: (random() - .5) * 1.6, phase: random() * 7,
    });
  }
  return icicles.sort((a, b) => a.length - b.length);
};

const paintIcicle = (pen: CanvasRenderingContext2D, icicle: Icicle, root: number, grown: number, isDark: boolean) => {
  const length = icicle.length * grown;
  const half = (icicle.width * (.55 + grown * .45)) / 2;
  if (length < 1.5) return;
  const steps = Math.max(5, Math.round(length / 2.2));
  const outline = (side: number) => Array.from({ length: steps + 1 }, (_, step) => {
    const s = step / steps;
    const ripple = 1 + Math.sin(s * length * .55 + icicle.phase) * .13;
    // Flared where it hangs on, then a long even taper.
    const reach = half * ((1 - s) ** .85 * ripple + (1 - s) ** 9 * 1.3);
    return [icicle.x + icicle.lean * s + side * reach, root + s * length] as const;
  });
  const left = outline(-1);
  const right = outline(1).reverse();

  const ice = pen.createLinearGradient(icicle.x - half, 0, icicle.x + half, 0);
  const [rim, core, shine] = isDark
    ? ["rgba(150,190,226,.72)", "rgba(190,218,242,.26)", "rgba(246,251,255,.92)"]
    : ["rgba(96,138,178,.8)", "rgba(176,207,234,.42)", "rgba(255,255,255,.95)"];
  ice.addColorStop(0, rim);
  ice.addColorStop(.28, shine);
  ice.addColorStop(.45, core);
  ice.addColorStop(.8, core);
  ice.addColorStop(1, rim);
  pen.fillStyle = ice;
  pen.beginPath();
  [...left, ...right].forEach(([x, y], index) => index ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.fill();

  // A drop waiting at the tip.
  pen.fillStyle = isDark ? "rgba(255,255,255,.85)" : "rgba(120,164,204,.9)";
  pen.beginPath();
  pen.arc(icicle.x + icicle.lean, root + length - .4, .85, 0, 7);
  pen.fill();
};

/** Ice hanging from an edge. It starts small and keeps getting longer and thicker for some minutes. */
export const Icicles = ({ isDark, longest, seed, snowy = false }: { isDark: boolean; longest: number; seed: number; snowy?: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let icicles: Icicle[] = [];
    let pen: CanvasRenderingContext2D | null = null;
    let width = 0;
    const lip = (x: number) => snowy ? 7 + wander(x * 1.9, seed) * 4.5 : 2 + wander(x * 2.6, seed) * 1.2;

    const draw = () => {
      if (!pen) return;
      const age = readAge() / 1000;
      pen.clearRect(0, 0, width, canvas.clientHeight);
      for (const icicle of icicles) {
        const grown = still ? .75 : .2 + .8 * (1 - Math.exp(-Math.max(0, age - icicle.delay) / icicle.pace));
        paintIcicle(pen, icicle, Math.max(lip(icicle.x) - 2, 0), grown, isDark);
      }
      // The snow or rime they hang from.
      const rime = pen.createLinearGradient(0, 0, 0, snowy ? 13 : 4);
      rime.addColorStop(0, snowy ? "#c4d6e9" : isDark ? "rgba(214,232,248,.85)" : "rgba(150,186,218,.9)");
      rime.addColorStop(1, snowy ? "#8fabc9" : isDark ? "rgba(170,203,232,.35)" : "rgba(176,207,234,.5)");
      pen.fillStyle = rime;
      pen.beginPath();
      pen.moveTo(0, 0);
      for (let x = 0; x <= width + 3; x += 3) pen.lineTo(x, lip(x));
      pen.lineTo(width + 3, 0);
      pen.fill();
    };

    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === width) return;
      width = canvas.clientWidth;
      icicles = plan(width, longest, seed);
      pen = preparePen(canvas, width, canvas.clientHeight);
      draw();
    });
    observer.observe(canvas);
    const timer = still ? 0 : window.setInterval(() => {
      if (document.hidden) return;
      draw();
      if (readAge() > fullGrown) window.clearInterval(timer);
    }, 1000);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [isDark, longest, seed, snowy]);

  return <canvas ref={canvasRef} className="icicles" aria-hidden="true" />;
};
