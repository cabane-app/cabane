export type EntityId = `${string}.${string}`;
export type DeviceDomain =
  | "light"
  | "switch"
  | "input_boolean"
  | "climate"
  | "cover"
  | "fan"
  | "media_player"
  | "humidifier"
  | "water_heater"
  | "vacuum"
  | "lock"
  | "alarm_control_panel"
  | "valve"
  | "siren"
  | "select"
  | "number"
  | "button"
  | "camera"
  | "sensor"
  | "device_tracker"
  | "binary_sensor"
  | "event";

export type ControllableDeviceDomain = Exclude<
  DeviceDomain,
  "device_tracker" | "camera" | "sensor" | "binary_sensor" | "event"
>;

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
