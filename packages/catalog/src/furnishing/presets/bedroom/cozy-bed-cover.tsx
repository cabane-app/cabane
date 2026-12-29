import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { ToonMaterial } from "@cabane/engine";

// Roll over the mattress edge, then fall almost vertically. All three throws
// follow the same fold field so the exposed stripes stay together at the hem.
const bend = (t: number) => 0.83 * Math.sin((Math.min(1, t * 1.65) * Math.PI) / 2) + 0.17 * t;
const shoulderZ = 0.988;
const rowPitch = 0.107;
const turnSegments = 6;

type Drape = {
  columns: number;
  rows: number;
  back: number;
  front: number;
  lift: number;
  thickness: number;
};

function drape(
  { columns, rows, back, front, lift, thickness }: Drape,
  column: number,
  row: number,
  underside: number,
) {
  const u = (2 * column - columns) / (columns - 2 * turnSegments);
  const side = Math.max(0, turnSegments - Math.min(column, columns - column)) / turnSegments;
  const foot = Math.max(0, row - rows + turnSegments) / turnSegments;
  const fall = Math.max(foot, side);
  const x = 0.74 * Math.max(-1, Math.min(1, u));
  // Measure from the foot so all overlapping layers sample the same pleats.
  const z = Math.max(back, shoulderZ - rowPitch * Math.max(0, rows - turnSegments - row));
  const gathers =
    0.004 * Math.sin(38 * x + 0.6 * Math.sin(9 * x + z) + foot) +
    0.0025 * Math.cos(55 * x - 4 * z - 1.7 * foot);
  const pleats = 0.004 * Math.cos(28 * z + 6 * x) + 0.002 * Math.sin(40 * z - 0.8 * side);
  const corner = side * foot;
  // Tension at each corner draws the fabric down, with a soft diagonal
  // crease. Taper thickness into the turn so the lining misses the mattress.
  const edge = Math.abs(x) / 0.74;
  const drop = (0.24 + 0.012 * edge ** 4 - 0.42 * lift) * fall ** 1.5 + 0.005 * corner;
  const folds = 0.004 * Math.sin(13 * x - 5 * z) + gathers * (0.35 + foot) + pleats * (0.4 + side);
  const crest = 0.605 + lift + 0.012 * (1 - edge ** 2) + folds;
  // The down fill compresses against the mattress. Leave 1 mm to avoid
  // coplanar faces at its 0.53 m top, including at the head of the duvet.
  const lining = Math.min(thickness, crest - 0.531) * (1 - bend(fall));
  const hem = underside * 0.003;
  // Soft occlusion follows the troughs, with a denser rolled leading edge.
  const shade = 1 + Math.min(0, folds) * 9 - fall * 0.05 - underside * 0.13 - (row ? 0 : 0.065);
  return [
    x + Math.sign(u) * bend(side) * (0.076 + 0.54 * lift + side * (1 - foot) * pleats - hem),
    crest - drop - underside * lining - hem * fall,
    z + bend(foot) * (front - shoulderZ + foot * (1 - side) * gathers - hem),
    shade,
  ];
}

/** Closed, softly rippled cloth, with real thickness and side/foot drapes. */
export function CozyBedCover({
  name,
  back,
  front,
  lift,
  thickness,
  color,
  mattressWidth = 1.6,
  mattressFront = 1.035,
  soft = false,
}: {
  name: string;
  back: number;
  front: number;
  lift: number;
  thickness: number;
  color: string;
  mattressWidth?: number;
  mattressFront?: number;
  soft?: boolean;
}) {
  const geometry = useMemo(() => {
    const columns = soft ? 32 : 48;
    const rows = soft ? 24 : Math.ceil((shoulderZ - back) / rowPitch) + turnSegments;
    const cover = { columns, rows, back, front, lift, thickness };
    const layerVertices = (columns + 1) * (rows + 1);
    const positions: number[] = [];
    const tones: number[] = [];
    const indices: number[] = [];
    const sideEdge = mattressWidth / 2 + 0.006;
    const footEdge = mattressFront + 0.006;
    for (let layer = 0; layer < 2; layer++) {
      for (let row = 0; row <= rows; row++) {
        if (!soft) {
          for (let column = 0; column <= columns; column++) {
            const [x, y, z, shade] = drape(cover, column, row, layer);
            positions.push(x, y, z);
            tones.push(shade, shade, shade);
          }
          continue;
        }
        const v = row / rows;
        const foot = Math.max(0, (v - 0.875) / 0.125);
        const z =
          back +
          (footEdge - back) * Math.min(v / 0.875, 1) +
          (front - footEdge) * Math.sin((foot * Math.PI) / 2);
        for (let column = 0; column <= columns; column++) {
          const u = (column / columns) * 2 - 1;
          const side = Math.max(0, (Math.abs(u) - 0.75) / 0.25);
          // Start each rounded drop outside the mattress, including its underside.
          const x =
            Math.sign(u) *
            (sideEdge * Math.min(Math.abs(u) / 0.75, 1) + 0.032 * Math.sin((side * Math.PI) / 2));
          const folds = 0.003 * Math.sin(u * 10 + z * 5);
          // Shared side drops and layer lifts keep the exposed faces separated.
          const crown = 0.045 * (1 - u * u);
          const drop = 0.19 * (1 - Math.cos((Math.max(side, foot) * Math.PI) / 2));
          const y = 0.605 + lift + crown - drop + folds;
          positions.push(x, y - layer * thickness, z);
        }
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * (columns + 1) + column;
        const b = a + 1;
        const c = a + columns + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
        const o = layerVertices;
        indices.push(a + o, b + o, c + o, b + o, d + o, c + o);
      }
    }
    const rim = [
      ...Array.from({ length: columns + 1 }, (_, i) => i),
      ...Array.from({ length: rows }, (_, i) => (i + 1) * (columns + 1) + columns),
      ...Array.from({ length: columns }, (_, i) => rows * (columns + 1) + columns - i - 1),
      ...Array.from({ length: rows - 1 }, (_, i) => (rows - i - 1) * (columns + 1)),
    ];
    rim.forEach((a, index) => {
      const b = rim[(index + 1) % rim.length];
      indices.push(a, b, a + layerVertices, b, b + layerVertices, a + layerVertices);
    });
    const result = new BufferGeometry();
    result.setAttribute("position", new Float32BufferAttribute(positions, 3));
    if (!soft) result.setAttribute("color", new Float32BufferAttribute(tones, 3));
    result.setIndex(indices);
    result.computeVertexNormals();
    return result;
  }, [back, front, lift, thickness, mattressWidth, mattressFront, soft]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name={name} geometry={geometry} dispose={null} castShadow receiveShadow>
      <ToonMaterial finish="linen" color={color} vertexColors={!soft} />
    </mesh>
  );
}
