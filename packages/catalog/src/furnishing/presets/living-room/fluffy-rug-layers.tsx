import { ToonMaterial } from "@cabane/engine";
import { Float32BufferAttribute, PlaneGeometry } from "three";
import { RoundedFurniturePanel } from "../construction";

// Vary the nap in bands of brushed pile. Random per-vertex heights produce
// harshly tilted triangles on narrow rugs, visible as dark specks in Walk.
const pile = new PlaneGeometry(1.994, 2.994, 24, 36).rotateX(-Math.PI / 2);
const positions = pile.attributes.position;
const tones = [];
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i);
  const z = positions.getZ(i);
  const edge = Math.min(1, (1 - Math.abs(x)) * 12, (1.5 - Math.abs(z)) * 12);
  const nap = Math.sin(17 * z + 1.8 * Math.sin(5 * x)) * Math.cos(9 * x - z);
  const tint = 0.9 + 0.045 * nap + 0.045 * edge;
  tones.push(tint, tint, tint);
  positions.setY(i, 0.011 + edge * (0.0038 + 0.0002 * nap));
}
pile.setAttribute("color", new Float32BufferAttribute(tones, 3));
pile.computeVertexNormals();

export function FluffyRugLayers({
  color,
  raisedPattern,
}: {
  color?: string | undefined;
  raisedPattern?: boolean;
}) {
  return (
    <group scale-y={raisedPattern ? 0.84 : 1}>
      <RoundedFurniturePanel
        name="area-rug-fluffy-base"
        size={[2, 0.01, 3]}
        position={[0, 0.005, 0]}
        color={color ?? "#e6decf"}
        finish="linen"
        radius={0.005}
        outline={false}
      />
      <mesh name="area-rug-fluffy-pile" geometry={pile} dispose={null} receiveShadow>
        <ToonMaterial color={color ?? "#fffaf1"} finish="linen" vertexColors />
      </mesh>
    </group>
  );
}
