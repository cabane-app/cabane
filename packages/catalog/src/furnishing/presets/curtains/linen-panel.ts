import { BufferGeometry, Float32BufferAttribute } from "three";

export const tieHeight = 0.84;
export const tieCenter = 0.507;
export const headingCenter = 0.454;
export const headingWidth = 0.265;
export const pleats = 5;

// Closely spaced rows hold the rolled fabric edges and compression at the sash.
// Long, free portions of the drop need fewer vertices.
const levels = [
  0, 0.009, 0.021, 0.024, 0.027, 0.082, 0.16, 0.24, 0.29, 0.324, 0.34, 0.35, 0.36, 0.376, 0.41,
  0.47, 0.56, 0.67, 0.78, 0.88, 0.954, 0.958, 0.993, 1,
];

export function linenPanel(hand: number, tied: boolean) {
  const vertices: number[] = [];
  const tones: number[] = [];
  const indices: number[] = [];
  const columns = 40;
  let lowest = Infinity;
  const drop = tied ? 2.347 : 2.32;
  for (const [j, level] of levels.entries()) {
    const dy = level - 0.35;
    const t = tied
      ? (dy < 0 ? (level * tieHeight) / 0.35 : tieHeight + (dy * (drop - tieHeight)) / 0.65) / drop
      : level;
    const free = tied ? 1 - Math.exp(-((Math.abs(dy) / (dy < 0 ? 0.21 : 0.28)) ** 1.6)) : 1;
    const width = tied
      ? 0.105 + ((dy < 0 ? 0.216 : headingWidth) - 0.105) * free
      : 0.406 + 0.013 * (1 - t);
    const center = tied ? tieCenter + ((dy < 0 ? 0.468 : headingCenter) - tieCenter) * free : 0.37;
    const seam = level === 0.024 || level === 0.958;
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const weight = free * (1 - t);
      const phase =
        u * pleats * 2 * Math.PI +
        weight * (hand * 0.35 + Math.sin(7 * u + hand) * 0.86 + Math.sin(9 * t + 2 * u) * 0.43);
      const fold = Math.sin(phase) + 0.125 * Math.sin(2 * phase - 0.45);
      const tuck = Math.sin(6 * Math.PI * u + hand + dy * 15);
      const depth = (0.016 + 0.022 * free) * fold;
      const hem = (1 - t) ** 14 * (0.005 * (1 + Math.sin(phase)) + 0.003 * (1 + tuck));
      const x =
        center +
        width * (u - 0.5) +
        weight * (0.013 * Math.sin(t * 7 + hand) + 0.005 * Math.sin(phase));
      const y = t * drop + hem - 0.012 * weight * tuck * Math.sin(t * Math.PI);
      if (j === 0) lowest = Math.min(lowest, y);
      const z = 0.06 + depth + 0.005 * weight * tuck + (seam ? 0.0017 : 0);
      vertices.push(x, y, z);
      const shade =
        (0.86 + 0.125 * fold + 0.016 * tuck) * (seam || i === 1 || i === columns - 1 ? 0.89 : 1);
      tones.push(shade, shade, shade);
      if (j && i) {
        const b = j * (columns + 1) + i;
        const a = b - columns - 1;
        indices.push(a - 1, a, b - 1, a, b, b - 1);
      }
    }
  }
  for (let i = 1; i < (columns + 1) * 3; i += 3) vertices[i] -= lowest;
  const cloth = new BufferGeometry();
  cloth.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  cloth.setAttribute("color", new Float32BufferAttribute(tones, 3));
  cloth.setIndex(indices);
  cloth.computeVertexNormals();
  return cloth;
}
