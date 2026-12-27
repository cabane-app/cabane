import { visibilitySlotId } from "../imported-models/visibility";
import type { SceneItemSpec } from "./types";
import { lightingEntitySlotId } from "../model-lighting/settings";

/** All declared item-owned binding IDs, even when geometry/model resolution is unfinished. */
export const itemBindingSlotIds = (item: SceneItemSpec): string[] => {
  const visibility = visibilitySlotId(item);
  return [
    ...(visibility ? [visibility] : []),
    ...(item.entitySlots ?? []).map((slot) => slot.id),
    ...(item.lightSlotId ? [lightingEntitySlotId(item.lightSlotId)] : []),
  ];
};
