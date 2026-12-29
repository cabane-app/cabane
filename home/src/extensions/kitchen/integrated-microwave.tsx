import { ToonMaterial } from "@cabane/engine";
import { KITCHEN_DARK, KitchenBox, KitchenPanel } from "./kitchen-finish";
import { RecessedPanel } from "./recessed-panel";
import { BrassCabinetHandle } from "./brass-cabinet-handle";

export function IntegratedMicrowave() {
  return (
    <group name="micro-ondes-integre-custom">
      <KitchenPanel width={0.553} height={0.302} position={[2.11, 2.071, 0.461]} />
      <BrassCabinetHandle position={[2.338, 2.032, 0.501]} vertical />
      <KitchenBox
        size={[0.55, 0.335, 0.044]}
        position={[2.11, 1.7435, 0.469]}
        color={KITCHEN_DARK}
        outline="#343530"
      />
      <RecessedPanel
        finish="glass"
        position={[2.11, 1.7065, 0.491]}
        color="#1e201f"
        rings={[
          [0.55, 0.259, -0.001],
          [0.545, 0.254, 0.005],
          [0.327, 0.156, 0.005],
          [0.32, 0.15, 0.001],
        ]}
      />
      <KitchenBox
        size={[0.318, 0.148, 0.003]}
        position={[2.11, 1.7065, 0.494]}
        color="#333939"
        finish="glass"
        outline="#394440"
      />
      <KitchenBox
        size={[0.55, 0.071, 0.008]}
        position={[2.11, 1.873, 0.493]}
        color="#73736d"
        finish="metal"
        outline="#72746e"
      />
      <KitchenBox
        size={[0.143, 0.042, 0.005]}
        position={[2.11, 1.873, 0.498]}
        color="#202626"
        finish="glass"
        outline="#535b54"
      />
      <mesh receiveShadow position={[2.314, 1.873, 0.501]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.019, 0.012, 16]} />
        <ToonMaterial finish="metal" color="#8f8c83" />
      </mesh>
    </group>
  );
}
