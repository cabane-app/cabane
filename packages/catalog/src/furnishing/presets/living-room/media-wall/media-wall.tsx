import { finishTurnedProfile } from "../../construction";
import { LatheGeometry, Vector2 } from "three";
import { ToonMaterial } from "@cabane/engine";
import { PampasVase, PampasStems } from "../../decor";
import { ShelfPlanter } from "./shelf-planter";
import { CabinetBox } from "./cabinet-box";

const vase = finishTurnedProfile(
  new LatheGeometry(
    [
      [0, 0],
      [0.05, 0],
      [0.057, 0.009],
      [0.059, 0.022],
      [0.085, 0.046],
      [0.099, 0.078],
      [0.097, 0.117],
      [0.083, 0.146],
      [0.051, 0.167],
      [0.043, 0.19],
      [0.044, 0.212],
      [0.049, 0.216],
      [0.048, 0.22],
      [0.039, 0.22],
      [0.036, 0.209],
      [0.034, 0.18],
      [0, 0.175],
    ].map(([r, y]) => new Vector2(r, y)),
    28,
  ),
);

export function MediaWall() {
  return (
    <group name="mur-tv-salon-custom" userData={{ walkCollider: true }}>
      <group position={[0.015, 0, 0]}>
        <CabinetBox unit="low" />
      </group>
      <group position={[-1.6605, 0, 0]}>
        <CabinetBox unit="high" />
        <group position={[-0.317, 0.388, -0.056]}>
          <ShelfPlanter />
        </group>
        <mesh name="stoneware-bud-vase" geometry={vase} castShadow position={[0.22, 0.78, -0.04]}>
          <ToonMaterial color="#e2d4bd" finish="ceramic" />
        </mesh>
        <group position={[0.22, 0.873, -0.04]} rotation={[0, 0.53, 0]} scale={[0.52, 0.535, 0.54]}>
          <PampasStems />
        </group>
      </group>
      <group position={[0.906, 0.465, -0.08]}>
        <PampasVase />
      </group>
    </group>
  );
}
