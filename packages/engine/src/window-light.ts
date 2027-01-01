import { Data3DTexture, LinearFilter, Vector3 } from "three";
import { wallExteriorNormal, wallFrame } from "./architecture-geometry/wall-coordinate-frame";
import { wallCeilingProfile } from "./architecture-geometry/wall-gable-geometry";
import { planPointToWorld, pointInsidePolygon } from "./geometry";
import type { FloorSpec } from "./types";

type Barrier = {
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  gaps: { start: number; end: number; bottom: number; top: number }[];
};

type Aperture = {
  x: number;
  y: number;
  z: number;
  area: number;
  width: number;
  height: number;
  out: readonly [number, number];
};

type VerticalSamples = {
  spacing: number;
  through: Float32Array;
  visible: Float32Array;
};

// The floor plan supplies occluders even behind the viewer. Keep light from
// going straight through another room, while letting it through open passages.
function transmission(
  walls: Barrier[],
  x: number,
  z: number,
  dx: number,
  dz: number,
  source?: Aperture,
  samples?: VerticalSamples,
) {
  let clipped = false;
  for (const wall of walls) {
    const det = dx * wall.dz - dz * wall.dx;
    if (Math.abs(det) < 1e-6) continue;
    const rx = wall.x - x;
    const rz = wall.z - z;
    const t = (rx * wall.dz - rz * wall.dx) / det;
    if (t < 0.001 || t > 0.999) continue;
    const u = (rx * dz - rz * dx) / det;
    if (u < 0 || u > 1) continue;
    if (!wall.gaps.length) return false;
    // At a passage, a fraction of a wide window is still visible when
    // its centre disappears. A mirror needs a single exact line of sight.
    if (!source || !samples) {
      if (!wall.gaps.some(({ start, end }) => start <= u && u <= end)) return false;
      continue;
    }
    const spread = Math.max(1e-6, (source.width * t * 0.5) / wall.length);
    const { visible, through, spacing } = samples;
    // Clip the projected source against the passage head too. The solid
    // wall above a doorway must not inherit the strip of bright light below.
    const vertical = Math.max(0.01, source.height * t * 0.5);
    through.fill(0);
    for (const { start, end, bottom, top } of wall.gaps) {
      const span = Math.min(end, u + spread) - Math.max(start, u - spread);
      if (span <= 0) continue;
      for (let k = 0; k < through.length; k++) {
        const y = k * spacing * (1 - t) + source.y * t;
        const overlap = Math.min(top, y + vertical) - Math.max(bottom, y - vertical);
        if (overlap > 0) through[k] += (span * overlap) / (4 * spread * vertical);
      }
    }
    let any = false;
    for (let k = 0; k < through.length; k++) {
      const weight = clipped ? Math.min(visible[k], through[k]) : through[k];
      visible[k] = weight;
      if (weight > 0) any = true;
    }
    if (!any) return false;
    clipped = true;
  }
  if (!clipped) samples?.visible.fill(1);
  return true;
}

function apertures(floor: FloorSpec) {
  const scale = floor.coordinates.metersPerPlanUnit;
  const walls: Barrier[] = [];
  const windows: Aperture[] = [];
  for (const wall of floor.walls) {
    if (wall.virtual) continue;
    const { from, to, direction, length } = wallFrame(wall, floor);
    if (!length) continue;
    const gaps: Barrier["gaps"] = [];
    walls.push({ x: from[0], z: from[1], dx: to[0] - from[0], dz: to[1] - from[1], length, gaps });
    const out = wallExteriorNormal(wall, floor);
    const admit = (along: number, y: number, width: number, height: number, glass = 1) => {
      if (!out || width <= 0 || height <= 0) return;
      windows.push({
        x: from[0] + direction[0] * along,
        z: from[1] + direction[1] * along,
        y,
        width,
        height,
        area: width * height * glass,
        out,
      });
    };
    if (out && wall.gable?.fill === "glass") {
      const bottom =
        wall.heightMeters ?? floor.defaultWallHeightMeters ?? floor.defaultCeilingHeightMeters;
      // Integrate each sloping section once, independent of decorative
      // transoms. Use the centroid of the trapezoid, allowing for the frame.
      for (const run of wallCeilingProfile(wall, floor)) {
        for (let i = 1; i < run.length; i++) {
          const [left, y0] = run[i - 1],
            [right, y1] = run[i];
          const a = Math.max(0, y0 - bottom),
            b = Math.max(0, y1 - bottom);
          if (a + b < 0.06) continue;
          const width = right - left;
          const along = left + (width * (a + 2 * b)) / (3 * (a + b));
          const y = bottom + (a * a + a * b + b * b) / (3 * (a + b));
          admit(along, y, width, (a + b) * 0.5, 0.87);
        }
      }
    }
    for (const opening of floor.openings) {
      if (opening.wallId !== wall.id) continue;
      const left = opening.offsetFromWallStartPlanUnits * scale;
      const width = opening.widthPlanUnits * scale;
      if (opening.kind === "passage") {
        const bottom = opening.sillHeightMeters ?? 0;
        gaps.push({
          start: left / length,
          end: (left + width) / length,
          bottom,
          top: bottom + (opening.openingHeightMeters ?? floor.defaultCeilingHeightMeters),
        });
        continue;
      }
      if (
        opening.kind === "door" &&
        opening.variant !== "french" &&
        opening.variant !== "full-glass"
      )
        continue;
      admit(
        left + width * 0.5,
        opening.sillHeightMeters + opening.openingHeightMeters * 0.55,
        width,
        opening.openingHeightMeters,
        opening.kind === "window" && opening.glazing === "privacy" ? 0.68 : 1,
      );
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
  const samples = {
    spacing: probeHeight / (slices - 1),
    through: new Float32Array(slices),
    visible: new Float32Array(slices),
  };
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
          if (!transmission(walls, x, z, dx, dz, window, samples)) continue;
          // A finite window subtends less sky as it recedes or turns edge-on.
          // Soften the near field across the physical width of the reveal.
          const area = window.area;
          const projectedArea = area * (plane + 0.2) * Math.min(1, (100 - horizontal) / 45);
          for (let k = 0; k < slices; k++) {
            const dy = window.y - (probeHeight * k) / (slices - 1);
            const r2 = horizontal + dy * dy;
            const inv = 1 / Math.sqrt(r2 + 0.13 * area);
            const energy = (samples.visible[k] * projectedArea * inv) / (r2 + 0.72 * area + 0.14);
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
  const visible = (a: Vector3, b: Vector3) => transmission(walls, a.x, a.z, b.x - a.x, b.z - a.z);
  return { map, lower, scale, visible, height, elevation };
}

export type WindowLight = NonNullable<ReturnType<typeof bakeWindowLight>>;
