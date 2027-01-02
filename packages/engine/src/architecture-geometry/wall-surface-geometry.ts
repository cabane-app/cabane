import { BufferGeometry, Float32BufferAttribute, Int8BufferAttribute } from "three";
import type { Horizontal } from "./architecture-geometry-contract";
import { wallFrame, wallSurfaceU } from "./wall-coordinate-frame";
import type { FloorSpec, WallSpec, WallSurfaceFinish } from "../types";
import { wallSurfaceRepeatHeight } from "../wall-types";

export const paintedWallU = (x: number, z: number, nx: number, nz: number) => x * nz - z * nx;

/** Painted faces, caps and opening reveals each carry the plaster at its 1 m scale. */
export function projectPaintedWallUVs(
  geometry: BufferGeometry,
  outward?: Horizontal | null,
  grounded = false,
) {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const uv =
    geometry.getAttribute("uv") ??
    new Float32BufferAttribute(new Float32Array(positions.count * 2), 2);
  // Both sides share a draw. Zero keeps room paint, negative marks exposed
  // stucco, positive adds contact where it actually meets the garden.
  const exposure = outward ? new Int8Array(positions.count) : null;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i);
    if (Math.abs(normals.getY(i)) > 0.7) uv.setXY(i, x, z);
    else uv.setXY(i, paintedWallU(x, z, normals.getX(i), normals.getZ(i)), y);
    if (outward && exposure && normals.getX(i) * outward[0] + normals.getZ(i) * outward[1] > 0.8)
      exposure[i] = grounded ? 1 : -1;
  }
  geometry.setAttribute("uv", uv);
  if (exposure) geometry.setAttribute("facade", new Int8BufferAttribute(exposure, 1));
}

/** Partition the existing standalone mesh without changing its junction trims or cutouts. */
export function splitWallSurfaceGeometry(source: BufferGeometry, wall: WallSpec, floor: FloorSpec) {
  if (!wall.faceFinishes) return [{ geometry: source, finish: undefined }];
  const frame = wallFrame(wall, floor);
  const finishKeys = new Map(
    Object.values(wall.faceFinishes)
      .filter((finish): finish is WallSurfaceFinish => !!finish)
      .map((finish) => [finish, JSON.stringify(finish)]),
  );
  const positions = source.getAttribute("position"),
    normals = source.getAttribute("normal"),
    colors = source.getAttribute("color");
  const groups = new Map<
    string,
    { positions: number[]; colors: number[]; uvs: number[]; finish: WallSurfaceFinish | undefined }
  >();
  for (let start = 0; start < positions.count; start += 3) {
    const alignment = normals.getX(start) * frame.normal[0] + normals.getZ(start) * frame.normal[1];
    const finish =
      Math.abs(alignment) > 0.999
        ? wall.faceFinishes[alignment >= 0 ? "left" : "right"]
        : undefined;
    const key = finish ? finishKeys.get(finish)! : "paint";
    let group = groups.get(key);
    if (!group) {
      group = { positions: [], colors: [], uvs: [], finish };
      groups.set(key, group);
    }
    for (let i = start; i < start + 3; i++) {
      const x = positions.getX(i),
        y = positions.getY(i),
        z = positions.getZ(i);
      group.positions.push(x, y, z);
      group.colors.push(...(finish ? [1, 1, 1] : [colors.getX(i), colors.getY(i), colors.getZ(i)]));
      group.uvs.push(
        wallSurfaceU([x, z], frame, finish, alignment >= 0 ? "left" : "right"),
        y / wallSurfaceRepeatHeight(finish),
      );
    }
  }
  source.dispose();
  return [...groups.values()].map((group) => {
    const geometry = new BufferGeometry();
    geometry.userData.preservePlanarFaces = true;
    geometry.setAttribute("position", new Float32BufferAttribute(group.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(group.colors, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(group.uvs, 2));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return { geometry, finish: group.finish };
  });
}
