import {
  normalizeHomeAssistantUrl,
  type WorkspaceEntry,
  type WorkspaceRepository,
} from "@cabane/engine";
import { ownerProjectRegistries } from "../project-runtime";
import { parseWorkspaceImport } from "./workspace-transfer";

/** Validate a private backup before one exact-ID IndexedDB transaction. */
export function restoreRemoteWorkspace(
  repository: WorkspaceRepository,
  document: string,
  expectedLocalRevision?: number,
  expectedHomeId?: string,
  expectedOrigin?: string,
  confirmAddressChange?: (saved: string, current: string, moveMappings: boolean) => boolean,
): Promise<WorkspaceEntry> {
  let envelope: unknown;
  try {
    envelope = JSON.parse(document);
  } catch {
    throw new Error("The HA workspace copy is not valid JSON.");
  }
  if (
    !envelope ||
    typeof envelope !== "object" ||
    !("format" in envelope) ||
    envelope.format !== "cabane-workspace"
  ) {
    throw new Error("The HA workspace copy is not a private Cabane backup.");
  }
  const imported = parseWorkspaceImport(document, ownerProjectRegistries);
  if (expectedHomeId && imported.record.homeId !== expectedHomeId) {
    throw new Error("The HA workspace copy belongs to a different workspace.");
  }
  const saved = imported.homeAssistantUrl;
  const current = normalizeHomeAssistantUrl(expectedOrigin);
  if (expectedOrigin !== undefined && (!current || !saved)) {
    throw new Error("The Home Assistant address is missing or invalid.");
  }
  if (current && saved && current !== saved) {
    if (!expectedHomeId || !confirmAddressChange) {
      throw new Error(
        "The saved copy uses a different Home Assistant address. Review the copy to confirm the address change.",
      );
    }
    const bindings = imported.record.bindings;
    const moveMappings = Boolean(bindings[saved] && !bindings[current]);
    if (!confirmAddressChange(saved, current, moveMappings)) {
      throw new Error("Address change cancelled. No workspace was replaced.");
    }
    // Only the active profile follows a confirmed move. Never overwrite an
    // existing destination profile or combine mappings from different servers.
    if (moveMappings) {
      const { [saved]: profile, ...others } = bindings;
      imported.record = { ...imported.record, bindings: { ...others, [current]: profile } };
    }
  }
  const metadata = {
    id: imported.record.homeId,
    name: imported.name,
    homeAssistantUrl: current ?? saved,
    hasPublished: imported.hasPublished,
    createdAt: Date.now(),
  };
  return repository.restoreExact(imported.record, metadata, expectedLocalRevision);
}
