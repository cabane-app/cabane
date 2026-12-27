import type { EntityBindingSlotSpec } from "./types";

/** Runtime dashboard slots include derived connections never saved in the project. */
export interface DashboardSlotSpec extends EntityBindingSlotSpec {
  visibilityItemId?: string;
}
