import { useEffect, useRef } from "react";
import { createPaper, glow, paintFir, paintSlowly, preparePen, seeded, type Rgb } from "../model/paint";

const width = 270;
const height = 350;
const center = width / 2;
const base = height - 24;
const tall = height - 54;
const spread = .28;
const warm: Rgb = [255, 186, 92];

/** Points on the side of the tree that faces the viewer, winding down like a garland. */
const garland = (count: number, turns: number, depth: number) => {
  const random = seeded(count);
  return Array.from({ length: count }, (_, index) => {
    const down = .06 + (index / count) * .92;
    const angle = down ** .8 * turns * Math.PI * 2 + random() * .3;
    const reach = tall * spread * down ** .85 * depth;
    const front = Math.sin(angle);
    return {
      front,
      x: center + Math.cos(angle) * reach,
      y: base - tall * .07 - tall * .92 * (1 - down) + reach * (.34 + front * .2),
    };
  }).filter(({ front }) => front > -.2);
};

function* paintTree(pen: CanvasRenderingContext2D) {
  glow(pen, center, base - tall * .35, 175, warm, .2);
  yield* paintFir(pen, { x: center, base, height: tall, seed: 77, shade: [6, 22, 18], light: [46, 92, 66], snowColor: [226, 238, 250], snow: .34, spread });

  // Each light also warms the needles around it.
  pen.globalCompositeOperation = "lighter";
  for (const { x, y } of garland(150, 8, .93)) glow(pen, x, y, 17, warm, .2);
  pen.globalCompositeOperation = "source-over";

  garland(46, 5, 1).forEach(({ x, y }, index) => {
    const radius = 3.4 + (index % 3) * .7;
    const glass: [string, string, string] = index % 3 ? ["#ff8d7d", "#a5141a", "#33040a"] : ["#fff0c2", "#bd8427", "#3f2408"];
    const ball = pen.createRadialGradient(x - radius * .35, y - radius * .4, radius * .05, x, y, radius);
    ball.addColorStop(0, "#fff");
    ball.addColorStop(.16, glass[0]);
    ball.addColorStop(.55, glass[1]);
    ball.addColorStop(1, glass[2]);
    pen.fillStyle = ball;
    pen.beginPath();
    pen.arc(x, y + radius, radius, 0, 7);
    pen.fill();
  });
}

const paintLights = (pen: CanvasRenderingContext2D, group: number) => {
  pen.globalCompositeOperation = "lighter";
  garland(150, 8, .93).forEach(({ x, y, front }, index) => {
    if (index % 3 !== group) return;
    glow(pen, x, y, 6.5, warm, .55 + front * .25);
    glow(pen, x, y, 1.9, [255, 246, 220], 1);
  });
  if (group) return;
  const top = base - tall;
  glow(pen, center, top, 34, warm, .6);
  glow(pen, center, top, 9, [255, 250, 235], 1);
  for (const [dx, dy] of [[0, 1], [1, 0]] as const) {
    const ray = pen.createLinearGradient(center - dx * 26, top - dy * 26, center + dx * 26, top + dy * 26);
    ray.addColorStop(0, "rgba(255,225,160,0)");
    ray.addColorStop(.5, "rgba(255,248,228,1)");
    ray.addColorStop(1, "rgba(255,225,160,0)");
    pen.fillStyle = ray;
    pen.beginPath();
    pen.ellipse(center, top, dx ? 26 : 1.3, dy ? 26 : 1.3, 0, 0, 7);
    pen.fill();
  }
};

/** One painted fir, with its lights on three layers that dim in turn. */
export const NewYearTree = () => {
  const frame = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = frame.current;
    const [tree, ...lights] = [...(element?.children ?? [])] as HTMLCanvasElement[];
    const { paper, pen } = createPaper(width, height);
    if (!element || !pen) return;
    return paintSlowly(paintTree(pen), () => {
      tree.width = paper.width;
      tree.height = paper.height;
      tree.getContext("2d")?.drawImage(paper, 0, 0);
      lights.forEach((layer, group) => {
        const light = preparePen(layer, width, height);
        if (light) paintLights(light, group);
      });
      element.classList.add("winter-painted");
    });
  }, []);

  return (
    <span ref={frame} className="winter-tree-frame" aria-hidden="true">
      <canvas /><canvas /><canvas /><canvas />
    </span>
  );
};
