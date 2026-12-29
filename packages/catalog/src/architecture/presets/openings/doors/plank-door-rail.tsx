import { JoineryMaterial, RoundedBox, type resolveOpeningOrientation } from "@cabane/engine";
import { PLANK_DOOR_LEAF_DEPTH_METERS } from "./plank-leaf-geometry";

const RAIL_DEPTH_METERS = 0.055;
export const PLANK_DOOR_WALL_GAP_METERS = 0.004;
const RAIL_END_OVERHANG_METERS = 0.04;
const RAIL_HEIGHT = 0.038;
const RAIL_TOP = 0.098;
const ROLLER_RADIUS = 0.0475;
const ROLLER_CENTER = (RAIL_DEPTH_METERS - PLANK_DOOR_LEAF_DEPTH_METERS) / 2;

/** Mount the roller directly over the running surface on either side of the wall. */
export function PlankDoorHanger({
  x,
  height,
  width,
}: {
  x: number;
  height: number;
  width: number;
}) {
  const wheelY = height / 2 + 0.015 + RAIL_TOP + ROLLER_RADIUS;
  const strap = Math.min(height * 0.12, 0.24);
  return (
    <group
      name="opening-plank-rail-hanger"
      position={[x, wheelY, 0]}
      scale={[Math.min(1, width / 0.1), 1, 1]}
    >
      <mesh
        name="opening-plank-roller"
        position-z={ROLLER_CENTER}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
      >
        <cylinderGeometry args={[ROLLER_RADIUS, ROLLER_RADIUS, 0.032, 24]} />
        <JoineryMaterial finish="metal" color="#413d37" />
      </mesh>
      <RoundedBox
        args={[0.046, strap + 0.18, 0.013]}
        radius={0.004}
        smoothness={2}
        bevelSegments={1}
        position={[0, -strap / 2 - 0.071, 0.059]}
        castShadow
      >
        <JoineryMaterial finish="metal" color="#36322e" />
      </RoundedBox>
      <mesh position-z={0.035} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.077, 12]} />
        <JoineryMaterial finish="metal" color="#696058" />
      </mesh>
      {[0.25, 0.78].map((ratio) => (
        <mesh
          key={ratio}
          position={[0, -0.16 - strap * ratio, 0.067]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.008, 0.009, 0.006, 6]} />
          <JoineryMaterial finish="metal" color="#615954" />
        </mesh>
      ))}
    </group>
  );
}

function plankDoorRailSpan({
  openingWidth,
  leafWidth,
  orientation,
}: {
  openingWidth: number;
  leafWidth: number;
  orientation: ReturnType<typeof resolveOpeningOrientation>;
}) {
  let startX = Number.POSITIVE_INFINITY;
  let endX = Number.NEGATIVE_INFINITY;

  for (const leaf of orientation.leaves) {
    const closedStart = leaf.startRatio * openingWidth;
    const closedEnd = closedStart + leafWidth;
    const direction = leaf.slideSign;
    const openStart = closedStart + direction * leafWidth;
    const openEnd = closedEnd + direction * leafWidth;
    startX = Math.min(startX, closedStart, openStart);
    endX = Math.max(endX, closedEnd, openEnd);
  }

  return {
    startX: startX - RAIL_END_OVERHANG_METERS,
    endX: endX + RAIL_END_OVERHANG_METERS,
  };
}

export function PlankDoorRail({
  width,
  height,
  wallThickness,
  leafWidth,
  orientation,
}: {
  width: number;
  height: number;
  wallThickness: number;
  leafWidth: number;
  orientation: ReturnType<typeof resolveOpeningOrientation>;
}) {
  const { startX, endX } = plankDoorRailSpan({
    openingWidth: width,
    leafWidth,
    orientation,
  });
  const railWidth = endX - startX;
  const railCenterX = (startX + endX) / 2;
  const wallSurfaceZ = wallThickness / 2;
  const railCenterZ = wallSurfaceZ + PLANK_DOOR_WALL_GAP_METERS + RAIL_DEPTH_METERS / 2;

  return (
    <group name="opening-plank-rail" position={[0, 0, railCenterZ * orientation.sideSign]}>
      <group name="opening-plank-rail-bar" position={[railCenterX, 0, 0]}>
        <RoundedBox
          args={[railWidth, RAIL_HEIGHT, RAIL_DEPTH_METERS]}
          position={[0, height + RAIL_TOP - RAIL_HEIGHT / 2, 0]}
          radius={0.003}
          smoothness={1}
          bevelSegments={1}
          castShadow
        >
          <JoineryMaterial finish="metal" color="#353330" />
        </RoundedBox>
      </group>
      {([startX, endX] as const).map((x) => (
        <RoundedBox
          key={x}
          args={[0.042, 0.13, RAIL_DEPTH_METERS + 0.002]}
          position={[x, height + 0.13, 0]}
          radius={0.004}
          smoothness={1}
          bevelSegments={1}
          castShadow
        >
          <JoineryMaterial finish="metal" color="#2a2825" />
        </RoundedBox>
      ))}
    </group>
  );
}
