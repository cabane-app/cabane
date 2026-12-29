import { finishTurnedProfile } from "../../construction";
import { LatheGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DiningOakMesh, timber } from "./dining-construction";

import { tableAprons } from "./table-aprons";

const top = finishTurnedProfile(
  new LatheGeometry(
    [
      [0, 0.728],
      [0.567, 0.728],
      [0.571, 0.728],
      [0.591, 0.733],
      [0.599, 0.744],
      [0.6, 0.752],
      [0.598, 0.757],
      [0.592, 0.761],
      [0.585, 0.761],
      [0, 0.761],
    ].map((p) => new Vector2(...p)),
    64,
  ),
);
const members = [-1, 1].flatMap((x) =>
  [-1, 1].map((z) =>
    timber([x * 0.382, 0, z * 0.332], [x * 0.322, 0.737, z * 0.272], 0.017, 0.032),
  ),
);
const frame = mergeGeometries(members);
members.forEach((g) => g.dispose());
export function CustomDiningTable() {
  return (
    <group name="thin-rounded-oak-dining-table">
      <DiningOakMesh name="tapered-table-legs" geometry={frame} color="#ab8057" />
      <DiningOakMesh name="arched-oak-aprons" geometry={tableAprons} color="#ab8057" />
      <DiningOakMesh name="soft-bevel-solid-oak-top" geometry={top} color="#b98d62" />
    </group>
  );
}
