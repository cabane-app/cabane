import { useEffect, useMemo } from "react";
import { JoineryMaterial, Outlines, RoundedBox, type DoorSpec } from "@cabane/engine";
import { plankLeafGeometry, plankStileWidth } from "./plank-leaf-geometry";
import { PlankDoorHanger } from "./plank-door-rail";

export { PLANK_DOOR_LEAF_DEPTH_METERS } from "./plank-leaf-geometry";

function PlankPull({ width, height }: { width: number; height: number }) {
  // The posts terminate in the grip with room for fingers behind the bar.
  return (
    <group
      name="opening-plank-pull"
      scale={[Math.min(1, width / 0.064), Math.min(1, height / 0.46), 1]}
    >
      {[-1, 1].map((side) => (
        <group key={side} position-y={side * 0.116}>
          <RoundedBox
            args={[0.044, 0.06, 0.008]}
            position-z={0.056}
            radius={0.002}
            smoothness={1}
            bevelSegments={1}
            castShadow
          >
            <JoineryMaterial finish="metal" color="#8c8072" />
          </RoundedBox>
          <RoundedBox
            args={[0.026, 0.028, 0.041]}
            position-z={0.0785}
            radius={0.002}
            smoothness={1}
            bevelSegments={1}
            castShadow
          >
            <JoineryMaterial finish="metal" color="#aba091" />
          </RoundedBox>
        </group>
      ))}
      <RoundedBox
        args={[0.031, 0.295, 0.022]}
        position-z={0.1075}
        radius={0.0045}
        smoothness={2}
        bevelSegments={2}
        castShadow
        receiveShadow
      >
        <JoineryMaterial finish="metal" color="#c6bdad" />
      </RoundedBox>
    </group>
  );
}

export function PlankDoorLeaf({
  width,
  height,
  handleSide,
  finish,
  color,
  railHangers = true,
  depthScale = 1,
}: {
  width: number;
  height: number;
  handleSide: -1 | 1;
  finish: DoorSpec["finish"];
  color?: string;
  railHangers?: boolean;
  depthScale?: number;
}) {
  const white = finish === "white";
  const geometry = useMemo(() => plankLeafGeometry(width, height), [width, height]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const stile = plankStileWidth(width);
  const x = width / 2 - stile / 2;

  return (
    <group scale={[1, 1, depthScale]}>
      <mesh name="opening-plank-timber" geometry={geometry} castShadow receiveShadow>
        <JoineryMaterial
          finish={white ? "paint" : "wood"}
          color={color ?? (white ? "#f1f0eb" : "#915f42")}
          vertexColors
        />
        <Outlines thickness={0.002} color={white ? "#bdbbb5" : "#68432e"} screenspace={false} />
      </mesh>
      <group position-x={handleSide * x}>
        <PlankPull width={stile} height={height} />
      </group>
      {railHangers &&
        [-1, 1].map((side) => (
          <PlankDoorHanger key={side} x={side * x} height={height} width={stile} />
        ))}
    </group>
  );
}
