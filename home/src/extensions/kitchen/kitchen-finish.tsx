import { RecessedPanel } from "./recessed-panel";
import { Outlines, ToonMaterial, type ToonMaterialProps } from "@cabane/engine";

export type KitchenVector3 = readonly [number, number, number];

export const KITCHEN_CREAM = "#eee9de";
export const KITCHEN_CREAM_LIGHT = "#f5f2eb";
export const KITCHEN_STONE = "#ede9e2";
export const KITCHEN_OAK = "#c69e75";
export const KITCHEN_BRASS = "#c4a06b";
export const KITCHEN_DARK = "#292b2a";
const KITCHEN_OUTLINE = "#665c50";

export function KitchenBox({
  size,
  position,
  color,
  outline = KITCHEN_OUTLINE,
  finish,
}: {
  readonly size: KitchenVector3;
  readonly position: KitchenVector3;
  readonly color: string;
  readonly outline?: string;
  readonly finish?: ToonMaterialProps["finish"];
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={[...size]} />
      <ToonMaterial color={color} finish={finish} />
      <Outlines thickness={0.0015} color={outline} screenspace={false} />
    </mesh>
  );
}

export function KitchenPanel({
  width,
  height,
  position,
}: {
  readonly width: number;
  readonly height: number;
  readonly position: KitchenVector3;
}) {
  return (
    <RecessedPanel
      position={position}
      color={KITCHEN_CREAM_LIGHT}
      rings={[
        [width, height, -0.014],
        [width, height, 0.006],
        [width - 0.006, height - 0.006, 0.009],
        [width - 0.058, height - 0.058, 0.009],
        [width - 0.075, height - 0.075, -0.001],
      ]}
    />
  );
}
