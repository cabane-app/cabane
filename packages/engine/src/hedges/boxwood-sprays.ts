import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { BoundaryDimensions } from "../boundaries/BoundaryBeam";

/** Distribute six photographed Buxus branches over the actual trimmed surface,
 * including its end caps. A single cutout batch keeps the solid mass pickable. */
export function boxwoodSprays(
  shell: BufferGeometry,
  { length, height, width }: BoundaryDimensions,
  rounded: boolean,
) {
  const minimum = new Vector3(-length / 2, 0, -width / 2);
  const maximum = new Vector3(length / 2, height, width / 2);
  const area = 2 * height * (length + width) + 1.38 * length * width;
  const density = Math.min(157, 3000 / area);
  const size = Math.min(0.183, height * 0.6, width * 0.72, length * 0.68);
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  let seed = rounded ? 86637 : 14368;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const root = new Vector3(),
    normal = new Vector3();
  const axis = new Vector3(),
    across = new Vector3(),
    vertex = new Vector3();
  const up = new Vector3(0, 1, 0),
    east = new Vector3(1, 0, 0);
  function shoot() {
    const crown = Math.max(0, normal.y);
    const level = root.y / height;
    const rise = size * (0.79 + random() * 0.38);
    const span = rise * (0.3 + 0.06 * random());
    const reach = rise * ((rounded ? 0.21 : 0.15) + 0.19 * random() + 0.19 * crown);
    const twist = (random() - 0.5) * (3.25 + crown * 3.03);
    across
      .crossVectors(crown > 0.94 ? east : up, normal)
      .normalize()
      .applyAxisAngle(normal, twist);
    axis.crossVectors(normal, across);
    const variety = Math.floor(random() * 6);
    const flip = random() > 0.5;
    const pigment =
      (0.32 + 0.45 * level + 1.05 * crown + 0.35 * level ** 5) * (0.71 + random() ** 3 * 0.86);
    const bend = 1 - crown * 0.46;
    const first = positions.length / 3;
    for (let i = 0; i < 4; i++) {
      const tip = i >> 1;
      const side = i % 2 ? 1 : -1;
      vertex
        .copy(root)
        .addScaledVector(across, side * span)
        .addScaledVector(axis, (tip - 0.43) * rise * bend)
        .addScaledVector(normal, reach * (tip - 0.08))
        .clamp(minimum, maximum);
      positions.push(vertex.x, vertex.y, vertex.z);
      vertex
        .copy(normal)
        .addScaledVector(up, 0.09 + tip * 0.17)
        .addScaledVector(across, side * 0.36)
        .normalize();
      normals.push(vertex.x, vertex.y, vertex.z);
      const light = pigment * (tip ? 1.15 : 0.32);
      colors.push(light * (0.68 + 0.22 * crown), light * 1.24, light * 1.1);
      uvs.push(
        ((variety % 3) + (flip ? 1 - (i % 2) : i % 2)) / 3,
        (Math.floor(variety / 3) + tip) / 2,
      );
    }
    indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  // Barycentric roots follow the exact silhouette, even on long low-poly runs.
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  const na = new Vector3(),
    nb = new Vector3(),
    nc = new Vector3();
  const { position, normal: normalsIn } = shell.attributes;
  const index = shell.index!;
  let carry = 0;
  for (let i = 0; i < index.count; i += 3) {
    const ia = index.getX(i),
      ib = index.getX(i + 1),
      ic = index.getX(i + 2);
    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib).sub(a);
    c.fromBufferAttribute(position, ic).sub(a);
    const face = normal.crossVectors(b, c);
    const squareMetres = 0.5 * face.length();
    const slope = face.normalize().y;
    if (slope < -0.6) continue;
    carry += squareMetres * density * (1 + 0.38 * Math.max(0, slope));
    na.fromBufferAttribute(normalsIn, ia);
    nb.fromBufferAttribute(normalsIn, ib).sub(na);
    nc.fromBufferAttribute(normalsIn, ic).sub(na);
    const offset = random();
    for (let j = 0; carry >= 1; j++, carry--) {
      const v = (offset + j * 0.618034) % 1;
      const u = random();
      const p = u + v > 1 ? 1 - u : u,
        q = u + v > 1 ? 1 - v : v;
      root.copy(a).addScaledVector(b, p).addScaledVector(c, q);
      normal.copy(na).addScaledVector(nb, p).addScaledVector(nc, q).normalize();
      shoot();
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}
