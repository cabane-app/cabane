import { useCallback, useContext, type ComponentProps, type RefCallback } from "react";
import type { MeshStandardMaterial, MeshToonMaterial } from "three";
import { ToonMaterial } from "../rendering";
import { useGraphicsFeature } from "../graphics-features";
import { SceneStyleContext } from "../scene-style";
import { ceramicGlaze } from "../floor-finishes/ceramic-tile";
import { surfaceDetail } from "../floor-finishes/surface-detail";
import { withStockShadowDepth } from "../shadow-map-cache";

type SurfaceProps = Pick<
  ComponentProps<"meshStandardMaterial">,
  | "attach"
  | "aoMap"
  | "alphaMap"
  | "transparent"
  | "depthWrite"
  | "color"
  | "map"
  | "normalMap"
  | "bumpMap"
  | "bumpScale"
  | "roughnessMap"
  | "vertexColors"
  | "side"
  | "polygonOffset"
  | "polygonOffsetFactor"
  | "polygonOffsetUnits"
> & {
  roughness?: number;
  feature?: "finishes" | "grounds";
  turf?: boolean;
  tileColumns?: 2 | 4 | undefined;
  detail?: keyof typeof surfaceDetail | undefined;
  ref?: RefCallback<MeshStandardMaterial | MeshToonMaterial>;
};

// Break up the 2.5 m repeat across large gardens. The lawn and the feathered
// edges sample the same scan in world space, including on sloped terrain.
const turfVariation: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
    #ifdef USE_MAP
      vec2 patchUv = mat2(0.12, 0.09, -0.09, 0.12) * vMapUv;
      float cover = texture2D(map, patchUv, 2.0).g;
      float sunBleached = smoothstep(0.67, 0.81, cover);
      diffuseColor.rgb *= mix(vec3(0.73, 0.87, 0.96), vec3(1.01, 1.05, 0.99), sunBleached);
    #endif`,
  );
};

/** Painted plaster, mineral surfaces and sealed wood share the scene light rig. */
export function ArchitecturalMaterial({
  roughness = 0.87,
  feature = "finishes",
  turf = false,
  tileColumns,
  detail,
  ...props
}: SurfaceProps) {
  const style = useContext(SceneStyleContext);
  const enabled = useGraphicsFeature(feature);
  const { ref } = props;
  const registerSurface = useCallback(
    (material: MeshStandardMaterial | null) => {
      if (material) withStockShadowDepth(material);
      return ref?.(material);
    },
    [ref],
  );
  const finish = tileColumns ? ceramicGlaze[tileColumns] : detail && surfaceDetail[detail];
  return style === "sims" || !enabled ? (
    <ToonMaterial {...props} />
  ) : (
    <meshStandardMaterial
      key={
        tileColumns
          ? `glaze-${tileColumns}-${Boolean(props.roughnessMap)}`
          : (detail ?? (props.bumpMap ? "relief" : "flat"))
      }
      {...props}
      roughness={roughness}
      {...(finish && { ...finish, ref: registerSurface })}
      {...(turf && props.map ? { onBeforeCompile: turfVariation } : {})}
    />
  );
}
