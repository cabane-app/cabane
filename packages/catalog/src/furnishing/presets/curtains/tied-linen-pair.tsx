import { ToonMaterial } from "@cabane/engine";
import {
  BoxGeometry,
  DoubleSide,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  headingCenter,
  headingWidth,
  linenPanel,
  pleats,
  tieCenter,
  tieHeight,
} from "./linen-panel";

const drops = [linenPanel(-1, true), linenPanel(1, true)];

// Hang the ring's inner edge on the top of the rail.
const rodY = 2.378;
const rings = Array.from({ length: pleats }, (_, i) =>
  new TorusGeometry(0.028, 0.005, 4, 12)
    .rotateY(Math.PI / 2)
    .translate(headingCenter + headingWidth * ((i + 0.5) / pleats - 0.5), rodY - 0.011, 0.06),
);
const fixing = new BoxGeometry(0.016, 0.03, 0.067).translate(0.589, rodY, 0.0335);
const hardware = mergeGeometries([...rings, fixing]);
for (const part of [...rings, fixing]) part.dispose();

// Flatten the oval where the linen presses into the front and back of the sash.
const band = new LatheGeometry(
  [0.062, 0.065, 0.066, 0.065, 0.062].map((r, i) => new Vector2(r, (i - 2) * 0.013)),
  20,
);
const coordinates = band.getAttribute("position");
for (let i = 0; i < coordinates.count; i++) {
  const x = coordinates.getX(i);
  const z = coordinates.getZ(i);
  coordinates.setXYZ(i, x, coordinates.getY(i) + 0.13 * x - 0.1 * z, z * 0.64);
}
band.computeVertexNormals();

const knot = new SphereGeometry(0.016, 8, 6).translate(0, 0, 0.044);
const cords = [-1, 1].map((side) =>
  new LatheGeometry(
    [
      new Vector2(0, -0.151),
      new Vector2(0.012, -0.151),
      new Vector2(0.008, -0.121),
      new Vector2(0.006, -0.104),
      new Vector2(0.007, -0.1),
      new Vector2(0.004, -0.096),
      new Vector2(0.004, 0),
    ],
    8,
  )
    .scale(1, side < 0 ? 0.85 : 1, 1)
    .rotateZ(0.085 * side)
    .translate(0.003 * side, 0, 0.044),
);
const tassels = mergeGeometries([knot, ...cords]);
for (const part of [knot, ...cords]) part.dispose();

export function TiedLinenPair({ color }: { color?: string | undefined }) {
  return (
    <group name="tied-linen-pair">
      <mesh position={[0, rodY, 0.06]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 1.2, 12]} />
        <ToonMaterial color="#e4dfd3" />
      </mesh>
      {[-1, 1].map((side, i) => (
        <group key={side} scale={[side, 1, 1]}>
          <mesh name="gathered-linen" geometry={drops[i]} castShadow receiveShadow>
            <ToonMaterial
              color={color ?? "#e4d7c2"}
              finish="linen"
              side={DoubleSide}
              vertexColors
            />
          </mesh>
          <mesh name="heading-rings" geometry={hardware} castShadow>
            <ToonMaterial color="#bea786" finish="metal" />
          </mesh>
          <group position={[tieCenter, tieHeight, 0.06]}>
            <mesh name="linen-sash" geometry={band} castShadow receiveShadow>
              <ToonMaterial color={color ?? "#dac8ac"} finish="linen" side={DoubleSide} />
            </mesh>
            <mesh name="knotted-tieback" geometry={tassels} castShadow receiveShadow>
              <ToonMaterial color="#ddd1bb" finish="linen" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
