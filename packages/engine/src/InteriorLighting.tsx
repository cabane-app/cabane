import { useThree } from "@react-three/fiber";
import { useContext, useLayoutEffect, useMemo } from "react";
import { SceneLightWallMaskContext } from "./scene-light-wall-mask";
import { useScannedFinish } from "./scanned-finishes";
import { bakeWindowLight } from "./window-light";
import type { FloorSpec } from "./types";

export function WindowLighting({ floor, elevation }: { floor: FloorSpec; elevation: number }) {
  const lighting = useContext(SceneLightWallMaskContext)?.lighting;
  const invalidate = useThree((state) => state.invalidate);
  const field = useMemo(
    () => (lighting ? bakeWindowLight(floor, elevation) : null),
    [lighting, floor, elevation],
  );
  useLayoutEffect(() => {
    if (!field || !lighting) return;
    lighting.windows = field;
    invalidate();
    return () => {
      lighting.windows = undefined;
      field.map.dispose();
    };
  }, [lighting, field, invalidate]);
  return null;
}

export function SurfaceScans() {
  const lighting = useContext(SceneLightWallMaskContext)?.lighting;
  const invalidate = useThree((state) => state.invalidate);
  const linen = useScannedFinish("surface-linen");
  const oak = useScannedFinish("surface-oak");
  const stone = useScannedFinish("surface-stone");
  const plaster = useScannedFinish("surface-plaster");
  useLayoutEffect(() => {
    if (!lighting) return;
    lighting.maps = {
      linen,
      wool: linen,
      velvet: linen,
      rattan: linen,
      oak,
      "oak-horizontal": oak,
      stone,
      plaster,
      terracotta: plaster,
    };
    invalidate();
    return () => {
      lighting.maps = undefined;
    };
  }, [lighting, invalidate, linen, oak, stone, plaster]);
  return null;
}
