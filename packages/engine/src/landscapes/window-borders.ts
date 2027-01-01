import { wallExteriorNormal, wallFrame } from "../architecture-geometry/wall-coordinate-frame";
import { planPointToWorld, pointInsidePolygon } from "../geometry";
import { mergeDeviceModelRegistriesStableFirst } from "../devices";
import { deriveStairFlight } from "../stairs/flight-geometry";
import { stairItemObstacle } from "../stairs/stair-obstacles";
import type { DeviceModelRegistry, HomeManifest, PlanPoint } from "../types";
import type { FieldPlot } from "./country-survey";
import type { Plant } from "./garden-layout";

export type WindowBorder = {
  x: number;
  z: number;
  along: PlanPoint;
  out: PlanPoint;
  height: number;
};

function nearEdge(x: number, z: number, [ax, az]: PlanPoint, [bx, bz]: PlanPoint, gap: number) {
  const dx = bx - ax,
    dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < gap * gap;
}

/** Find small pockets of unoccupied grass beneath exterior windows. Work in
 * metres so both the door clearances and the size of the plants survive imports. */
export function windowBorders(manifest: HomeManifest, devices: DeviceModelRegistry) {
  const floor = manifest.floors.find((f) => !f.belowGround);
  const borders: WindowBorder[] = [];
  if (!floor || manifest.home.apartmentFloor || !floor.openings.length) return borders;
  const scale = floor.coordinates.metersPerPlanUnit;
  const world = (p: PlanPoint) => planPointToWorld(p, floor.coordinates);
  const clearances: ((x: number, z: number) => boolean)[] = [];
  const exclude = (polygon: readonly PlanPoint[], extra = 0) => {
    const ring = polygon.map(world);
    clearances.push(
      (x, z) =>
        pointInsidePolygon([x, z], ring) ||
        ring.some((a, i) => nearEdge(x, z, a, ring[(i + 1) % ring.length], 0.62 + extra)),
    );
  };
  for (const polygon of floor.footprintRegions ?? [floor.footprint]) exclude(polygon);
  for (const area of [...(floor.outdoorPlatforms ?? []), ...(floor.groundZones ?? [])])
    exclude(area.polygon);
  for (const pool of floor.pools ?? []) exclude(pool.polygon, 0.55);
  for (const spec of manifest.stairs) {
    const flight = deriveStairFlight(manifest, spec);
    if (flight) {
      exclude(flight.footprint);
      exclude(flight.lowerLanding);
      exclude(flight.upperLanding);
    }
  }
  for (const h of floor.hedges ?? []) {
    const a = world(h.from),
      b = world(h.to);
    clearances.push((x, z) => nearEdge(x, z, a, b, 0.65 + h.widthMeters * 0.5));
  }
  const registry = {
    furnishingModels: manifest.extensions.furnishingModels,
    deviceModels: mergeDeviceModelRegistriesStableFirst(devices, manifest.extensions.deviceModels),
  };
  for (const item of manifest.sceneItems) {
    if (item.floorId !== floor.id) continue;
    const placement = item.placement;
    // During a wall edit the attachment can outlive its host for a frame.
    if (
      placement.kind === "wall" &&
      !floor.walls.some(
        (w) => w.id === placement.wallId && (w.from[0] !== w.to[0] || w.from[1] !== w.to[1]),
      )
    )
      return [];
    const box = stairItemObstacle(item, floor, 0, registry);
    if (box) {
      if (box.bottom < 1)
        clearances.push(
          (x, z) =>
            x >= box.minX - 0.62 &&
            x <= box.maxX + 0.62 &&
            z >= box.minZ - 0.62 &&
            z <= box.maxZ + 0.62,
        );
    } else if (item.placement.kind !== "wall") {
      const [a, b] = world(item.placement.at);
      const reach = 0.62 + Math.hypot(item.size[0], item.size[2]) / 2;
      clearances.push((x, z) => (x - a) ** 2 + (z - b) ** 2 < reach ** 2);
    }
  }
  const candidates: WindowBorder[] = [];
  for (const wall of floor.walls) {
    if (wall.virtual) continue;
    const { from, to, direction } = wallFrame(wall, floor);
    clearances.push((x, z) => nearEdge(x, z, from, to, 0.58 + wall.thicknessMeters / 2));
    const out = wallExteriorNormal(wall, floor);
    if (!out || wall.leanMeters) continue;
    for (const opening of floor.openings) {
      if (opening.wallId !== wall.id) continue;
      const left = opening.offsetFromWallStartPlanUnits * scale,
        width = opening.widthPlanUnits * scale;
      const at = (d: number, offset: number): PlanPoint => [
        from[0] + direction[0] * d + offset * out[0],
        from[1] + direction[1] * d + offset * out[1],
      ];
      if (opening.kind !== "window" || opening.sillHeightMeters < 0.32) {
        const a = at(left, 0.7),
          b = at(left + width, 0.7);
        clearances.push((x, z) => nearEdge(x, z, a, b, 1.22));
        continue;
      }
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
  for (const p of candidates) {
    if (clearances.some((hit) => hit(p.x, p.z))) continue;
    if (borders.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 0.35)) continue;
    borders.push(p);
    if (borders.length === 36) break;
  }
  return borders;
}

type Planting = Record<"shrubs" | "ferns" | "flowers" | "stones" | "grasses", Plant[]>;

export function plantWindowBorders(garden: Planting, plot: FieldPlot, random: () => number) {
  const lot = plot.plantingLot;
  const beds: PlanPoint[] = [];
  for (const { x, z, along, out, height } of plot.borders ?? []) {
    if (
      Math.abs(x - lot.centerX) + 0.55 > lot.width / 2 ||
      Math.abs(z - lot.centerZ) + 0.55 > lot.depth / 2
    )
      continue;
    if (Math.abs(plot.terrain?.offsetAt(x, z) ?? 0) > 0.14) continue;
    beds.push([x - plot.surveyX, z - plot.surveyZ]);
    const place = (plants: Plant[], size: number, dx: number, dz: number) => {
      plants.push({
        x: x - plot.surveyX + along[0] * dx + out[0] * dz,
        z: z - plot.surveyZ + along[1] * dx + out[1] * dz,
        size,
        width: 0.94 + 0.14 * random(),
        angle: random() * Math.PI * 2,
        tone: random(),
      });
    };
    const tall = random() > 0.3;
    if (tall) place(garden.shrubs, Math.min(height - 0.02, 0.54 + random() * 0.23), 0, -0.08);
    if (!tall || random() > 0.72) place(garden.stones, 0.27 + random() * 0.2, 0.18, 0.16);
    place(garden.ferns, 0.68 + 0.19 * random(), -0.16, tall ? 0.12 : -0.09);
    if (!tall) place(garden.ferns, 0.66, 0.17, -0.1);
    const bloom = random() < 0.8;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        r = Math.sqrt(random());
      const flower = bloom && i < 8;
      place(
        flower ? garden.flowers : garden.grasses,
        flower ? 0.72 + 0.46 * random() : 0.52 + 0.54 * random(),
        Math.cos(a) * r * 0.35,
        Math.sin(a) * r * 0.26 + 0.12,
      );
    }
  }
  return beds;
}
