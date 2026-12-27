import { useMemo } from "react";
import {
  useHomeAssistantRuntime,
  createModelAssetRepository,
  type WorkspaceRepository,
} from "@cabane/engine";
import { createAssetAwareHaWorkspaceClient } from "./ha-model-assets";
import { createWorkspaceSyncCoordinator } from "./workspace-sync-coordinator";
import {
  fingerprintWorkspace,
  readSyncCursor,
  writeSyncCursor,
  deleteSyncCursor,
} from "./workspace-sync-state";
import { exportWorkspaceBackup } from "./workspace-transfer";
import { restoreRemoteWorkspace } from "./workspace-remote-transfer";

function confirmAddressChange(saved: string, current: string, moveMappings: boolean) {
  const action = moveMappings
    ? "Open this home and move its device mappings to the current address?"
    : "Open this home using the current address and its own device mappings?";
  return window.confirm(
    `Is this the same Home Assistant?\n\nSaved address: ${saved}\nCurrent address: ${current}\n\n${action} Only continue if you recognize both addresses.`,
  );
}

export function useWorkspaceSyncCoordinator(
  repository: WorkspaceRepository,
  origin?: string | null,
) {
  const runtime = useHomeAssistantRuntime();
  const client = useMemo(
    () =>
      createAssetAwareHaWorkspaceClient(
        runtime.sendStorageMessage,
        createModelAssetRepository(window.indexedDB),
      ),
    [runtime.sendStorageMessage],
  );
  const coordinator = useMemo(
    () =>
      createWorkspaceSyncCoordinator({
        repository,
        client,
        cursors: {
          read: (origin, homeId) => readSyncCursor(window.indexedDB, origin, homeId),
          write: (cursor) => writeSyncCursor(window.indexedDB, cursor),
          remove: (origin, homeId) => deleteSyncCursor(window.indexedDB, origin, homeId),
        },
        fingerprint: (entry) => fingerprintWorkspace(entry.metadata, entry.record!),
        serialize: (entry) => exportWorkspaceBackup(entry.metadata, entry.record!),
        restore: (document, revision, homeId, mode) => {
          if (!runtime.origin || (origin && origin !== runtime.origin)) {
            throw new Error("Reconnect to the selected Home Assistant before restoring this home.");
          }
          return restoreRemoteWorkspace(
            repository,
            document,
            revision,
            homeId,
            runtime.origin,
            mode === "interactive" ? confirmAddressChange : undefined,
          );
        },
      }),
    [client, repository, origin, runtime.origin],
  );
  return { runtime, client, coordinator };
}
