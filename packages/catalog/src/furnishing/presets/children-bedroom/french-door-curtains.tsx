import { ToonMaterial } from "@cabane/engine";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, TorusGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The rod fixes the pleats at the heading. The hem spreads and ripples under its own weight.
function linenDrop(hand: number) {
  const vertices: number[] = [];
  const tones: number[] = [];
  const indices: number[] = [];
  const rows = [0, 0.01, 0.032, 0.04, 0.15, 0.34, 0.6, 0.8, 0.9, 0.96, 0.97, 0.995, 1];
  const steps = 40;
  for (const [j, t] of rows.entries()) {
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const phase = u * 8 * Math.PI + t * (0.32 * hand + 0.51 * Math.sin(u * 5 + hand));
      const pleat = -Math.cos(phase);
      const gathers = Math.sin(2 * phase + hand + t * 5);
      const x = (u - 0.5) * (0.324 + 0.056 * t) + hand * 0.009 * Math.sin(t * Math.PI);
      const hem = t ** 9 * (0.005 + 0.005 * pleat);
      const y = 2.249 - t * 2.169 + hem;
      const z = 0.0308 + 0.0328 * pleat + (0.003 * gathers + 0.001) * t;
      vertices.push(x, y, z);
      const seam = i === 1 || i === steps - 1 || j === 2 || j === rows.length - 3;
      const tint = (0.86 + 0.14 * pleat) * (seam ? 0.9 : 1);
      tones.push(tint, tint, tint);
      if (i && j) {
        const a = j * (steps + 1) + i;
        indices.push(a - steps - 2, a - 1, a, a, a - steps - 1, a - steps - 2);
      }
    }
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  cloth.setAttribute("color", new Float32BufferAttribute(tones, 3));
  cloth.setIndex(indices);
  cloth.computeVertexNormals();
  return cloth;
}

const drops = [linenDrop(-1), linenDrop(1)];
const rings = Array.from({ length: 5 }, (_, i) =>
  new TorusGeometry(0.021, 0.004, 4, 12)
    .rotateY(Math.PI / 2)
    .translate((i - 2) * 0.081, 2.26, 0.015),
);
const eyelets = mergeGeometries(rings);
rings.forEach((g) => g.dispose());

export function ChildrenBedroomFrenchDoorCurtains({ color }: { color?: string | undefined } = {}) {
  return (
    <group name="rideaux-porte-fenetre-chambre-enfant">
      <mesh position={[0, 2.26, 0.015]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.013, 0.013, 1.9, 12]} />
        <ToonMaterial color="#efe8da" />
      </mesh>
      {[-0.76, 0.76].map((x, i) => (
        <group key={x} position-x={x}>
          <mesh
            name="pleated-linen-drop"
            geometry={drops[i]}
            dispose={null}
            castShadow
            receiveShadow
          >
            <ToonMaterial
              color={color ?? "#d8d0c4"}
              finish="linen"
              side={DoubleSide}
              vertexColors
            />
          </mesh>
          <mesh geometry={eyelets} dispose={null} castShadow receiveShadow>
            <ToonMaterial color="#c8b49b" finish="metal" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
