import { Color } from "three";
import type { FloorSpec, WallSpec } from "../types";
import type { Horizontal } from "./architecture-geometry-contract";
import { wallFrame } from "./wall-coordinate-frame";
import { wallFaceFinish } from "./wall-face-finish";

type Vertex = readonly [number, number, number];
type Emit = (a: Vertex, b: Vertex, c: Vertex, color: Color) => void;

/** Project a sloped masonry seat beneath the joinery's existing 47 mm lip.
 * The ends are closed so the stone also reads in views along the wall. */
function sillBed(
  point: (along: number, drop: number, projection: number) => Vertex,
  start: number,
  end: number,
  paint: Color,
  emit: Emit,
) {
  // Drop from the bottom of the metal lip, projection from the masonry,
  // linear tint of the face ending at that corner.
  const section = [
    [0, 0, 1],
    [0, 0.024, 1.06],
    [0.008, 0.077, 1.06],
    [0.014, 0.083, 1.12],
    [0.048, 0.083, 0.81],
    [0.055, 0.076, 0.53],
    [0.062, 0, 0.43],
  ];
  const edge = (along: number) =>
    section.map(([drop, projection]) => point(along, drop, projection));
  const a = edge(start),
    b = edge(end);
  const cap = paint.clone().multiplyScalar(0.82);
  for (let i = 1; i < section.length; i++) {
    const color = paint.clone().multiplyScalar(section[i][2]);
    emit(a[i - 1], a[i], b[i], color);
    emit(a[i - 1], b[i], b[i - 1], color);
    if (i > 1) {
      emit(a[0], a[i], a[i - 1], cap);
      emit(b[0], b[i - 1], b[i], cap);
    }
  }
}

/** Mitred plaster returns, projected onto the outside face of the opening's host. */
export function appendFacadeSurrounds(
  floor: FloorSpec,
  wall: WallSpec,
  outward: Horizontal,
  exteriorColor: string,
  emit: Emit,
) {
  const { direction, normal, from, length } = wallFrame(wall, floor);
  const left = normal[0] * outward[0] + normal[1] * outward[1] > 0;
  const side = left ? "left" : "right";
  if (wall.faceFinishes?.[side] || wall.niches?.some((niche) => niche.side === side)) return;
  const paint = new Color(wallFaceFinish(wall, side, true, exteriorColor));
  const scale = floor.coordinates.metersPerPlanUnit;
  const cuts = floor.openings
    .filter((opening) => opening.wallId === wall.id)
    .map((opening) => {
      const start = opening.offsetFromWallStartPlanUnits * scale;
      return { opening, start, end: start + opening.widthPlanUnits * scale };
    })
    .sort((a, b) => a.start - b.start);
  for (const [index, { opening, start, end }] of cuts.entries()) {
    // Doors with their own jambs, arches and custom models already control their trim.
    if (
      opening.visualModel ||
      opening.kind === "passage" ||
      (opening.kind === "door" && opening.variant !== "full-glass") ||
      opening.variant === "steel-arched"
    )
      continue;
    const top = opening.sillHeightMeters + opening.openingHeightMeters;
    const bottom = Math.max(0, opening.sillHeightMeters - 0.047);
    const width = Math.min(
      0.09,
      (end - start) * 0.12,
      (wall.heightMeters ?? floor.defaultWallHeightMeters) - top - 0.05,
      start - wall.thicknessMeters / 2,
      length - end - wall.thicknessMeters / 2,
      (start - (cuts[index - 1]?.end ?? 0)) * 0.48,
      ((cuts[index + 1]?.start ?? length) - end) * 0.48,
    );
    if (width < 0.04) continue;
    const ledge = opening.kind === "window" && bottom > 0.24 && !wall.leanMeters;
    const apron = bottom > width && !ledge;
    const point = (s: number, y: number, projection: number): Vertex => [
      from[0] + direction[0] * s + outward[0] * (wall.thicknessMeters / 2 + projection),
      y,
      from[1] + direction[1] * s + outward[1] * (wall.thicknessMeters / 2 + projection),
    ];
    const profile = (offset: number, projection: number) => {
      const foot = apron ? bottom - offset : bottom;
      return [
        point(start - offset, foot, projection),
        point(start - offset, top + offset, projection),
        point(end + offset, top + offset, projection),
        point(end + offset, foot, projection),
      ];
    };
    // Keep the bevel within the 2 cm shear envelope of leaning walls.
    let inner = profile(0.002, 0);
    const strip = (offset: number, depth: number, tone: number) => {
      const outer = profile(offset, depth);
      const color = paint.clone().multiplyScalar(tone);
      for (let i = 0; i < (apron ? 4 : 3); i++) {
        const j = (i + 1) % 4;
        const a = left ? i : j;
        const b = left ? j : i;
        emit(inner[a], inner[b], outer[b], color);
        emit(inner[a], outer[b], outer[a], color);
      }
      inner = outer;
    };
    strip(0.002, 0.013, 0.36);
    strip(0.012, 0.018, 0.58);
    strip(width - 0.009, 0.018, 0.86);
    strip(width, 0.012, 1.05);
    strip(width, 0, 0.52);
    if (ledge) {
      sillBed(
        (s, drop, projection) => point(s, bottom - drop, projection),
        left ? start - width : end + width,
        left ? end + width : start - width,
        paint,
        emit,
      );
    }
  }
}
