import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { SceneItemSize } from "@cabane/engine";
import { fitVegetation } from "./geometry";

function batch() {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const point = (p: Vector3, u: number, v: number, tone: number, warmth: number) => {
    positions.push(p.x, Math.max(0, p.y), p.z);
    uv.push(u, v);
    colors.push(tone * (1 + warmth), tone, tone * (1 - warmth));
  };
  const finish = () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  return { point, indices, finish, count: () => positions.length / 3 };
}

const reach = (base: Vector3, angle: number, length: number, rise: number) =>
  new Vector3(base.x + length * Math.cos(angle), base.y + rise, base.z + length * Math.sin(angle));

/** Two unequal leaders, lifting primary limbs and pendant twigs. Branch
 * junctions and the base of each photographed shoot share a centre point. */
export function birchGeometry(size: SceneItemSize, textured: boolean) {
  const wood = batch(),
    leaves = batch();
  let seed = 42071;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seams: [number, number][] = [];

  function limb(nodes: Vector3[], radius: number, sides: number, flare = false) {
    let v = random();
    const twist = random();
    const across = new Vector3(1, 0, 0);
    for (const [i, center] of nodes.entries()) {
      if (i) v += center.distanceTo(nodes[i - 1]) / Math.max(0.4, radius * 10);
      const axis = (nodes[i + 1] ?? center)
        .clone()
        .sub(nodes[i - 1] ?? center)
        .normalize();
      across.addScaledVector(axis, -axis.dot(across)).normalize();
      const depth = axis.clone().cross(across);
      const t = i / (nodes.length - 1);
      const r = radius * (1 - 0.925 * t) * (flare && i === 0 ? 1.67 : 1);
      // Birch bark stays pale on the trunk and turns dark brown on young shoots.
      const tone = 0.1 + 0.96 * Math.min(1, Math.max(0, (r - 0.008) / 0.042));
      const first = wood.count();
      seams.push([first, first + sides]);
      for (let j = 0; j <= sides; j++) {
        const angle = (j / sides) * Math.PI * 2;
        const fluting = 1 + Math.sin(angle * 5 + t * 8) * (flare && i === 0 ? 0.19 : 0.038);
        const point = center
          .clone()
          .addScaledVector(across, Math.cos(angle) * r * fluting)
          .addScaledVector(depth, Math.sin(angle) * r * fluting);
        wood.point(point, j / sides + twist, v, tone * fluting, 0.28 * (1 - tone));
        if (i && j < sides) {
          const a = first + j,
            b = a - sides - 1;
          wood.indices.push(b, b + 1, a, b + 1, a + 1, a);
        }
      }
    }
  }

  function sprays(origin: Vector3, direction: number, length: number) {
    for (let i = 0; i < 7; i++) {
      const angle = direction + (i - 3) * 0.65 + random() * 0.68;
      const droop = i % 3 === 0 ? 0.57 + random() * 0.35 : -0.37 + random() * 0.92;
      const span = length * (0.73 + 0.54 * random());
      const axis = new Vector3(
        Math.cos(angle) * (0.9 - 0.55 * droop),
        -droop,
        Math.sin(angle) * (0.9 - 0.55 * droop),
      ).normalize();
      const width = span * (0.36 + random() * 0.19);
      const side = new Vector3(-Math.sin(angle), 0, Math.cos(angle));
      const twist = 3.14 * random();
      const tone = (0.82 + random() * 0.4) * (0.82 + origin.y * 0.062);
      const warmth = 0.27 * (random() - 0.5);
      const start = leaves.count();
      // The sprig begins 42% across the top of the photograph. Twist the
      // image along the stem, arching up before the weight of the tip takes over.
      for (let j = 0; j <= 3; j++) {
        const t = j / 3;
        const center = origin.clone().addScaledVector(axis, t * span);
        center.y += span * t * (0.35 - 0.48 * t);
        const across = side.clone().applyAxisAngle(axis, twist + 0.63 * t);
        for (const u of [0, 1]) {
          const offset = textured ? u - 0.42 : (u - 0.5) * (j === 0 || j === 3 ? 0.025 : 0.35);
          const p = center.clone().addScaledVector(across, width * offset);
          leaves.point(p, u, 1 - t, tone * (0.7 + t * 0.55), warmth);
        }
        if (j) {
          const a = start + 2 * j;
          leaves.indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
        }
      }
    }
  }

  const root = new Vector3();
  const trunk = [
    root,
    new Vector3(0, 0.14, 0),
    new Vector3(0.06, 0.72, -0.03),
    new Vector3(0.08, 1.52, -0.04),
  ];
  for (let i = 0; i < 13; i++)
    trunk.push(
      new Vector3(
        0.08 + 0.024 * i + 0.08 * Math.sin(i * 0.72),
        1.96 + i * 0.304,
        -0.06 + 0.05 * Math.cos(i * 0.9),
      ),
    );
  const fork = [trunk[3]];
  for (let i = 0; i < 8; i++)
    fork.push(
      new Vector3(
        -0.09 - 0.048 * i + 0.043 * Math.cos(i * 1.35),
        1.88 + i * 0.45,
        0.05 + 0.025 * i,
      ),
    );
  limb(trunk, 0.098, 11, true);
  limb(fork, 0.057, 7);
  for (let i = 0; i < 5; i++) {
    const a = 1.257 * i + 0.21 * random();
    limb(
      [trunk[1], reach(root, a, 0.14, 0.037), reach(root, a + 0.2, 0.22 + random() * 0.15, 0)],
      0.046,
      5,
    );
  }
  for (let i = 0; i < 23; i++) {
    const lateral = i >= 16;
    const base = lateral ? fork[i - 15] : trunk[3 + Math.round(i * 0.75)];
    const angle = lateral
      ? Math.PI + ((i % 3) - 1) * 1.12 + random() * 0.5
      : i * 2.4 + random() * 0.65;
    const spread = Math.min(1, (6 - base.y) * 0.51);
    const reachLength = (0.82 + random() * 0.39) * spread * (lateral ? 0.8 : 1);
    const rise = Math.min(6 - base.y, 0.47 + 0.52 * random());
    const shoulder = reach(base, angle, reachLength * 0.32, rise * 0.52);
    const elbow = reach(base, angle + 0.23 * random(), reachLength * 0.72, rise);
    const end = reach(base, angle + 0.26, reachLength, rise * (0.76 + random() * 0.41));
    limb([base, shoulder, elbow, end], 0.019 + 0.019 * spread, 5);
    const span = 0.49 + 0.29 * spread;
    sprays(end, angle, span);
    for (const [j, origin] of [shoulder, elbow].entries()) {
      const turn = angle + (j ? 1 : -1) * (0.64 + 0.46 * random());
      const twig = reach(origin, turn, (0.32 + 0.17 * random()) * spread, 0.09 + 0.31 * random());
      limb([origin, reach(origin, turn, 0.19 * spread, 0.18), twig], 0.012, 4);
      sprays(twig, turn, span * 0.89);
    }
  }
  sprays(trunk[trunk.length - 1], 1.2, 0.53);
  sprays(fork[fork.length - 1], 2.7, 0.58);
  const bark = wood.finish(),
    normals = bark.getAttribute("normal");
  for (const [a, b] of seams) {
    const n = new Vector3()
      .fromBufferAttribute(normals, a)
      .add(new Vector3().fromBufferAttribute(normals, b))
      .normalize();
    normals.setXYZ(a, n.x, n.y, n.z);
    normals.setXYZ(b, n.x, n.y, n.z);
  }
  return fitVegetation({ wood: bark, leaves: leaves.finish() }, size);
}
