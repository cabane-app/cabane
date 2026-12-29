import { VesselBasin } from "./vessel-basin";
import { VesselMixer } from "./vessel-mixer";

export function VesselSinkAndFaucet() {
  return (
    <group name="vessel-sink-and-faucet">
      <group position={[-0.027, 0, 0]}>
        <VesselBasin color="#f7efe0" low />
      </group>
      <group position={[0.159, 0, -0.198]} rotation={[0, Math.PI / 4, 0]}>
        <VesselMixer color="#d3d4d1" trim="#959c9a" lever />
      </group>
    </group>
  );
}
