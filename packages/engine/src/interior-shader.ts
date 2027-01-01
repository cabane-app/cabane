import { finishProjection, finishResponse, surface } from "./interior-finishes";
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
  windows?: WindowLight | undefined;
  maps?: SurfaceMaps | undefined;
  mirror?: MirrorImage | undefined;
  occlusion?: Data3DTexture | undefined;
};
export const interiors = new WeakMap<Scene, InteriorLighting>();

export function interiorUniforms() {
  return {
    cabaneField: { value: null as Data3DTexture | null },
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
  // Sample sky visibility in metres, independent of resolution and camera.
  vec3 roomView=(isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)) * mat3(viewMatrix);
  vec3 facing=inverseTransformDirection(normal, viewMatrix);
  float cabaneGrazing=pow(1.-clamp(dot(facing,roomView),0.,1.),4.);
  vec3 windowRadiance=vec3(0.);
  float windowSpec=0.;
  float day=0.;
  #if NUM_DIR_LIGHTS > 0
    day=clamp(directionalLights[0].color.r/2.8,0.,1.);
  #endif
  vec3 cell=(roomPos.xzy+roomNormal.xzy*.055-cabaneLower)*cabaneScale;
  if (cabaneWalk && day>0. && all(lessThan(abs(cell.xy-.5),vec2(.5))) && cell.z>0. && cell.z<1.08) {
    vec4 field=texture(cabaneField,clamp(cell,0.,1.));
    float indoor=smoothstep(.01,.062,field.a)*smoothstep(0.,.04,cell.z)*(1.-smoothstep(.95,1.08,cell.z));
    float flux=max(0.,(field.a*255.-16.)/239.);
    vec3 direction=(field.rgb*255.-128.)/126.;
    float sky=length(direction);
    vec3 incoming=direction/max(.001,sky);
    // Opposing windows still add diffuse light but should not act as a
    // single hard, randomly oriented emitter as their directions cancel.
    float focus=clamp(sky/max(.001,flux),0.,1.);
    float diffuse=mix(.28,max(0.,dot(incoming,facing)),focus)*flux;
    // A broad source spans more of the reflection as the surface approaches it.
    float highlight=max(0.,dot(reflect(-roomView,facing),incoming));
    windowSpec=pow(highlight,mix(42.,6.,flux))*sky*indoor*day;
    // Warm reflected light from the floor on downward-facing surfaces.
    float underside=max(0.,-roomNormal.y);
    vec3 bounce=vec3(1.,.78,.59)*(.038+.205*flux+underside*(.085+.21*flux));
    windowRadiance=(bounce+mix(vec3(.94,.96,1.),vec3(1.,.76,.58),underside)*(1.43*diffuse))*indoor*day;
    // Cooler skylight outdoors, warm bounced light on enclosed surfaces.
    reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.41,.36,.33),indoor*day);
    #ifdef STANDARD
      reflectedLight.indirectDiffuse+=material.diffuseContribution*windowRadiance;
    #else
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRadiance;
    #endif
  }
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
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + surface)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + indirect);
}
