import { ToonMaterial } from "@cabane/engine";
import { CylinderGeometry, ExtrudeGeometry, Shape, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OAK } from "./cabin-bed-finish";

// A narrow chamfer catches window light on the sawn edges without subdividing each face.
export function beam(width: number, height: number, length: number) {
  const x = width / 2;
  const y = height / 2;
  const chamfer = Math.min(0.003, width / 8, height / 8);
  const section = new Shape();
  section.moveTo(-x + chamfer, -y);
  section.lineTo(x - chamfer, -y);
  section.lineTo(x, -y + chamfer);
  section.lineTo(x, y - chamfer);
  section.lineTo(x - chamfer, y);
  section.lineTo(-x + chamfer, y);
  section.lineTo(-x, y - chamfer);
  section.lineTo(-x, -y + chamfer);
  section.closePath();
  return new ExtrudeGeometry(section, { depth: length, bevelEnabled: false }).translate(
    0,
    0,
    -length / 2,
  );
}

export function assembled(parts: BufferGeometry[]) {
  const result = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return result;
}

const posts = [-0.561, 0.55];
const frame: BufferGeometry[] = [];
const bolts: BufferGeometry[] = [];
const pitch = Math.atan2(0.617, 1.18);
const rafterLength = Math.hypot(0.617, 1.18);
for (const x of posts) {
  frame.push(beam(0.056, 0.151, 2.29).translate(x, 0.082, 0));
  for (const end of [-1, 1]) {
    frame.push(
      beam(0.072, 0.072, 1.04)
        .rotateX(-Math.PI / 2)
        .translate(x, 0.52, end * 1.18),
    );
    frame.push(
      beam(0.069, 0.057, rafterLength)
        .rotateX(end * pitch)
        .translate(x, 1.3315, end * 0.59),
    );
    for (const height of [0.065, 0.124, 1.007]) {
      bolts.push(
        new CylinderGeometry(0.008, 0.008, 0.003, 10)
          .rotateZ(Math.PI / 2)
          .translate(x + Math.sign(x) * 0.035, height, end * 1.18),
      );
    }
  }
}
for (const end of [-1, 1]) {
  frame.push(
    beam(0.052, 0.151, 1.043)
      .rotateY(Math.PI / 2)
      .translate(-0.0055, 0.082, end * 1.18),
  );
  frame.push(
    beam(0.062, 0.061, 1.043)
      .rotateY(Math.PI / 2)
      .translate(-0.0055, 1.024, end * 1.18),
  );
}
frame.push(
  beam(0.061, 0.063, 1.172)
    .rotateY(Math.PI / 2)
    .translate(-0.0055, 1.646, 0),
);
const oakFrame = assembled(frame);
const fixings = assembled(bolts);

export function Timber() {
  return (
    <group>
      <mesh geometry={oakFrame} dispose={null} castShadow receiveShadow>
        <ToonMaterial color={OAK} finish="oak" />
      </mesh>
      <mesh geometry={fixings} dispose={null} receiveShadow>
        <ToonMaterial color="#76553b" finish="metal" />
      </mesh>
    </group>
  );
}
