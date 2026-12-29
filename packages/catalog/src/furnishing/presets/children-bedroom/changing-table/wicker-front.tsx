import { RoundedBox, ToonMaterial } from "@cabane/engine";
import { WovenRush } from "../woven-rush";
import { WICKER, WICKER_LIGHT } from "./changing-table-finish";

export function WickerFront() {
  return (
    <group position={[0, 0.405, 0.224]}>
      <RoundedBox
        args={[0.61, 0.3, 0.022]}
        radius={0.005}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="rattan" color={WICKER} />
      </RoundedBox>
      <WovenRush width={0.59} height={0.28} front={0.011} color={WICKER_LIGHT} />
      <mesh position={[0, 0.112, 0.023]} rotation-x={Math.PI / 2} castShadow receiveShadow>
        <cylinderGeometry args={[0.015, 0.014, 0.03, 12]} />
        <ToonMaterial finish="oak" color="#885d3e" />
      </mesh>
    </group>
  );
}
