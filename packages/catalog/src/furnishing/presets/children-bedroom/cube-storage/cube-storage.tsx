import { ToonMaterial } from "@cabane/engine";
import { WovenCubeBin } from "./woven-cube-bin";
import { FoxFabricBin } from "./fox-fabric-bin";
import { StorageTopGiraffe } from "./storage-top-giraffe";
import { FRAME } from "./cube-storage-finish";

export function CubeStorage({ color }: { color?: string | undefined } = {}) {
  return (
    <group name="kallax-bedroom-two-custom" userData={{ walkCollider: true }}>
      {[-0.405, 0, 0.405].map((x) => (
        <mesh key={x} position={[x, 0.39, 0]} castShadow receiveShadow>
          <boxGeometry args={[x ? 0.04 : 0.022, 0.7, x ? 0.34 : 0.336]} />
          <ToonMaterial color={FRAME} />
        </mesh>
      ))}
      {[0.02, 0.39, 0.76].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[y === 0.39 ? 0.77 : 0.85, y === 0.39 ? 0.022 : 0.04, 0.34]} />
          <ToonMaterial color={FRAME} />
        </mesh>
      ))}
      <WovenCubeBin x={-0.198} y={0.202} />
      <WovenCubeBin x={0.198} y={0.202} />
      <WovenCubeBin x={0.198} y={0.563} />
      <FoxFabricBin color={color} />
      <StorageTopGiraffe />
    </group>
  );
}
