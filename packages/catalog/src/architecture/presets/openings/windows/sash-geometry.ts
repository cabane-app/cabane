import { BufferGeometry, Float32BufferAttribute } from "three";

export const lockStileWidth = (width: number) => Math.min(0.135, width * 0.32);

/** A mitred section with a front and back glazing bead and a recessed gasket. */
export function sashGeometry(
  width: number,
  height: number,
  rail: number,
  depth: number,
  bottomRail = rail,
  leftRail = rail,
  rightRail = rail,
  grid?: { columns: number; rows: number; privacy: boolean },
) {
  const half = depth / 2;
  const bevel = Math.min(0.003, depth * 0.05, rail * 0.08);
  const bead = Math.min(0.013, depth * 0.32);
  // Inset from the perimeter, depth, and linear tint of the outgoing face.
  const profile = [
    [0, -half + bevel, 0.91],
    [0, half - bevel, 1],
    [bevel, half, 1],
    [rail * 0.64, half, 0.83],
    [rail * 0.64 + bevel, half - bevel, 0.76],
    [rail * 0.64 + bevel, half - bevel * 2, 0.93],
    [rail * 0.91, bead, 0.26],
    [rail, bead, 0.26],
    [rail, -bead, 0.26],
    [rail * 0.91, -bead, 0.93],
    [rail * 0.64 + bevel, -half + bevel * 2, 0.76],
    [rail * 0.64 + bevel, -half + bevel, 0.83],
    [rail * 0.64, -half, 1],
    [bevel, -half, 1],
  ];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const positions: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (let ring = 0; ring < profile.length; ring++) {
    const from = profile[ring],
      to = profile[(ring + 1) % profile.length];
    for (let corner = 0; corner < 4; corner++) {
      const a = corners[corner],
        b = corners[(corner + 1) % 4];
      const start = positions.length / 3;
      for (const [section, sign] of [
        [from, a],
        [from, b],
        [to, b],
        [to, a],
      ]) {
        const x =
          sign[0] * (width / 2 - section[0] * (sign[0] < 0 ? leftRail / rail : rightRail / rail));
        const y = sign[1] * (height / 2 - section[0] * (sign[1] < 0 ? bottomRail / rail : 1));
        positions.push(x, y, section[1]);
        const across = from[0] === to[0] ? section[1] : section[0];
        uvs.push(across / 0.86 + corner * 0.22, (corner % 2 === 0 ? x : y) / 1.86);
        colors.push(from[2], from[2], from[2]);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
  if (grid && (grid.columns > 1 || grid.rows > 1)) {
    const { columns, rows, privacy } = grid;
    const left = -width / 2 + leftRail;
    const bottom = -height / 2 + bottomRail;
    const dx = (width - leftRail - rightRail) / columns;
    const dy = (height - bottomRail - rail) / rows;
    const rx = Math.min(0.013, dx * 0.23);
    const ry = Math.min(privacy ? 0.011 : 0.013, dy * 0.23);
    // Both faces stand proud of the 24 mm glass. Run the posts through,
    // and cope each horizontal bar to meet the sloped sides of each post.
    const front = half * 0.76;
    const bar = [
      [-1, -bead, 0.36],
      [-1, bead, 0.65],
      [-0.73, front - 0.002, 0.9],
      [-0.53, front, 1],
      [0.53, front, 0.9],
      [0.73, front - 0.002, 0.65],
      [1, bead, 0.36],
      [1, -bead, 0.65],
      [0.73, -front + 0.002, 0.9],
      [0.53, -front, 1],
      [-0.53, -front, 0.9],
      [-0.73, -front + 0.002, 0.65],
    ];
    function run(vertical: boolean, center: number, column: number) {
      for (let k = 0; k < bar.length; k++) {
        const a = bar[k],
          b = bar[(k + 1) % bar.length];
        const start = positions.length / 3;
        for (const [section, end] of [
          [a, 0],
          [b, 0],
          [b, 1],
          [a, 1],
        ] as const) {
          const [u, z] = section;
          const reach = Math.abs(u) * rx;
          const x0 = left + column * dx + (column === 0 ? -leftRail * 0.4 : reach);
          const x1 = left + (column + 1) * dx + (column === columns - 1 ? rightRail * 0.4 : -reach);
          const y0 = -height / 2 + bottomRail * 0.6;
          const y1 = height / 2 - rail * 0.6;
          const x = vertical ? center + u * rx : end ? x1 : x0;
          const y = vertical ? (end ? y1 : y0) : center - u * ry;
          positions.push(x, y, z);
          uvs.push((vertical ? x : y) / 0.86, (vertical ? y : x) / 1.86);
          colors.push(a[2], a[2], a[2]);
        }
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
    for (let i = 1; i < columns; i++) run(true, left + i * dx, 0);
    for (let i = 1; i < rows; i++) {
      const y = bottom + dy * (privacy && rows === 2 ? 0.64 : i);
      for (let j = 0; j < columns; j++) run(false, y, j);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.preservePlanarFaces = true;
  return geometry;
}
