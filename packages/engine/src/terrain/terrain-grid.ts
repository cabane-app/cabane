import type { TerrainSurface } from "./terrain-surface";

type Grade = Pick<NonNullable<TerrainSurface>, "gridX" | "gridZ" | "offsetAt">;

function progress(value: number, grid: readonly number[]) {
  const last = grid.length - 1;
  return Math.max(0, Math.min(last, ((value - grid[0]) * last) / (grid[last] - grid[0] || 1)));
}

/** Every rendered layer uses the same two planes per cell, including narrow partial
 * joins. The grade continues level beyond the grid along the clamped axis. */
export function terrainGrid(surface: Grade) {
  const { gridX, gridZ } = surface;
  const u = (x: number) => progress(x, gridX);
  const v = (z: number) => progress(z, gridZ);
  function cell(i: number, j: number) {
    const a = surface.offsetAt(gridX[i], gridZ[j]),
      b = surface.offsetAt(gridX[i + 1], gridZ[j]),
      c = surface.offsetAt(gridX[i], gridZ[j + 1]),
      d = surface.offsetAt(gridX[i + 1], gridZ[j + 1]);
    // Choose the upper diagonal on a saddle. A planar cell needs no extra clipping.
    const twist = a - b - c + d;
    return {
      diagonal:
        Math.abs(twist) < 1e-8
          ? null
          : (x: number, z: number) =>
              twist > 0 ? u(x) - i - (v(z) - j) : u(x) - i + (v(z) - j) - 1,
      height(gridU: number, gridV: number) {
        const s = gridU - i,
          t = gridV - j;
        const diagonal = twist > 0 ? Math.min(s, t) : Math.max(0, s + t - 1);
        return a + (b - a) * s + (c - a) * t + twist * diagonal;
      },
    };
  }
  const cells: ReturnType<typeof cell>[] = [];
  function cellAt(gridU: number, gridV: number) {
    const i = Math.min(Math.floor(gridU), gridX.length - 2);
    const j = Math.min(Math.floor(gridV), gridZ.length - 2);
    return (cells[j * (gridX.length - 1) + i] ??= cell(i, j));
  }
  return {
    diagonalAt: (x: number, z: number) => cellAt(u(x), v(z)).diagonal,
    heightAt: (x: number, z: number) => {
      const s = u(x),
        t = v(z);
      return cellAt(s, t).height(s, t);
    },
  };
}
