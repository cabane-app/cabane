import type { BoundaryDimensions } from "../boundaries/BoundaryBeam";
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";

export type NativeHedgeStyle = "rounded" | "bushy" | "mixed";

export const nativeHedges = {
  rounded: { spring: "#899b60", mature: "#687f50", shoots: 15, shootLength: 0.111, tile: 0.73 },
  bushy: { spring: "#a0ac72", mature: "#778b51", shoots: 17, shootLength: 0.171, tile: 0.88 },
  mixed: { spring: "#91ad80", mature: "#577e5a", shoots: 14, shootLength: 0.226, tile: 1.06 },
};

export const oleanderAt = (x: number) => Math.sin(x * 3.07 + 1.9 * Math.sin(x * 0.88)) > 0.34;

/** Reserve the outer layer of a loose hedge for sprays. The solid core remains
 * continuous to support picking, shadows and the shaded interior between them. */
export function leafyCore(style: NativeHedgeStyle, size: BoundaryDimensions) {
  const layer = Math.min(style === "bushy" ? 0.17 : 0.21, size.width * 0.16, size.height * 0.12);
  return {
    length: size.length - Math.min(size.length * 0.08, layer * 1.85),
    height: size.height - layer,
    width: size.width - layer * 1.72,
  };
}

export function canopyPoint(
  style: NativeHedgeStyle,
  { length, height, width }: BoundaryDimensions,
  x: number,
  angle: number,
  target: Vector3,
  leafy = false,
) {
  const distance = length / 2 - Math.abs(x);
  const tip = Math.max(0, 1 - distance / Math.min(width * 0.52, length * 0.42));
  const endRadius = Math.sqrt(Math.max(0, 1 - tip * tip));
  const along = x / Math.max(0.45, width);
  const top = Math.cos(angle);
  const side = Math.sin(angle);
  // Rounded privet has one sheared crown. The other species rise in uneven,
  // overlapping shoulders, with taller oleander among broader laurel.
  const roughness = style === "rounded" ? 0.027 : style === "bushy" ? 0.078 : 0.095;
  const shoulder =
    Math.sin(along * 4.2 + side * 1.4) * 0.52 +
    Math.sin(along * 8.7 - side * 2.3) * 0.28 +
    Math.sin(along * 2.8 + top * 7) * 0.2;
  const crown = 0.96 - roughness * (1 - shoulder);
  const center = 0.45 + (crown * 0.49 - 0.45) * endRadius;
  const skirt =
    style === "rounded"
      ? 0
      : Math.min(0.12 / height, 0.1) *
        Math.max(
          0,
          0.47 + 0.35 * Math.sin(along * 6 + side * 2.7) + 0.18 * Math.cos(along * 11.7 - side * 4),
        );
  const breadth = (style === "rounded" ? 0.95 : 0.89) + roughness * shoulder;
  const profile =
    Math.sign(side) *
    Math.abs(side) ** (leafy && top < 0 ? 0.43 : style === "rounded" ? 0.88 : 0.75);
  const drift = roughness * 0.16 * Math.sin(along * 4.9);
  return target.set(
    x,
    height *
      (center +
        (top >= 0 ? crown - center : center - skirt) *
          top *
          (leafy ? endRadius ** 0.57 : endRadius)),
    width * endRadius * ((breadth * 0.5 - Math.abs(drift)) * profile + drift),
  );
}

export function buildNativeHedgeCanopy(
  style: NativeHedgeStyle,
  size: BoundaryDimensions,
  leafy = false,
) {
  const columns = Math.min(
    256,
    Math.max(8, Math.ceil(size.length / Math.min(0.145, size.width * 0.22))),
  );
  const sides = 18;
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const point = new Vector3(),
    previous = new Vector3();
  const plant = nativeHedges[style];
  const mature = new Color(plant.mature),
    spring = new Color(plant.spring),
    laurel = new Color("#658b53"),
    color = new Color();
  // Cylindrical UVs would squeeze an entire circumference through one pole.
  // Both ends get their own metre-scaled chart. The duplicated chart edges
  // share normals so that sunlight still sees one continuous surface.
  const capRings = Math.max(
    1,
    Math.round(Math.min((size.width * 0.36) / size.length, 0.3) * columns),
  );
  const cuts = [0, capRings, columns - capRings, columns];
  const seams: number[] = [];
  for (let chart = 0; chart < 3; chart++) {
    const start = cuts[chart],
      end = cuts[chart + 1],
      cap = chart !== 1;
    if (chart) seams.push(positions.length / 3);
    for (let column = start; column <= end; column++) {
      const x = size.length * (column / columns - 0.5);
      let arc = 0;
      for (let ring = 0; ring <= sides; ring++) {
        const angle = (ring / sides - 0.5) * Math.PI * 2;
        canopyPoint(style, size, x, angle, point, leafy);
        if (ring) arc += previous.distanceTo(point);
        previous.copy(point);
        positions.push(point.x, point.y, point.z);
        const level = point.y / size.height;
        const growth = 0.5 + 0.3 * Math.sin(x * 4 + angle) + 0.2 * Math.cos(x * 9.3 - angle * 1.7);
        color
          .copy(mature)
          .lerp(
            style === "mixed" && !oleanderAt(x) ? laurel : spring,
            (0.1 + 0.7 * level) * (0.5 + growth * 0.5),
          );
        color.multiplyScalar(leafy ? 0.32 + 0.12 * level : 0.72 + 0.28 * level);
        colors.push(color.r, color.g, color.b);
        if (cap) uvs.push(point.z / plant.tile, point.y / plant.tile);
        else uvs.push((x + 0.047 * Math.sin(angle * 2.4 + x * 2)) / plant.tile, arc / plant.tile);
        if (column < end && ring < sides) {
          const a = positions.length / 3 - 1;
          const next = a + sides + 1;
          indices.push(a, a + 1, next, next, a + 1, next + 1);
        }
      }
    }
  }
  if (leafy) {
    // Forking woody stems peek through the skirt between clumps. Share the
    // opaque material and position data so the stems follow sloping ground.
    const stools = Math.min(42, Math.max(1, Math.round(size.length / 0.58)));
    const radius = Math.min(0.014, size.width * 0.041, size.length * 0.03);
    color.set("#a57953");
    for (let i = 0; i < stools; i++) {
      const x = size.length * ((i + 0.5 + 0.16 * Math.sin(i * 6.98)) / stools - 0.5);
      for (const sign of [-1, 1]) {
        const z = sign * size.width;
        const along = Math.cos(i * 8.7 + sign);
        for (const fork of [-1, 1]) {
          const stem = positions.length / 3;
          for (const t of [0, 0.29, 1]) {
            const dx =
              radius * along * t +
              fork * Math.min(0.18, size.length * 0.18) * Math.max(0, t - 0.29);
            for (let edge = 0; edge < 3; edge++) {
              const phase = edge * ((Math.PI * 2) / 3) + i;
              const r = radius * (1 - 0.62 * t);
              positions.push(
                x + dx + r * Math.cos(phase),
                t * Math.min(size.height * 0.5, 0.58 + along * 0.11),
                z * (0.27 + t * 0.16) + r * Math.sin(phase),
              );
              colors.push(color.r, color.g, color.b);
              uvs.push(0.58 + edge * 0.02, t);
              if (t === 1 || (t === 0 && fork === 1)) continue;
              const a = stem + (t === 0 ? 0 : 3);
              const b = a + edge,
                c = a + ((edge + 1) % 3);
              indices.push(b, b + 3, c, c, b + 3, c + 3);
            }
          }
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal");
  for (const seam of seams) {
    for (let ring = 0; ring <= sides; ring++) {
      const after = seam + ring,
        before = after - sides - 1;
      point
        .fromBufferAttribute(normals, before)
        .add(previous.fromBufferAttribute(normals, after))
        .normalize();
      normals.setXYZ(before, point.x, point.y, point.z);
      normals.setXYZ(after, point.x, point.y, point.z);
    }
  }
  geometry.computeBoundingSphere();
  return geometry;
}
