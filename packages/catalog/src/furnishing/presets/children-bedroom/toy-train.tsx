import { ToonMaterial } from "@cabane/engine";
import { CylinderGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const disks = [-0.058, 0.058].flatMap((z) =>
  [-0.09, 0, 0.09].map((x) =>
    new CylinderGeometry(0.035, 0.035, 0.016, 12).rotateX(Math.PI / 2).translate(x, 0.035, z),
  ),
);
const wheels = mergeGeometries(disks);
disks.forEach((g) => g.dispose());

export function ToyTrain() {
  return (
    <group>
      <mesh position={[0, 0.052, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.29, 0.032, 0.1]} />
        <ToonMaterial finish="oak" color="#bb8e61" />
      </mesh>
      <mesh position={[-0.08, 0.115, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.101, 0.095, 0.096]} />
        <ToonMaterial color="#a56454" />
      </mesh>
      <mesh position={[-0.08, 0.169, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.126, 0.015, 0.111]} />
        <ToonMaterial finish="oak" color="#b48258" />
      </mesh>
      <mesh position={[0.055, 0.099, 0]} rotation-z={Math.PI / 2} castShadow receiveShadow>
        <cylinderGeometry args={[0.044, 0.044, 0.171, 14]} />
        <ToonMaterial color="#85a698" />
      </mesh>
      <mesh position={[0.092, 0.154, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.023, 0.016, 0.041, 12]} />
        <ToonMaterial finish="oak" color="#d3aa6d" />
      </mesh>
      <mesh geometry={wheels} dispose={null} castShadow receiveShadow>
        <ToonMaterial finish="oak" color="#75533e" />
      </mesh>
    </group>
  );
}
