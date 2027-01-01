import { BoxGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { ivyGrowth } from "./ivy-growth";

/** Soft contact beneath the runners, independent of the direction of the real sun.
 * Accumulate only on the handful of wall vertices under each blade. */
function leafCover(
  length: number,
  growth: ReturnType<typeof ivyGrowth>,
  columns: number,
  rows: number,
) {
  const xScale = columns / length,
    yScale = rows / growth.wallHeight;
  const faces = [0, 1].map(() => new Float32Array((columns + 1) * (rows + 1)));
  const at = new Vector3();
  for (const blades of [growth.leaves, growth.tips])
    for (const { matrix } of blades) {
      at.set(0, 0.39, 0).applyMatrix4(matrix);
      const gap = Math.abs(at.z) - growth.wallSide;
      if (gap < 0) continue;
      const face = faces[Number(at.z > 0)];
      const u = (at.x + length / 2) * xScale,
        v = at.y * yScale;
      const range = 0.16 + Math.min(0.1, gap * 0.65);
      for (
        let y = Math.max(0, Math.ceil(v - range * yScale));
        y <= Math.min(rows, v + range * yScale);
        y++
      )
        for (
          let x = Math.max(0, Math.ceil(u - range * xScale));
          x <= Math.min(columns, u + range * xScale);
          x++
        ) {
          const d2 = (((x - u) / xScale) ** 2 + ((y - v) / yScale) ** 2) / (range * range);
          if (d2 < 1) face[y * (columns + 1) + x] += (1 - d2) ** 2;
        }
    }
  return (x: number, y: number, z: number) => {
    const cover =
      faces[Number(z > 0)][
        Math.round(y * yScale) * (columns + 1) + Math.round((x + length / 2) * xScale)
      ];
    return 1 - (0.34 * cover) / (1.6 + cover);
  };
}

function tint(part: BoxGeometry, base: Color, tone: (x: number, y: number, z: number) => number) {
  const colors: number[] = [];
  const { position, normal, uv } = part.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const value = tone(x, y, z);
    colors.push(base.r * value, base.g * value, base.b * value);
    uv.setXY(
      i,
      2.3 * (Math.abs(normal.getX(i)) > 0.5 ? z : x),
      2.3 * (Math.abs(normal.getY(i)) > 0.5 ? z : y),
    );
  }
  part.setAttribute("color", new Float32BufferAttribute(colors, 3));
}

export function ivyBacking(length: number, growth: ReturnType<typeof ivyGrowth>) {
  const { wallHeight: height, wallSide: halfDepth } = growth;
  const cap = Math.min(0.055, height * 0.12);
  const bodyHeight = height - cap;
  const columns = Math.min(68, Math.ceil(length / 0.16)),
    rows = Math.min(15, Math.ceil(bodyHeight / 0.15));
  const wall = new BoxGeometry(length, bodyHeight, halfDepth * 2, columns, rows, 1);
  wall.translate(0, bodyHeight / 2, 0);
  const shade = leafCover(length, growth, columns, rows);
  tint(wall, new Color("#cbc0a7"), (x, y, z) => {
    const foot = Math.min(1, y / 0.27);
    const mottling = 0.026 * Math.sin(x * 2.4 + y * 2.8) + 0.018 * Math.sin(x * 5.6 - y * 1.3);
    return (0.63 + 0.36 * foot + mottling) * shade(x, y, z) * (y >= bodyHeight - 1e-6 ? 0.76 : 1);
  });
  const parts = [wall];
  const count = Math.max(1, Math.min(80, Math.round(length / 0.61)));
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const stone = new BoxGeometry(step - Math.min(0.006, step * 0.02), cap, halfDepth * 2.2);
    stone.translate(-length / 2 + (i + 0.5) * step, height - cap / 2, 0);
    tint(
      stone,
      new Color("#b7ad96"),
      (_, y) => 0.95 + 0.04 * Math.sin(i * 2.1) + (y - height) * 3.1,
    );
    parts.push(stone);
  }
  const backing = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return backing;
}
