import { ToonMaterial } from "@cabane/engine";
import { BufferGeometry, Float32BufferAttribute } from "three";

// Each raised tufted band eases into a straight run at the bound edge.
const positions: number[] = [];
const tones: number[] = [];
const indices: number[] = [];
const sections = [-1, -0.83, 0, 0.83, 1];
for (const radius of [0.62, 0.86, 1.1]) {
  for (let step = -1; step <= 61; step++) {
    const theta = (Math.PI * (Math.max(0, Math.min(60, step)) - 30)) / 60;
    for (const [j, u] of sections.entries()) {
      const fiber = Math.sin(step * 2.4 + j + radius * 9);
      const r = radius + 0.046 * u + 0.004 * fiber;
      const x = step < 0 || step > 60 ? -0.992 : -0.64 + r * Math.cos(theta);
      const z = 1.2 * r * Math.sin(theta);
      const y = 0.015 - 0.003 * u ** 6;
      const tint = 1 - 0.13 * u ** 4 + 0.045 * fiber;
      const i = positions.length / 3;
      positions.push(x, y, z);
      tones.push(tint, tint, tint);
      if (step > -1 && j > 0) {
        const prior = i - sections.length;
        indices.push(prior - 1, i - 1, prior, prior, i - 1, i);
      }
    }
  }
}
const bands = new BufferGeometry();
bands.setAttribute("position", new Float32BufferAttribute(positions, 3));
bands.setAttribute("color", new Float32BufferAttribute(tones, 3));
bands.setIndex(indices);
bands.computeVertexNormals();

export function RoseRugArches() {
  return (
    <mesh name="tufted-ivory-arches" geometry={bands} dispose={null} receiveShadow>
      <ToonMaterial finish="linen" color="#fff4e5" vertexColors />
    </mesh>
  );
}
