import { lightBrightnessRatio, Outlines, ToonMaterial } from "@cabane/engine";
import type { HomeDeviceModelProps } from "@cabane/engine";
import { Vector2 } from "three";
import { StatusBeacon } from "../../visuals/device-visual-state";

const TERRACOTTA = "#be7151";
const TERRACOTTA_DARK = "#9e5435";

// Turn one continuous clay wall from the rounded lip to the shoulder and back.
const shade = [
  new Vector2(0.315, 0.06),
  new Vector2(0.319, 0.068),
  new Vector2(0.316, 0.097),
  new Vector2(0.303, 0.135),
  new Vector2(0.273, 0.172),
  new Vector2(0.217, 0.211),
  new Vector2(0.116, 0.262),
  new Vector2(0.075, 0.291),
  new Vector2(0.047, 0.319),
  new Vector2(0.04, 0.31),
  new Vector2(0.104, 0.255),
  new Vector2(0.209, 0.2),
  new Vector2(0.265, 0.162),
  new Vector2(0.292, 0.13),
  new Vector2(0.304, 0.094),
  new Vector2(0.306, 0.063),
  new Vector2(0.315, 0.06),
];

const bulbColor = (visualState: HomeDeviceModelProps["visualState"]) => {
  switch (visualState) {
    case "connected-active":
      return { color: "#ffe8b9", emissive: "#e5a54d", intensity: 0.9 };
    case "unavailable":
      return { color: "#b28b69", emissive: "#4f3526", intensity: 0.18 };
    case "connected-inactive":
      return { color: "#b8ab92", emissive: "#000000", intensity: 0 };
    case "disconnected":
      return { color: "#c7b99e", emissive: "#000000", intensity: 0 };
  }
};

export function TerracottaPendantModel({
  state,
  visualState,
  ceilingMountY = 0.64,
}: HomeDeviceModelProps) {
  const bulb = bulbColor(visualState);
  const brightness = lightBrightnessRatio(state);
  const extension = Math.max(0, ceilingMountY - 0.64);

  return (
    <group name="catalog-terracotta-pendant">
      <mesh name="ceiling-canopy" castShadow position={[0, 0.608 + extension, 0]}>
        <cylinderGeometry args={[0.055, 0.075, 0.064, 24]} />
        <ToonMaterial color={TERRACOTTA_DARK} finish="terracotta" />
        <Outlines color="#43251d" thickness={0.005} screenspace={false} />
      </mesh>
      <mesh name="pendant-cord" castShadow position={[0, 0.49 + extension / 2, 0]}>
        <cylinderGeometry args={[0.007, 0.007, 0.19 + extension, 10]} />
        <ToonMaterial color="#574b44" />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.355, 0]}>
        <cylinderGeometry args={[0.045, 0.052, 0.106, 28]} />
        <ToonMaterial color={TERRACOTTA} finish="terracotta" />
      </mesh>
      <mesh name="turned-clay-shade" castShadow receiveShadow>
        <latheGeometry args={[shade, 36]} />
        <ToonMaterial color={TERRACOTTA} finish="terracotta" />
        <Outlines color={TERRACOTTA_DARK} thickness={0.003} screenspace={false} />
      </mesh>
      <mesh position={[0, 0.224, 0]} receiveShadow>
        <cylinderGeometry args={[0.021, 0.035, 0.236, 18]} />
        <ToonMaterial color="#6f5c49" finish="metal" />
      </mesh>
      <mesh name="terracotta-pendant-emitter" position={[0, 0.065, 0]}>
        <sphereGeometry args={[0.066, 20, 14]} />
        <ToonMaterial
          color={bulb.color}
          emissive={bulb.emissive}
          emissiveIntensity={bulb.intensity * brightness}
        />
      </mesh>
      <StatusBeacon visualState={visualState} position={[0.07, 0.515, 0]} scale={0.6} />
    </group>
  );
}
