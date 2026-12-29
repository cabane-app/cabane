import { finishTurnedProfile } from "../construction";
import { Outlines, ToonMaterial } from "@cabane/engine";
import { LatheGeometry, Vector2 } from "three";

const profile = [
  [0, 0],
  [0.72, 0],
  [0.756, 0.015],
  [0.756, 0.041],
  [0.804, 0.056],
  [0.84, 0.094],
  [0.976, 0.865],
  [0.987, 0.908],
  [1, 0.921],
  [1, 0.962],
  [0.988, 0.99],
  [0.961, 1],
  [0.909, 1],
  [0.889, 0.987],
  [0.883, 0.956],
  [0.84, 0.82],
].map(([r, y]) => new Vector2(r, y));

const shell = finishTurnedProfile(new LatheGeometry(profile, 24));

export function HouseplantPot({
  radius,
  height,
  color,
  outline,
  glazed = false,
}: {
  radius: number;
  height: number;
  color: string;
  outline: string;
  glazed?: boolean;
}) {
  return (
    <group scale={[radius, height, radius]}>
      <mesh geometry={shell} castShadow receiveShadow>
        <ToonMaterial finish={glazed ? "ceramic" : "terracotta"} color={color} />
        <Outlines color={outline} thickness={0.0015} screenspace={false} />
      </mesh>
      <mesh position={[0, 0.87, 0]} receiveShadow>
        <cylinderGeometry args={[0.855, 0.84, 0.035, 24]} />
        <ToonMaterial color="#574737" />
      </mesh>
    </group>
  );
}
