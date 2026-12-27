import type { DeviceDomain, EntityId } from "./types";

export interface EntityStateSnapshot {
  entityId: EntityId;
  state: string;
  attributes: Readonly<Record<string, unknown>>;
  available: boolean;
  stale: boolean;
  lastConfirmedAt?: string;
  lastChanged?: string;
  lastUpdated?: string;
}

export type ControllableDeviceDomain = Exclude<
  DeviceDomain,
  "camera" | "sensor" | "binary_sensor" | "event"
>;
