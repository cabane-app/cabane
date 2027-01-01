import { useMemo, useEffect } from "react";
import { JoineryMaterial } from "@cabane/engine";
import { leverGeometry } from "./lever-geometry";
import { panelStileWidth } from "./panel-leaf-geometry";
import { lockStileWidth } from "../windows/sash-geometry";

/** The spindle is centred on solid timber, clear of the field and the glazing bead. */
export function LeverSet({
  width,
  height,
  side,
  white = false,
  sash = false,
}: {
  width: number;
  height: number;
  side: -1 | 1;
  white?: boolean;
  sash?: boolean;
}) {
  const inset = sash ? lockStileWidth(width) * 0.36 : panelStileWidth(width) * 0.5;
  const scale = Math.min(1, inset / 0.043, height / 0.34);
  const hardware = useMemo(
    () => leverGeometry(white, sash, side, scale),
    [white, sash, side, scale],
  );
  useEffect(() => () => hardware.dispose(), [hardware]);
  return (
    <group
      name={white ? "opening-white-lever-handles" : "opening-door-handles"}
      position={[side * (width / 2 - inset), -0.01, 0]}
    >
      <mesh
        geometry={hardware}
        castShadow
        receiveShadow
        name={white ? "white-lever-rosette" : "opening-door-handle-rosette"}
      >
        <JoineryMaterial
          finish={white ? "paint" : "metal"}
          vertexColors
          color={white ? "#f1f0eb" : "#b8bdbb"}
        />
      </mesh>
    </group>
  );
}
