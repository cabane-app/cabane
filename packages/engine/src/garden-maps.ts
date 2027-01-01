import { useSyncExternalStore } from "react";
import { ClampToEdgeWrapping, NoColorSpace, SRGBColorSpace } from "three";
import { useGraphicsFeature } from "./graphics-features";
import { scan } from "./scanned-finishes";
import { useSceneStyle } from "./scene-style";
import ash from "./assets/finishes/ash-bough.webp?url";
import birch from "./assets/finishes/birch-bough.webp?url";
import birchBark from "./assets/finishes/birch-bark.webp?url";
import birchNormal from "./assets/finishes/birch-normal.webp?url";
import oak from "./assets/finishes/oak-bough.webp?url";
import trunk from "./assets/finishes/trunk.webp?url";
import normal from "./assets/finishes/trunk-normal.webp?url";

const bark = scan(trunk);
const relief = scan(normal, 1, NoColorSpace);
const silver = scan(birchBark);
const silverRelief = scan(birchNormal, 1, NoColorSpace);
const leafMap = (url: string) =>
  scan(url, 1, SRGBColorSpace, (texture) => {
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
    texture.anisotropy = 2;
  });
const sprays = { oak: leafMap(oak), ash: leafMap(ash), birch: leafMap(birch) };
const idle = { subscribe: () => () => {}, snapshot: () => undefined };

function useMap(source: ReturnType<typeof scan> | undefined) {
  const { subscribe, snapshot } = source ?? idle;
  return useSyncExternalStore(subscribe, snapshot, idle.snapshot);
}

/** Lightweight crops from the woodland kit for planted catalog specimens.
 * A missing texture keeps the original untextured crown or trunk. */
export function useGardenMaps(species: keyof typeof sprays | "shrub") {
  const natural = useSceneStyle() === "default";
  const grounds = useGraphicsFeature("grounds");
  const detailed =
    natural && grounds && typeof Image !== "undefined" && typeof document !== "undefined";
  const tree = detailed && species !== "shrub";
  const leaves = useMap(detailed ? sprays[species === "shrub" ? "ash" : species] : undefined);
  const trunk = useMap(tree ? (species === "birch" ? silver : bark) : undefined);
  const normal = useMap(tree ? (species === "birch" ? silverRelief : relief) : undefined);
  return {
    leaves,
    bark: trunk,
    normal,
    pending: leaves === null || trunk === null || normal === null,
  };
}
