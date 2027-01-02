import type { EditorWall, FloorEditorDraft, FloorSpec, PlanPoint, Polygon } from "@cabane/engine";
import { floorAreaDrawingOwners } from "./useFloorZoneDrawing";

type Surface = { id: string; polygon: Polygon };

function edges(surfaces: readonly Surface[], excludeId?: string): EditorWall[] {
  return surfaces.flatMap(({ id, polygon }) =>
    id === excludeId
      ? []
      : polygon.map((from, index) => ({
          id: `surface-${id}-${index}`,
          from,
          to: polygon[(index + 1) % polygon.length],
        })),
  );
}

export function outdoorSurfaceEdges(draft: FloorEditorDraft, excludeId?: string) {
  return edges([...(draft.groundZones ?? []), ...(draft.outdoorPlatforms ?? [])], excludeId);
}

export function floorDrawingEdges(
  draft: FloorEditorDraft,
  floor: FloorSpec | undefined,
  rooms: FloorSpec["rooms"],
  points: readonly PlanPoint[],
) {
  const owners = floorAreaDrawingOwners(
    points,
    floor ?? { rooms, footprint: [], footprintRegions: rooms.map((room) => room.polygon) },
  );
  return [
    ...(owners.outdoor ? outdoorSurfaceEdges(draft) : []),
    ...owners.rooms.flatMap((room) => edges(room.floorZones ?? [])),
  ];
}

export function floorCornerEdges(draft: FloorEditorDraft, id: string) {
  if (draft.groundZones?.some((zone) => zone.id === id)) return outdoorSurfaceEdges(draft, id);
  const owner = draft.rooms.find((room) => room.floorZones?.some((zone) => zone.id === id));
  return edges(owner?.floorZones ?? [], id);
}
