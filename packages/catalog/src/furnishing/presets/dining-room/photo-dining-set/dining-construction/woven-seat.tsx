import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from "three";
import { DiningOakMesh } from "./oak-frame";

// Each run starts at an envelope seam and turns under a timber rail. Sharing
// the geometry across all four seats keeps the small strands off the draw list.
function rushWraps() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (const [side, [halfWidth, rail, runCount]] of [
    [0.194, 0.171, 48],
    [0.155, 0.211, 40],
    [0.194, 0.168, 48],
    [0.155, 0.211, 40],
  ].entries()) {
    const angle = (side * Math.PI) / 2,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const seamDepth = side % 2 ? 0.194 : 0.155;
    for (let i = 0; i < runCount; i++) {
      const start = positions.length / 3;
      const tint = 0.91 + 0.085 * Math.cos(i * 13.97 + side * 7.61);
      for (const [row, [depth, height]] of [
        [0, 0.45],
        [rail, 0.454],
        [rail + 0.014, 0.449],
        [rail + 0.022, 0.437],
        [rail + 0.022, 0.419],
        [rail + 0.015, 0.407],
        [rail, 0.403],
        [rail - 0.013, 0.411],
      ].entries()) {
        for (let j = 0; j < 3; j++) {
          const u = ((i + j * 0.5) * 2) / runCount - 1;
          const ridge = j === 1 ? 1 : 0;
          const along = u * halfWidth;
          const out =
            row === 0
              ? seamDepth * Math.abs(u)
              : depth + ridge * (row === 3 || row === 4 ? 0.0012 : 0);
          const y = height + ridge * (row < 3 ? 0.0016 : row >= 5 ? -0.001 : 0);
          positions.push(c * along + s * out, y, c * out - s * along);
          const light = tint * (ridge ? 1.06 : 0.86) * (row === 0 ? 0.85 : 1);
          colors.push(light, light, light);
          if (row === 0 || j === 2) continue;
          const a = start + 3 * (row - 1) + j;
          indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const core = new BoxGeometry(0.401, 0.028, 0.338).translate(0, 0.433, 0);
const wraps = rushWraps();
export function WovenDiningSeat({ color }: { color?: string | undefined }) {
  return (
    <group name="envelope-woven-rush-seat">
      <DiningOakMesh
        name="rush-natural"
        geometry={core}
        color={color ?? "#b58e56"}
        finish="rattan"
        outline={false}
      />
      <DiningOakMesh
        name="rush-light"
        geometry={wraps}
        color={color ?? "#c7a677"}
        finish="rattan"
        outline={false}
      />
    </group>
  );
}
