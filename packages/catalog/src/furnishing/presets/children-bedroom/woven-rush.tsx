import { ToonMaterial } from "@cabane/engine";
import { BufferGeometry, Float32BufferAttribute } from "three";

// Shallow alternating bows of the reeds catch light over the fine scanned fibre.
function wovenFace(columns: number, rows: number) {
  const vertices: number[] = [];
  const tones: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i <= columns; i++) {
      const under = (i + row) % 2;
      const tint = (under ? 0.73 : 1.08) + 0.075 * Math.sin(row * 433 + i * 0.83);
      for (let edge = 0; edge <= 1; edge++) {
        const x = i / columns - 0.5;
        const y = (row + 0.04 + edge * 0.88 + 0.026 * Math.sin(row + i * 1.35)) / rows - 0.5;
        vertices.push(x, y, 0.003 - under * 0.00325);
        tones.push(tint, tint, tint);
      }
      if (i) {
        const end = vertices.length / 3 - 1;
        indices.push(end - 3, end - 1, end, end, end - 2, end - 3);
      }
    }
  }
  const face = new BufferGeometry();
  face.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  face.setAttribute("color", new Float32BufferAttribute(tones, 3));
  face.setIndex(indices);
  face.computeVertexNormals();
  return face;
}

const basket = wovenFace(16, 21);
const drawer = wovenFace(26, 18);

export function WovenRush({
  width,
  height,
  front,
  color,
}: {
  width: number;
  height: number;
  front: number;
  color: string;
}) {
  return (
    <mesh
      geometry={width > 0.5 ? drawer : basket}
      name="interlaced-rush"
      position-z={front}
      scale={[width, height, 1]}
      dispose={null}
      receiveShadow
    >
      <ToonMaterial finish="rattan" color={color} vertexColors />
    </mesh>
  );
}
