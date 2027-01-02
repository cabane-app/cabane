import { terrainGrid } from "../terrain/terrain-grid";
import type { TerrainSurface } from "../terrain/terrain-surface";

/** Fringes, blades and chips sit on the rendered terrain, including inside a cell. */
export function turfGradeSampler(terrain: NonNullable<TerrainSurface>) {
  if (terrain.gridX && terrain.gridZ) return terrainGrid(terrain).heightAt;
  return (x: number, z: number) => terrain.offsetAt(x, z);
}
