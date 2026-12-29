import { ToonMaterial } from "@cabane/engine";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Thin lacquered carcasses share a recessed kick and an open end bay. Both
// units keep the shelf heights of the original TV and speaker supports.
function cabinet(width: number, height: number, columns: number, opening: number) {
  const half = width / 2;
  const inner = width - 0.04;
  const span = inner / columns;
  const top = height - 0.022;
  const shelf = top * 0.5;
  const board = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new RoundedBoxGeometry(w, h, d, 1, 0.002).translate(x, y, z);
  const carcass = [
    board(width, 0.022, 0.43, 0, top + 0.011, 0),
    board(inner, 0.019, 0.423, 0, 0.0265, -0.001),
    ...[-1, 1].map((side) =>
      board(0.02, top - 0.017, 0.424, side * (half - 0.01), (top + 0.017) * 0.5, -0.001),
    ),
  ];
  const doors = [];
  for (let i = 0; i < columns; i++) {
    const x = (i + 0.5 - columns * 0.5) * span;
    if (i > 0)
      carcass.push(board(0.018, top - 0.036, 0.378, x - span / 2, (top + 0.036) / 2, -0.004));
    const open = i === opening;
    if (open) carcass.push(board(span - 0.012, 0.018, 0.407, x, shelf, -0.011));
    const high = open ? shelf - 0.011 : top - 0.003;
    doors.push(board(span - 0.005, high - 0.04, 0.022, x, (high + 0.04) / 2, -0.207));
  }
  const front = mergeGeometries(doors);
  const frame = mergeGeometries(carcass);
  [...carcass, ...doors].forEach((part) => part.dispose());
  return {
    front,
    frame,
    back: board(inner, top - 0.036, 0.018, 0, (top + 0.036) / 2, 0.195),
    base: board(width - 0.09, 0.017, 0.32, 0, 0.0085, 0.022),
  };
}

const units = {
  low: cabinet(2.28, 0.465, 3, 2),
  high: cabinet(1.069, 0.78, 2, 0),
};
export function CabinetBox({ unit }: { unit: keyof typeof units }) {
  const panels = units[unit];
  return (
    <group>
      <mesh name="recessed-plinth" geometry={panels.base} castShadow receiveShadow>
        <ToonMaterial color="#bfb7a9" />
      </mesh>
      <mesh name="recessed-backing" geometry={panels.back} receiveShadow>
        <ToonMaterial color="#d2cbbf" />
      </mesh>
      <mesh name="lacquered-cabinet" geometry={panels.frame} castShadow receiveShadow>
        <ToonMaterial color="#f4f2eb" />
      </mesh>
      <mesh name="lacquered-drawer-front" geometry={panels.front} castShadow receiveShadow>
        <ToonMaterial color="#f8f6f0" />
      </mesh>
    </group>
  );
}
