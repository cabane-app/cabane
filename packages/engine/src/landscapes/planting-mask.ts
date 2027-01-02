import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Vector4, type Scene } from "three";
import type { FieldPlot } from "./country-survey";
import type { gardenLayout } from "./garden-layout";

/** The lawn and surrounding landscape are siblings in the same canvas. */
export const parcelBeds = new WeakMap<Scene, ReturnType<typeof plantingMask>>();

/** The soil, leaf litter and shorter grasses follow the same planting pockets. */
export function plantingMask(
  plot: FieldPlot,
  layout: ReturnType<typeof gardenLayout>,
  radius: number,
) {
  const lot = plot.plantingLot,
    width = Math.max(lot.width + 52, 2.1 * radius),
    depth = Math.max(lot.depth + 52, 2.1 * radius);
  const left = lot.centerX - width / 2,
    top = lot.centerZ - depth / 2;
  const density = layout.beds.length || plot.site?.edges.length ? 5 : 3;
  const w = Math.max(32, Math.min(704, Math.ceil(width * density))),
    h = Math.max(32, Math.min(704, Math.ceil(depth * density)));
  const pixels = new Uint8Array(w * h * 4);
  function footprint(
    x: number,
    z: number,
    rx: number,
    rz: number,
    channel: number,
    amount: number,
  ) {
    const u = ((x + plot.surveyX - left) / width) * w,
      v = ((z + plot.surveyZ - top) / depth) * h,
      sx = (rx * w) / width,
      sz = (rz * h) / depth;
    for (let y = Math.max(0, Math.floor(v - sz)); y < Math.min(h, v + sz); y++) {
      for (let i = Math.max(0, Math.floor(u - sx)); i < Math.min(w, u + sx); i++) {
        const cover = Math.max(0, 1 - ((i + 0.5 - u) / sx) ** 2 - ((y + 0.5 - v) / sz) ** 2);
        const n = (y * w + i) * 4 + channel;
        pixels[n] = Math.max(pixels[n], Math.round(255 * amount * cover * cover * (3 - 2 * cover)));
      }
    }
  }
  for (const d of layout.drifts) footprint(d.x, d.z, d.rx * 1.12, d.rz * 1.12, 0, d.cover ?? 0.72);
  for (const [x, z] of layout.beds) footprint(x, z, 0.85, 0.85, 3, 1);
  // Fine contacts live in the existing mask. Stamp along actual walls and
  // hedges and pool rims, including sides facing away from the property.
  for (const { from, to, offset, out, pool } of plot.site?.edges ?? []) {
    const dx = to[0] - from[0],
      dz = to[1] - from[1];
    const steps = Math.max(1, Math.min(1024, Math.ceil(Math.hypot(dx, dz) / 0.24)));
    const shade = offset + (pool === "flush" ? 0.24 : out ? 0.39 : 0.62);
    for (let i = 0; i <= steps; i++) {
      const x = from[0] + (dx * i) / steps - plot.surveyX,
        z = from[1] + (dz * i) / steps - plot.surveyZ;
      footprint(x, z, shade, shade, 1, out || pool === "flush" ? 0.52 : 0.92);
      if (!out && !pool) footprint(x, z, shade * 1.4, shade * 1.4, 0, 0.55);
    }
  }
  for (const { at, radius } of plot.site?.canopies ?? []) {
    const x = at[0] - plot.surveyX,
      z = at[1] - plot.surveyZ;
    footprint(x, z, radius * 1.3, radius * 1.25, 2, 0.65);
    footprint(x, z, 0.64 + radius * 0.26, 0.57 + radius * 0.26, 1, 1);
    footprint(x, z, radius * 1.12, radius * 0.97, 0, 0.86);
  }
  for (const p of [...layout.ferns, ...layout.sedges, ...layout.rosettes]) {
    footprint(p.x, p.z, 0.14 + p.size * 0.42, 0.15 + p.size * 0.45, 1, 0.62);
  }
  const trees = layout.trees;
  for (const tree of trees) {
    footprint(tree.x, tree.z, tree.size * 0.65, tree.size * 0.55, 2, 0.89);
  }
  for (const p of [...trees, ...layout.shrubs, ...layout.stones]) {
    footprint(p.x, p.z, 0.22 + p.size * 0.41, 0.24 + p.size * 0.38, 1, 0.81);
    footprint(p.x, p.z, 0.5 + p.size * 0.29, 0.42 + p.size * 0.3, 0, 0.85);
  }
  const texture = new DataTexture(pixels, w, h);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  function shelterAt(x: number, z: number) {
    const u = Math.floor(((x + plot.surveyX - left) * w) / width);
    const v = Math.floor(((z + plot.surveyZ - top) * h) / depth);
    if (u < 0 || u >= w || v < 0 || v >= h) return 0;
    return pixels[(v * w + u) * 4 + 2] / 255;
  }
  return { texture, bounds: new Vector4(left, top, width, depth), shelterAt };
}
