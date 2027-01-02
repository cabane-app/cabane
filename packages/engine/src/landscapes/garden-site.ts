import { wallExteriorNormal, wallFrame } from "../architecture-geometry/wall-coordinate-frame";
import { planPointToWorld, pointInsidePolygon } from "../geometry";
import { mergeDeviceModelRegistriesStableFirst } from "../devices";
import { elevationCutouts } from "../elevation/surfaces";
import { floorSlabPolygons } from "../outdoor-platforms/platform-geometry";
import { POOL_RIM_WIDTH_METERS } from "../pools/pool-footprint";
import { deriveStairFlight } from "../stairs/flight-geometry";
import { stairItemObstacle } from "../stairs/stair-obstacles";
import type { DeviceModelRegistry, HomeManifest, PlanPoint } from "../types";
import type { homeGroundFrame } from "../architecture-scene/diorama-frame";
import type { TerrainSurface } from "../terrain/terrain-surface";
import type { WindowBorder } from "./window-borders";

type GardenEdge = {
  from: PlanPoint;
  to: PlanPoint;
  offset: number;
  out?: PlanPoint;
  pool?: "raised" | "flush";
};
type Canopy = { at: PlanPoint; radius: number };
type Outline = readonly PlanPoint[];

function edgeDistanceSquared(x: number, z: number, [ax, az]: PlanPoint, [bx, bz]: PlanPoint) {
  const dx = bx - ax,
    dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2;
}

// Keep the real outline, including gaps between buildings and bends in a path.
// The bounding box only rejects distant samples before testing the edges.
function obstacle(points: Outline, pad: number, trees?: Canopy[], lawn?: Outline[]) {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]);
  return {
    points,
    pad,
    trees,
    lawn,
    minX: Math.min(...xs) - pad,
    maxX: Math.max(...xs) + pad,
    minZ: Math.min(...zs) - pad,
    maxZ: Math.max(...zs) + pad,
  };
}

function outlineDistance(x: number, z: number, points: Outline) {
  let d2 = Infinity;
  const sides = points.length === 2 ? 1 : points.length;
  for (let i = 0; i < sides; i++)
    d2 = Math.min(d2, edgeDistanceSquared(x, z, points[i], points[(i + 1) % points.length]));
  return Math.sqrt(d2);
}

/** Space for plant crowns in world metres. The same survey serves the window
 * beds and the low meadow growing in from beyond the parcel. */
export function gardenSite(
  manifest: HomeManifest,
  devices: DeviceModelRegistry,
  lot: ReturnType<typeof homeGroundFrame> = null,
  terrain: TerrainSurface = null,
) {
  const ground = manifest.floors.find((f) => !f.belowGround);
  if (!ground || manifest.home.apartmentFloor) return;
  const obstacles: ReturnType<typeof obstacle>[] = [];
  const edges: GardenEdge[] = [];
  const canopies: Canopy[] = [];
  // Ramps and the approaches to gates can extend past a zero-margin lot.
  // Reject distant plants against the union of real extents, not a fixed rim.
  let west = Infinity,
    east = -Infinity,
    north = Infinity,
    south = -Infinity;
  const exclude = (points: Outline, pad = 0, trees?: Canopy[], lawn?: Outline[]) => {
    const shape = obstacle(points, pad, trees, lawn);
    west = Math.min(west, shape.minX);
    east = Math.max(east, shape.maxX);
    north = Math.min(north, shape.minZ);
    south = Math.max(south, shape.maxZ);
    obstacles.push(shape);
  };
  function clearance(x: number, z: number, limit = 3) {
    if (x < west - limit || x > east + limit || z < north - limit || z > south + limit)
      return limit;
    for (const { minX, minZ, maxX, maxZ, points, pad, trees, lawn } of obstacles) {
      if (x < minX - limit || x > maxX + limit || z < minZ - limit || z > maxZ + limit) continue;
      // Only a later turf layer can hide this patch. Keep the entire crown
      // on that layer, and still check walls, pools and objects above it.
      const turf = lawn?.find((patch) => pointInsidePolygon([x, z], patch));
      if (turf) {
        limit = Math.min(limit, outlineDistance(x, z, turf));
        continue;
      }
      if (points.length > 2 && pointInsidePolygon([x, z], points)) {
        if (!trees) return 0;
        let sheltered = 0;
        for (const { at, radius } of trees) {
          sheltered = Math.max(
            sheltered,
            Math.min(2.8, radius + 0.94) - Math.hypot(x - at[0], z - at[1]),
          );
        }
        if (!sheltered) return 0;
        limit = Math.min(limit, sheltered);
      }
      limit = Math.min(limit, outlineDistance(x, z, points) - pad);
      if (limit <= 0) return 0;
    }
    return limit;
  }
  const atGround = (p: PlanPoint) => planPointToWorld(p, ground.coordinates);
  for (const polygon of floorSlabPolygons(ground)) exclude(polygon.map(atGround));
  // A hillside can expose a basement and its exits beyond the upper walls.
  for (const polygon of terrain?.cutouts ?? []) exclude(polygon.map(atGround));
  for (const spec of manifest.stairs) {
    const flight = deriveStairFlight(manifest, spec);
    if (flight) {
      exclude(flight.footprintWorld);
      const landingPoint = (p: PlanPoint) => planPointToWorld(p, manifest.coordinates);
      exclude(flight.lowerLanding.map(landingPoint));
      exclude(flight.upperLanding.map(landingPoint));
    }
  }
  const registry = {
    furnishingModels: manifest.extensions.furnishingModels,
    deviceModels: mergeDeviceModelRegistriesStableFirst(devices, manifest.extensions.deviceModels),
  };
  const candidates: WindowBorder[] = [];
  let pendingWall = false;
  for (const floor of manifest.floors) {
    if (floor !== ground && !(terrain && floor.belowGround)) continue;
    const scale = floor.coordinates.metersPerPlanUnit;
    const world = (p: PlanPoint) => planPointToWorld(p, floor.coordinates);
    for (const polygon of elevationCutouts(floor)) exclude(polygon.map(world));
    for (const area of floor.outdoorPlatforms ?? [])
      if (!area.elevation) exclude(area.polygon.map(world));
    for (const pool of floor.pools ?? []) {
      const outline = pool.polygon.map(world);
      exclude(outline, POOL_RIM_WIDTH_METERS + 0.3);
      if (floor === ground) {
        const height = pool.type === "above-ground-wood" ? "raised" : "flush";
        outline.forEach((from, i) =>
          edges.push({
            from,
            to: outline[(i + 1) % outline.length],
            offset: POOL_RIM_WIDTH_METERS,
            pool: height,
          }),
        );
      }
    }
    for (const h of floor.hedges ?? []) {
      const from = world(h.from),
        to = world(h.to),
        offset = 0.03 + h.widthMeters * 0.5;
      exclude([from, to], offset);
      if (floor === ground) edges.push({ from, to, offset });
    }
    for (const item of manifest.sceneItems) {
      if (item.floorId !== floor.id) continue;
      const placement = item.placement;
      // During a wall edit the attachment can outlive its host for a frame.
      if (
        placement.kind === "wall" &&
        !floor.walls.some(
          (w) => w.id === placement.wallId && (w.from[0] !== w.to[0] || w.from[1] !== w.to[1]),
        )
      ) {
        if (floor === ground) pendingWall = true;
        continue;
      }
      const box = stairItemObstacle(item, floor, 0, registry);
      if (box) {
        const grade = terrain?.offsetAt((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2) ?? 0;
        // A tree's bounds enclose the entire crown. Protect its trunk and let
        // the understory reach into the sheltered ground beneath the branches.
        const model =
          item.kind === "furnishing" ? registry.furnishingModels[item.modelId] : undefined;
        if (
          floor === ground &&
          placement.kind === "absolute" &&
          model?.category === "Vegetation" &&
          model.defaultSize[1] > 2.2 &&
          Math.abs(box.bottom - grade) < 0.3 &&
          item.size[1] > 2.2 &&
          Math.min(item.size[0], item.size[2]) > 1.15
        ) {
          const at = world(placement.at);
          const radius = Math.min(item.size[0], item.size[2]) * 0.5;
          canopies.push({ at, radius });
          exclude([at], 0.16 + radius * 0.24);
          continue;
        }
        if (floor.belowGround || box.bottom < grade + 1) exclude(box.footprint[0][0]);
      } else if (item.placement.kind !== "wall") {
        exclude([world(item.placement.at)], Math.hypot(item.size[0], item.size[2]) / 2);
      }
    }
    const lawn: Outline[] = [];
    for (const zone of [...(floor.groundZones ?? [])].reverse()) {
      const outline = zone.polygon.map(world);
      if (zone.finish?.kind === "grass") {
        lawn.push(outline);
        continue;
      }
      // Only a bark bed with an established tree is a planting area. A path
      // made of the very same mulch must remain as clear as any other paving.
      const trees =
        floor === ground && zone.finish?.kind === "preset" && zone.finish.preset === "pine-bark"
          ? canopies.filter(({ at }) => pointInsidePolygon(at, outline))
          : undefined;
      exclude(
        outline,
        0,
        trees?.length ? trees : undefined,
        lawn.length ? lawn.slice() : undefined,
      );
    }
    for (const wall of floor.walls) {
      if (wall.virtual) continue;
      const { from, to, direction, normal } = wallFrame(wall, floor);
      exclude([from, to], wall.thicknessMeters / 2);
      const exterior = wallExteriorNormal(wall, floor);
      if (floor === ground && exterior)
        edges.push({ from, to, out: exterior, offset: wall.thicknessMeters / 2 });
      const out = exterior ?? normal;
      for (const opening of floor.openings) {
        if (opening.wallId !== wall.id) continue;
        const left = opening.offsetFromWallStartPlanUnits * scale,
          width = opening.widthPlanUnits * scale;
        const at = (d: number, offset: number): PlanPoint => [
          from[0] + direction[0] * d + offset * out[0],
          from[1] + direction[1] * d + offset * out[1],
        ];
        if (opening.kind !== "window" || opening.sillHeightMeters < 0.32) {
          // Freestanding gates need an approach on both sides.
          const reach = exterior ? 0.7 : 0;
          exclude([at(left, reach), at(left + width, reach)], exterior ? 0.72 : 1.15);
          continue;
        }
        if (floor !== ground || pendingWall || !exterior || wall.leanMeters) continue;
        const count = Math.min(8, Math.ceil(width / 0.82) + 1);
        for (let i = 0; i < count; i++) {
          const [x, z] = at(
            left - 0.18 + ((width + 0.36) * i) / (count - 1),
            wall.thicknessMeters * 0.5 + 0.67 + 0.12 * Math.sin(i * 2.7 + left),
          );
          candidates.push({ x, z, along: direction, out, height: opening.sillHeightMeters });
        }
      }
    }
  }
  const borders: WindowBorder[] = [];
  for (const p of candidates) {
    if (
      lot &&
      (Math.abs(p.x - lot.centerX) + 0.55 > lot.width / 2 ||
        Math.abs(p.z - lot.centerZ) + 0.55 > lot.depth / 2)
    )
      continue;
    if (Math.abs(terrain?.offsetAt(p.x, p.z) ?? 0) > 0.14) continue;
    if (clearance(p.x, p.z) < 0.58) continue;
    if (borders.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 0.35)) continue;
    borders.push(p);
    if (borders.length === 36) break;
  }
  for (const { x, z } of borders) exclude([[x, z]], 0.55);
  return { borders, clearance, edges, canopies };
}
