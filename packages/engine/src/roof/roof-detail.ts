import { appendRimFace, type RoofRimSegment } from "./roof-rim";
import { ROOF_THICKNESS_METERS } from "./roof-settings";

type Point = [number, number];
type Height = (point: Point) => number;

/** Distances to the ridge, eave and both verges. Projection is affine on
 * each triangulated half, even on a diagonal authored ceiling. */
export function roofDatums(
  rim: RoofRimSegment[],
  axis: number,
  ridge: number,
  flat: boolean,
  progress?: Height,
) {
  const origin = progress?.([0, 0]) ?? 0;
  const dx = progress ? progress([1, 0]) - origin : Number(axis === 0);
  const dz = progress ? progress([0, 1]) - origin : Number(axis === 1);
  const scale = 1 / Math.max(1e-8, Math.hypot(dx, dz));
  const across = ([x, z]: Point) => (x * dz - z * dx) * scale;
  const edges = rim.map(({ from }) => across(from));
  const low = Math.min(...edges),
    high = Math.max(...edges);
  const span = Math.max(...rim.map(({ from }) => Math.abs(from[axis] - ridge)));
  return (point: Point) => {
    const side = across(point);
    if (flat)
      return [point[axis] - ridge + span, ridge + span - point[axis], side - low, high - side];
    const apex = progress ? (1 - progress(point)) * scale : Math.abs(point[axis] - ridge);
    return [apex, (progress ? scale : span) - apex, side - low, high - side];
  };
}

export type RoofTrim = { positions: number[]; colors: number[]; overhang: number };

// Keep the full 80 mm edge within its original vertical envelope. A dark
// soffit, timber fascia and projecting metal drip share the same trim draw.
const fold = [
  [0, 0],
  [0.78, 0, 0.33],
  [0.78, 0.014, 0.48],
  [0.74, 0.019, 0.37],
  [0.74, 0.058, 0.91],
  [1, 0.061, 0.4],
  [1, 0.075, 0.68],
  [0.94, ROOF_THICKNESS_METERS, 1.35],
  [0, ROOF_THICKNESS_METERS, 0.98],
];
const flush = [
  [0, 0],
  [0, 0.016, 0.38],
  [0, 0.065, 0.87],
  [0, ROOF_THICKNESS_METERS, 1.12],
];

export function appendFascia(
  trim: RoofTrim,
  rim: RoofRimSegment[],
  heightAt: Height,
  outer: boolean,
) {
  const offsets = rim.map(({ from, to, face, wallTop, seam }) => {
    if (
      !outer ||
      seam ||
      face.support?.wall.classification !== "exterior" ||
      (wallTop !== undefined && wallTop > Math.min(heightAt(from), heightAt(to)))
    )
      return;
    const dx = to[0] - from[0],
      dz = to[1] - from[1],
      length = Math.hypot(dx, dz);
    if (length < 1e-6) return;
    return [dz / length, -dx / length] as const;
  });
  // Mitre consecutive eaves, but terminate square against a parapet or shared seam.
  const corner = (index: number, neighbor: number): Point => {
    const a = offsets[index],
      b = offsets[neighbor];
    if (!a) return [0, 0];
    if (!b) return [a[0] * trim.overhang, a[1] * trim.overhang];
    const factor = trim.overhang / Math.max(0.55, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) * factor, (a[1] + b[1]) * factor];
  };
  for (const [i, { from, to, seam, wallTop }] of rim.entries()) {
    if (seam || Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-6) continue;
    const before = (i + rim.length - 1) % rim.length,
      after = (i + 1) % rim.length;
    const a = corner(i, before),
      b = corner(i, after);
    const profile = offsets[i] ? fold : flush;
    const pY = heightAt(from),
      qY = heightAt(to);
    const section = ([x, z]: Point, y: number, offset: Point, [out, lift]: number[]) => [
      x + out * offset[0],
      y + lift,
      z + out * offset[1],
    ];
    for (let k = 1; k < profile.length; k++) {
      const start = profile[k - 1],
        end = profile[k];
      const strip = [
        section(from, pY, a, start),
        section(from, pY, a, end),
        section(to, qY, b, end),
        section(to, qY, b, start),
      ];
      appendRimFace(trim.positions, strip, wallTop);
      if (offsets[i] && !offsets[before])
        appendRimFace(trim.positions, [[from[0], pY + 0.056, from[1]], strip[1], strip[0]]);
      if (offsets[i] && !offsets[after])
        appendRimFace(trim.positions, [[to[0], qY + 0.056, to[1]], strip[3], strip[2]]);
      while (trim.colors.length < trim.positions.length) trim.colors.push(end[2]);
    }
  }
}
