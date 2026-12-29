import { ToonMaterial } from "@cabane/engine";
import { RoundedFurniturePanel } from "../construction";
import { VanityDoor } from "./vanity-door";

export function WoodenVanity() {
  return (
    <group name="wooden-vanity" rotation={[0, -Math.PI / 2, 0]}>
      {[-0.94, 0.94].flatMap((x) =>
        [-0.173, 0.173].map((z) => (
          <mesh
            key={x + "-" + z}
            position={[x, 0.068, z]}
            rotation={[0, Math.PI / 4, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.057, 0.041, 0.136, 4, 1, false]} />
            <ToonMaterial color="#90613d" finish="oak" />
          </mesh>
        )),
      )}
      <RoundedFurniturePanel
        size={[2.113, 0.642, 0.506]}
        position={[0, 0.43, -0.004]}
        color="#906441"
        finish="oak"
        radius={0.012}
        outline={false}
      />
      <RoundedFurniturePanel
        size={[2.18, 0.055, 0.556]}
        position={[0, 0.7775, 0.018]}
        color="#bf9065"
        finish="oak"
        radius={0.004}
        outlineColor="#876043"
      />
      {[-0.762, -0.254, 0.254, 0.762].map((x, index) => (
        <group key={x} position={[x, 0.429, 0.25]} scale-x={index % 2 === 0 ? 1 : -1}>
          <VanityDoor color="#b68052" louvered />
          <mesh name="recessed-finger-pull" position={[0.226, 0.176, 0.0005]}>
            <circleGeometry args={[0.015, 16]} />
            <ToonMaterial color="#392315" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
