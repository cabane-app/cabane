import { elevationCutouts } from "../elevation/surfaces";
import {
  pointInsidePolygon,
  worldBoundsForPolygon,
  worldPointToPlan,
  type WorldBounds,
} from "../geometry";
import { floorSlabPolygons } from "../outdoor-platforms/platform-geometry";
import { polygonEdgeSplits } from "../polygon-edge-splits";
import { poolOuterFootprint } from "../pools/pool-footprint";
import type { FloorFinishSpec, FloorSpec, OutdoorPlatformSpec, PlanPoint, Polygon } from "../types";
import { isFloorZoneOutline } from "./finish-geometry";
import { finishJoins } from "./finish-joins";

export interface GroundLawnEdge {
  /** Points follow the authored edge. The unit normal points toward living grass. */
  from: PlanPoint;
  to: PlanPoint;
  lawnNormal: PlanPoint;
  finish: Exclude<FloorFinishSpec, { kind: "grass" }>;
  surfaceId: string;
  /** The higher visible surface owns the outline, including a grass patch over paving. */
  sourceId: string;
  edgeIndex: number;
  platform: boolean;
  explicitGrass: boolean;
  lawnPlatform: boolean;
}

export interface BedEdge {
  from: PlanPoint;
  to: PlanPoint;
  /** Chips spill from a loose bed toward the adjoining paving. */
  spillNormal: PlanPoint;
  bark: boolean;
}

function chips(finish: FloorFinishSpec) {
  if (finish.kind !== "preset") return;
  if (finish.preset === "pine-bark" || finish.preset === "gravel" || finish.preset === "pebbles")
    return finish.preset;
  return undefined;
}

interface Surface {
  id: string;
  polygon: Polygon;
  finish: FloorFinishSpec;
  platform?: OutdoorPlatformSpec;
}

const near = (a: WorldBounds, b: WorldBounds) =>
  a.minX <= b.maxX + 0.0001 &&
  a.maxX >= b.minX - 0.0001 &&
  a.minZ <= b.maxZ + 0.0001 &&
  a.maxZ >= b.minZ - 0.0001;

const along = (a: PlanPoint, b: PlanPoint, t: number): PlanPoint => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** Walk the visible interfaces, splitting at intersections and T-junctions before classifying
 * either side. This also keeps coincident edges and partially buried patches from doubling up. */
export function groundMargins(floor: FloorSpec, cutouts: readonly Polygon[] = []) {
  const lawnEdges: GroundLawnEdge[] = [],
    bedEdges: BedEdge[] = [];
  const zones = (floor.groundZones ?? []).filter((zone) => isFloorZoneOutline(zone.polygon));
  const platforms = (floor.outdoorPlatforms ?? []).filter((p) => isFloorZoneOutline(p.polygon));
  // Ground patches use their authored order. Rigid platform tops sit above those patches.
  const joins = finishJoins(floor);
  const surfaces: Surface[] = [
    ...zones.flatMap((zone) => [
      zone,
      ...(joins.get(zone) ?? []).map((polygon) => ({ ...zone, polygon })),
    ]),
    ...platforms.flatMap((platform) =>
      [platform.polygon, ...(joins.get(platform) ?? [])].map((polygon) => ({
        ...platform,
        polygon,
        platform,
      })),
    ),
  ];
  if (!surfaces.some((surface) => surface.finish.kind !== "grass")) return { lawnEdges, bedEdges };
  const blocked = [
    ...cutouts,
    ...floorSlabPolygons(floor),
    ...elevationCutouts(floor),
    ...(floor.pools ?? []).flatMap((pool) =>
      poolOuterFootprint(pool.polygon, floor.coordinates).map(([outer]) =>
        outer.slice(0, -1).map(([x, z]) => worldPointToPlan({ x, z }, floor.coordinates)),
      ),
    ),
  ];
  const blockers = blocked.map((polygon) => ({
    polygon,
    bounds: worldBoundsForPolygon(polygon, floor.coordinates),
  }));
  const layers = surfaces.map((surface, priority) => ({
    ...surface,
    priority,
    bounds: worldBoundsForPolygon(surface.polygon, floor.coordinates),
  }));

  // Sample just off an edge in physical units so cm- and metre-based plans classify alike.
  const epsilon = 0.0001 / floor.coordinates.metersPerPlanUnit;
  for (const surface of layers) {
    // Only neighbouring outlines can split or cover this patch. Keep the layer priority intact.
    const neighbors = layers.filter((layer) => near(surface.bounds, layer.bounds)).reverse();
    const cuts = blockers
      .filter((blocker) => near(surface.bounds, blocker.bounds))
      .map((b) => b.polygon);
    const outlines = [
      ...cuts,
      ...neighbors.filter((layer) => layer !== surface).map((layer) => layer.polygon),
    ];
    const visibleSurface = (p: PlanPoint) =>
      neighbors.find((layer) => pointInsidePolygon(p, layer.polygon));
    for (const [edgeIndex, a] of surface.polygon.entries()) {
      const b = surface.polygon[(edgeIndex + 1) % surface.polygon.length];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        length = Math.hypot(dx, dy);
      if (length <= epsilon) continue;
      const platform = surface.platform;
      if (
        platform &&
        (platform.edges[edgeIndex]?.configuration ?? platform.defaultEdge).kind !== "open"
      )
        continue;
      const nx = -dy / length,
        ny = dx / length;
      const splits = polygonEdgeSplits(a, b, outlines);
      for (let i = 1; i < splits.length; i++) {
        if ((splits[i] - splits[i - 1]) * length <= epsilon) continue;
        const mid = along(a, b, (splits[i] + splits[i - 1]) / 2);
        const left: PlanPoint = [mid[0] + nx * epsilon, mid[1] + ny * epsilon];
        const right: PlanPoint = [mid[0] - nx * epsilon, mid[1] - ny * epsilon];
        if (
          cuts.some(
            (polygon) => pointInsidePolygon(left, polygon) || pointInsidePolygon(right, polygon),
          )
        )
          continue;
        const leftSurface = visibleSurface(left);
        const rightSurface = visibleSurface(right);
        if (
          Math.max(leftSurface?.priority ?? -1, rightSurface?.priority ?? -1) !== surface.priority
        )
          continue;
        const leftIsLawn = !leftSurface || leftSurface.finish.kind === "grass";
        if (!leftIsLawn && rightSurface && rightSurface.finish.kind !== "grass") {
          if (leftSurface.platform || rightSurface.platform) continue;
          const aChips = chips(leftSurface.finish),
            bChips = chips(rightSurface.finish);
          if (aChips === bChips) continue;
          // Where bark meets gravel, the lighter flakes break up the seam.
          const fromLeft = !bChips || aChips === "pine-bark";
          bedEdges.push({
            from: along(a, b, splits[i - 1]),
            to: along(a, b, splits[i]),
            spillNormal: fromLeft ? [-nx, -ny] : [nx, ny],
            bark: (fromLeft ? aChips : bChips) === "pine-bark",
          });
          continue;
        }
        const lawn = leftIsLawn ? leftSurface : rightSurface;
        const hard = leftIsLawn ? rightSurface : leftSurface;
        if ((lawn && lawn.finish.kind !== "grass") || !hard || hard.finish.kind === "grass")
          continue;
        lawnEdges.push({
          from: along(a, b, splits[i - 1]),
          to: along(a, b, splits[i]),
          lawnNormal: leftIsLawn ? [nx, ny] : [-nx, -ny],
          sourceId: surface.id,
          edgeIndex,
          finish: hard.finish,
          surfaceId: hard.id,
          platform: Boolean(hard.platform),
          explicitGrass: Boolean(lawn),
          lawnPlatform: Boolean(lawn?.platform),
        });
      }
    }
  }
  return { lawnEdges, bedEdges };
}
