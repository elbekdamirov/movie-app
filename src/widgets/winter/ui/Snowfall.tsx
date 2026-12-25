import { useEffect, useRef } from "react";
import { Ledges, type Powder } from "../model/ledges";
import { glow, preparePen, type Rgb } from "../model/paint";
import { onFireworks, useSnow } from "../model/snow";

interface Flake { x: number; y: number; depth: number; phase: number }
interface Spark { trail: [number, number][]; vx: number; vy: number; life: number; fade: number; color: Rgb; rocket?: () => void }

const createFlake = (width: number, height: number): Flake => ({
  x: Math.random() * width, y: Math.random() * height, depth: Math.random() ** 1.8, phase: Math.random() * 7,
});

/** Three looks of a flake: a distant speck, one in focus, and a near one out of focus. */
const createSprites = (color: Rgb) => [1, .75, .3].map((sharpness) => {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const pen = sprite.getContext("2d");
  if (!pen) return sprite;
  const soft = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, `rgba(${color},1)`);
  soft.addColorStop(sharpness * .5, `rgba(${color},${.4 + sharpness * .5})`);
  soft.addColorStop(1, `rgba(${color},0)`);
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 32, 32);
  return sprite;
});

const burstColors: Rgb[] = [[255, 206, 128], [255, 96, 78], [226, 238, 255]];

/** Snow that falls over the page and gathers on it. It never takes a click. */
export const Snowfall = ({ isDark }: { isDark: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const snowing = useSnow();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pageRef.current || !pinnedRef.current) return;
    const ledges = new Ledges(pageRef.current, pinnedRef.current, isDark);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (still) {
      const place = () => {
        ledges.locate();
        ledges.fill(.7);
        ledges.drawChanged();
      };
      const timer = window.setInterval(place, 600);
      return () => {
        window.clearInterval(timer);
        ledges.clear();
      };
    }

    const sprites = createSprites(isDark ? [255, 255, 255] : [122, 160, 200]);
    const [, grainSprite] = createSprites(isDark ? [255, 255, 255] : [226, 237, 248]);
    let pen: CanvasRenderingContext2D | null = null;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let powder: Powder[] = [];
    let sparks: Spark[] = [];
    let gust = 0;
    let scrolled = window.scrollY;
    let moved = 0;
    let settled = 0;
    let mouseX: number | undefined;
    let frame = 0;
    let previous = 0;
    let wait = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      pen = preparePen(canvas, width, height);
      flakes = Array.from({ length: snowing ? Math.round(Math.min(150, (width * height) / 8000)) : 0 }, () => createFlake(width, height));
    };

    const drawFlakes = (time: number, elapsed: number) => {
      if (!pen) return;
      const wind = Math.sin(time / 9000) * .35 + Math.sin(time / 3700) * .15 + gust;
      const scroll = Math.max(-120, Math.min(120, window.scrollY - scrolled));
      for (const flake of flakes) {
        const { depth, phase } = flake;
        const pace = .35 + depth * 1.25;
        const before = flake.y;
        flake.x += (wind * pace + Math.sin(time / 1700 + phase) * .28) * elapsed;
        flake.y += pace * elapsed;
        // The nearest flakes pass in front of the page; the rest can land on it.
        const landed = depth < .7 && ledges.catches(flake.x, before, flake.y);
        flake.y -= scroll * pace * .3;
        if (landed || flake.y > height + 12) {
          flake.y = -12;
          flake.x = Math.random() * width;
        } else if (flake.y < -14) flake.y = height + 10;
        if (flake.x < -12) flake.x = width + 10;
        else if (flake.x > width + 12) flake.x = -10;

        const near = depth > .86;
        const size = near ? 9 + depth * 8 : 2 + depth * 5.5;
        pen.globalAlpha = near ? .3 : .4 + depth * .55;
        pen.drawImage(sprites[near ? 2 : depth > .3 ? 1 : 0], flake.x - size / 2, flake.y - size / 2, size, size);
      }
    };

    const drawPowder = (elapsed: number) => {
      if (!pen || !powder.length) return;
      for (const grain of powder) {
        grain.vx *= .97 ** elapsed;
        grain.vy += .055 * elapsed;
        grain.x += grain.vx * elapsed;
        grain.y += grain.vy * elapsed;
        grain.life -= .014 * elapsed;
        const size = grain.size * 3;
        pen.globalAlpha = Math.max(0, grain.life) * .9;
        pen.drawImage(grainSprite, grain.x - size / 2, grain.y - size / 2, size, size);
      }
      powder = powder.filter(({ life }) => life > 0);
    };

    const drawSparks = (elapsed: number) => {
      if (!pen || !sparks.length) return;
      pen.save();
      pen.globalCompositeOperation = "lighter";
      pen.lineCap = "round";
      for (const spark of sparks) {
        const [x, y] = spark.trail[0];
        const drag = spark.rocket ? 1 : .968 ** elapsed;
        spark.vx *= drag;
        spark.vy = spark.vy * drag + (spark.rocket ? .1 : .032) * elapsed;
        spark.trail.unshift([x + spark.vx * elapsed, y + spark.vy * elapsed]);
        if (spark.trail.length > 9) spark.trail.pop();
        spark.life -= spark.fade * elapsed;
        if (spark.rocket && spark.vy > -1.2) {
          spark.life = 0;
          spark.rocket();
          continue;
        }
        // White hot at first, then its own color, then a flickering ember.
        const heat = Math.max(0, spark.life * 2.4 - 1.4);
        const color = spark.color.map((part) => Math.round(part + (255 - part) * heat));
        const flicker = spark.life < .4 ? .45 + Math.random() * .55 : 1;
        for (let i = 1; i < spark.trail.length; i++) {
          const left = 1 - i / spark.trail.length;
          pen.strokeStyle = `rgba(${color},${Math.max(0, spark.life) * left * flicker})`;
          pen.lineWidth = .5 + left * 1.3;
          pen.beginPath();
          pen.moveTo(...spark.trail[i - 1]);
          pen.lineTo(...spark.trail[i]);
          pen.stroke();
        }
      }
      pen.restore();
      sparks = sparks.filter(({ life }) => life > 0);
    };

    const draw = (time: number) => {
      frame = 0;
      if (!pen) return;
      // Steps are capped, so a slow device gets slower snow and not jumping snow.
      const elapsed = Math.min((time - previous) / 16.7, 3);
      previous = time;
      gust *= .965 ** elapsed;
      if (window.scrollY !== scrolled) moved = time;
      // Rows slide and pages change, so piles are placed again: at once while scrolling, otherwise now and then.
      const due = time - settled > 380;
      if (snowing && (due || time - moved < 250)) ledges.locate();
      if (snowing && due) {
        settled = time;
        ledges.settle(.3);
        ledges.drawChanged();
      }
      pen.globalAlpha = 1;
      pen.clearRect(0, 0, width, height);
      drawFlakes(time, elapsed);
      drawPowder(elapsed);
      drawSparks(elapsed);
      scrolled = window.scrollY;
      schedule();
    };

    const schedule = () => {
      window.clearTimeout(wait);
      if (frame || document.hidden || (!flakes.length && !sparks.length && !powder.length)) return;
      // The player covers the page, so leave the processor to the video.
      if (document.querySelector(".player-screen")) wait = window.setTimeout(schedule, 1000);
      else frame = window.requestAnimationFrame(draw);
    };

    const sweep = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const push = mouseX === undefined ? 0 : event.clientX - mouseX;
      mouseX = event.clientX;
      gust = Math.max(-3.5, Math.min(3.5, gust + push * .007));
      powder.push(...ledges.brush(event.clientX, event.clientY, Math.max(-3, Math.min(3, push * .16))));
    };
    const press = (event: PointerEvent) => {
      if (event.target instanceof Element) powder.push(...ledges.shake(event.target));
    };

    const burst = (x: number, y: number, color: Rgb) => {
      const flash = pen;
      if (flash) glow(flash, x, y, 90, [255, 240, 214], .8);
      for (let ray = 0; ray < 130; ray++) {
        // Even over a sphere, seen from the front.
        const across = Math.random() * 2 - 1;
        const angle = Math.random() * Math.PI * 2;
        const ring = Math.sqrt(1 - across ** 2);
        const speed = 5.4 * (.82 + Math.random() * .22);
        sparks.push({
          trail: [[x, y]], vx: Math.cos(angle) * ring * speed, vy: across * speed - .4,
          life: 1, fade: .0085 + Math.random() * .007, color: ray % 7 ? color : [255, 240, 214],
        });
      }
    };
    let launches: number[] = [];
    const stopFireworks = onFireworks((x, y) => {
      launches = Array.from({ length: 4 }, (_, index) => window.setTimeout(() => {
        const fromX = x + (index ? (Math.random() - .5) * Math.min(width * .6, 620) : 0);
        const rise = Math.sqrt(Math.max(90, Math.min(y - 90, 330)) * .2) + 1.2;
        const rocket: Spark = {
          trail: [[fromX, y + 60]], vx: (Math.random() - .5) * .7, vy: -rise, life: 1, fade: 0, color: [255, 214, 150],
          rocket: () => burst(...rocket.trail[0], burstColors[index % burstColors.length]),
        };
        sparks.push(rocket);
        schedule();
      }, index * 520));
    });

    resize();
    schedule();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", sweep, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(wait);
      launches.forEach((launch) => window.clearTimeout(launch));
      stopFireworks();
      ledges.clear();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", sweep);
      window.removeEventListener("pointerdown", press);
      document.removeEventListener("visibilitychange", schedule);
      pen?.clearRect(0, 0, width, height);
    };
  }, [isDark, snowing]);

  return (
    <>
      <div ref={pageRef} className="snow-piles" aria-hidden="true" />
      <div ref={pinnedRef} className="snow-piles snow-piles--pinned" aria-hidden="true" />
      <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />
    </>
  );
};
