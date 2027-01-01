import { finishProjection, finishResponse, surface } from "./interior-finishes";
import { daylightProbe, windowLightResponse } from "./interior-daylight";
import {
  ShaderChunk,
  Matrix4,
  Vector3,
  type Material,
  type Scene,
  type Texture,
  type Data3DTexture,
} from "three";
import type { WindowLight } from "./window-light";
import type { MirrorImage } from "./planar-mirror";

type SurfaceMaps = Partial<Record<string, Texture | null | undefined>>;
export type InteriorLighting = {
  canopy?: { map: Texture; base: number; grove: Texture | null } | undefined;
  windows?: WindowLight | undefined;
  maps?: SurfaceMaps | undefined;
  mirror?: MirrorImage | undefined;
  occlusion?: Data3DTexture | undefined;
};
export const interiors = new WeakMap<Scene, InteriorLighting>();

export function interiorUniforms() {
  return {
    cabaneField: { value: null as Data3DTexture | null },
    cabaneCanopy: { value: null as Texture | null },
    cabaneGrove: { value: null as Texture | null },
    cabaneHasGrove: { value: false },
    cabaneCanopyWeight: { value: 0 },
    cabaneOcclusion: { value: null as Data3DTexture | null },
    cabaneVolume: { value: false },
    cabaneElevation: { value: 0 },
    cabaneHeight: { value: 1 },
    cabaneLower: { value: new Vector3() },
    cabaneScale: { value: new Vector3() },
    cabaneWalk: { value: false },
    cabaneGrain: { value: null as Texture | null },
    cabaneDetail: { value: false },
    cabaneReflection: { value: null as Texture | null },
    cabaneProject: { value: new Matrix4() },
    cabaneSilver: { value: false },
  };
}

type Uniforms = ReturnType<typeof interiorUniforms>;
export function bindInterior(u: Uniforms, scene: Scene, material: Material) {
  const state = interiors.get(scene);
  const field = state?.windows;
  u.cabaneWalk.value = !!field;
  u.cabaneField.value = field?.map ?? null;
  const canopy = state?.canopy;
  u.cabaneCanopy.value = canopy?.map ?? null;
  u.cabaneGrove.value = canopy?.grove ?? null;
  u.cabaneHasGrove.value = !!canopy?.grove;
  u.cabaneCanopyWeight.value =
    field && canopy ? Math.max(0, Math.min(1, (8 - (field.elevation - canopy.base)) / 5)) : 0;
  u.cabaneVolume.value = !!state?.occlusion;
  u.cabaneOcclusion.value = state?.occlusion ?? null;
  if (field) {
    u.cabaneElevation.value = field.elevation;
    u.cabaneHeight.value = field.height;
    u.cabaneLower.value = field.lower;
    u.cabaneScale.value = field.scale;
  }
  const key = material.userData.cabaneFinish as string | undefined;
  if (key === "mirror") {
    const image = state?.mirror;
    u.cabaneSilver.value = image?.material === material;
    u.cabaneReflection.value = image?.texture ?? null;
    if (image) u.cabaneProject.value = image.projection;
  }
  u.cabaneGrain.value = key ? (state?.maps?.[key] ?? null) : null;
  u.cabaneDetail.value = !!state?.maps && !!key && (!(key in state.maps) || !!u.cabaneGrain.value);
}

const declarations = /* glsl */ `
#define CABANE_INTERIOR
uniform highp sampler3D cabaneField;
uniform sampler2D cabaneCanopy;
uniform sampler2D cabaneGrove;
uniform bool cabaneHasGrove;
uniform float cabaneCanopyWeight;
uniform highp sampler3D cabaneOcclusion;
uniform bool cabaneVolume;
uniform float cabaneElevation;
uniform float cabaneHeight;
uniform vec3 cabaneLower;
uniform vec3 cabaneScale;
uniform bool cabaneWalk;
uniform bool cabaneDetail;
uniform sampler2D cabaneGrain;
#ifdef CABANE_MIRROR
  uniform bool cabaneSilver;
  uniform mat4 cabaneProject;
  uniform sampler2D cabaneReflection;
#endif

${finishProjection}
`;

const indirect = /* glsl */ `
  ${windowLightResponse}
  ${finishResponse}
  if(cabaneWalk && cabaneVolume){
    vec3 surfaceProbe=roomPos+roomNormal*.095;
    vec3 uvw=vec3((surfaceProbe.xz-cabaneLower.xy)*cabaneScale.xy,
                  (surfaceProbe.y-cabaneElevation)/cabaneHeight);
    if(all(greaterThanEqual(uvw,vec3(0.))) && all(lessThanEqual(uvw,vec3(1.)))){
      float occluded=texture(cabaneOcclusion,uvw).r*(.54+.46*max(0.,roomNormal.y));
      reflectedLight.indirectDiffuse*=1.-occluded*vec3(.88,.9,.93);
      reflectedLight.indirectSpecular*=1.-occluded*.56;
    }
  }
`;

const softDiffuse = ShaderChunk.lights_toon_pars_fragment.replace(
  "getGradientIrradiance( geometryNormal, directLight.direction )",
  "(cabaneWalk ? vec3(saturate(dot(geometryNormal,directLight.direction))) : getGradientIrradiance(geometryNormal,directLight.direction))",
);

const silveredGlass = /* glsl */ `
  #ifdef CABANE_MIRROR
    if (cabaneSilver) {
      vec4 clip=cabaneProject*vec4(roomPos,1.);
      vec2 uv=clip.xy/clip.w*.5+.5;
      outgoingLight = texture2D(cabaneReflection,uv).rgb*vec3(.90,.93,.91)+.025*outgoingLight;
    }
  #endif
`;

export function applyInteriorShading(
  shader: Parameters<Material["onBeforeCompile"]>[0],
  uniforms: Uniforms,
) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader =
    declarations +
    shader.fragmentShader
      .replace("#include <lights_toon_pars_fragment>", softDiffuse)
      .replace("#include <opaque_fragment>", silveredGlass + "\n#include <opaque_fragment>")
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n" + surface + daylightProbe,
      )
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + indirect);
}
