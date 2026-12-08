import {
  createBrowserUuid,
  groundFloorInsertionDisabledReason,
  stairFloorIds,
} from "@cabane/engine";
import { FloorManagementDialog } from "../editor-floors";
import type { useHomeEditorController } from "./useHomeEditorController";

export function EditorFloorDialog({
  controller,
  removeDisabledReason,
}: {
  controller: ReturnType<typeof useHomeEditorController>;
  removeDisabledReason: string | undefined;
}) {
  const { floorDialog, setFloorDialog, snapshot, activeFloorId, executeProjectAction } = controller;
  if (!floorDialog) return null;
  const { project } = snapshot;
  const activeFloor = project.floors.find((floor) => floor.id === activeFloorId)!;
  return (
    <FloorManagementDialog
      action={floorDialog}
      name={activeFloor.name}
      height={activeFloor.floorToFloorHeightMeters}
      insertionDisabledReason={groundFloorInsertionDisabledReason(project)}
      itemCount={project.sceneItems.filter((item) => item.floorId === activeFloorId).length}
      stairCount={
        project.stairs.filter((stair) => stairFloorIds(stair).includes(activeFloorId)).length
      }
      onRemove={!removeDisabledReason ? () => setFloorDialog("remove") : undefined}
      removeDisabledReason={removeDisabledReason}
      onCancel={() => setFloorDialog(null)}
      onAdd={(type, duplicate) => {
        executeProjectAction({
          type,
          id: `floor-${createBrowserUuid()}`,
          ...(duplicate ? { sourceFloorId: activeFloorId } : {}),
        });
        setFloorDialog(null);
      }}
      onSave={(name, height) => {
        executeProjectAction(
          floorDialog === "remove"
            ? { type: "remove-floor", floorId: activeFloorId }
            : { type: "rename-floor", floorId: activeFloorId, name, heightMeters: height },
        );
        setFloorDialog(null);
      }}
    />
  );
}
