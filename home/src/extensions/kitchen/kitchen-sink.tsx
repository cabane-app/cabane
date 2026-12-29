import { ToonMaterial } from "@cabane/engine";
import { KITCHEN_BRASS } from "./kitchen-finish";
import { RecessedPanel } from "./recessed-panel";
import { block, MilledSurface } from "./milled-surface";

const porcelain = "#f5f3ed";
const drainingBoard = [
  ...block([2.952, 0.92, 0.34], [0.255, 0.006, 0.385]),
  ...Array.from({ length: 10 }, (_, i) =>
    block([2.952, 0.925, 0.196 + i * 0.032], [0.216, 0.004, 0.014]),
  ).flat(),
];

export function KitchenSink() {
  return (
    <group name="evier-et-robinet-custom">
      <RecessedPanel
        position={[2.55, 0.9175, 0.34]}
        rotation={[-Math.PI / 2, 0, 0]}
        color={porcelain}
        finish="ceramic"
        rings={[
          [0.55, 0.39, -0.003],
          [0.546, 0.386, 0.005],
          [0.469, 0.312, 0.005],
          [0.453, 0.296, -0.008],
          [0.404, 0.242, -0.119],
          [0.373, 0.218, -0.129],
        ]}
      />
      <mesh name="ribbed-drainer" castShadow receiveShadow>
        <MilledSurface faces={drainingBoard} />
        <ToonMaterial color={porcelain} finish="ceramic" />
      </mesh>
      <mesh position={[2.55, 0.79, 0.34]} receiveShadow>
        <cylinderGeometry args={[0.031, 0.031, 0.005, 20]} />
        <ToonMaterial color="#68736e" finish="metal" />
      </mesh>
      <mesh position={[2.55, 0.793, 0.34]} receiveShadow>
        <cylinderGeometry args={[0.017, 0.017, 0.003, 16]} />
        <ToonMaterial color="#46534e" finish="metal" />
      </mesh>
      <group position={[2.55, 0.9175, 0.113]}>
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <cylinderGeometry args={[0.032, 0.04, 0.028, 20]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
        <mesh position={[0, 0.132, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.014, 0.021, 0.224, 16]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
        <mesh position={[0, 0.244, 0.094]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
          <torusGeometry args={[0.094, 0.014, 8, 20, Math.PI]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
        <mesh position={[0, 0.221, 0.188]} receiveShadow>
          <cylinderGeometry args={[0.014, 0.018, 0.05, 16]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
        <mesh position={[0.045, 0.071, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.022, 0.027, 0.078, 20]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
        <mesh position={[0.095, 0.071, 0.018]} rotation={[1.18, 0, -0.8]} receiveShadow>
          <capsuleGeometry args={[0.006, 0.052, 2, 8]} />
          <ToonMaterial color={KITCHEN_BRASS} finish="metal" />
        </mesh>
      </group>
    </group>
  );
}
