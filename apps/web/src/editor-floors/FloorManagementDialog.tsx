import { LengthInput } from "../editor-chrome/LengthInput";
import { useCabaneDom } from "@cabane/engine";
import { useEffect, useId, useRef, useState } from "react";
import { EditorButton } from "../editor-chrome/EditorButton";
import { EditorIcon } from "../editor-chrome/EditorIcon";
import "./floor-management-dialog.css";

function FloorChoice({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <label className="floor-management-dialog__choice">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span id={labelId} className="floor-management-dialog__choice-label">
          {label}
        </span>
        <span id={descriptionId} className="floor-management-dialog__choice-description">
          {description}
        </span>
      </span>
    </label>
  );
}

export function FloorManagementDialog({
  action,
  name,
  itemCount,
  stairCount,
  height,
  insertionDisabledReason,
  onAdd,
  onSave,
  onCancel,
  onRemove,
  removeDisabledReason,
}: {
  action: "rename" | "remove" | "add-above" | "add-below";
  name: string;
  itemCount: number;
  stairCount: number;
  height: number;
  insertionDisabledReason: string | undefined;
  onAdd: (
    type: "add-floor-above" | "add-floor-below" | "insert-ground-floor",
    duplicate: boolean,
  ) => void;
  onSave: (name: string, height: number) => void;
  onCancel: () => void;
  onRemove?: (() => void) | undefined;
  removeDisabledReason?: string | undefined;
}) {
  const dom = useCabaneDom();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const heightHintId = useId();
  const removeHintId = useId();
  const [value, setValue] = useState(name);
  const [floorHeight, setFloorHeight] = useState(String(height));
  const adding = action === "add-above" || action === "add-below";
  const [makeGround, setMakeGround] = useState(false);
  const insertGround = action === "add-below" && makeGround && !insertionDisabledReason;
  const [duplicate, setDuplicate] = useState(false);
  const invalid =
    action === "rename" &&
    (!value.trim() || !Number.isFinite(Number(floorHeight)) || Number(floorHeight) <= 0);
  useEffect(() => {
    const previous = dom.root.activeElement as HTMLElement | null;
    dialog.current?.showModal?.();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, [dom]);
  return (
    <dialog
      ref={dialog}
      className="floor-management-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (adding) {
            onAdd(
              insertGround
                ? "insert-ground-floor"
                : action === "add-below"
                  ? "add-floor-below"
                  : "add-floor-above",
              duplicate,
            );
          } else if (!invalid) onSave(value.trim(), Number(floorHeight));
        }}
      >
        <header>
          <h2 id={titleId}>
            {adding
              ? `Add floor ${action === "add-below" ? "below" : "above"}`
              : action === "remove"
                ? `Remove ${name}?`
                : "Floor settings"}
          </h2>
          <EditorButton aria-label="Close floor settings" onClick={onCancel}>
            <EditorIcon name="close" />
          </EditorButton>
        </header>
        {adding ? (
          <div className="floor-management-dialog__fields">
            {action === "add-above" && <p>The new floor will be added above the top floor.</p>}
            <FloorChoice
              label={`Duplicate this floor (${name})`}
              description="Copy the rooms, walls and finishes. Furniture, devices and stairs stay where they are."
              checked={duplicate}
              onChange={setDuplicate}
            />
            {action === "add-below" && (
              <FloorChoice
                label="Make this the ground floor"
                description={
                  insertionDisabledReason ??
                  "Your current ground floor and the floors above it move up one level with everything on them. Existing basements stay in place."
                }
                checked={insertGround}
                disabled={Boolean(insertionDisabledReason)}
                onChange={setMakeGround}
              />
            )}
          </div>
        ) : action === "remove" ? (
          <p>
            This removes this floor, its {itemCount} items and {stairCount} connecting stairs. You
            can undo this change.
          </p>
        ) : (
          <div className="floor-management-dialog__fields">
            <label>
              Floor name
              <input
                autoFocus
                required
                value={value}
                onChange={(event) => setValue(event.target.value)}
              />
            </label>
            <label>
              Floor-to-floor height
              <LengthInput
                label="Floor-to-floor height"
                min={0.1}
                value={Number(floorHeight)}
                onCommit={(value) => setFloorHeight(String(value))}
              />
            </label>
            <p id={heightHintId} className="floor-management-dialog__hint">
              Distance from this floor to the floor above.
            </p>
          </div>
        )}
        <footer>
          {action === "rename" && (
            <EditorButton
              className="floor-management-dialog__delete"
              disabled={!onRemove}
              aria-describedby={removeDisabledReason ? removeHintId : undefined}
              onClick={onRemove}
            >
              Delete floor
            </EditorButton>
          )}
          <EditorButton onClick={onCancel}>Cancel</EditorButton>
          <EditorButton
            type="submit"
            variant="primary"
            disabled={invalid}
            className={action === "remove" ? "floor-management-dialog__remove" : undefined}
          >
            {insertGround
              ? "Add ground floor"
              : action === "add-below"
                ? "Add basement"
                : action === "add-above"
                  ? "Add floor"
                  : action === "remove"
                    ? "Remove floor"
                    : "Save floor"}
          </EditorButton>
        </footer>
        {action === "rename" && removeDisabledReason && (
          <p id={removeHintId} className="floor-management-dialog__delete-hint">
            {removeDisabledReason}
          </p>
        )}
      </form>
    </dialog>
  );
}
