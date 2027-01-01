import { useOakVeneer } from "@cabane/engine";
import type { BufferGeometry } from "three";
import { CabinetPiece } from "./cabinet-joinery";
import { oakGrainTexture } from "./oak-grain-texture";
import type { apronJoinery } from "./oak-table-joinery";

/** Shared finish and lighting targets for a worktop on four joined oak legs. */
export function FourLegOakTable({
  worktop,
  frame,
  stone = false,
}: {
  worktop: BufferGeometry;
  frame: ReturnType<typeof apronJoinery>;
  stone?: boolean;
}) {
  const veneer = useOakVeneer() ?? oakGrainTexture;
  return (
    <>
      <CabinetPiece
        finish={stone ? "stone" : "oak"}
        name="oak-table-top"
        geometry={worktop}
        color={stone ? "#eceae5" : "#d9b987"}
        {...(stone ? {} : { map: veneer })}
        outline={stone ? "#aba89f" : "#a08861"}
      />
      <CabinetPiece
        finish="oak"
        name="oak-table-leg"
        geometry={frame.posts}
        color="#c8a675"
        map={veneer}
      />
      <CabinetPiece
        finish="oak"
        name="oak-table-aprons"
        geometry={frame.rails}
        color="#c6a372"
        map={veneer}
      />
      <CabinetPiece
        finish="oak"
        name="oak-table-joint-pegs"
        geometry={frame.pegs}
        color="#a88659"
      />
    </>
  );
}
