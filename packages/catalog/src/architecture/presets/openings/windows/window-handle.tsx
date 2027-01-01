import { useEffect, useMemo } from "react";
import { JoineryMaterial, useDetailedJoinery, type WindowSpec } from "@cabane/engine";
import { OpeningFrameBox } from "../opening-frame-box";
import { casementFittings } from "./casement-fittings";

export function WindowHandle({
  handleSide,
  faceSide,
  width,
  height,
  depth,
  glazing,
}: {
  handleSide: -1 | 1;
  faceSide: -1 | 1;
  width: number;
  height: number;
  depth: number;
  glazing: WindowSpec["glazing"];
}) {
  const detailed = useDetailedJoinery();
  const geometry = useMemo(
    () => (detailed ? casementFittings(width, height, depth) : null),
    [detailed, width, height, depth],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);
  const name = `opening-window-handle-${glazing}`;
  if (geometry)
    return (
      <mesh
        name={name}
        geometry={geometry}
        scale={[handleSide, 1, faceSide]}
        castShadow
        receiveShadow
      >
        <JoineryMaterial finish="metal" color="#ded6c9" vertexColors />
      </mesh>
    );
  const rail = Math.min(0.055, 0.14 * width, 0.14 * height);
  return (
    <group name={name} scale={[handleSide, 1, faceSide]}>
      <OpeningFrameBox
        size={[rail * 0.48, Math.min(0.16, height * 0.36), 0.05]}
        position={[width / 2 - rail * 0.32, -Math.min(0.045, height * 0.1), depth / 2 + 0.025]}
        color="#aca99e"
      />
    </group>
  );
}
