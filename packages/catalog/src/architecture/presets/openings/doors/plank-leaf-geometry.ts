import { BufferGeometry, Float32BufferAttribute, Vector2 } from "three";

export const PLANK_DOOR_LEAF_DEPTH_METERS = 0.065;

type Face = [Vector2, Vector2, Vector2, Vector2];
const rect = (left: number, bottom: number, right: number, top: number): Face => [
  new Vector2(left, bottom),
  new Vector2(right, bottom),
  new Vector2(right, top),
  new Vector2(left, top),
];

export const plankStileWidth = (width: number) => Math.min(0.11, width * 0.22);

/** All timber shares a single draw. Grain follows each board, including diagonals. */
export function plankLeafGeometry(width: number, height: number) {
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  let phase = 0;
  function board(shape: Face, back: number, front: number, tone: number, horizontal = false) {
    phase += 0.237;
    const axis = shape[horizontal ? 1 : 3].clone().sub(shape[0]).normalize();
    function point(p: Vector2, z: number, shade: number) {
      pos.push(p.x, p.y, z);
      uv.push((p.x * axis.y - p.y * axis.x + z) / 0.62 + phase, p.dot(axis) / 1.62 + phase * 0.31);
      const light = tone * shade;
      colors.push(light, light, light);
    }
    function quad(
      a: Vector2,
      b: Vector2,
      c: Vector2,
      d: Vector2,
      z1: number,
      z2: number,
      tint: number,
    ) {
      const start = pos.length / 3;
      point(a, z1, tint);
      point(b, z1, tint);
      point(c, z2, tint);
      point(d, z2, tint);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    const bevel = Math.min(
      0.0019,
      shape[0].distanceTo(shape[1]) * 0.13,
      shape[0].distanceTo(shape[3]) * 0.13,
    );
    const inner = shape.map((p, i) => {
      const before = p
        .clone()
        .sub(shape[(i + 3) % 4])
        .normalize();
      const after = shape[(i + 1) % 4].clone().sub(p).normalize();
      const offset = bevel / (1 + before.dot(after));
      return new Vector2(p.x - offset * (before.y + after.y), p.y + offset * (before.x + after.x));
    });
    quad(shape[3], shape[2], shape[1], shape[0], back, back, 1);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(shape[i], shape[j], shape[j], shape[i], back, front - bevel, 0.62);
      quad(shape[i], shape[j], inner[j], inner[i], front - bevel, front, 0.86);
    }
    quad(inner[0], inner[1], inner[2], inner[3], front, front, 1);
  }
  const halfW = width / 2,
    halfH = height / 2;
  const innerW = halfW - plankStileWidth(width);
  const innerH = halfH - Math.min(0.11, height * 0.18);
  const depth = PLANK_DOOR_LEAF_DEPTH_METERS * 0.5;
  const joint = 0.00065;
  board(rect(-halfW, -halfH, halfW, halfH), -depth, 0.015, 0.59);
  const count = Math.max(2, Math.round((2 * innerW) / 0.107));
  const pitch = (2 * innerW) / count;
  for (let i = 0; i < count; i++) {
    const left = -innerW + i * pitch;
    board(
      rect(left + joint, -innerH + joint, left + pitch - joint, innerH - joint),
      0.014,
      depth,
      0.94 + 0.08 * Math.sin((i + 1) * 3.87),
    );
  }
  for (const side of [-1, 1]) {
    const x = side * innerW,
      y = side * innerH;
    board(
      rect(Math.min(x, side * halfW), -halfH + joint, Math.max(x, side * halfW), halfH - joint),
      0.014,
      0.053,
      0.98,
    );
    board(
      rect(-innerW + joint, Math.min(y, side * halfH), innerW - joint, Math.max(y, side * halfH)),
      0.014,
      0.053,
      0.97,
      true,
    );
  }

  // A continuous brace and two opposed mitres. The cut faces meet along the
  // first timber's edge, with no overlapping coplanar triangles at the joint.
  // Measure the diagonal across its normal. A constant horizontal cut would
  // collapse beneath the bevel on shallow, wide openings.
  const span = Math.min((0.075 * Math.hypot(innerW, innerH)) / innerH, innerW * 0.36);
  const x = innerW - span - joint,
    y = innerH - joint;
  board(
    [new Vector2(-x - span, -y), new Vector2(-x, -y), new Vector2(x + span, y), new Vector2(x, y)],
    0.031,
    0.052,
    0.99,
  );
  const cut = ((span + joint) * y) / (2 * x + span);
  const gap = (joint * y) / (2 * x + span);
  const bottom: Face = [
    new Vector2(x, -y),
    new Vector2(x + span, -y),
    new Vector2(span * 0.5 + joint * 0.5, -gap),
    new Vector2(joint * 0.5, -cut),
  ];
  board(bottom, 0.03, 0.052, 1.02);
  board(
    [
      bottom[0].clone().negate(),
      bottom[1].clone().negate(),
      bottom[2].clone().negate(),
      bottom[3].clone().negate(),
    ],
    0.03,
    0.052,
    1.02,
  );

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.preservePlanarFaces = true;
  return geometry;
}
