import { ToonMaterial } from "@cabane/engine";
import { BoxGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { blushBear, oatBear } from "./nursery-plush";

const pieces = [
  new BoxGeometry(0.74, 0.016, 0.146).translate(0, 0.007, 0.018),
  new BoxGeometry(0.532, 0.016, 0.146).translate(0, -0.26, 0.018),
  ...[-1, 1].map((s) =>
    new BoxGeometry(0.012, 0.35, 0.012).rotateZ(s * 0.736).translate(0.114 * s, -0.126, -0.044),
  ),
];
const shelf = mergeGeometries(pieces);
pieces.forEach((g) => g.dispose());

export function RoundWallDisplay() {
  return (
    <group name="etagere-ronde-bedroom-two-photo">
      <mesh position-z={0.051} castShadow receiveShadow>
        <torusGeometry args={[0.371, 0.014, 6, 28]} />
        <ToonMaterial color="#bf965f" finish="rattan" />
      </mesh>
      <mesh castShadow receiveShadow geometry={shelf} dispose={null}>
        <ToonMaterial color="#bf8959" finish="oak" />
      </mesh>
      <mesh
        geometry={oatBear}
        dispose={null}
        position={[-0.124, -0.252, 0.05]}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" vertexColors />
      </mesh>
      <mesh
        geometry={blushBear}
        dispose={null}
        position={[0.1, 0.015, 0.074]}
        scale={1.48}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" vertexColors />
      </mesh>
    </group>
  );
}
