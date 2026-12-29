import { RoundedBox, ToonMaterial } from "@cabane/engine";
import { WovenRush } from "../woven-rush";
import { WICKER, WICKER_LIGHT } from "./cube-storage-finish";

export function WovenCubeBin({ x, y }: { readonly x: number; readonly y: number }) {
  return (
    <group position={[x, y, 0.02]}>
      <RoundedBox
        args={[0.354, 0.324, 0.323]}
        radius={0.008}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="rattan" color={WICKER} />
      </RoundedBox>
      <WovenRush width={0.333} height={0.299} front={0.1615} color={WICKER_LIGHT} />
      <mesh position={[0, 0.135, 0.166]} castShadow receiveShadow>
        <boxGeometry args={[0.079, 0.032, 0.008]} />
        <ToonMaterial finish="oak" color="#604126" />
      </mesh>
    </group>
  );
}
