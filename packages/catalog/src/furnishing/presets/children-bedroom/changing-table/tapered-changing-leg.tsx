import { ToonMaterial } from "@cabane/engine";
import { WOOD } from "./changing-table-finish";

export function TaperedChangingLeg({ x, z }: { readonly x: number; readonly z: number }) {
  return (
    <mesh
      position={[x, 0.1, z]}
      rotation={[z < 0 ? -0.05 : 0.05, 0, x < 0 ? 0.05 : -0.05]}
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[0.032, 0.021, 0.204, 14]} />
      <ToonMaterial finish="oak" color={WOOD} />
    </mesh>
  );
}
