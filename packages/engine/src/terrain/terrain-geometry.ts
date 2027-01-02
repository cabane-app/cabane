import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { terrainGrid } from "./terrain-grid";
import type { TerrainSurface } from "./terrain-surface";

interface Vertex {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
  nx: number;
  ny: number;
  nz: number;
  r: number;
  g: number;
  b: number;
}
const gridTolerance = 1e-8;

function splitAt(vertices: Vertex[], distance: (point: Vertex) => number): Vertex[][] {
  const values = vertices.map(distance);
  if (Math.min(...values) >= -gridTolerance || Math.max(...values) <= gridTolerance)
    return [vertices];
  const lower: Vertex[] = [],
    upper: Vertex[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length;
    const a = vertices[i],
      b = vertices[j];
    const from = values[i],
      to = values[j];
    if (from <= gridTolerance) lower.push(a);
    if (from >= -gridTolerance) upper.push(a);
    if (
      (from < -gridTolerance && to > gridTolerance) ||
      (from > gridTolerance && to < -gridTolerance)
    ) {
      const t = from / (from - to);
      const point = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        u: a.u + (b.u - a.u) * t,
        v: a.v + (b.v - a.v) * t,
        nx: a.nx + (b.nx - a.nx) * t,
        ny: a.ny + (b.ny - a.ny) * t,
        nz: a.nz + (b.nz - a.nz) * t,
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t,
      };
      lower.push(point);
      upper.push(point);
    }
  }
  return [lower, upper];
}

// Axis clipping puts the entire convex polygon within one cell. Use the centre
// to select it because an individual vertex may lie on a neighbouring cell.
function splitCell(polygon: Vertex[], grid: ReturnType<typeof terrainGrid>) {
  let x = 0,
    z = 0;
  for (const point of polygon) {
    x += point.x;
    z -= point.y;
  }
  const diagonal = grid.diagonalAt(x / polygon.length, z / polygon.length);
  return diagonal ? splitAt(polygon, (p) => diagonal(p.x, -p.y)) : [polygon];
}

/** Split along a shared grid so grass, soil and paths meet every grade break exactly.
 * XY maps to world X/−Z. Preserve UVs, holes and the original hard side normals. */
export function conformToTerrain(
  geometry: BufferGeometry,
  surface: TerrainSurface,
  anchoredDepth?: number,
): BufferGeometry {
  if (!surface) return geometry;
  const grid = terrainGrid(surface);
  const position = geometry.getAttribute("position"),
    normal = geometry.getAttribute("normal"),
    uv = geometry.getAttribute("uv"),
    color = geometry.getAttribute("color");
  const index = geometry.index;
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    colors: number[] = [];
  const transformedNormal = new Vector3();
  const a = new Vector3(),
    b = new Vector3();
  const count = index?.count ?? position.count;
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map((offset) => (index ? index.getX(i + offset) : i + offset));
    const triangle = ids.map((id): Vertex => ({
      x: position.getX(id),
      y: position.getY(id),
      z: position.getZ(id),
      u: uv?.getX(id) ?? 0,
      v: uv?.getY(id) ?? 0,
      nx: normal.getX(id),
      ny: normal.getY(id),
      nz: normal.getZ(id),
      r: color?.getX(id) ?? 0,
      g: color?.getY(id) ?? 0,
      b: color?.getZ(id) ?? 0,
    }));
    let polygons = [triangle];
    const [p, q, r] = triangle;
    const minX = Math.min(p.x, q.x, r.x),
      maxX = Math.max(p.x, q.x, r.x);
    const minY = Math.min(p.y, q.y, r.y),
      maxY = Math.max(p.y, q.y, r.y);
    for (const x of surface.gridX) {
      if (minX < x - gridTolerance && maxX > x + gridTolerance)
        polygons = polygons.flatMap((polygon) => splitAt(polygon, (p) => p.x - x));
    }
    for (const z of surface.gridZ) {
      const y = -z;
      if (minY < y - gridTolerance && maxY > y + gridTolerance)
        polygons = polygons.flatMap((polygon) => splitAt(polygon, (p) => p.y - y));
    }
    // The pinned underside of the soil stays flat even on a saddle.
    if (anchoredDepth === undefined || Math.max(p.z, q.z, r.z) > 0) {
      polygons = polygons.flatMap((piece) => splitCell(piece, grid));
    }
    for (const polygon of polygons)
      for (let j = 1; j < polygon.length - 1; j++) {
        const vertices = [polygon[0], polygon[j], polygon[j + 1]];
        a.set(
          vertices[1].x - vertices[0].x,
          vertices[1].y - vertices[0].y,
          vertices[1].z - vertices[0].z,
        );
        b.set(
          vertices[2].x - vertices[0].x,
          vertices[2].y - vertices[0].y,
          vertices[2].z - vertices[0].z,
        );
        if (a.cross(b).lengthSq() < 1e-18) continue;
        for (const point of vertices) {
          const { x, y, z, u, v } = point;
          const weight =
            anchoredDepth === undefined ? 1 : Math.max(0, Math.min(1, z / anchoredDepth));
          const delta = 0.001;
          const dx =
            (surface.offsetAt(x + delta, -y) - surface.offsetAt(x - delta, -y)) / (2 * delta);
          const dz =
            (surface.offsetAt(x, -y + delta) - surface.offsetAt(x, -y - delta)) / (2 * delta);
          transformedNormal
            .set(point.nx - dx * weight * point.nz, point.ny + dz * weight * point.nz, point.nz)
            .normalize();
          positions.push(x, y, z + grid.heightAt(x, -y) * weight);
          normals.push(...transformedNormal.toArray());
          uvs.push(u, v);
          if (color) colors.push(point.r, point.g, point.b);
        }
      }
  }
  const conformed = new BufferGeometry();
  conformed.setAttribute("position", new Float32BufferAttribute(positions, 3));
  conformed.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  conformed.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  if (color) conformed.setAttribute("color", new Float32BufferAttribute(colors, 3));
  conformed.computeBoundingBox();
  conformed.computeBoundingSphere();
  geometry.dispose();
  return conformed;
}
