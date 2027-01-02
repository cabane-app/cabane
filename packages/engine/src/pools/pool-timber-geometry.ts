import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { polygonSignedArea } from "../geometry";
import type { FloorCoordinates, PoolSpec } from "../types";
import {
  bufferedPoolFootprint,
  POOL_GROUND_Y,
  poolVerticalLayout,
  poolWorldRing,
} from "./pool-footprint";

const WALL_THICKNESS = 0.13;
const BOARDS = ["#ae8264", "#bc9273", "#ac8265", "#b48767", "#c59b7a", "#be906b"].map(
  (c) => new Color(c),
);
const POST = new Color("#ceab88");
const FASTENER = new Color("#65594d");

type Point = readonly [number, number];

/** Recess the joint along the shared corner normal so a bevel never opens a
 * crack between two adjacent runs, including round returns and concave inlets. */
function insetJoint(ring: Point[], i: number): Point {
  const n = ring.length - 1;
  const [x, z] = ring[i];
  const [a, b] = ring[(i + n - 1) % n],
    [c, d] = ring[(i + 1) % n];
  const before = 0.0025 / (Math.hypot(x - a, z - b) || 1),
    after = 0.0025 / (Math.hypot(c - x, d - z) || 1);
  return [x + (b - z) * before + (z - d) * after, z + (x - a) * before + (c - x) * after];
}

export function poolTimberGeometry(pool: PoolSpec, coordinates: FloorCoordinates) {
  const { rim } = poolVerticalLayout(pool);
  const bottom = POOL_GROUND_Y;
  const count = Math.max(1, Math.round((rim - bottom) / 0.145));
  const boardHeight = (rim - bottom) / count;
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  function vertex([x, z]: Point, y: number, u: number, v: number, tint: Color, shade: number) {
    positions.push(x, y, z);
    uvs.push(u, v);
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
  }
  function quad() {
    const i = positions.length / 3 - 4;
    indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }
  // The scanned veneer runs along V. The short bevels are real, so grazing
  // sunlight picks out the upper lip while the lower lip stays in shadow.
  for (const polygon of bufferedPoolFootprint(pool.polygon, coordinates, WALL_THICKNESS)) {
    for (const ring of polygon) {
      const joints = ring.map((_, i) => insetJoint(ring, i));
      let distance = 0;
      for (let edge = 0; edge < ring.length - 1; edge++) {
        const a = ring[edge],
          b = ring[edge + 1];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let course = 0; course < count; course++) {
          const low = bottom + course * boardHeight,
            high = low + boardHeight;
          const tint = BOARDS[course % BOARDS.length];
          const v = distance / 1.53 + course * 0.417;
          const section = (y: number, points: Point[], shade: number, reverse = false) => {
            const u = course * 0.317 + (y - low) / 0.76;
            const endV = v + length / 1.53;
            vertex(points[reverse ? edge + 1 : edge], y, u, reverse ? endV : v, tint, shade);
            vertex(points[reverse ? edge : edge + 1], y, u, reverse ? v : endV, tint, shade);
          };
          const foot = course === 0 ? 0.43 : 1;
          const lip = course === count - 1 ? 0.46 : 1;
          section(low, joints, 0.32 * foot);
          section(low + 0.005, ring, 0.55 * foot, true);
          quad();
          section(low + 0.005, ring, 0.9 * foot);
          section(high - 0.005, ring, 1.05 * lip, true);
          quad();
          section(high - 0.005, ring, 1.16 * lip);
          section(high, joints, 0.52 * lip, true);
          quad();
        }
        distance += length;
      }
    }
  }
  // Chamfer the exposed corners of every post. Darken the foot and the
  // narrow strip tucked under the coping without adding shadow decals.
  const profile: Point[] = [
    [-0.0525, -0.035],
    [-0.0525, 0.027],
    [-0.0445, 0.035],
    [0.0445, 0.035],
    [0.0525, 0.027],
    [0.0525, -0.035],
  ];
  for (const [index, brace] of poolTimberBraces(pool, coordinates).entries()) {
    const s = Math.sin(brace.angle),
      c = Math.cos(brace.angle);
    const point = (x: number, z: number): Point => [
      brace.x + c * x + s * z,
      brace.z - s * x + c * z,
    ];
    const points = profile.map(([x, z]) => point(x, z));
    const levels = [
      [bottom, 0.38],
      [bottom + 0.085, 1],
      [rim - 0.065, 1],
      [rim, 0.48],
    ];
    let u = index * 0.367;
    for (let i = 0; i < points.length - 1; i++) {
      const du =
        Math.hypot(profile[i][0] - profile[i + 1][0], profile[i][1] - profile[i + 1][1]) / 0.68;
      for (let j = 0; j < levels.length - 1; j++) {
        const [low, lo] = levels[j],
          [high, hi] = levels[j + 1];
        vertex(points[i], low, u, low / 1.28, POST, lo);
        vertex(points[i], high, u, high / 1.28, POST, hi);
        vertex(points[i + 1], high, u + du, high / 1.28, POST, hi);
        vertex(points[i + 1], low, u + du, low / 1.28, POST, lo);
        quad();
      }
      u += du;
    }
    // Two small domed fixings per upright, baked into the same opaque mesh.
    for (const y of [bottom + 0.083, rim - 0.084]) {
      const center = positions.length / 3;
      vertex(point(0, 0.039), y, 0, 0, FASTENER, 2);
      for (let j = 0; j < 6; j++) {
        const angle = (j * Math.PI) / 3;
        const along = Math.cos(angle),
          up = Math.sin(angle);
        vertex(
          point(along * 0.012, 0.0354),
          y + up * 0.012,
          0.01 * along,
          0.01 * up,
          FASTENER,
          0.88 + 0.57 * up,
        );
        indices.push(center, center + 1 + j, center + 1 + ((j + 1) % 6));
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Uprights sit outside the wall but inside the coping's 25 cm footprint. */
function poolTimberBraces(pool: PoolSpec, coordinates: FloorCoordinates) {
  const ring = poolWorldRing(pool.polygon, coordinates);
  const winding = polygonSignedArea(ring) > 0 ? 1 : -1;
  return ring.flatMap(([x, z], index) => {
    const [tx, tz] = ring[(index + 1) % ring.length];
    const length = Math.hypot(tx - x, tz - z);
    const nx = (winding * (tz - z)) / length;
    const nz = (-winding * (tx - x)) / length;
    const [px, pz] = ring[(index + ring.length - 1) % ring.length];
    const before = Math.hypot(x - px, z - pz);
    const bx = (winding * (z - pz)) / before + nx;
    const bz = (-winding * (x - px)) / before + nz;
    const cornerScale = 0.16 / Math.hypot(bx, bz);
    const count = Math.ceil(length / 1.15);
    return [
      { x: x + bx * cornerScale, z: z + bz * cornerScale, angle: Math.atan2(bx, bz) },
      ...Array.from({ length: count - 1 }, (_, i) => ({
        x: x + ((tx - x) * (i + 1)) / count + nx * 0.16,
        z: z + ((tz - z) * (i + 1)) / count + nz * 0.16,
        angle: Math.atan2(nx, nz),
      })),
    ];
  });
}
