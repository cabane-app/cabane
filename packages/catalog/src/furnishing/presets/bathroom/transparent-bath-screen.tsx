import { ToonMaterial } from "@cabane/engine";
import { DoubleSide, PlaneGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The narrow exposed edges have a longer optical path than the face of the glass.
const edges = mergeGeometries([
  new PlaneGeometry(0.008, 1.395).rotateY(-Math.PI / 2).translate(-0.46, 1.2625, 0),
  new PlaneGeometry(0.899, 0.008).rotateX(-Math.PI / 2).translate(-0.0105, 1.96, 0),
]);

export function TransparentBathScreen() {
  return (
    <group name="family-bathroom-transparent-bath-screen">
      <mesh name="clear-bath-glass" position={[-0.008, 1.2625, 0]}>
        <planeGeometry args={[0.904, 1.395]} />
        <ToonMaterial
          color="#dcebe6"
          finish="glass"
          side={DoubleSide}
          forceSinglePass
          transparent
          opacity={0.115}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={edges} dispose={null}>
        <ToonMaterial color="#8ba9a4" side={DoubleSide} />
      </mesh>
      <mesh name="bath-screen-channel" position={[0.456, 1.25, -0.008]} castShadow>
        <boxGeometry args={[0.034, 1.42, 0.04]} />
        <ToonMaterial color="#b4b1a9" finish="metal" />
      </mesh>
    </group>
  );
}
