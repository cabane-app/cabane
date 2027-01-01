import { DataTexture, LinearFilter, RedFormat, Vector4 } from "three";

/** A metre of inward clearance for the waterline and near-wall attenuation.
 * The fragment cost is one lookup even for long, concave pool outlines. */
export function poolEdgeMap(ring: [number, number][]) {
  const xs = ring.map(([x]) => x),
    zs = ring.map(([, z]) => z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const spanX = Math.max(...xs) - x0,
    spanZ = Math.max(...zs) - z0;
  const width = Math.min(192, Math.ceil(spanX * 32) + 1);
  const height = Math.min(192, Math.ceil(spanZ * 32) + 1);
  const pixels = new Uint8Array(width * height).fill(255);
  const sx = (width - 1) / spanX,
    sz = (height - 1) / spanZ;
  ring.forEach(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    const dx = bx - ax,
      dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    const left = Math.max(0, Math.floor((Math.min(ax, bx) - x0 - 1) * sx));
    const right = Math.min(width - 1, Math.ceil((Math.max(ax, bx) - x0 + 1) * sx));
    const top = Math.max(0, Math.floor((Math.min(az, bz) - z0 - 1) * sz));
    const bottom = Math.min(height - 1, Math.ceil((Math.max(az, bz) - z0 + 1) * sz));
    for (let row = top; row <= bottom; row++) {
      const z = z0 + row / sz - az;
      for (let col = left; col <= right; col++) {
        const x = x0 + col / sx - ax;
        const along = Math.max(0, Math.min(1, (x * dx + z * dz) / lengthSq));
        const distance = Math.sqrt((x - dx * along) ** 2 + (z - dz * along) ** 2);
        const offset = row * width + col;
        pixels[offset] = Math.min(pixels[offset], Math.round(distance * 255));
      }
    }
  });
  const map = new DataTexture(pixels, width, height, RedFormat);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  const uv = new Vector4(
    sx / width,
    sz / height,
    (0.5 - x0 * sx) / width,
    (0.5 - z0 * sz) / height,
  );
  return { map, uv };
}
