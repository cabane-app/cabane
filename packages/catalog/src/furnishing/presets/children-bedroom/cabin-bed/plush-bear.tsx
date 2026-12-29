import { ToonMaterial } from "@cabane/engine";
import { blushBear, oatBear } from "../nursery-plush";

export function PlushBear() {
  return (
    <group>
      <mesh
        position={[0.408, 0.248, 0.4]}
        rotation-y={1.84}
        scale={1.67}
        geometry={oatBear}
        dispose={null}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" vertexColors />
      </mesh>
      <mesh
        position={[0.191, 0.248, -0.865]}
        rotation-y={0.93}
        scale={1.38}
        geometry={blushBear}
        dispose={null}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" vertexColors />
      </mesh>
    </group>
  );
}
