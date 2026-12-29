import { BufferGeometry, Float32BufferAttribute } from "three";

// Follow a single cloth section up the shorter return, over the rail and down
// the front. The raised hems, creases and woven bands belong to the same mesh.
export function drapedTowel() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const columns = 24;
  const row = (angle: number, drop: number, tint = 1, tuck = 0) => {
    const side = Math.sin(angle);
    const start = positions.length / 3;
    for (let i = -1; i <= columns + 1; i++) {
      const u = Math.max(0, Math.min(1, i / columns));
      const edge = i <= 0 || i >= columns;
      // Roll both side seams inward so the cloth has thickness in profile.
      const seam = i < 0 || i > columns ? 0.003 : 0;
      const ripple = Math.sin(22 * u + 0.42 * drop) + 0.36 * Math.sin(37 * u - 0.4 * drop);
      const fold = drop * (0.006 + 0.008 * ripple) - tuck - (edge ? 0.005 * drop : 0);
      const length = (side > 0 ? 0.476 : 0.421) + 0.012 * u + 0.002 * ripple;
      positions.push(
        0.055 + side * (0.017 + fold - seam),
        (0.017 - seam) * Math.cos(angle) - drop * length,
        (u - 0.5) * (0.433 + 0.012 * drop) + 0.003 * drop * ripple,
      );
      const shade = tint * (edge ? 0.89 : 1) * (0.966 + 0.025 * ripple * drop);
      colors.push(shade, shade, shade);
      if (start && i >= 0) {
        const b = start + i;
        const a = b - (columns + 3);
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  };
  const halfTurn = Math.PI / 2;
  row(-halfTurn, 0.998, 0.79, 0.004);
  row(-halfTurn, 1);
  row(-halfTurn, 0.92);
  row(-halfTurn, 0.89, 0.82);
  row(-halfTurn, 0.64);
  row(-halfTurn, 0.25);
  for (let i = -3; i <= 3; i++) row((i * halfTurn) / 3, 0);
  row(halfTurn, 0.22);
  row(halfTurn, 0.57);
  row(halfTurn, 0.86);
  row(halfTurn, 0.87, 0.78, 0.001);
  row(halfTurn, 0.906, 0.78, 0.001);
  row(halfTurn, 0.916);
  row(halfTurn, 0.987);
  row(halfTurn, 1);
  row(halfTurn, 0.998, 0.78, 0.004);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
