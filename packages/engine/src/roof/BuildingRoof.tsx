import { useContext, useEffect, useMemo } from "react";
import { DoubleSide, type MeshStandardMaterial } from "three";
import { useWallFaceMaterial } from "../architecture-scene/wall-surface-textures";
import { ArchitecturalMaterial } from "../architecture-scene/ArchitecturalMaterial";
import { useGraphicsFeature } from "../graphics-features";
import type { HomeManifest } from "../types";
import { ToonMaterial } from "../rendering";
import { buildRoofGeometries } from "./roof-geometry";
import { DEFAULT_ROOF_SETTINGS } from "./roof-settings";
import { SceneStyleContext } from "../scene-style";
import { roofFinish } from "./roof-finish";
import { withStockShadowDepth } from "../shadow-map-cache";
import { useScannedFinish } from "../scanned-finishes";

function registerRoofFinish(material: MeshStandardMaterial | null) {
  if (material) withStockShadowDepth(material);
}

export function BuildingRoof({ manifest }: { manifest: HomeManifest }) {
  const settings = manifest.home.roof ?? DEFAULT_ROOF_SETTINGS;
  const style = useContext(SceneStyleContext);
  const detailed = useGraphicsFeature("finishes") && style === "default";
  const geometry = useMemo(
    () =>
      buildRoofGeometries(
        manifest.floors.filter((floor) => !floor.belowGround),
        settings,
        manifest.home.palette.exterior,
        manifest.home.palette.interior,
        detailed,
      ),
    // Roof color is applied to materials separately; only direction affects its geometry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      manifest.floors,
      settings.direction,
      manifest.home.palette.exterior,
      manifest.home.palette.interior,
      detailed,
    ],
  );
  const wallSurfaces = geometry.infill.surfaces;
  const faceMaterial = useWallFaceMaterial(wallSurfaces);
  const receiveSun = useGraphicsFeature("lighting");
  const grain = useScannedFinish(detailed ? "surface-stone" : undefined);
  useEffect(
    () => () => {
      geometry.top.dispose();
      geometry.edges.dispose();
      geometry.infill.dispose();
    },
    [geometry],
  );
  return (
    <group name="building-roof">
      <mesh name="roof-slopes" geometry={geometry.top} castShadow receiveShadow>
        {detailed ? (
          <meshStandardMaterial
            key={grain ? "grain" : "smooth"}
            ref={registerRoofFinish}
            roughnessMap={grain ?? null}
            color={settings.color}
            side={DoubleSide}
            roughness={0.57}
            metalness={0.13}
            onBeforeCompile={roofFinish}
          />
        ) : (
          <ToonMaterial color={settings.color} side={DoubleSide} />
        )}
      </mesh>
      <mesh name="roof-edges" geometry={geometry.edges} castShadow receiveShadow>
        <ArchitecturalMaterial
          color={settings.edgeColor}
          roughness={0.58}
          side={DoubleSide}
          vertexColors={detailed}
        />
      </mesh>
      <mesh
        key={wallSurfaces.length}
        name="roof-wall-infill"
        geometry={geometry.infill}
        castShadow
        receiveShadow={receiveSun}
      >
        {wallSurfaces.map(({ finish }, index) => {
          const material = faceMaterial(finish);
          return (
            <ArchitecturalMaterial
              key={`${index}-${material.map ? "pattern" : "solid"}`}
              {...(wallSurfaces.length > 1 ? { attach: `material-${index}` } : {})}
              {...material}
              vertexColors
              side={DoubleSide}
            />
          );
        })}
      </mesh>
    </group>
  );
}
