import { finishTurnedProfile } from "../construction";
import { ToonMaterial } from "@cabane/engine";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
  Vector3,
} from "three";

const bottle = finishTurnedProfile(
  new LatheGeometry(
    [
      [0, 0],
      [0.062, 0],
      [0.072, 0.009],
      [0.076, 0.025],
      [0.078, 0.117],
      [0.075, 0.136],
      [0.066, 0.146],
      [0.048, 0.152],
      [0.043, 0.159],
      [0.043, 0.234],
      [0.048, 0.239],
      [0.048, 0.25],
      [0.044, 0.253],
      [0.036, 0.253],
      [0.035, 0.243],
      [0.035, 0.16],
      [0, 0.146],
    ].map(([r, y]) => new Vector2(r, y)),
    24,
  ),
);

// A tapering shaft with fine, individually arched spikelets. The dark roots
// and pale tips read at room scale without an alpha texture or particle pass.
function plumes() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const base = new Color("#927049");
  const tip = new Color("#e8cca1");
  function vertex(p: Vector3, t: number, tint: number) {
    positions.push(...p.toArray());
    colors.push(...base.clone().lerp(tip, t).multiplyScalar(tint).toArray());
  }
  for (const [stem, [x, h, z]] of [
    [-0.167, 0.894, -0.009],
    [-0.128, 0.871, -0.047],
    [-0.085, 0.891, 0.029],
    [-0.029, 0.829, -0.071],
    [0.014, 0.913, 0.045],
    [0.065, 0.865, -0.026],
    [0.114, 0.799, -0.051],
    [0.166, 0.81, 0.032],
    [0.207, 0.725, -0.014],
  ].entries()) {
    const point = (t: number) => {
      const s = t * (0.35 + 0.65 * t);
      return new Vector3(
        x * s,
        0.17 + (h - 0.17) * t + Math.abs(x) * 0.48 * Math.sin(Math.PI * t),
        z * s,
      );
    };
    const tint = 0.87 + 0.15 * Math.sin(stem * 2.39);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const p = point(t);
      const n = positions.length / 3;
      for (const sign of [-1, 1])
        vertex(p.clone().add(new Vector3(sign * (0.003 - 0.0026 * t), 0, 0)), t * t, tint);
      if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    for (let i = 0; i < 38; i++) {
      const phase = 2.4 * i + stem;
      const t = 0.39 + (0.57 * i) / 38;
      const n = positions.length / 3;
      const sway = 0.019 + 0.023 * Math.sin((Math.PI * i) / 38);
      const arc = new Vector3(Math.cos(phase) * sway, 0, Math.sin(phase) * sway * 0.58);
      const width = new Vector3(0.0043, 0, 0.0015 * Math.sin(phase));
      const end = Math.min(1, t + 0.17 + 0.04 * Math.cos(2.83 * i));
      const feather = point((t + end) * 0.5).addScaledVector(arc, 0.67);
      const shade = tint * (0.84 + 0.23 * Math.cos(phase));
      vertex(point(t), 0.27, shade);
      vertex(feather.clone().add(width), 0.63, shade);
      vertex(feather.clone().sub(width), 0.63, shade);
      vertex(point(end).add(arc), 1, shade);
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const stems = plumes();
export function PampasStems() {
  return (
    <mesh geometry={stems} name="pampas-plumes" castShadow receiveShadow>
      <ToonMaterial vertexColors side={DoubleSide} />
    </mesh>
  );
}

export function PampasVase() {
  return (
    <group name="vase-pampa-salon">
      <mesh geometry={bottle} castShadow receiveShadow>
        <ToonMaterial color="#687052" finish="ceramic" />
      </mesh>
      <PampasStems />
    </group>
  );
}
