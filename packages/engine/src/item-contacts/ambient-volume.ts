import { Data3DTexture, LinearFilter, RedFormat, Vector3, type Mesh } from "three";
import type { WindowLight } from "../window-light";
import type { ReceiverGroup, ReceiverMesh } from "./contact-sources";

// An opaque surface blocks diffuse light below it. In contrast to the crisp
// contact of a foot, this includes raised seats, tabletops and overhangs.
function opaque(mesh: Mesh) {
  const m = mesh.material;
  return (
    !Array.isArray(m) &&
    !m.transparent &&
    m.opacity === 1 &&
    !m.alphaTest &&
    !m.alphaHash &&
    !("isShaderMaterial" in m) &&
    !("transmission" in m && m.transmission)
  );
}

const cap = 240;
const storeys = 28;

function grid(field: WindowLight) {
  const w = Math.min(cap, field.map.image.width * 2);
  const h = Math.min(cap, field.map.image.height * 2);
  const vertical = field.height / storeys;
  const scale = new Vector3(field.scale.x * w, field.scale.y * h, 1 / vertical);
  const offset = new Vector3(field.lower.x, field.lower.y, 0).multiply(scale);
  return { w, h, scale, offset, data: new Uint8Array(w * h * storeys) };
}
type Grid = ReturnType<typeof grid>;

// Project triangles into horizontal slices. Using the per-part boxes as
// blockers would fill the air between all the legs of a merged chair.
function* rasterize(volume: Grid, { mesh, matrix }: ReceiverMesh) {
  const { w, h, scale, offset, data } = volume;
  const { index, attributes, drawRange } = mesh.geometry;
  const read = (point: Vector3, i: number) => {
    point.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(matrix);
    point.set(point.x, point.z, point.y).multiply(scale).sub(offset);
  };
  const end = Math.min(
    index?.count ?? attributes.position.count,
    drawRange.start + drawRange.count,
  );
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  for (let i = drawRange.start; i + 2 < end; i += 3) {
    if ((i - drawRange.start) % 3072 === 0) yield;
    read(a, i);
    read(b, i + 1);
    read(c, i + 2);
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 0.5));
    const x1 = Math.min(w - 1, Math.floor(Math.max(a.x, b.x, c.x) - 0.5));
    if (x1 < x0) continue;
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5));
    const y1 = Math.min(h - 1, Math.floor(Math.max(a.y, b.y, c.y) - 0.5));
    if (y1 < y0) continue;
    b.sub(a);
    c.sub(a);
    const det = b.x * c.y - b.y * c.x;
    if (Math.abs(det) < 1e-7) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - a.x,
          dy = y + 0.5 - a.y;
        const u = (dx * c.y - dy * c.x) / det;
        const v = (dy * b.x - dx * b.y) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = Math.floor(a.z + u * b.z + v * c.z);
        if (z >= 0 && z < storeys) data[(z * h + y) * w + x] = 255;
      }
  }
}

function* diffuse({ w, h, data }: Grid) {
  const size = w * h;
  const scratch = new Uint16Array(size);
  // A separable tent filter broadens the shadow as the gap increases.
  for (let layer = storeys - 2; layer >= 0; layer--) {
    const next = (layer + 1) * size;
    for (let i = 0; i < size; i++) {
      const x = i % w,
        k = next + i;
      scratch[i] =
        data[k] * 3 +
        (x > 0 ? data[k - 1] * 2 : 0) +
        (x > 1 ? data[k - 2] : 0) +
        (x < w - 1 ? data[k + 1] * 2 : 0) +
        (x < w - 2 ? data[k + 2] : 0);
    }
    for (let i = 0; i < size; i++) {
      const sum =
        scratch[i] * 3 +
        (i >= w ? scratch[i - w] * 2 : 0) +
        (i >= 2 * w ? scratch[i - 2 * w] : 0) +
        (i < size - w ? scratch[i + w] * 2 : 0) +
        (i < size - w * 2 ? scratch[i + w * 2] : 0);
      const k = layer * size + i;
      data[k] = Math.max(data[k], Math.round(sum * (0.895 / 81)));
    }
    yield;
  }
}

/** Time-sliced once for static furnishing geometry on the current Walk floor.
 * The single-channel volume stays under 1.6 MiB, independent of screen size. */
export function* bakeAmbientVolume(groups: Iterable<ReceiverGroup>, field: WindowLight) {
  const volume = grid(field);
  for (const group of groups) {
    if (group.bounds.max.y < 0.055 || group.bounds.min.y >= field.height) continue;
    for (const part of group.meshes) {
      if (!opaque(part.mesh) || part.bounds.max.y < 0.055 || part.bounds.min.y >= field.height)
        continue;
      yield* rasterize(volume, part);
    }
    yield;
  }
  yield* diffuse(volume);
  const { data, w, h } = volume;
  const texture = new Data3DTexture(data, w, h, storeys);
  texture.format = RedFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
