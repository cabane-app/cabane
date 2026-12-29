import { finishTurnedProfile } from "../../../construction";
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
  Quaternion,
  Vector3,
} from "three";
import { Outlines, ToonMaterial, type ToonMaterialProps } from "@cabane/engine";

type Point = readonly [number, number, number];

/** Turned timber between joinery points, with horizontal end cuts for feet. */
export function timber(from: Point, to: Point, bottom: number, top = bottom) {
  const a = new Vector3(...from),
    b = new Vector3(...to);
  const length = a.distanceTo(b);
  // A shallow eased foot and a fuller shoulder soften the lathe profile.
  const geometry =
    from[1] === 0
      ? new LatheGeometry(
          [
            [0, 0],
            [bottom * 0.88, 0],
            [bottom, 0.0028],
            [bottom * 0.7 + top * 0.3, length * 0.24],
            [top * 0.98, length * 0.84],
            [top, length],
            [0, length],
          ].map(([r, h]) => new Vector2(r, h - length / 2)),
          12,
        )
      : new CylinderGeometry(top, bottom, length, 10);
  geometry.applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()),
  );
  geometry.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
  if (geometry instanceof LatheGeometry) {
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++)
      if (i % geometry.parameters.points.length < 2) positions.setY(i, 0);
    geometry.computeVertexNormals();
    finishTurnedProfile(geometry);
  }
  return geometry;
}

/** The curved armrest broadens into the chair back. */
export function bentwood() {
  const curve = new CatmullRomCurve3([
    new Vector3(-0.232, 0.675, 0.135),
    new Vector3(-0.257, 0.716, -0.04),
    new Vector3(-0.206, 0.765, -0.17),
    new Vector3(0, 0.781, -0.205),
    new Vector3(0.206, 0.765, -0.17),
    new Vector3(0.257, 0.716, -0.04),
    new Vector3(0.232, 0.675, 0.135),
  ]);
  // Traverse each rounded section clockwise in its own lateral/up plane.
  // Advancing the section along the curve then keeps every face outward.
  const profile = [
    [-0.79, -1],
    [-0.94, -0.94],
    [-1, -0.77],
    [-1, 0.77],
    [-0.94, 0.94],
    [-0.79, 1],
    [0.79, 1],
    [0.94, 0.94],
    [1, 0.77],
    [1, -0.77],
    [0.94, -0.94],
    [0.79, -1],
  ];
  const positions: number[] = [],
    indices: number[] = [];
  const count = profile.length;
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = curve.getPoint(u),
      t = curve.getTangent(u);
    const normal = new Vector3(-t.z, 0, t.x).normalize();
    const rise = Math.sin(Math.PI * u);
    const width = 0.0192 + 0.005 * (1 - rise);
    for (const [j, [across, up]] of profile.entries()) {
      positions.push(
        p.x + normal.x * across * width,
        p.y + up * (0.018 + 0.006 * rise),
        p.z + normal.z * across * width,
      );
      if (i === steps) continue;
      const a = i * count + j,
        b = i * count + ((j + 1) % count);
      indices.push(a, b, b + count, a, b + count, a + count);
    }
  }
  const end = steps * count;
  for (let i = 1; i < count - 1; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function DiningOakMesh({
  geometry,
  color = "#c29c73",
  finish = "oak",
  outline = true,
  name,
}: {
  geometry: BufferGeometry;
  color?: string;
  finish?: ToonMaterialProps["finish"];
  outline?: boolean;
  name: string;
}) {
  return (
    <mesh name={name} geometry={geometry} castShadow receiveShadow>
      <ToonMaterial color={color} finish={finish} vertexColors={geometry.hasAttribute("color")} />
      {outline && <Outlines color="#6f5033" thickness={0.0015} screenspace={false} />}
    </mesh>
  );
}
