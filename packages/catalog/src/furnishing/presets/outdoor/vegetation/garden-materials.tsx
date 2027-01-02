import { ToonMaterial, type useGardenMaps } from "@cabane/engine";
import { DoubleSide } from "three";

type GardenMaps = ReturnType<typeof useGardenMaps>;

export function TreeBark({ maps, fluted = false }: { maps: GardenMaps; fluted?: boolean }) {
  const { bark, normal } = maps;
  // The olive mesh already shades the flutes with vertex colours. Lift the
  // scan there so we keep that shading without tinting the trunk twice.
  return (
    <ToonMaterial
      key={`${bark?.id}-${normal?.id}`}
      color={fluted ? (bark ? [1.38, 1.97, 2.85] : "white") : bark ? "#cbb89e" : "#896547"}
      defines={bark ? { CABANE_TREE_BARK: 1 } : {}}
      vertexColors={fluted}
      map={bark ?? null}
      normalMap={normal ?? null}
      normalScale={[0.49, 0.49]}
    />
  );
}

export function GardenLeaves({ maps, tint }: { maps: GardenMaps; tint: string }) {
  const { leaves } = maps;
  return (
    <ToonMaterial
      key={leaves?.id ?? "plain"}
      finish={leaves ? "leaf" : undefined}
      vertexColors
      side={DoubleSide}
      map={leaves ?? null}
      alphaTest={leaves ? 0.38 : 0}
      color={leaves ? tint : "white"}
    />
  );
}
