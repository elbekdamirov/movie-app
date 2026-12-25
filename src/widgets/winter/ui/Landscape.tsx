import { useEffect, useRef } from "react";
import { clamp, createPaper, glow, mix, paintFir, paintSlowly, rgba, seeded, wander, type Rgb } from "../model/paint";

interface Palette { mist: Rgb; near: Rgb; light: Rgb; snow: Rgb; ground: [Rgb, Rgb]; sky: boolean }

const night: Palette = {
  mist: [58, 86, 122], near: [7, 15, 26], light: [30, 52, 66], snow: [176, 201, 228],
  ground: [[104, 134, 172], [196, 214, 233]], sky: true,
};
const edges: Record<"dark" | "light", Palette> = {
  dark: { mist: [22, 40, 66], near: [5, 11, 21], light: [20, 38, 54], snow: [120, 148, 182], ground: [[38, 60, 92], [17, 31, 53]], sky: false },
  light: { mist: [214, 227, 240], near: [70, 94, 112], light: [122, 148, 164], snow: [250, 253, 255], ground: [[232, 241, 249], [255, 255, 255]], sky: false },
};

const paintSky = (pen: CanvasRenderingContext2D, width: number, height: number) => {
  const random = seeded(5);
  const sky = pen.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#0c0c17");
  sky.addColorStop(.3, "#0d1930");
  sky.addColorStop(.72, "#294565");
  sky.addColorStop(1, "#4a6a90");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, height);

  for (let star = 0; star < width / 5; star++) {
    const y = random() ** 1.5 * height * .62;
    pen.fillStyle = `rgba(226,238,255,${random() ** 3 * .85 * (1 - y / height) + .05})`;
    const size = .5 + random() ** 4 * 1.2;
    pen.beginPath();
    pen.arc(random() * width, y, size, 0, 7);
    pen.fill();
  }

  const moonX = width * (width < 700 ? .8 : .56);
  const moonY = width < 700 ? height * .43 : height * .2;
  const radius = width < 700 ? 17 : 23;
  glow(pen, moonX, moonY, radius * 9, [170, 200, 236], .3);
  glow(pen, moonX, moonY, radius * 2.6, [236, 242, 250], .55);
  const moon = pen.createRadialGradient(moonX - radius * .3, moonY - radius * .3, radius * .1, moonX, moonY, radius);
  moon.addColorStop(0, "#fffdf6");
  moon.addColorStop(.8, "#e9ecee");
  moon.addColorStop(1, "#c3ced9");
  pen.save();
  pen.beginPath();
  pen.arc(moonX, moonY, radius, 0, 7);
  pen.clip();
  pen.fillStyle = moon;
  pen.fillRect(moonX - radius, moonY - radius, radius * 2, radius * 2);
  for (let sea = 0; sea < 16; sea++) {
    glow(pen, moonX + (random() - .5) * radius * 1.5, moonY + (random() - .5) * radius * 1.5, radius * (.2 + random() * .4), [150, 162, 178], .28);
  }
  pen.restore();
};

function* paint(pen: CanvasRenderingContext2D, width: number, height: number, floor: number, palette: Palette) {
  const random = seeded(31);
  const { mist, near, light, snow, ground } = palette;
  if (palette.sky) paintSky(pen, width, height);

  // Four rows of trees, from pale and distant to dark and close, with mist lying between them.
  const rows = [
    { tall: .2, gap: 9, y: floor - 34, depth: .1, snow: 0 },
    { tall: .3, gap: 17, y: floor - 25, depth: .34, snow: .1 },
    { tall: .44, gap: 38, y: floor - 13, depth: .66, snow: .22 },
    { tall: .66, gap: 104, y: floor + 3, depth: 1, snow: .34 },
  ];
  for (const [index, row] of rows.entries()) {
    for (let x = -20; x < width + 20; x += row.gap * (.55 + random() * .9)) {
      // Clearings, so the row does not turn into a fence.
      const density = wander(x, index * 3 + 1);
      if (density < (index === 3 ? .12 : index === 2 ? -.25 : -.7)) continue;
      yield* paintFir(pen, {
        x, base: row.y + wander(x, index) * 5, height: height * row.tall * (.62 + random() * .5 + density * .12), seed: Math.round(random() * 1e6),
        shade: mix(mist, near, row.depth), light: mix(mist, light, row.depth), snowColor: mix(mist, snow, .35 + row.depth * .65), snow: row.snow,
      });
    }
    if (index < 3) {
      const fog = pen.createLinearGradient(0, row.y - height * row.tall * .8, 0, row.y + 8);
      fog.addColorStop(0, rgba(mist, 0));
      fog.addColorStop(1, rgba(mist, .62 - index * .14));
      pen.fillStyle = fog;
      pen.fillRect(0, row.y - height * row.tall * .8, width, height);
    }
  }

  const surface = (x: number) => floor + wander(x, 7) * 9;
  const field = pen.createLinearGradient(0, floor - 9, 0, height);
  field.addColorStop(0, rgba(ground[0]));
  field.addColorStop(1, rgba(ground[1]));
  pen.fillStyle = field;
  pen.beginPath();
  pen.moveTo(0, height);
  for (let x = 0; x <= width + 6; x += 6) pen.lineTo(x, surface(x));
  pen.lineTo(width + 6, height);
  pen.fill();

  // Soft hollows and drifts, then a little glitter.
  for (let drift = 0; drift < width / 42; drift++) {
    const x = random() * width;
    const y = surface(x) + 8 + random() * (height - floor);
    pen.save();
    pen.translate(x, y);
    pen.scale(1, .12);
    glow(pen, 0, 0, 60 + random() * 120, drift % 2 ? ground[0] : mix(ground[1], [255, 255, 255], .5), palette.sky ? .5 : .35);
    pen.restore();
  }
  if (palette.sky) for (let speck = 0; speck < width / 5; speck++) {
    const x = random() * width;
    pen.fillStyle = `rgba(255,255,255,${.15 + random() * .5})`;
    pen.fillRect(x, surface(x) + 3 + random() * (height - floor), .9, .9);
  }
  else {
    // Runs into the footer below without a seam.
    const join = pen.createLinearGradient(0, floor + 4, 0, height - 2);
    join.addColorStop(0, rgba(ground[1], 0));
    join.addColorStop(1, rgba(ground[1]));
    pen.fillStyle = join;
    pen.fillRect(0, floor + 4, width, height);
  }
}

/** A winter forest, painted once per width when it comes near the screen; nothing here runs afterwards. */
export const Landscape = ({ look }: { look: "scene" | "dark" | "light" }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let drawn = "";
    let wait = 0;
    let near = false;
    let stop: (() => void) | undefined;
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!near || !width || drawn === `${width}x${height}`) return;
      drawn = `${width}x${height}`;
      const { paper, pen } = createPaper(width, height);
      const floor = height - clamp(height * .17, 34, 62);
      stop?.();
      if (pen) stop = paintSlowly(paint(pen, width, height, floor, look === "scene" ? night : edges[look]), () => {
        canvas.width = paper.width;
        canvas.height = paper.height;
        canvas.getContext("2d")?.drawImage(paper, 0, 0);
        canvas.classList.add("winter-painted");
      });
    };
    const approach = new IntersectionObserver(([entry]) => {
      near ||= entry.isIntersecting;
      draw();
    }, { rootMargin: "700px" });
    approach.observe(canvas);
    const observer = new ResizeObserver(() => {
      window.clearTimeout(wait);
      wait = window.setTimeout(draw, drawn ? 200 : 0);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      approach.disconnect();
      stop?.();
      window.clearTimeout(wait);
    };
  }, [look]);

  return <canvas ref={canvasRef} className="winter-landscape" aria-hidden="true" />;
};
