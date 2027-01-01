import { useSyncExternalStore } from "react";
import { ClampToEdgeWrapping, NoColorSpace, SRGBColorSpace, type Texture } from "three";
import { scan } from "../scanned-finishes";
import daySkyUrl from "./assets/day-sky.webp?url";
import fellUrl from "./assets/fell.webp?url";
import grassUrl from "./assets/lawn-detail.webp?url";
import meadowUrl from "./assets/meadow.webp?url";
import stoneNormalUrl from "./assets/mossy-stone-normal.webp?url";
import stoneUrl from "./assets/mossy-stone.webp?url";
import nightSkyUrl from "./assets/night-sky.webp?url";
import heightsUrl from "./assets/pasture-heights.png?url";
import duffNormalUrl from "./assets/understory-ground-normal.webp?url";
import duffUrl from "./assets/understory-ground.webp?url";
import skylightUrl from "./assets/skylight.webp?url";
import groveUrl from "./assets/garden-reflection.webp?url";

const clampSky = (texture: Texture) => {
  texture.wrapT = ClampToEdgeWrapping;
};

export const planetScans = {
  // Projected oak and ash leaves at three penumbra widths, in linear light.
  skylight: scan(skylightUrl, 1, NoColorSpace, (texture) => {
    texture.anisotropy = 1;
  }),
  daySky: scan(daySkyUrl, 1, SRGBColorSpace, clampSky),
  grove: scan(groveUrl, 1, SRGBColorSpace, clampSky),
  nightSky: scan(nightSkyUrl, 1, SRGBColorSpace, clampSky),
  heights: scan(heightsUrl, 1, NoColorSpace, (texture) => {
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  }),
  meadow: scan(meadowUrl, 1, SRGBColorSpace, (texture) => {
    texture.anisotropy = 2;
  }),
  fell: scan(fellUrl),
  grass: scan(grassUrl, 1, NoColorSpace),
  stone: scan(stoneUrl),
  stoneNormal: scan(stoneNormalUrl, 1, NoColorSpace),
  duff: scan(duffUrl),
  duffNormal: scan(duffNormalUrl, 1, NoColorSpace),
};

const scans = Object.values(planetScans);
const subscribe = (notify: () => void) => {
  const releases = scans.map((source) => source.subscribe(notify));
  return () => releases.forEach((release) => release());
};
// A failed scan settles to undefined and the landscape uses its fallback.
const settled = () => scans.every((source) => source.snapshot() !== null);

export function usePlanetScansReady() {
  return useSyncExternalStore(subscribe, settled, () => false);
}
