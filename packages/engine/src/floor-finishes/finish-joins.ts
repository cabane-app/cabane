import { ShapeUtils, Vector2 } from "three";
import clipping from "polygon-clipping";
import { planPointToWorld, polygonSignedArea, worldPointToPlan } from "../geometry";
import { floorSlabPolygons } from "../outdoor-platforms/platform-geometry";
import type { FloorCoordinates, FloorFinishZoneSpec, FloorSpec, Polygon } from "../types";
import { floorZonePointWithinRoom, isFloorZoneOutline } from "./finish-geometry";

// Half a Construct grid step is the largest plausible miss. Short edges get a
// much smaller allowance so passing corners and narrow paths stay distinct.
const MAX_GAP = 0.05;
const MICRON = 1e-6;
type Point = [number, number];
type Joins = Map<FloorFinishZoneSpec, Polygon[]>;

// Boolean operations use integer micrometres. This keeps projected diagonal
// edges coincident even with rounded plan coordinates and off-centre origins.
const ticks = (polygon: Point[][]) =>
  polygon.map((ring) =>
    ring.map(([x, z]): Point => [Math.round(x / MICRON), Math.round(z / MICRON)]),
  );
const meters = (polygon: Point[][]) =>
  polygon.map((ring) => ring.map(([x, z]): Point => [x * MICRON, z * MICRON]));
function bounds(ring: Point[]) {
  const xs = ring.map(([x]) => x),
    zs = ring.map(([, z]) => z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}
const worldRing = (polygon: Polygon, coordinates: FloorCoordinates) =>
  polygon.map((p): Point => [...planPointToWorld(p, coordinates)]);

function outline(polygon: Polygon, coordinates: FloorCoordinates, zone?: FloorFinishZoneSpec) {
  const points = worldRing(polygon, coordinates);
  // Extra edit handles along a straight run don't make it a series of short corners.
  const ring = points.filter(([x, z], i) => {
    const [a, b] = points[(i + points.length - 1) % points.length];
    const [c, d] = points[(i + 1) % points.length];
    return Math.abs((x - a) * (d - z) - (z - b) * (c - x)) > 1e-10;
  });
  if (polygonSignedArea(ring) < 0) ring.reverse();
  return {
    polygon: [ring],
    zone,
    ...bounds(ring),
    edges: ring
      .map((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0],
          dz = b[1] - a[1];
        const length = Math.hypot(dx, dz);
        return { a, b, length, x: dx / length, z: dz / length };
      })
      .filter((e) => e.length > MICRON),
  };
}

type Surface = ReturnType<typeof outline>;
type Edge = Surface["edges"][number];
type Bounds = ReturnType<typeof bounds>;
const near = (a: Bounds, b: Bounds) =>
  a.minX <= b.maxX + MAX_GAP + MICRON &&
  a.maxX >= b.minX - MAX_GAP - MICRON &&
  a.minZ <= b.maxZ + MAX_GAP + MICRON &&
  a.maxZ >= b.minZ - MAX_GAP - MICRON;

// Both rings wind the same way. Project the opposing edge onto the first,
// keeping only their common run (including partial T joins and tapered gaps).
function seam(a: Edge, b: Edge) {
  if (a.x * b.x + a.z * b.z > -0.99) return;
  const along = ([x, z]: Point) => (x - a.a[0]) * a.x + (z - a.a[1]) * a.z;
  const start = along(b.b),
    end = along(b.a);
  let lo = Math.max(0, start),
    hi = Math.min(a.length, end);
  if (hi - lo < 0.06) return;
  const across = ([x, z]: Point) => (x - a.a[0]) * a.z - (z - a.a[1]) * a.x;
  const from = across(b.b),
    slope = (across(b.a) - from) / (end - start);
  const left = from + (lo - start) * slope,
    right = from + (hi - start) * slope;
  if (
    Math.max(left, right) < MICRON ||
    Math.max(Math.abs(left), Math.abs(right)) > Math.min(MAX_GAP, (hi - lo) / 12) + MICRON
  )
    return;
  // A slightly rotated edge may already overlap at one end. Stop at the
  // actual crossing, leaving the authored layer order on the other side.
  if (left < 0) lo = start - from / slope;
  if (right < 0) hi = start - from / slope;
  const at = (u: number, gap = 0): Point => [
    a.a[0] + u * a.x + gap * a.z,
    a.a[1] + u * a.z - gap * a.x,
  ];
  // Give only the topology probe a two-micron overlap with its supports.
  // Projected points can round to opposite sides of a slanted clipping edge.
  const strip = (overlap: number) => [
    at(lo, -overlap),
    at(hi, -overlap),
    at(hi, Math.max(right, 0) + overlap),
    at(lo, Math.max(left, 0) + overlap),
  ];
  return { face: strip(0), probe: strip(2 * MICRON) };
}

// Most additions are quads. If a deliberately painted island sits inside a
// join, keep the hole by passing only its surrounding triangles to the mesh.
function faces(piece: Point[][]) {
  if (piece.length === 1) return [piece[0].slice(0, -1)];
  const points = piece.map((ring) => ring.slice(0, -1));
  const rings = points.map((ring) => ring.map(([x, z]) => new Vector2(x, z)));
  const all = points.flat();
  return ShapeUtils.triangulateShape(rings[0], rings.slice(1)).map((indices) =>
    indices.map((i) => all[i]),
  );
}

type Patch = Bounds & { polygon: Point[][]; owner: Surface; target: Surface };

// Exclude neighbours that only touch the join. Subtracting a coincident
// slanted edge after rounding can leave an open ring in the clipping library.
function touchesInterior(strip: Point[]) {
  const sign = Math.sign(polygonSignedArea(strip));
  const sides = strip
    .map(([x, z], i) => {
      const b = strip[(i + 1) % strip.length];
      const dx = b[0] - x,
        dz = b[1] - z;
      return { x, z, dx, dz, length: Math.hypot(dx, dz) };
    })
    .filter(
      ({ x, z, dx, dz, length }) =>
        length > MICRON &&
        strip.every(([u, v]) => sign * (dx * (v - z) - dz * (u - x)) >= -MICRON * length),
    );
  return (ring: Point[]) =>
    sides.every(({ x, z, dx, dz, length }) =>
      ring.some(([u, v]) => sign * (dx * (v - z) - dz * (u - x)) > MICRON * length),
    );
}

// Two or more joins can leave a pinhole at the centre of a T or crossing.
// Only close holes enclosed by the participating surfaces and touching
// multiple joins. Exposed ends, even at very close corners, stay open.
function junctions(patches: Patch[]) {
  if (patches.length < 2) return [];
  const surfaces = new Set(patches.flatMap((p) => [p.owner, p.target]));
  if (surfaces.size < 3) return [];
  let union;
  try {
    const [first, ...others] = [...surfaces, ...patches].map((p) => ticks(p.polygon));
    union = clipping.union(first, ...others).map(meters);
  } catch {
    // A degenerate outline in a draft must not discard the valid edge joins.
    return [];
  }
  return union
    .flatMap((p) => p.slice(1))
    .flatMap((hole) => {
      const box = bounds(hole);
      // Measure the hole itself. The same square turned 45 degrees has a
      // larger axis-aligned bounding box, but its diameter hasn't changed.
      const diameter = MAX_GAP * Math.SQRT2 + MICRON;
      if (
        Math.max(box.maxX - box.minX, box.maxZ - box.minZ) > diameter ||
        hole.some(([x, z]) => hole.some(([u, v]) => Math.hypot(u - x, v - z) > diameter))
      )
        return [];
      const touching = patches.filter(
        (p) =>
          near(box, p) &&
          hole.some(
            (v) =>
              floorZonePointWithinRoom(v, p.polygon[0]) ||
              p.polygon[0].some((c) => Math.hypot(c[0] - v[0], c[1] - v[1]) < 4 * MICRON),
          ),
      );
      return touching.length >= 2
        ? [{ ring: hole, owner: touching[0].owner, target: touching[0].target }]
        : [];
    });
}

function joinGroup(
  result: Joins,
  coordinates: FloorCoordinates,
  zones: readonly FloorFinishZoneSpec[],
  fixed: readonly Polygon[] = [],
  room?: Polygon,
) {
  if (!zones.length || zones.length + fixed.length < 2) return;
  const boundary = room && [worldRing(room, coordinates)];
  const surfaces = [
    ...zones
      .filter((zone) => isFloorZoneOutline(zone.polygon))
      .map((zone) => outline(zone.polygon, coordinates, zone)),
    ...fixed.filter(isFloorZoneOutline).map((p) => outline(p, coordinates)),
  ];
  const eligible = ({ zone }: Surface) =>
    !zone || (!zone.elevation && zone.finish.kind !== "grass");
  const filled: Patch[] = [],
    probes: Patch[] = [];
  function add(owner: Surface, target: Surface, strip: Point[], probe?: Point[]) {
    // Keep every authored border. A base coat painted under both whole
    // surfaces, such as a lawn covering the entire parcel, isn't a border.
    const box = bounds(strip);
    const overlaps = touchesInterior(strip);
    const earlier = surfaces.indexOf(owner);
    const clips = surfaces.filter((s, i) => {
      if (!near(s, box) || !overlaps(s.polygon[0])) return false;
      if (i >= earlier || s.zone?.elevation) return true;
      const underneath = (area: Surface) =>
        area.polygon[0].every((p) => floorZonePointWithinRoom(p, s.polygon[0]));
      return !underneath(owner) || !underneath(target);
    });
    let pieces;
    try {
      const subject = ticks([strip]);
      pieces = clipping
        .difference(
          boundary ? clipping.intersection(subject, ticks(boundary)) : subject,
          ...clips.map((s) => ticks(s.polygon)),
          ...filled
            .filter((s) => near(s, box) && overlaps(s.polygon[0]))
            .map((s) => ticks(s.polygon)),
        )
        .map(meters);
    } catch {
      // If clipping fails on almost coincident edges, leave this gap as drawn.
      return;
    }
    if (probe && pieces.length) probes.push({ ...box, polygon: [probe], owner, target });
    for (const polygon of pieces) filled.push({ ...box, polygon, owner, target });
  }
  for (const [index, owner] of surfaces.entries()) {
    if (!owner.zone || !eligible(owner)) continue;
    for (let i = index + 1; i < surfaces.length; i++) {
      const target = surfaces[i];
      if (!eligible(target) || !near(owner, target)) continue;
      for (const a of owner.edges)
        for (const b of target.edges) {
          const strip = seam(a, b);
          if (strip) add(owner, target, strip.face, strip.probe);
        }
    }
  }
  for (const { owner, target, ring } of junctions(probes)) add(owner, target, ring);
  for (const { polygon, owner } of filled) {
    if (!owner.zone) continue;
    const patches = result.get(owner.zone) ?? [];
    for (const face of faces(polygon)) {
      const patch = face.map(([x, z]) => worldPointToPlan({ x, z }, coordinates));
      if (isFloorZoneOutline(patch)) patches.push(patch);
    }
    if (patches.length) result.set(owner.zone, patches);
  }
}

// Keep the plan, collisions, edge identities and elevations untouched. The
// finish meshes and the turf classifier share exactly the same extra faces.
const cache = new WeakMap<FloorSpec, Joins>();
export function finishJoins(
  floor: FloorSpec,
): ReadonlyMap<FloorFinishZoneSpec, readonly Polygon[]> {
  const cached = cache.get(floor);
  if (cached) return cached;
  const result: Joins = new Map();
  const platforms = floor.outdoorPlatforms ?? [];
  const open = platforms.filter(
    (p) =>
      p.defaultEdge.kind === "open" &&
      p.edges.every((e) => !e.configuration || e.configuration.kind === "open"),
  );
  const slabs = floorSlabPolygons(floor);
  joinGroup(
    result,
    floor.coordinates,
    [...(floor.groundZones ?? []), ...open],
    [
      ...slabs,
      ...platforms
        .filter((p) => !open.includes(p) && !p.elevation && p.finish.kind !== "grass")
        .map((p) => p.polygon),
    ],
  );
  for (const room of floor.rooms) {
    if (room.floorZones) joinGroup(result, floor.coordinates, room.floorZones, [], room.polygon);
  }
  cache.set(floor, result);
  return result;
}
