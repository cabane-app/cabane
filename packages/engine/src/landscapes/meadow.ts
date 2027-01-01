import { BufferGeometry, Float32BufferAttribute } from "three";
import { GROUND_EDGES } from "../terrain/ground-margins";
import type { CountryPlanet } from "./country-planet";
import type { Plant } from "./garden-layout";
import type { FieldPlot } from "./country-survey";

// Side views baked from four botanical specimens. Each clump has a low,
// spreading base with narrower, inclined shoots above it.
export function meadowClump(flowers: boolean) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const fan = (angle: number, width: number, height: number, tile: number, lean: number) => {
    const first = pos.length / 3;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const v = tile < 2 ? 0.5 : 0,
      u = (tile % 2) * 0.5;
    for (const top of [0, 1])
      for (const side of [-1, 1]) {
        const along = side * width * 0.5;
        pos.push(c * along - s * lean * top, height * (top - 0.1), s * along + c * lean * top);
        uv.push(u + (side < 0 ? 0.004 : 0.496), v + (top ? 0.496 : 0.004));
      }
    indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  if (flowers) {
    fan(0.4, 0.42, 0.24, 2, 0.07);
    fan(1.7, 0.45, 0.26, 2, -0.08);
    fan(3.9, 0.68, 0.39, 3, 0.12);
  } else {
    fan(0, 0.39, 0.19, 0, 0.09);
    fan(1.14, 0.28, 0.24, 1, 0.05);
    fan(2.4, 0.34, 0.16, 0, -0.08);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sunny drifts at the edge of the garden. Keep the authored site clear. */
export function meadowEdge(plot: FieldPlot, planet: CountryPlanet, random: () => number) {
  const lot = plot.plantingLot;
  const grasses: Plant[] = [],
    flowers: Plant[] = [];
  for (let side = 0; side < 4; side++) {
    const alongX = side % 2 === 0,
      sign = side < 2 ? -1 : 1;
    const length = alongX ? lot.width : lot.depth,
      half = (alongX ? lot.depth : lot.width) * 0.5;
    const count = Math.min(36, Math.ceil(length * 0.65) + 2);
    for (let i = 0; i < count; i++) {
      const centre = ((i + random()) / count - 0.5) * (length + 3);
      const verge = 0.68 + random() ** 2 * 4.8,
        span = 1.5 + random() * 3.2;
      const bloom = random() < 0.36;
      for (let j = 0; j < 90; j++) {
        const a = random() * Math.PI * 2,
          r = Math.sqrt(random());
        const along = centre + Math.sin(a) * span * r,
          out = verge + Math.cos(a) * 1.58 * r;
        if (out < 0.26) continue;
        const x = planet.cx + (alongX ? along : sign * (half + out));
        const z = planet.cz + (alongX ? sign * (half + out) : along);
        const isFlower = bloom && j < 10 && r < 0.86;
        const size = (0.82 + random() * 0.72) * (1.12 - 0.43 * r) * Math.min(1, 0.38 + out * 0.62);
        (isFlower ? flowers : grasses).push({
          x,
          z,
          size,
          width: 1 + random() * 0.47,
          angle: random() * Math.PI * 2,
          tone: random(),
        });
      }
    }
  }
  // The frame measures the clear margins beyond every authored wall, path,
  // platform, pool and stair. Feather the taller meadow into shorter turf
  // only here. Never infer free space from the house footprint alone.
  if (lot.margins) {
    for (const edge of GROUND_EDGES) {
      const alongX = edge === "top" || edge === "bottom";
      const sign = edge === "top" || edge === "left" ? -1 : 1;
      const length = alongX ? lot.width : lot.depth,
        half = (alongX ? lot.depth : lot.width) * 0.5;
      const strip = Math.min(3.2, lot.margins[edge] - 0.26);
      if (strip <= 0) continue;
      const count = Math.min(1450, Math.ceil(length * (strip + 0.38) * 11));
      for (let i = 0; i < count; i++) {
        const along = (random() - 0.5) * Math.max(0, length - 0.6),
          inset = random() * (strip + 0.38) - 0.38;
        const size = (0.35 + 0.48 * random()) * (1 - 0.6 * Math.min(1, Math.max(0, inset)));
        grasses.push({
          x: planet.cx + (alongX ? along : sign * (half - inset)),
          z: planet.cz + (alongX ? sign * (half - inset) : along),
          size,
          width: 1.2 + random() * 0.42,
          angle: random() * Math.PI * 2,
          tone: random(),
        });
      }
    }
  }
  return { grasses, flowers };
}
