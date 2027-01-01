import {
  appendPassageHead,
  type PassageHead,
  type WallTriangle,
} from "./architecture-geometry/passage-head";
import { DEFAULT_WALL_COLORS } from "./wall-colors";
import { wallCapFinishRegions } from "./architecture-geometry/wall-cap-finishes";
import { appendFacadeSurrounds } from "./architecture-geometry/facade-surround";
import { wallStructuralHeight } from "./architecture-geometry/wall-structural-height";
import { wallGableCornerBands } from "./architecture-geometry/wall-gable-corners";
import { wallSolidBands } from "./architecture-geometry/wall-solid-bands";
import {
  wallFaceFinish,
  wallEdgeFinish,
  wallBaseProfiles,
} from "./architecture-geometry/wall-face-finish";
import { wallLevelContact } from "./architecture-geometry/wall-level-contact";
import { physicalFloor } from "./architecture-geometry/physical-floor";
import {
  DEFAULT_GABLE_FRAME_COLOR,
  extrudeWallPlaneShapes,
  wallGablesForFloor,
} from "./architecture-geometry/wall-gable-geometry";
import { type MultiPolygon } from "polygon-clipping";

import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";

import { GROUND_ELEVATION_METERS } from "./ground-elevation";

import { pointInsidePolygon, worldPointToPlan } from "./geometry";

import { differenceClippingGeometry } from "./architecture-geometry/architecture-clipping";
import { EPSILON, Horizontal } from "./architecture-geometry/architecture-geometry-contract";
import { uniqueSorted } from "./architecture-geometry/architecture-mesh-buckets";
import {
  normalize,
  pointInsideFloorFootprint,
  wallExteriorNormal,
  wallFrame,
  wallSurfaceU,
} from "./architecture-geometry/wall-coordinate-frame";
import {
  ArchitecturalWallGeometryGroup,
  createWallAssemblyPointTest,
} from "./architecture-geometry/wall-solid-footprints";
import { leanPositions } from "./architecture-geometry/wall-lean";
import type { FloorSpec, WallSpec, WallSurfaceFinish } from "./types";
import { wallSurfaceRepeatHeight } from "./wall-types";
import type { WallContacts } from "./architecture-geometry/wall-contact";

/** Generalized version of the original house-wide occupied-grid wall union. */
export function buildArchitecturalWallGeometries(
  requestedFloor: FloorSpec,
  interiorColor: string = DEFAULT_WALL_COLORS.interior,
  exteriorColor: string = DEFAULT_WALL_COLORS.exterior,
  baseElevationMeters = GROUND_ELEVATION_METERS,
  options: {
    below?: FloorSpec;
    above?: FloorSpec;
    passageHeads?: ReadonlyMap<string, PassageHead> | undefined;
    sectionEdges?: boolean;
    skirting?: boolean;
    exteriorTrim?: boolean;
    contact?: WallContacts | null;
  } = {},
): ArchitecturalWallGeometryGroup[] {
  const sourceFloor = physicalFloor(requestedFloor);
  // Continue exterior finish across the structural slab between ceiling and next level.
  // A gable wall's horizontal bands stop where its gable begins; the gable
  // follows the sloped ceiling above them and is drawn after the bands.
  const gables = wallGablesForFloor(sourceFloor);
  const floor =
    options.above || gables.size
      ? {
          ...sourceFloor,
          walls: sourceFloor.walls.map((wall) => ({
            ...wall,
            heightMeters:
              gables.get(wall.id)?.bandTop ??
              (options.above
                ? wallStructuralHeight(wall, sourceFloor)
                : (wall.heightMeters ?? sourceFloor.defaultWallHeightMeters)),
          })),
        }
      : sourceFloor;
  const wallData = new Map(
    floor.walls.map((wall) => [
      wall,
      {
        frame: wallFrame(wall, floor),
        exteriorNormal: wallExteriorNormal(wall, floor),
        contains: createWallAssemblyPointTest(wall, floor),
      },
    ]),
  );
  type Buffers = {
    outwardNormal: Horizontal | null;
    fadeNormals: Horizontal[];
    positions: number[];
    colors: number[];
    indices: number[];
    uvs: number[];
    contactUvs: number[];
    finish?: WallSurfaceFinish;
  };
  const bands = wallSolidBands(floor, wallGableCornerBands(floor, gables));
  // Image payloads can be large. Intern each finish once, outside the band/triangle loops.
  const finishIds = new Map<WallSurfaceFinish, number>();
  const finishDefinitions = new Map<string, number>();
  for (const wall of floor.walls)
    for (const finish of Object.values(wall.faceFinishes ?? {})) {
      if (!finish) continue;
      const definition = JSON.stringify(finish);
      if (!finishDefinitions.has(definition))
        finishDefinitions.set(definition, finishDefinitions.size);
      finishIds.set(finish, finishDefinitions.get(definition)!);
    }

  const buffersByDirection = new Map<string, Buffers>();
  const buffersFor = (
    outwardNormal: Horizontal | null,
    key = outwardNormal
      ? `${outwardNormal[0].toFixed(4)}:${outwardNormal[1].toFixed(4)}`
      : "interior",
    fadeNormals: readonly Horizontal[] = outwardNormal ? [outwardNormal] : [],
  ) => {
    let buffers = buffersByDirection.get(key);
    if (!buffers) {
      buffers = {
        outwardNormal,
        fadeNormals: [],
        positions: [],
        colors: [],
        indices: [],
        uvs: [],
        contactUvs: [],
      };
      buffersByDirection.set(key, buffers);
    }
    for (const normal of fadeNormals) {
      if (
        buffers.fadeNormals.some(
          (candidate) =>
            Math.abs(candidate[0] - normal[0]) < EPSILON &&
            Math.abs(candidate[1] - normal[1]) < EPSILON,
        )
      )
        continue;
      buffers.fadeNormals.push(normal);
    }
    return buffers;
  };
  const buffersForFace = (normal: Horizontal | null, finish?: WallSurfaceFinish) => {
    if (!finish) return buffersFor(normal);
    const buffers = buffersFor(
      normal,
      `${normal?.join(":") ?? "interior"}:${finishIds.get(finish)}`,
    );
    buffers.finish = finish;
    return buffers;
  };
  const insideColor = new Color(interiorColor);
  const outsideColor = new Color(exteriorColor);
  const customColors = new Map<string, Color>();
  const customColor = (value: string) => {
    let color = customColors.get(value);
    if (!color) {
      color = new Color(value);
      customColors.set(value, color);
    }
    return color;
  };
  const addTriangle = (
    buffers: Buffers,
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    color: Color,
    frame?: ReturnType<typeof wallFrame>,
    side: "left" | "right" = "left",
    wallId?: string,
  ) => {
    const offset = buffers.positions.length / 3;
    // Extend only floor-level vertices to terrain; preserve opening heads,
    // sills and wall tops, and keep doorway cutouts open down to the ground.
    for (const point of [a, b, c]) {
      const y = point[1] === 0 ? baseElevationMeters : point[1];
      buffers.positions.push(point[0], y, point[2]);
      if (options.contact)
        buffers.contactUvs.push(...options.contact.uv(wallId, side, point[0], y, point[2]));
      buffers.uvs.push(
        frame ? wallSurfaceU([point[0], point[2]], frame, buffers.finish, side) : 0,
        y / wallSurfaceRepeatHeight(buffers.finish),
      );
    }
    for (let vertex = 0; vertex < 3; vertex += 1) buffers.colors.push(color.r, color.g, color.b);
    buffers.indices.push(offset, offset + 1, offset + 2);
  };
  const fadeNormalAt = (point: Horizontal, activeWalls: readonly WallSpec[]) => {
    const normals = activeWalls
      .filter((wall) => wallData.get(wall)!.contains(point))
      .map((wall) => wallData.get(wall)!.exteriorNormal)
      .filter((normal): normal is Horizontal => normal !== null);
    return normals.length
      ? normalize(
          normals.reduce<Horizontal>(
            (sum, normal) => [sum[0] + normal[0], sum[1] + normal[1]],
            [0, 0],
          ),
        )
      : null;
  };
  const addHorizontalSurface = (
    surface: MultiPolygon,
    elevation: number,
    upward: boolean,
    activeWalls: readonly WallSpec[],
  ) => {
    wallCapFinishRegions(surface, activeWalls, floor, interiorColor).forEach(
      ({ surface: region, color }) => {
        region.forEach((polygon) => {
          const contour = polygon[0].slice(0, -1).map(([x, z]) => new Vector2(x, z));
          const holes = polygon
            .slice(1)
            .map((ring) => ring.slice(0, -1).map(([x, z]) => new Vector2(x, z)));
          const vertices = [...contour, ...holes.flat()];
          ShapeUtils.triangulateShape(contour, holes).forEach(([first, second, third]) => {
            const points = [vertices[first], vertices[second], vertices[third]];
            const center: Horizontal = [
              (points[0].x + points[1].x + points[2].x) / 3,
              (points[0].y + points[1].y + points[2].y) / 3,
            ];
            // A cap belongs to the same camera-fade group as the wall directly
            // beneath it. This keeps its opacity synchronized with the wall face
            // instead of fading every cap whenever any exterior wall faces camera.
            const buffers = buffersFor(fadeNormalAt(center, activeWalls));
            const [a, b, c] = points.map((point) => [point.x, elevation, point.y] as const);
            if (upward) addTriangle(buffers, a, c, b, customColor(color));
            else addTriangle(buffers, a, b, c, customColor(color));
          });
        });
      },
    );
  };

  const wallFaceSurface = (
    center: Horizontal,
    edge: Horizontal,
    visibleNormal: Horizontal,
    activeWalls: readonly WallSpec[],
    outside: boolean,
    fallback: Color,
  ) => {
    const edgeDirection = normalize(edge);
    let owner: { wall: WallSpec; alignment: number } | null = null;
    for (const wall of activeWalls) {
      if (!wallData.get(wall)!.contains(center)) continue;
      const frame = wallData.get(wall)!.frame;
      const alignment = Math.abs(
        edgeDirection[0] * frame.direction[0] + edgeDirection[1] * frame.direction[1],
      );
      if (owner && alignment <= owner.alignment) continue;
      owner = { wall, alignment };
    }
    if (!owner) return { color: fallback };
    if (owner.alignment < 0.999)
      return { color: customColor(wallEdgeFinish(owner.wall, interiorColor)) };
    const normal = wallData.get(owner.wall)!.frame.normal;
    const side: "left" | "right" =
      visibleNormal[0] * normal[0] + visibleNormal[1] * normal[1] >= 0 ? "left" : "right";
    const finish = owner.wall.faceFinishes?.[side];
    return {
      color: finish
        ? customColor("white")
        : customColor(
            wallFaceFinish(owner.wall, side, outside, outside ? exteriorColor : interiorColor),
          ),
      finish,
      side,
      wall: owner.wall,
      frame: wallData.get(owner.wall)!.frame,
    };
  };

  const sampleBesideFace = (x: number, z: number, nx: number, nz: number) =>
    worldPointToPlan({ x: x + nx * 0.08, z: z + nz * 0.08 }, floor.coordinates);

  const belowContact = wallLevelContact(options.below, "top");
  const aboveContact = wallLevelContact(options.above, "bottom");
  const trimTone = new Color();
  const skirtingRooms = options.skirting
    ? floor.rooms.filter(
        (room) => !room.isSolid && !room.floorZones?.some((zone) => zone.elevation),
      )
    : [];
  bands.forEach((band, bandIndex) => {
    const previous = bands[bandIndex - 1]?.footprint ?? [];
    const next = bands[bandIndex + 1]?.footprint ?? [];
    let bottomSurface = previous[0]
      ? differenceClippingGeometry(band.footprint, previous)
      : band.footprint;
    let topSurface = next[0] ? differenceClippingGeometry(band.footprint, next) : band.footprint;
    if (band.bottom === 0 && belowContact.length)
      bottomSurface = differenceClippingGeometry(bottomSurface, belowContact);
    if (Math.abs(band.top - floor.floorToFloorHeightMeters) < EPSILON && aboveContact.length)
      topSurface = differenceClippingGeometry(topSurface, aboveContact);
    addHorizontalSurface(bottomSurface, band.bottom, false, band.activeWalls);
    addHorizontalSurface(topSurface, band.top, true, band.activeWalls);
    band.footprint.forEach((polygon) =>
      polygon.forEach((ring) => {
        for (let index = 0; index < ring.length - 1; index += 1) {
          const start = ring[index];
          const end = ring[index + 1];
          const delta: Horizontal = [end[0] - start[0], end[1] - start[1]];
          const lengthSquared = delta[0] ** 2 + delta[1] ** 2;
          // Union removes collinear wall boundaries, especially above openings.
          // Restore them before selecting a face owner and its finish.
          const splits = uniqueSorted([
            0,
            1,
            ...band.activeWalls.flatMap((wall) => {
              const frame = wallData.get(wall)!.frame;
              const direction = normalize(delta);
              if (
                Math.abs(direction[0] * frame.direction[0] + direction[1] * frame.direction[1]) <
                0.999
              )
                return [];
              return [frame.from, frame.to]
                .map(
                  (point) =>
                    ((point[0] - start[0]) * delta[0] + (point[1] - start[1]) * delta[1]) /
                    lengthSquared,
                )
                .filter((progress) => progress > EPSILON && progress < 1 - EPSILON);
            }),
          ]);
          for (let part = 0; part < splits.length - 1; part += 1) {
            const a: Horizontal = [
              start[0] + delta[0] * splits[part],
              start[1] + delta[1] * splits[part],
            ];
            const b: Horizontal = [
              start[0] + delta[0] * splits[part + 1],
              start[1] + delta[1] * splits[part + 1],
            ];
            const edge = [b[0] - a[0], b[1] - a[1]] as Horizontal;
            // polygon-clipping orients every ring with solid material on its left:
            // exterior contours are counter-clockwise and holes are clockwise.
            // Consequently the visible face is always on the ring's right. Flipping
            // hole-ring faces hid the upper interior wall band whenever door cuts
            // closed into a hole above their lintels, exposing the green ground.
            const candidate = normalize([edge[1], -edge[0]]);
            const center: Horizontal = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            const planSample = sampleBesideFace(center[0], center[1], candidate[0], candidate[1]);
            const outside = !pointInsideFloorFootprint(planSample, floor);
            const face = wallFaceSurface(
              center,
              edge,
              candidate,
              band.activeWalls,
              outside,
              outside ? outsideColor : insideColor,
            );
            const fadeNormal = fadeNormalAt(center, band.activeWalls);
            const faceStrip = (
              bottom: number,
              top: number,
              color: Color,
              finish?: WallSurfaceFinish,
              wallId?: string,
            ) => {
              if (top - bottom <= EPSILON) return;
              const buffers = buffersForFace(fadeNormal, finish);
              const aBottom = [a[0], bottom, a[1]] as const;
              const bBottom = [b[0], bottom, b[1]] as const;
              const aTop = [a[0], top, a[1]] as const;
              const bTop = [b[0], top, b[1]] as const;
              addTriangle(buffers, aBottom, bTop, bBottom, color, face.frame, face.side, wallId);
              addTriangle(buffers, aBottom, aTop, bTop, color, face.frame, face.side, wallId);
            };
            const wall = face.wall;
            const height = wall?.heightMeters ?? floor.defaultWallHeightMeters;
            let bottom = band.bottom;
            // Split painted faces at the floor. Keep the actual jambs and opening cuts intact.
            if (wall && !face.finish && band.top > 0 && bottom < 0.17) {
              const showBase = outside
                ? options.exteriorTrim &&
                  wall.classification === "exterior" &&
                  baseElevationMeters < 0 &&
                  height >= 0.7
                : height >= 0.4 &&
                  skirtingRooms.some((room) => pointInsidePolygon(planSample, room.polygon));
              if (showBase) {
                const profile = outside ? wallBaseProfiles.plinth : wallBaseProfiles.skirting;
                for (const [top, tone] of profile) {
                  if (bottom >= top) continue;
                  const tint = trimTone.copy(face.color).multiplyScalar(tone);
                  faceStrip(bottom, Math.min(top, band.top), tint);
                  bottom = top;
                  if (bottom >= band.top) break;
                }
              }
            }
            const lip = wall ? Math.min(0.045, wall.thicknessMeters * 0.28, height * 0.1) : 0;
            const base = height - lip;
            if (!options.sectionEdges || !wall || gables.has(wall.id) || band.top <= base) {
              faceStrip(bottom, band.top, face.color, face.finish, wall?.id);
              continue;
            }
            const edgeColor = customColor(wallEdgeFinish(wall, interiorColor));
            const grooveTop = base + lip * 0.15;
            faceStrip(bottom, Math.min(base, band.top), face.color, face.finish, wall.id);
            faceStrip(
              Math.max(base, bottom),
              Math.min(grooveTop, band.top),
              trimTone.copy(edgeColor).multiplyScalar(0.66),
            );
            faceStrip(Math.max(grooveTop, bottom), band.top, edgeColor);
          }
        }
      }),
    );
  });

  const headsByWall = new Map<string, PassageHead[]>();
  for (const head of options.passageHeads?.values() ?? []) {
    const heads = headsByWall.get(head.opening.wallId);
    if (heads) heads.push(head);
    else headsByWall.set(head.opening.wallId, [head]);
  }
  for (const wall of floor.walls) {
    const shapes = gables.get(wall.id);
    const heads = headsByWall.get(wall.id);
    const exteriorNormal = wallData.get(wall)!.exteriorNormal;
    if (options.exteriorTrim && exteriorNormal) {
      appendFacadeSurrounds(floor, wall, exteriorNormal, exteriorColor, (a, b, c, color) =>
        addTriangle(buffersFor(exteriorNormal), a, b, c, color),
      );
    }
    if (!shapes && !heads) continue;
    const buffers = buffersFor(exteriorNormal);
    const frame = wallData.get(wall)!.frame;
    const emitWallFace: WallTriangle = (a, b, c, face) => {
      if (face === "edge") {
        addTriangle(buffers, a, b, c, customColor(wallEdgeFinish(wall, interiorColor)));
        return;
      }
      const finish = wall.faceFinishes?.[face];
      const sign = face === "left" ? 1 : -1;
      const sample = sampleBesideFace(
        (a[0] + b[0] + c[0]) / 3,
        (a[2] + b[2] + c[2]) / 3,
        sign * frame.normal[0],
        sign * frame.normal[1],
      );
      const isOutside = !pointInsideFloorFootprint(sample, floor);
      const color = finish
        ? "white"
        : wallFaceFinish(wall, face, isOutside, isOutside ? exteriorColor : interiorColor);
      const surface = buffersForFace(exteriorNormal, finish);
      addTriangle(surface, a, b, c, customColor(color), frame, face, wall.id);
    };
    for (const head of heads ?? [])
      appendPassageHead(
        head,
        wall,
        floor,
        emitWallFace,
        shapes?.solid,
        aboveContact,
        (surface, height) => addHorizontalSurface(surface, height, true, [wall]),
      );
    if (!shapes) continue;
    extrudeWallPlaneShapes(shapes.solid, wall, floor, wall.thicknessMeters, emitWallFace);
    if (wall.gable?.fill !== "glass") continue;
    const frameColor = customColor(wall.gable.frameColor ?? DEFAULT_GABLE_FRAME_COLOR);
    extrudeWallPlaneShapes(
      shapes.frame,
      wall,
      floor,
      Math.min(wall.thicknessMeters, 0.12),
      (a, b, c) => addTriangle(buffers, a, b, c, frameColor),
    );
  }

  return [...buffersByDirection.values()].map((buffers) => {
    leanPositions(buffers.positions, sourceFloor);
    const geometry = new BufferGeometry();
    geometry.userData.preservePlanarFaces = true;
    geometry.setAttribute("position", new Float32BufferAttribute(buffers.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(buffers.colors, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(buffers.uvs, 2));
    if (options.contact)
      geometry.setAttribute("uv1", new Float32BufferAttribute(buffers.contactUvs, 2));
    geometry.setIndex(buffers.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const bounds = geometry.boundingBox;
    const center: Horizontal = bounds
      ? [(bounds.min.x + bounds.max.x) / 2, (bounds.min.z + bounds.max.z) / 2]
      : [0, 0];
    return {
      geometry,
      ...(buffers.finish ? { finish: buffers.finish } : {}),
      outwardNormal: buffers.outwardNormal,
      fadeNormals: buffers.fadeNormals,
      center,
    };
  });
}
export { buildWallGableGlass } from "./architecture-geometry/wall-gable-geometry";
export { JUNCTION_SEAM_OVERLAP_METERS } from "./architecture-geometry/architecture-geometry-contract";
export { buildContinuousWallGeometry } from "./architecture-geometry/continuous-wall-geometry";
export { roomInteriorAreaSquareMeters } from "./architecture-geometry/room-interior-area";
export {
  junctionArmHalfLength,
  wallExteriorNormal,
} from "./architecture-geometry/wall-coordinate-frame";
export {
  buildWallJunctionGeometries,
  junctionFadeNormal,
} from "./architecture-geometry/wall-junction-geometry";
export {
  junctionConnectorInterval,
  wallSolidFootprintPolygons,
} from "./architecture-geometry/wall-solid-footprints";
export type { ArchitecturalWallGeometryGroup } from "./architecture-geometry/wall-solid-footprints";
