import { ToonMaterial } from "@cabane/engine";
import { blushBear, oatBear } from "./nursery-plush";

export function TwoTierWallShelves() {
  return (
    <group name="etagere-murale-bedroom-two-photo">
      {[
        { y: 0, z: 0, toy: oatBear },
        { y: 0.34, z: 0.28, toy: blushBear },
      ].map(({ y, z, toy }, index) => (
        <group key={y} position={[0, y, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.045, 0.58]} />
            <ToonMaterial color="#b48258" finish="oak-horizontal" />
          </mesh>
          <mesh
            position={[0.10675, 0.02, index === 0 ? -0.08 : 0.08]}
            rotation-y={Math.PI / 2}
            geometry={toy}
            dispose={null}
            castShadow
            receiveShadow
          >
            <ToonMaterial finish="linen" vertexColors />
          </mesh>
        </group>
      ))}
    </group>
  );
}
