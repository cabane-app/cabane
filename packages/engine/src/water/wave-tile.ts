import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";

/** Integer wave vectors give a seamless tile. RG store the surface gradient,
 * B the thin lines where the refracted rays converge, A the crest height. */
function buildWaveTile() {
  const size = 128;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const bands = [
    [2, -3],
    [3, 1],
    [1, 4],
    [-4, 3],
    [5, 2],
    [6, -5],
    [2, 7],
    [8, 1],
    [-7, -3],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let dx = 0,
        dy = 0,
        xx = 0,
        xy = 0,
        yy = 0,
        height = 0;
      for (const [u, v] of bands) {
        const angle = ((x * u + y * v) * 2 * Math.PI) / size + u * v;
        const amplitude = 1 / (u * u + v * v);
        const slope = Math.cos(angle) * amplitude;
        const h = Math.sin(angle) * amplitude;
        dx += u * slope;
        dy += v * slope;
        xx -= u * u * h;
        xy -= u * v * h;
        yy -= v * v * h;
        height += h;
      }
      // Jacobian of the projected ray footprint, broadened to pixel size.
      const area = (1 + xx * 0.53) * (1 + yy * 0.53) - (xy * 0.53) ** 2;
      const offset = (y * size + x) * 4;
      pixels[offset] = 128 + dx * 145;
      pixels[offset + 1] = 128 + dy * 145;
      pixels[offset + 2] = 255 / (1 + 52 * area * area);
      pixels[offset + 3] = 128 + height * 365;
    }
  }
  const tile = new DataTexture(new Uint8Array(pixels.buffer), size, size);
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.magFilter = LinearFilter;
  tile.minFilter = LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

let waves: DataTexture | undefined;
export const waveTile = () => (waves ??= buildWaveTile());

let users = 0;
export function retainWaves() {
  users++;
  return () => {
    if (--users === 0) {
      waves?.dispose();
      waves = undefined;
    }
  };
}
