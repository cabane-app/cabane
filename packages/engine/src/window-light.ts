import { Data3DTexture, LinearFilter, Vector3 } from "three";
import { wallExteriorNormal, wallFrame } from "./architecture-geometry/wall-coordinate-frame";
import { planPointToWorld, pointInsidePolygon } from "./geometry";
import type { FloorSpec } from "./types";

type Barrier = {
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  gaps: [number, number][];
};

// The floor plan supplies occluders even behind the viewer. Keep light from
// going straight through another room, while letting it through open passages.
function transmission(
  walls: Barrier[],
  x: number,
  z: number,
  dx: number,
  dz: number,
  sourceWidth: number,
) {
  let visibility = 1;
  for (const wall of walls) {
    const det = dx * wall.dz - dz * wall.dx;
    if (Math.abs(det) < 1e-6) continue;
    const rx = wall.x - x;
    const rz = wall.z - z;
    const t = (rx * wall.dz - rz * wall.dx) / det;
    if (t < 0.001 || t > 0.999) continue;
    const u = (rx * dz - rz * dx) / det;
    if (u < 0 || u > 1) continue;
    if (!wall.gaps.length) return 0;
    // At a passage, a fraction of a wide window is still visible when
    // its centre disappears. A mirror needs a single exact line of sight.
    const spread = (sourceWidth * t * 0.5) / wall.length;
    let through = 0;
    for (const [a, b] of wall.gaps) {
      if (spread < 1e-6) {
        if (a <= u && u <= b) through = 1;
      } else {
        const span = Math.min(b, u + spread) - Math.max(a, u - spread);
        through += Math.max(0, span) / (2 * spread);
      }
    }
    if (!through) return 0;
    visibility = Math.min(visibility, through);
  }
  return visibility;
}

function apertures(floor: FloorSpec) {
  const scale = floor.coordinates.metersPerPlanUnit;
  const walls: Barrier[] = [];
  const windows = [];
  for (const wall of floor.walls) {
    if (wall.virtual) continue;
    const { from, to, direction, length } = wallFrame(wall, floor);
    if (!length) continue;
    const gaps: Barrier["gaps"] = [];
    walls.push({ x: from[0], z: from[1], dx: to[0] - from[0], dz: to[1] - from[1], length, gaps });
    for (const opening of floor.openings) {
      if (opening.wallId !== wall.id) continue;
      const left = opening.offsetFromWallStartPlanUnits * scale;
      const width = opening.widthPlanUnits * scale;
      if (opening.kind === "passage") {
        gaps.push([left / length, (left + width) / length]);
        continue;
      }
      if (
        opening.kind === "door" &&
        opening.variant !== "french" &&
        opening.variant !== "full-glass"
      )
        continue;
      const out = wallExteriorNormal(wall, floor);
      if (!out) continue;
      const along = left + width * 0.5;
      windows.push({
        x: from[0] + direction[0] * along,
        z: from[1] + direction[1] * along,
        y: opening.sillHeightMeters + opening.openingHeightMeters * 0.55,
        area: width * opening.openingHeightMeters,
        width,
        out,
      });
    }
  }
  return { windows, walls };
}

const maxCells = 192;

/** Diffuse sky probes for the occupied storey. RGB stores the first directional
 * moment of the visible windows and A stores total energy. Bake once per floor,
 * with a hard memory cap even for sites with distant outbuildings. */
export function bakeWindowLight(floor: FloorSpec, elevation: number) {
  const { windows, walls } = apertures(floor);
  if (floor.footprint.length < 3) return null;
  const polygons = (floor.footprintRegions ?? [floor.footprint]).map((p) =>
    p.map((v) => planPointToWorld(v, floor.coordinates)),
  );
  const points = polygons.flat();
  if (!points.length) return null;
  const xs = points.map((v) => v[0]),
    zs = points.map((v) => v[1]);
  const x0 = Math.min(...xs) - 0.25,
    z0 = Math.min(...zs) - 0.25;
  const extentX = Math.max(...xs) + 0.25 - x0,
    extentZ = Math.max(...zs) + 0.25 - z0;
  const width = Math.min(maxCells, Math.ceil(extentX / 0.14));
  const depth = Math.min(maxCells, Math.ceil(extentZ / 0.14));
  const height = Math.max(1, floor.defaultCeilingHeightMeters);
  // Extend the window probes into vaulted rooms without coarsening the
  // near-floor furniture volume or stretching its shadows up the walls.
  let probeHeight = height;
  for (const ceiling of floor.ceilings ?? []) {
    if (ceiling.kind === "flat") probeHeight = Math.max(probeHeight, ceiling.heightMeters);
    else
      for (const plane of ceiling.planes)
        probeHeight = Math.max(probeHeight, plane.highHeightMeters);
  }
  const slices = Math.min(10, Math.max(6, Math.ceil(probeHeight / 0.65) + 1));
  const bytes = new Uint8Array(width * depth * slices * 4);
  const sums = new Float32Array(slices * 4);
  for (let j = 0; j < depth; j++)
    for (let i = 0; i < width; i++) {
      const x = x0 + ((i + 0.5) * extentX) / width,
        z = z0 + ((j + 0.5) * extentZ) / depth;
      const inside = polygons.some((p) => pointInsidePolygon([x, z], p));
      sums.fill(0);
      if (inside)
        for (const window of windows) {
          const dx = window.x - x,
            dz = window.z - z;
          const plane = dx * window.out[0] + dz * window.out[1];
          const horizontal = dx * dx + dz * dz;
          if (plane <= 0 || horizontal > 100) continue;
          const visible = transmission(walls, x, z, dx, dz, window.width);
          if (!visible) continue;
          // A finite window subtends less sky as it recedes or turns edge-on.
          // Soften the near field across the physical width of the reveal.
          const area = window.area;
          const projectedArea =
            visible * area * (plane + 0.2) * Math.min(1, (100 - horizontal) / 45);
          for (let k = 0; k < slices; k++) {
            const dy = window.y - (probeHeight * k) / (slices - 1);
            const r2 = horizontal + dy * dy;
            const inv = 1 / Math.sqrt(r2 + 0.13 * area);
            const energy = (projectedArea * inv) / (r2 + 0.72 * area + 0.14);
            const p = k * 4;
            sums[p] += dx * inv * energy;
            sums[p + 1] += dy * inv * energy;
            sums[p + 2] += dz * inv * energy;
            sums[p + 3] += energy;
          }
        }
      for (let k = 0; k < slices; k++) {
        const offset = 4 * ((k * depth + j) * width + i);
        const total = sums[4 * k + 3];
        const weight = 1 / (1 + total);
        for (let axis = 0; axis < 3; axis++)
          bytes[offset + axis] = Math.round(128 + 126 * weight * sums[k * 4 + axis]);
        bytes[offset + 3] = inside ? Math.round(16 + 239 * weight * total) : 0;
      }
    }
  const map = new Data3DTexture(bytes, width, depth, slices);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  const lower = new Vector3(x0, z0, elevation - probeHeight / (2 * (slices - 1)));
  const scale = new Vector3(1 / extentX, 1 / extentZ, (slices - 1) / (slices * probeHeight));
  const visible = (a: Vector3, b: Vector3) =>
    transmission(walls, a.x, a.z, b.x - a.x, b.z - a.z, 0) > 0;
  return { map, lower, scale, visible, height, elevation };
}

export type WindowLight = NonNullable<ReturnType<typeof bakeWindowLight>>;
