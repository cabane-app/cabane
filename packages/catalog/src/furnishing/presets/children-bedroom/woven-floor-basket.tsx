import { Vector2 } from "three";
import { ToonMaterial } from "@cabane/engine";

const WICKER = "#c49360";
const WICKER_LIGHT = "#d4aa7b";

// Both sides are visible beneath the tilted lid.
const basket = [
  [0, 0],
  [0.27, 0],
  [0.288, 0.012],
  [0.305, 0.052],
  [0.336, 0.34],
  [0.34, 0.36],
  [0.34, 0.376],
  [0.332, 0.383],
  [0.313, 0.383],
  [0.308, 0.375],
  [0.308, 0.345],
  [0.273, 0.044],
  [0.261, 0.028],
  [0, 0.028],
].map(([x, y]) => new Vector2(x, y));
const lid = [
  [0, -0.012],
  [0.297, -0.012],
  [0.305, -0.02],
  [0.315, -0.02],
  [0.322, -0.014],
  [0.322, 0.004],
  [0.313, 0.012],
  [0.27, 0.018],
  [0, 0.021],
].map(([x, y]) => new Vector2(x, y));

export function ChildrenBedroomWovenFloorBasket() {
  return (
    <group name="panier-de-sol-tresse-photo">
      <mesh name="basket-hollow-shell" castShadow receiveShadow>
        <latheGeometry args={[basket, 40]} />
        <ToonMaterial color={WICKER} finish="rattan" />
      </mesh>
      {[0.066, 0.152, 0.24, 0.328].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2} castShadow receiveShadow>
          <torusGeometry args={[0.301 + y * 0.106, 0.005, 5, 40]} />
          <ToonMaterial color={WICKER_LIGHT} finish="rattan" />
        </mesh>
      ))}
      <group position-y={0.451} rotation-z={-0.155}>
        <mesh name="basket-lid" castShadow receiveShadow>
          <latheGeometry args={[lid, 40]} />
          <ToonMaterial color={WICKER} finish="rattan" />
        </mesh>
        <mesh position-y={0.02} castShadow receiveShadow>
          <torusGeometry args={[0.031, 0.009, 6, 16, Math.PI]} />
          <ToonMaterial color={WICKER_LIGHT} finish="rattan" />
        </mesh>
      </group>
    </group>
  );
}
