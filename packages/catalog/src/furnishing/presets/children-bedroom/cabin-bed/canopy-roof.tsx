import { ToonMaterial } from "@cabane/engine";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MathUtils } from "three";
import { PEACH } from "./cabin-bed-finish";

// Each length of linen drapes over the ridge and eave then pools against the mattress.
// Baking the folds and hem into this grid keeps the material opaque in both directions.
function canopyDrop(end: number) {
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const columns = 32;
  let row = 0;
  function crossSection(z: number, y: number, drape: number, fall: number, hem = 1) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const wave = u * 11 * Math.PI + z * 0.56 * end + fall * (2 * u - 0.8);
      const pleat =
        0.62 * Math.sin(wave) +
        0.26 * Math.sin(2 * wave + 0.9 * end) +
        0.12 * Math.sin(7 * u + fall);
      const weight = Math.sin(Math.PI * u);
      // The near selvage comes to rest on the rafter. Below the eave both edges gather inward.
      const selvage = end < 0 && !fall ? MathUtils.smoothstep(u, 0.82, 0.965) : 0;
      const scoop = (0.043 + 0.069 * weight - 0.029 * pleat) * drape;
      const lift = selvage * Math.min(1, drape * 4);
      const gather = 0.027 * drape + 0.18 * fall * (1 - fall);
      const x =
        -0.513 +
        1.015 * u +
        (1 - 2 * u) * gather +
        0.094 * drape * selvage +
        0.013 * Math.sin(wave + fall) * fall;
      const offset = fall * (0.051 * pleat - 0.036 * weight);
      vertices.push(x, y - scoop * (1 - lift) + 0.014 * lift * drape, end * (z + offset));
      const seam = i === 1 || i === columns - 1 ? 0.86 : 1;
      const light = (0.94 + (0.16 * drape + 0.27 * fall) * pleat) * seam * hem;
      colors.push(light, light, light);
      if (row && i) {
        const p = row * (columns + 1) + i;
        indices.push(p - columns - 2, p - 1, p, p, p - columns - 1, p - columns - 2);
      }
    }
    row++;
  }
  crossSection(0, 1.696, 0, 0);
  crossSection(0.026, 1.691, 0, 0);
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    crossSection(0.026 + 1.112 * t, 1.691 - 0.619 * t, Math.sin(Math.PI * t), 0);
  }
  crossSection(1.138, 1.072, 0, 0);
  crossSection(1.185, 1.065, 0, 0);
  crossSection(1.21, 1.053, 0, 0);
  crossSection(1.215, 1.034, 0, 0);
  crossSection(1.214, 0.986, 0, 0);
  for (const t of [0.08, 0.23, 0.46, 0.68, 0.83, 0.93, 0.97, 1]) {
    crossSection(
      1.214 - 0.079 * Math.sin((t * Math.PI) / 2),
      0.986 - 0.773 * t,
      Math.sin(Math.PI * t) * 0.028,
      t ** 0.52,
      t === 0.93 ? 0.87 : 1,
    );
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  cloth.setAttribute("color", new Float32BufferAttribute(colors, 3));
  cloth.setIndex(indices);
  cloth.computeVertexNormals();
  return cloth;
}
const sheets = [canopyDrop(-1), canopyDrop(1)];

export function CanopyRoof({ color }: { color?: string | undefined }) {
  return (
    <group>
      {sheets.map((sheet, i) => (
        <mesh key={i} name="canopy-linen" geometry={sheet} dispose={null} castShadow receiveShadow>
          <ToonMaterial finish="linen" color={color ?? PEACH} vertexColors side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
