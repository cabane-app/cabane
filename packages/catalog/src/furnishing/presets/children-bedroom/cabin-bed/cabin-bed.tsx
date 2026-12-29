import { ToonMaterial } from "@cabane/engine";
import { fittedSheet } from "./fitted-sheet";
import { Timber } from "./timber";
import { Cushion } from "./cushion";
import { PlushBear } from "./plush-bear";
import { CanopyRoof } from "./canopy-roof";
import { GuardRail } from "./guard-rail";
import { OAK, BLUSH } from "./cabin-bed-finish";

export function CabinBed({ color }: { color?: string | undefined } = {}) {
  return (
    <group name="lit-cabane-bedroom-three-custom" userData={{ walkCollider: true }}>
      <Timber />
      <mesh position={[-0.0055, 0.079, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.063, 0.037, 2.32]} />
        <ToonMaterial finish="oak" color={OAK} />
      </mesh>
      <mesh
        name="fitted-sheet"
        geometry={fittedSheet}
        position={[-0.0055, 0.173, 0]}
        dispose={null}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" color={color ?? BLUSH} vertexColors />
      </mesh>
      <CanopyRoof color={color} />
      <GuardRail z={-0.777} />
      <GuardRail z={0.777} />
      <Cushion z={-0.654} color="#c57869" tilt={-0.045} />
      <Cushion z={0} color="#e7c39e" tilt={0.023} />
      <Cushion z={0.654} color="#ce8675" tilt={0.005} />
      <PlushBear />
    </group>
  );
}
