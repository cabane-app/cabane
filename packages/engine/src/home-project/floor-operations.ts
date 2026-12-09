import { hasCustomTerrain, isTerrainSettings } from "../terrain/terrain-settings";
import { roomsForFloor } from "../outdoor-platforms/platform-rooms";
import { stairFloorIds } from "../stairs/stair-connection";
import type { EditorWorkspaceSnapshot } from "../home-editor/workspace-history";
import { copyFloorContents, type FloorCopyOptions } from "./floor-duplication";
import type { DraftLayoutFloorSpec, HomeProject } from "./types";
import { removeWorkspaceSlotReferences } from "./workspace-bindings";
import { itemBindingSlotIds } from "./item-binding-identities";
import { retainRoomDashboards } from "../room-dashboards/room-dashboard";

const emptyFloor = (
  project: HomeProject,
  id: string,
  name: string,
  neighbor: DraftLayoutFloorSpec | undefined,
): DraftLayoutFloorSpec => {
  if (!id.trim() || project.floors.some((floor) => floor.id === id))
    throw new Error("Choose a unique floor ID.");
  if (!neighbor) throw new Error("A building requires a ground floor.");
  return {
    id,
    name,
    coordinates: project.coordinates,
    floorToFloorHeightMeters: neighbor.floorToFloorHeightMeters,
    defaultWallHeightMeters: neighbor.defaultWallHeightMeters,
    defaultCeilingHeightMeters: neighbor.defaultCeilingHeightMeters,
    footprint: [],
    rooms: [],
    walls: [],
    wallJunctions: [],
    openings: [],
    ceilings: [],
  };
};

export const groundFloorInsertionDisabledReason = (project: HomeProject): string | undefined => {
  const groundIndex = project.floors.findIndex((floor) => !floor.belowGround);
  if (groundIndex < 1) return undefined;
  const basement = project.floors[groundIndex - 1];
  const ground = project.floors[groundIndex];
  if (
    project.stairs.some(
      (stair) =>
        !stair.terrain && stair.lowerFloorId === basement.id && stair.upperFloorId === ground.id,
    )
  )
    return "A staircase connects the basement to the current ground floor. Remove that connection before inserting a new ground floor.";
  return undefined;
};

const ordinalNames = [
  "Ground",
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
  "Ninth",
  "Tenth",
];
const ordinalNumber = (level: number) => {
  const teen = level % 100;
  const suffix = teen >= 11 && teen <= 13 ? "th" : (["th", "st", "nd", "rd"][level % 10] ?? "th");
  return `${level}${suffix}`;
};

// Names are editable. Advance a positional label only when it matches the floor's old level.
const raisedFloor = (floor: DraftLayoutFloorSpec, level: number): DraftLayoutFloorSpec => {
  if (
    floor.name === `Floor ${level}` ||
    (level === 0 && ["Ground", "Ground floor", "Ground Floor"].includes(floor.name))
  )
    return { ...floor, name: `Floor ${level + 1}` };
  const positional = floor.name.match(/^(\S+)( floor| Floor)?$/);
  if (!positional) return floor;
  const [, ordinal, suffix = ""] = positional;
  if (ordinal === ordinalNumber(level))
    return { ...floor, name: ordinalNumber(level + 1) + suffix };
  if (ordinal === ordinalNames[level])
    return { ...floor, name: (ordinalNames[level + 1] ?? ordinalNumber(level + 1)) + suffix };
  return floor;
};

const insertFloor = (
  snapshot: EditorWorkspaceSnapshot,
  id: string,
  position: "top" | "basement" | "ground",
  copy?: FloorCopyOptions,
): EditorWorkspaceSnapshot => {
  const { project } = snapshot;
  const floors = project.floors;
  const groundIndex = floors.findIndex((floor) => !floor.belowGround);
  let index: number;
  let floor: DraftLayoutFloorSpec;
  if (position === "ground") {
    const reason = groundFloorInsertionDisabledReason(project);
    if (reason) throw new Error(reason);
    index = groundIndex;
    floor = emptyFloor(project, id, "Ground floor", floors[index]);
  } else if (position === "basement") {
    index = 0;
    floor = {
      ...emptyFloor(project, id, `Floor −${groundIndex + 1}`, floors[0]),
      belowGround: true,
    };
  } else {
    index = floors.length;
    floor = emptyFloor(project, id, `Floor ${floors.length - groundIndex}`, floors.at(-1));
  }
  const above = floors.slice(index);
  const next = {
    ...snapshot,
    project: {
      ...project,
      floors: [
        ...floors.slice(0, index),
        floor,
        ...(position === "ground" ? above.map(raisedFloor) : above),
      ],
    },
  };
  const inserted = copy ? copyFloorContents(next, floor, copy) : next;
  const terrain = project.home.terrain;
  if (position !== "ground" || !terrain || !hasCustomTerrain(terrain)) return inserted;

  const rise = inserted.project.floors[index].floorToFloorHeightMeters;
  const raised = {
    topLeftMeters: terrain.topLeftMeters + rise,
    topRightMeters: terrain.topRightMeters + rise,
    bottomLeftMeters: terrain.bottomLeftMeters + rise,
    bottomRightMeters: terrain.bottomRightMeters + rise,
  };
  if (!isTerrainSettings(raised))
    throw new Error("Raising the terrain would exceed the supported corner height of 100 m.");
  return {
    ...inserted,
    project: { ...inserted.project, home: { ...project.home, terrain: raised } },
  };
};

export const addTopFloor = (
  snapshot: EditorWorkspaceSnapshot,
  id: string,
  copy?: FloorCopyOptions,
) => insertFloor(snapshot, id, "top", copy);

export const addBottomFloor = (
  snapshot: EditorWorkspaceSnapshot,
  id: string,
  copy?: FloorCopyOptions,
) => insertFloor(snapshot, id, "basement", copy);

export const insertGroundFloor = (
  snapshot: EditorWorkspaceSnapshot,
  id: string,
  copy?: FloorCopyOptions,
) => insertFloor(snapshot, id, "ground", copy);

export const floorRemovalDisabledReason = (
  floors: readonly DraftLayoutFloorSpec[],
  floorId: string,
): string | undefined => {
  const floor = floors.find((floor) => floor.id === floorId);
  if (!floor) return "The floor no longer exists.";
  if (floor === floors.find((floor) => !floor.belowGround))
    return "The ground floor cannot be deleted.";
  if (floor.belowGround && floor !== floors[0])
    return "Only the lowest basement can be deleted. Delete the floors below first.";
  if (!floor.belowGround && floor !== floors.at(-1))
    return "Only the top floor can be deleted. Delete the floors above first.";
  return undefined;
};

const updateFloor = (
  snapshot: EditorWorkspaceSnapshot,
  floorId: string,
  update: (floor: DraftLayoutFloorSpec) => DraftLayoutFloorSpec,
): EditorWorkspaceSnapshot => {
  if (!snapshot.project.floors.some((floor) => floor.id === floorId))
    throw new Error("The floor no longer exists.");
  return {
    ...snapshot,
    project: {
      ...snapshot.project,
      floors: snapshot.project.floors.map((floor) =>
        floor.id === floorId ? update(floor) : floor,
      ),
    },
  };
};

export const renameFloor = (
  snapshot: EditorWorkspaceSnapshot,
  floorId: string,
  name: string,
): EditorWorkspaceSnapshot => {
  if (!name.trim()) throw new Error("Enter a floor name.");
  return updateFloor(snapshot, floorId, (floor) => ({ ...floor, name: name.trim() }));
};

export const setFloorHeight = (
  snapshot: EditorWorkspaceSnapshot,
  floorId: string,
  heightMeters: number,
): EditorWorkspaceSnapshot => {
  if (!Number.isFinite(heightMeters) || heightMeters <= 0)
    throw new Error("Floor height must be positive finite metres.");
  return updateFloor(snapshot, floorId, (floor) => ({
    ...floor,
    floorToFloorHeightMeters: heightMeters,
  }));
};

export const removeTopFloor = (snapshot: EditorWorkspaceSnapshot): EditorWorkspaceSnapshot => {
  return removeFloor(snapshot, snapshot.project.floors.at(-1)?.id ?? "");
};

export const removeFloor = (
  snapshot: EditorWorkspaceSnapshot,
  floorId: string,
): EditorWorkspaceSnapshot => {
  const { project } = snapshot;
  const reason = floorRemovalDisabledReason(project.floors, floorId);
  if (reason) throw new Error(reason);
  const removedFloor = project.floors.find((floor) => floor.id === floorId)!;
  const roomIds = new Set(roomsForFloor(removedFloor).map((room) => room.id));
  const openingIds = new Set(removedFloor.openings.map((opening) => opening.id));
  const slotIds = [
    ...project.sceneItems
      .filter((item) => item.floorId === removedFloor.id)
      .flatMap(itemBindingSlotIds),
    ...roomsForFloor(removedFloor).flatMap(
      (room) => project.roomProfiles[room.id]?.dashboardSlots.map((slot) => slot.id) ?? [],
    ),
    ...removedFloor.openings.flatMap((opening) =>
      [
        project.openingProfiles[opening.id]?.contactSlot?.id,
        project.openingProfiles[opening.id]?.coverSlot?.id,
      ].filter((id): id is string => Boolean(id)),
    ),
  ];
  const bindings = removeWorkspaceSlotReferences(snapshot.bindings, slotIds);
  return {
    project: {
      ...project,
      floors: project.floors.filter((floor) => floor.id !== floorId),
      home:
        project.home.walkStart?.floorId === removedFloor.id
          ? (({ walkStart, ...home }) => home)(project.home)
          : project.home,
      sceneItems: project.sceneItems.filter((item) => item.floorId !== removedFloor.id),
      stairs: project.stairs.filter((stair) => !stairFloorIds(stair).includes(removedFloor.id)),
      roomProfiles: Object.fromEntries(
        Object.entries(project.roomProfiles).filter(([id]) => !roomIds.has(id)),
      ),
      openingProfiles: Object.fromEntries(
        Object.entries(project.openingProfiles).filter(([id]) => !openingIds.has(id)),
      ),
    },
    bindings: Object.fromEntries(
      Object.entries(bindings).map(([origin, state]) => [
        origin,
        {
          ...state,
          draft: {
            ...state.draft,
            ...retainRoomDashboards(
              state.draft.roomDashboards,
              new Set(
                project.floors
                  .filter((floor) => floor.id !== removedFloor.id)
                  .flatMap((floor) => roomsForFloor(floor).map((room) => room.id)),
              ),
            ),
            roomAreaIds: Object.fromEntries(
              Object.entries(state.draft.roomAreaIds).filter(([id]) => !roomIds.has(id)),
            ),
          },
          manualRoomIds: state.manualRoomIds.filter((id) => !roomIds.has(id)),
        },
      ]),
    ),
  };
};
