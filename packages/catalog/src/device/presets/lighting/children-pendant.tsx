import { lightBrightnessRatio, ToonMaterial, type HomeDeviceModelProps } from "@cabane/engine";
import { DoubleSide, Vector2 } from "three";
import { connectedLightFinish } from "./connected-light-finish";
import { PendantCord } from "./PendantCord";

// Nested cane drums, with a folded leading edge on both sides of each shade.
const tiers = [0.172, 0.229, 0.29].map((radius, index) => {
  const y = -0.479 + index * 0.098;
  return [
    new Vector2(radius - 0.008, y + 0.005),
    new Vector2(radius - 0.006, y),
    new Vector2(radius - 0.002, y),
    new Vector2(radius, y + 0.003),
    new Vector2(radius - 0.001, y + 0.007),
    new Vector2(radius - 0.002, y + 0.104),
    new Vector2(radius, y + 0.108),
    new Vector2(radius - 0.002, y + 0.112),
    new Vector2(radius - 0.006, y + 0.112),
    new Vector2(radius - 0.01, y + 0.109),
    new Vector2(index === 2 ? 0.043 : radius - 0.065, y + 0.097),
  ];
});

export function ChildrenPendantGeometry({
  color = "#b88958",
  brightness = 0.35,
  ceilingMountY = 0,
}: {
  readonly color?: string;
  readonly brightness?: number;
  ceilingMountY?: number;
}) {
  return (
    <group name="suspension-rotin-etagee-chambre-enfant">
      <PendantCord socket={-0.15} ceiling={ceilingMountY} color="#dfd5c6" />
      <mesh position={[0, -0.163, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 0.055, 20]} />
        <ToonMaterial color="#76533a" finish="oak" />
      </mesh>
      {tiers.map((profile, i) => (
        <mesh key={i} name="bound-woven-tier" castShadow receiveShadow>
          <latheGeometry args={[profile, 36]} />
          <ToonMaterial
            color={color}
            finish="rattan"
            side={DoubleSide}
            emissive="#ce8540"
            emissiveIntensity={brightness * 0.4}
          />
        </mesh>
      ))}
      <mesh position={[0, -0.26, 0]}>
        <cylinderGeometry args={[0.008, 0.024, 0.143, 12]} />
        <ToonMaterial color="#b29773" finish="metal" />
      </mesh>
      <mesh position={[0, -0.37, 0]}>
        <sphereGeometry args={[0.052, 20, 12]} />
        <ToonMaterial color="#f1dfba" emissive="#f7cf91" emissiveIntensity={brightness} />
      </mesh>
    </group>
  );
}

export function ChildrenPendantModel({
  state,
  visualState,
  ceilingMountY = 0,
}: HomeDeviceModelProps) {
  const finish = connectedLightFinish(visualState);
  return (
    <group name={`device-state-${visualState}`}>
      <ChildrenPendantGeometry
        ceilingMountY={ceilingMountY}
        brightness={finish.emissiveIntensity * lightBrightnessRatio(state)}
      />
    </group>
  );
}
