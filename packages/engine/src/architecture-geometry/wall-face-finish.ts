import type { WallSpec } from "../types";

/** Strip top in metres and linear tint for the board, top bead and recessed joint. */
export const wallBaseProfiles = {
  skirting: [
    [0.092, 0.73],
    [0.099, 0.95],
    [0.106, 0.54],
  ],
  plinth: [
    [0.135, 0.76],
    [0.144, 1.03],
    [0.151, 0.49],
  ],
} as const;

/** One precedence rule for wall faces and the roof infill continuing them. */
export function wallFaceFinish(
  wall: WallSpec,
  side: "left" | "right",
  outside: boolean,
  fallback: string,
): string {
  return wall.faceColors?.[side] ?? (outside ? wall.exteriorColor : undefined) ?? fallback;
}

/** Auto caps follow matching authored faces, then exterior paint, then the general finish. */
export function wallEdgeFinish(wall: WallSpec, fallback: string): string {
  return (
    wall.edgeColor ??
    (wall.faceColors?.left && wall.faceColors.left === wall.faceColors.right
      ? wall.faceColors.left
      : ((wall.classification === "exterior" ? wall.exteriorColor : undefined) ?? fallback))
  );
}
