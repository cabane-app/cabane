import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { JoineryMaterial } from "@cabane/engine";

/** Mirrored weathering on the two lips leaves either wall orientation valid.
 * Keep the whole extrusion below the fitted shutter, including raised tracks. */
function sillGeometry(width: number, thickness: number, trackCount: number, spacing: number) {
  const reach = Math.max(thickness / 2 + 0.03, (trackCount - 1) * spacing * 0.5 + 0.068);
  const lip = Math.min(0.025, reach * 0.32);
  // Distance through the wall, height above sill datum and face tint.
  const rim = [
    [reach - lip, 0.002, 0.94],
    [reach - 0.003, -0.002, 1.12],
    [reach, -0.005, 1.03],
    [reach, -0.023, 0.77],
    [reach - 0.003, -0.026, 0.55],
    [reach - 0.009, -0.026, 0.32],
    [reach - 0.009, -0.032, 0.47],
    [reach - 0.004, -0.034, 0.87],
    [reach - 0.004, -0.044, 0.72],
    [reach - 0.007, -0.047, 0.62],
  ];
  const profile = rim.map(([z, y], i) => [-z, y, rim[i - 1]?.[2] ?? 0.84]).reverse();
  for (let i = 0; i < trackCount; i++) {
    const z = (i - (trackCount - 1) * 0.5) * spacing;
    profile.push(
      [z - 0.008, 0.002, 0.44],
      [z - 0.005, 0.007, 1.18],
      [z + 0.005, 0.007, 0.5],
      [z + 0.008, 0.002, 0.84],
    );
  }
  profile.push(...rim);
  const xyz: number[] = [],
    rgb: number[] = [];
  const point = (side: number, i: number, tint: number) => {
    const [z, y] = profile[i];
    xyz.push(side * (width * 0.5 + 0.04), y, z);
    rgb.push(tint, tint, tint);
  };
  for (let i = 0; i < profile.length; i++) {
    const k = (i + 1) % profile.length,
      t = profile[i][2];
    point(-1, i, t);
    point(-1, k, t);
    point(1, k, t);
    point(-1, i, t);
    point(1, k, t);
    point(1, i, t);
  }
  const cap = ShapeUtils.triangulateShape(
    profile.map(([z, y]) => new Vector2(z, y)),
    [],
  );
  for (const [a, b, c] of cap) {
    point(-1, a, 0.77);
    point(-1, b, 0.77);
    point(-1, c, 0.77);
    point(1, c, 0.77);
    point(1, b, 0.77);
    point(1, a, 0.77);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  geometry.userData.preservePlanarFaces = true;
  return geometry;
}

export function WindowSill({
  width,
  thickness,
  tracks,
  spacing,
  color = "#e7e2d8",
}: {
  width: number;
  thickness: number;
  tracks: number;
  spacing: number;
  color?: string | undefined;
}) {
  const geometry = useMemo(
    () => sillGeometry(width, thickness, tracks, spacing),
    [width, thickness, tracks, spacing],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="window-sill" geometry={geometry} castShadow receiveShadow>
      <JoineryMaterial color={color} finish="paint" vertexColors />
    </mesh>
  );
}
