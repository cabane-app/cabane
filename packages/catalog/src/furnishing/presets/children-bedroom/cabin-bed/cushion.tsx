import { ToonMaterial } from "@cabane/engine";
import { BufferGeometry, Float32BufferAttribute } from "three";

// The front and back panels meet on a pinched seam. Short gathers break up the
// upper edge and the lower corners compress where the cushion meets the sheet.
function sewnCushion() {
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const grid = 12;
  for (const side of [1, -1]) {
    for (let j = 0; j <= grid; j++) {
      const v = (2 * j) / grid - 1;
      for (let i = 0; i <= grid; i++) {
        const u = (2 * i) / grid - 1;
        const full = Math.pow((1 - u * u) * (1 - v * v), 0.38);
        const tuck = Math.sin(14 * u + 1.6 * v) + 0.4 * Math.cos(21 * v + u);
        const x = side * full * (0.122 + 0.026 * tuck * v ** 4) + 0.018 * Math.cos(4 * u + v);
        const y =
          v * (0.224 - 0.014 * u ** 4) + 0.0035 * tuck * v ** 6 - 0.006 * Math.sin(3 * u) * v ** 2;
        const z = u * (0.33 - 0.024 * v ** 4) + 0.006 * Math.sin(6 * v + u);
        const tone = (0.79 + 0.23 * full + 0.047 * tuck * v ** 4) * (v < -0.8 ? 0.81 : 1);
        vertices.push(x, y, z);
        colors.push(tone, tone, tone);
        if (i && j) {
          const p = vertices.length / 3 - 1;
          const a = p - grid - 2,
            b = p - grid - 1,
            c = p - 1;
          if (side === 1) indices.push(a, c, p, a, p, b);
          else indices.push(a, b, p, a, p, c);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const cushion = sewnCushion();

export function Cushion({ z, color, tilt }: { z: number; color: string; tilt: number }) {
  return (
    <mesh
      geometry={cushion}
      dispose={null}
      position={[-0.372, 0.453, z]}
      rotation={[tilt, 0.02, 0.24 + tilt]}
      castShadow
      receiveShadow
    >
      <ToonMaterial finish="linen" color={color} vertexColors />
    </mesh>
  );
}
