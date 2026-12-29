import { ToonMaterial } from "@cabane/engine";
import { PALE_OAK } from "./cabin-bed-finish";
import { assembled, beam } from "./timber";

const slats = Array.from({ length: 7 }, (_, i) =>
  beam(0.026, 0.046, 0.268)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.29, (i - 3) * 0.114),
);
const guard = assembled([...slats, beam(0.044, 0.045, 0.74).translate(0, 0.443, 0)]);

export function GuardRail({ z }: { z: number }) {
  return (
    <mesh geometry={guard} position={[0.55, 0, z]} dispose={null} castShadow receiveShadow>
      <ToonMaterial color={PALE_OAK} finish="oak" />
    </mesh>
  );
}
