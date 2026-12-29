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

#ifdef CABANE_OAK_HORIZONTAL
  #define CABANE_OAK
#endif
#if defined(CABANE_LINEN) || defined(CABANE_RATTAN) || defined(CABANE_OAK) || defined(CABANE_STONE) || defined(CABANE_TERRACOTTA)
  #define CABANE_GRAIN
  // Box projection keeps a physical weave on both shaped cushions and the
  // world-space batches, including meshes without any texture coordinates.
  vec3 cabaneSample(vec3 p, vec3 n) {
    vec3 w=n*n; w*=w; w*=w;
    w/=max(dot(w,vec3(1.)),.0001);
    #ifdef CABANE_OAK_HORIZONTAL
      return texture2D(cabaneGrain,p.yz).rgb*w.x
           + texture2D(cabaneGrain,p.xz).rgb*w.y
           + texture2D(cabaneGrain,p.yx).rgb*w.z;
    #else
    return texture2D(cabaneGrain,p.zy).rgb*w.x
         + texture2D(cabaneGrain,p.xz).rgb*w.y
         + texture2D(cabaneGrain,p.xy).rgb*w.z;
    #endif
  }
#endif
`;

const surface = /* glsl */ `
  vec3 roomNormal = inverseTransformDirection(normal,viewMatrix);
  vec3 roomPos = cameraPosition - vViewPosition * mat3(viewMatrix);
  #ifdef CABANE_GRAIN
    if (cabaneDetail) {
      // The neutral scan stores relief as chroma around its luminance.
      #if defined(CABANE_LINEN) || defined(CABANE_RATTAN)
        float repeatM = 0.58, contrast = 1.30, relief = .51;
      #elif defined(CABANE_OAK)
        float repeatM = 1.25, contrast = .91, relief = .13;
      #elif defined(CABANE_STONE)
        float repeatM = 2.18, contrast = .34, relief = .07;
      #else
        float repeatM = .46, contrast = .51, relief = .24;
      #endif
      vec3 scan = cabaneSample(roomPos/repeatM,roomNormal);
      float grain=dot(scan,vec3(.2126,.7152,.0722));
      vec2 slope=scan.rb-vec2(grain);
      vec3 warp = vec3(slope.x,slope.y,slope.x*abs(roomNormal.x)+slope.y*abs(roomNormal.y));
      normal=normalize(normal+mat3(viewMatrix)*warp*relief);
      diffuseColor.rgb*=max(.52,1.+contrast*(grain-.502));
    }
  #endif
`;

const indirect = /* glsl */ `
  // Sample sky visibility in metres, independent of resolution and camera.
  vec3 roomView=normalize(vViewPosition) * mat3(viewMatrix);
  vec3 facing=inverseTransformDirection(normal, viewMatrix);
  float cabaneGrazing=pow(1.-clamp(dot(facing,roomView),0.,1.),4.);
  vec3 windowRadiance=vec3(0.);
  float windowSpec=0.;
  float day=0.;
  #if NUM_DIR_LIGHTS > 0
    day=clamp(directionalLights[0].color.r/2.8,0.,1.);
  #endif
  if (cabaneWalk && day>0.) {
    vec3 cell=(roomPos.xzy+roomNormal.xzy*.055-cabaneLower)*cabaneScale;
    vec4 field=texture(cabaneField,clamp(cell,0.,1.));
    float indoor=smoothstep(.01,.062,field.a)*step(0.,cell.z)*step(cell.z,1.);
    float flux=max(0.,(field.a*255.-16.)/239.);
    vec3 direction=(field.rgb*255.-128.)/126.;
    float sky=length(direction);
    vec3 incoming=direction/max(.001,sky);
    float diffuse=max(0.,dot(incoming,facing))*flux;
    // A broad source spans more of the reflection as the surface approaches it.
    float highlight=max(0.,dot(reflect(-roomView,facing),incoming));
    windowSpec=pow(highlight,mix(42.,6.,flux))*flux*indoor*day;
    vec3 bounce=vec3(1.,.874,.749)*(.080+.43*flux);
    windowRadiance=(bounce+vec3(1.,.96,.89)*(1.96*diffuse))*indoor*day;
    // Cooler skylight outdoors, warm bounced light on enclosed surfaces.
    reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.59,.44,.33),indoor*day);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRadiance;
  }
  #if defined(CABANE_METAL) || defined(CABANE_GLASS) || defined(CABANE_MIRROR) || defined(CABANE_CERAMIC) || defined(CABANE_STONE) || defined(CABANE_OAK) || defined(CABANE_LINEN) || defined(CABANE_LEAF)
    if(cabaneDetail){
      vec3 reflected=reflect(-roomView,facing);
      #if defined(CABANE_METAL)
        float band=smoothstep(.73,.92,abs(reflected.y))+1.2*smoothstep(.965,.99,abs(reflected.x))+.7*smoothstep(.935,.995,abs(reflected.z));
        reflectedLight.indirectDiffuse*=1.-.78*day;
        reflectedLight.directDiffuse*=1.-.54*day;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(day*(band+.052)+3.6*windowSpec);
      #elif defined(CABANE_GLASS) || defined(CABANE_MIRROR)
        reflectedLight.indirectDiffuse+=vec3(.92,.958,1.)*(.25*cabaneGrazing*day+windowSpec);
      #elif defined(CABANE_LINEN)
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.24*cabaneGrazing*(.17+day));
      #elif defined(CABANE_CERAMIC)
        reflectedLight.indirectDiffuse+=vec3(1.)*(.76*windowSpec+.17*day*cabaneGrazing);
      #else
        reflectedLight.indirectDiffuse+=vec3(1.)*(.31*windowSpec+.08*day*cabaneGrazing);
      #endif
    }
  #endif
  if(cabaneWalk && cabaneVolume){
    vec3 surfaceProbe=roomPos+roomNormal*.124;
    vec3 uvw=vec3((surfaceProbe.xz-cabaneLower.xy)*cabaneScale.xy,
                  (surfaceProbe.y-cabaneElevation)/cabaneHeight);
    if(all(greaterThanEqual(uvw,vec3(0.))) && all(lessThanEqual(uvw,vec3(1.)))){
      float occluded=texture(cabaneOcclusion,uvw).r*(.36+.64*max(0.,roomNormal.y));
      reflectedLight.indirectDiffuse*=1.-occluded*vec3(.69,.73,.77);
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
