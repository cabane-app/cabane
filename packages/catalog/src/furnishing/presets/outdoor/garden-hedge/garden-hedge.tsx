import { HedgeModel, type SceneModelProps } from "@cabane/engine";

export const GARDEN_HEDGE_SIZE = [2, 1.4, 0.6] as const;

export function GardenHedge({ size = GARDEN_HEDGE_SIZE }: Partial<Pick<SceneModelProps, "size">>) {
  return (
    <group name="garden-hedge" userData={{ walkCollider: true }}>
      <HedgeModel style="clipped" length={size[0]} height={size[1]} width={size[2]} />
    </group>
  );
}
