import type { SceneItemSpec } from "../home-project/types";
import type { EntityBindingSlotSpec } from "../types";

export const visibilitySlotId = (item: SceneItemSpec) =>
  item.modelId.startsWith("custom:") ? `model-visibility:${item.id}` : null;

/** Derived per placement so existing imports need no project migration. */
export function itemDashboardSlots(
  item: SceneItemSpec,
  modelName?: string,
): readonly EntityBindingSlotSpec[] {
  const readings = item.kind === "furnishing" ? (item.entitySlots ?? []) : [];
  const id = visibilitySlotId(item);
  if (!id) return readings;
  return [
    ...readings,
    {
      id,
      visibilityItemId: item.id,
      compatibleDomains: ["input_boolean", "switch", "binary_sensor", "device_tracker"],
      required: false,
      autoMap: "manual",
      presentation: {
        label: `${modelName ?? item.modelId} · Model visibility`,
        dashboardRole: "hidden",
      },
    },
  ];
}
