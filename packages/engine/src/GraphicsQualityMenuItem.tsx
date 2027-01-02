import { setGraphicsQuality, useGraphicsQuality } from "./graphics-quality";
import { SceneMenuIcon } from "./SceneMenuIcon";

/** Embedded dashboards have no editor Settings page. */
export function GraphicsQualityMenuItem() {
  const low = useGraphicsQuality() === "low";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={low}
      aria-label="Low graphics quality"
      onClick={() => setGraphicsQuality(low ? "auto" : "low")}
    >
      <SceneMenuIcon name="preferences" />
      <span className="scene-menu__copy">
        <strong>Low graphics quality</strong>
        <small>{low ? "On" : "Off"} on this device</small>
      </span>
    </button>
  );
}
