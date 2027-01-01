import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

/** Fold each branch along its stem, then arch and twist it away from its node.
 * The stem on the leaf cutouts starts at the centre of the bottom edge. */
export function leafSprays() {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function add(origin: Vector3, stem: Vector3, width: number, phase: number, light: number) {
    const axis = stem.clone().normalize();
    const across = new Vector3(-axis.z, 0, axis.x).normalize();
    const base = positions.length / 3;
    const length = stem.length();
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const offset = across
        .clone()
        .applyAxisAngle(axis, 1.24 * Math.sin(phase) + t * 0.6 * Math.cos(phase));
      const center = origin.clone().addScaledVector(stem, t);
      center.y += length * 0.12 * Math.sin(t * Math.PI);
      const tone = light * (0.64 + 0.49 * t);
      for (const side of [-1, 0, 1]) {
        const p = center.clone().addScaledVector(offset, side * width * 0.5);
        p.y -= Math.abs(side) * width * 0.09;
        positions.push(...p.toArray());
        uv.push(0.5 + 0.5 * side, t);
        colors.push(tone, tone, tone * (0.94 + 0.1 * Math.cos(phase)));
      }
      if (i) {
        const a = base + i * 3;
        indices.push(a - 3, a - 2, a, a - 2, a + 1, a, a - 2, a - 1, a + 1, a - 1, a + 2, a + 1);
      }
    }
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { add, finish };
}
