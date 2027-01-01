import { BufferGeometry, Float32BufferAttribute } from "three";

type Point = [number, number, number];
type Rect = [number, number, number, number];

export const panelStileWidth = (width: number) => Math.min(0.104, width * 0.16);

/** Two floating fields set into rails and stiles, moulded on both faces of a 50 mm leaf. */
export function panelLeafGeometry(width: number, height: number) {
  const x = width / 2,
    y = height / 2,
    face = 0.025;
  const stile = panelStileWidth(width);
  const bottom = Math.min(0.184, height * 0.105),
    top = Math.min(0.113, height * 0.075);
  const rail = Math.min(0.147, height * 0.085),
    middle = -y + height * 0.435;
  const positions: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function quad(points: Point[], tint: number, across: boolean, grainOffset = 0, edge = false) {
    const start = positions.length / 3;
    for (const [px, py, pz] of points) {
      positions.push(px, py, pz);
      uvs.push((edge ? pz : across ? py : px) / 0.86 + grainOffset, (across ? px : py) / 1.86);
      colors.push(tint, tint, tint);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  const corners = ([x0, y0, x1, y1]: Rect, z: number): Point[] => [
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ];
  const outer: Rect = [-x, -y, x, y];
  const bevel = Math.min(0.0025, stile / 8);
  const front = corners(outer, face - bevel),
    back = corners(outer, -face + bevel);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad([back[i], back[j], front[j], front[i]], 0.91, i % 2 === 0, i * 0.12, true);
  }
  for (const side of [1, -1]) {
    function surface(points: Point[], tint: number, across = false, offset = 0) {
      quad(side === 1 ? points : points.reverse(), tint, across, offset);
    }
    const z = face * side,
      left = -x + stile,
      right = x - stile;
    const edge = side === 1 ? front : back;
    const rim = corners([-x + bevel, -y + bevel, x - bevel, y - bevel], z);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      surface([edge[i], edge[j], rim[j], rim[i]], 0.81, i % 2 === 0);
    }
    surface(corners([-x + bevel, -y + bevel, left, y - bevel], z), 1, false, 0.18);
    surface(corners([right, -y + bevel, x - bevel, y - bevel], z), 1, false, 0.59);
    const joint = Math.min(0.0015, stile * 0.04);
    for (const [low, high, offset] of [
      [-y + bevel, -y + bottom, 0],
      [y - top, y - bevel, 0.24],
      [middle - rail / 2, middle + rail / 2, 0.56],
    ]) {
      surface(corners([left, low, left + joint, high], z), 0.58, true, offset);
      surface(corners([right - joint, low, right, high], z), 0.58, true, offset);
      surface(corners([left + joint, low, right - joint, high], z), 0.97, true, offset);
    }
    for (const [low, high] of [
      [-y + bottom, middle - rail / 2],
      [middle + rail / 2, y - top],
    ]) {
      const mould = Math.min(0.054, (right - left) * 0.19, (high - low) * 0.17);
      let previous = corners([left, low, right, high], z);
      // Quirk bead, shadow groove, then the raised face of the floating panel.
      for (const [inset, depth, tint] of [
        [0.045, 0.003, 0.68],
        [0.1, 0.003, 0.79],
        [0.17, 0.001, 1],
        [0.23, 0.001, 1],
        [0.32, 0.004, 0.92],
        [0.42, 0.014, 0.75],
        [0.5, 0.016, 0.46],
        [0.56, 0.016, 0.54],
        [0.64, 0.013, 0.87],
        [1, 0.006, 0.97],
      ]) {
        const m = mould * inset;
        const inner = corners([left + m, low + m, right - m, high - m], (face - depth) * side);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          surface([previous[i], previous[j], inner[j], inner[i]], tint, i % 2 === 0);
        }
        previous = inner;
      }
      surface(previous, 0.98, false, low < middle ? 0.78 : 0.37);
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
