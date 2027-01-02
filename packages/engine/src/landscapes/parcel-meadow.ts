import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import type { FieldPlot } from "./country-survey";
import type { Plant } from "./garden-layout";

export interface PlantingDrift {
  x: number;
  z: number;
  rx: number;
  rz: number;
  cover?: number;
}
type Herb = "grasses" | "flowers" | "ferns" | "sedges" | "shrubs" | "rosettes" | "stones";
type Meadow = Record<Herb, Plant[]> & { drifts: PlantingDrift[] };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const tau = Math.PI * 2;
const noise = new ImprovedNoise();

// Horizontal reach of the meshes, including fan lean and wind at the leaf tips.
const radii = {
  grasses: 0.24,
  flowers: 0.39,
  ferns: 0.73,
  sedges: 0.67,
  rosettes: 0.71,
  shrubs: 0.89,
  stones: 0.66,
  litter: 0.6,
  boughs: 1.08,
};
export function plantReach(kind: keyof typeof radii, { width, size }: Plant) {
  return radii[kind] * width * size + 0.09;
}

type Seed = (seed: number) => () => number;
type Site = NonNullable<FieldPlot["site"]>;
type Pocket = {
  x: number;
  z: number;
  along: number | undefined;
  gap: number;
  random: () => number;
  vigor: number;
  rank: number;
};

// Unlike the open meadow, sheltered borders follow the direction of a real
// wall or hedge. A shared field widens neighbouring groups, then leaves gaps.
function borderPockets(site: Site, seeded: Seed) {
  const groups: Pocket[] = [];
  function group(x: number, z: number, along: number, underTree = false) {
    const gap = site.clearance(x, z, 1.65);
    if (gap < 0.35) return;
    const random = seeded(
      Math.imul(Math.floor(x * 13), 83663) ^ Math.imul(Math.floor(z * 13), 98207),
    );
    const vigor = clamp(0.75 + noise.noise(x * 0.22, z * 0.19, 7.24) * 0.9);
    if (!underTree && random() > vigor + 0.12) return;
    const rank = random() / (0.25 + vigor + gap * 0.35) - (underTree ? 1 : 0);
    groups.push({ x, z, along, gap, random, vigor, rank });
  }
  for (const { from, to, offset, out, pool } of site.edges) {
    if (pool) continue;
    const dx = to[0] - from[0],
      dz = to[1] - from[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.9) continue;
    const along = Math.atan2(dz, dx);
    const nx = out?.[0] ?? -dz / length,
      nz = out?.[1] ?? dx / length;
    const count = Math.min(64, Math.ceil(length / 1.28));
    const random = seeded(Math.round((from[0] + to[0]) * 753.7 + (from[1] + to[1]) * 541.9));
    for (let side = 1; side >= (out ? 1 : -1); side -= 2) {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.22 + random() * 0.56) / count;
        const reach = side * (offset + 0.57 + random() * 0.66);
        group(from[0] + dx * t + nx * reach, from[1] + dz * t + nz * reach, along);
      }
    }
  }
  for (const { at, radius } of site.canopies) {
    const distance = Math.min(2.2, 0.67 + radius * 0.47);
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7 + at[0];
      group(at[0] + Math.cos(a) * distance, at[1] + Math.sin(a) * distance, a + Math.PI / 2, true);
    }
  }
  return groups.sort((a, b) => a.rank - b.rank).slice(0, 62);
}

// Short, broad fans interrupt the flat lawn between taller drifts. Reuse the
// same free disc as the meadow above them, even on a narrow strip of grass.
function shortGrass(
  grasses: Plant[],
  plot: FieldPlot,
  site: Site,
  x: number,
  z: number,
  gap: number,
  count: number,
  random: () => number,
) {
  const length = 0.21 + 0.18 * random();
  for (let k = 0; k < count; k++) {
    const dx = random() - 0.5,
      dz = random() - 0.5;
    const grass = {
      x: x + dx - plot.surveyX,
      z: z + dz - plot.surveyZ,
      size: length * (0.73 + 0.49 * random()),
      width: 1.89 + 1.26 * random(),
      angle: random() * tau,
      tone: random(),
    };
    const reach = plantReach("grasses", grass);
    if (Math.hypot(dx, dz) + reach <= gap || site.clearance(x + dx, z + dz, reach) >= reach)
      grasses.push(grass);
  }
}

// Jitter in world metres. Thin by a stable random rank so a large garden
// keeps its clearings instead of running out of plants on the last side.
function meadowPockets(grasses: Plant[], plot: FieldPlot, site: Site, seeded: Seed) {
  const lot = plot.plantingLot;
  const pockets: Pocket[] = [];
  const left = lot.centerX - lot.width / 2,
    right = lot.centerX + lot.width / 2;
  const top = lot.centerZ - lot.depth / 2,
    bottom = lot.centerZ + lot.depth / 2;
  const m = lot.margins;
  // A long home can have a much larger automatic Walk board. Measure growth
  // from the occupied site so the meadow spans the unused parts of that board.
  const west = left + (m?.left ?? 0),
    east = right - (m?.right ?? 0);
  const north = top + (m?.top ?? 0),
    south = bottom - (m?.bottom ?? 0);
  // Overlap the outer meadow by a metre. Keep the world grid stable across
  // margin edits, thinning by cell before doing any clearance tests.
  const area = (lot.width + 2) * (lot.depth + 2);
  const step = 2 ** Math.max(0, Math.floor(Math.log2(area / 3200) / 2));
  const keep = (3200 * step * step) / area;
  const sprouts = Math.min(20, Math.floor(9350 / Math.min(3200, area)));
  for (let i = Math.floor((left - 1) / step); i * step <= right + 1; i++) {
    for (let j = Math.floor((top - 1) / step); j * step <= bottom + 1; j++) {
      const cell = Math.imul(i, 73856093) ^ Math.imul(j, 19349663);
      if (keep < 1 && seeded(cell ^ 478139)() >= keep) continue;
      const random = seeded(cell ^ 18013);
      const x = (i + random()) * step,
        z = (j + random()) * step;
      if (x < left - 1 || x > right + 1 || z < top - 1 || z > bottom + 1) continue;
      const gap = site.clearance(x, z);
      if (gap < 0.22) continue;
      shortGrass(grasses, plot, site, x, z, gap, sprouts, seeded(cell ^ 59071));
      const edge = Math.max(west - x, x - east, north - z, z - south);
      const swell = Math.sin(x * 0.64 + z * 0.37) + 0.58 * Math.sin(z * 1.14 - x * 0.91);
      const wild = clamp(0.81 + edge * 0.18 + 0.31 * swell + 0.08 * (gap - 1));
      const roll = random() / Math.min(1, 0.41 + 0.84 * wild);
      if (roll > 1) continue;
      const vigor = (0.52 + 0.48 * wild) * (0.63 + 0.37 * clamp(gap - 0.05));
      // Neighbouring groups share a bias towards the same winding swath.
      const patch = clamp(0.45 + noise.noise(x * 0.19, z * 0.16, 3.8) * 1.6);
      const rank = (roll * (1 + clamp((gap - 1.3) / 1.7))) / (0.15 + 2.4 * patch * patch);
      pockets.push({ x, z, gap, random, vigor, rank, along: undefined });
    }
  }
  return {
    pockets: pockets.sort((a, b) => a.rank - b.rank).slice(0, 220),
    density: Math.max(0.54, Math.min(1, 780 / area)),
  };
}

/** Grow into gaps in the garden, using the existing instanced meadow species.
 * A local seed keeps the rest of the garden in place when a path or a chair moves. */
export function plantParcel(garden: Meadow, plot: FieldPlot, seeded: Seed) {
  const { site, surveyX, surveyZ } = plot;
  if (!site) return;
  const { pockets, density } = meadowPockets(garden.grasses, plot, site, seeded);
  // Only shrubs and stones cast shadows. Bound their cost even on open sites.
  let shrubs = 0,
    borderShrubs = 0,
    stones = 0;
  for (const { x, z, gap, random, vigor, along } of [...borderPockets(site, seeded), ...pockets]) {
    const border = along !== undefined;
    const angle = along ?? random() * tau,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const room = clamp((gap - 1.25) / 1.6);
    const spread = border
      ? 0.94 + random() * 0.38
      : (0.62 + random() * 0.91) * (0.6 + 0.61 * vigor + 0.26 * room);
    const bloom = random() < (border ? 0.71 : 0.36);
    const place = (kind: Herb, dx: number, dz: number, size: number) => {
      const width = 0.94 + 0.38 * random();
      const plant = {
        x: x + dx - surveyX,
        z: z + dz - surveyZ,
        size,
        width,
        angle: random() * tau,
        tone: random(),
      };
      const reach = plantReach(kind, plant);
      // Only test individual shoots that extend outside the known free disc.
      if (
        Math.sqrt(dx * dx + dz * dz) + reach > gap &&
        site.clearance(x + dx, z + dz, reach) < reach
      )
        return;
      garden[kind].push(plant);
    };
    // Low flowering fans trail away from the core. Keep a few larger
    // silhouettes on the wilder side of each clearing.
    const count = border ? 36 : Math.ceil((12 + 19 * density) * (0.62 + 0.56 * vigor));
    for (let k = 0; k < count; k++) {
      const a = k * 2.4,
        r = Math.sqrt(random());
      const u = Math.cos(a) * spread * r,
        v = Math.sin(a) * spread * r * 0.56;
      const flower = bloom && k < count * (border ? 0.46 : 0.33);
      const size =
        (0.61 + random() * 0.65) * (0.63 + 0.73 * vigor) * (1 - 0.3 * r) * (border ? 1.28 : 1);
      place(flower ? "flowers" : "grasses", c * u - s * v, s * u + c * v, size);
    }
    if (gap < 0.47 || (!border && random() > (0.08 + 0.86 * density) * vigor)) continue;
    const shrub = border
      ? borderShrubs < 21 && gap > 0.68 && random() < 0.69
      : shrubs < 23 && vigor > 0.55 && gap > 0.79 && random() < 0.38;
    const size = Math.min(
      (gap - 0.1) / (shrub ? 1.18 : 0.97),
      (0.59 + random() * 0.42) * (0.55 + 0.55 * vigor + room * (shrub ? 0.58 : 0.25)),
    );
    if (shrub) {
      if (border) borderShrubs++;
      else shrubs++;
    }
    place(shrub ? "shrubs" : bloom ? "sedges" : "ferns", 0, 0, size);
    if (border || random() < 0.8 * density)
      place(random() < 0.36 ? "rosettes" : "ferns", c * 0.35, s * 0.35, 0.43 + size * 0.38);
    if (border) place("ferns", -c * 0.54, -s * 0.54, 0.52 + size * 0.32);
    if (shrub && gap > 1.3 && stones < 10 && random() < 0.58) {
      stones++;
      place("stones", -c * 0.59, -s * 0.59, 0.28 + 0.36 * random());
    }
    const radius = Math.min(gap + 0.12, spread * 1.23);
    garden.drifts.push({
      x: x - surveyX,
      z: z - surveyZ,
      rx: radius * (0.82 + 0.74 * Math.abs(c)),
      rz: radius * (0.82 + 0.74 * Math.abs(s)),
      cover: border ? 0.7 : 0.36 + 0.18 * vigor,
    });
  }
}
