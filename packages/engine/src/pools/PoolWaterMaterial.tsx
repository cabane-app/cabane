import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { DoubleSide, type MeshToonMaterial, type Texture, type Vector3 } from "three";
import { CountryLawnContext } from "../landscapes/CountryTurf";
import { planetScans } from "../landscapes/planet-scans";
import { ToonMaterial } from "../rendering";
import { waveTile, retainWaves } from "../water/wave-tile";
import type { poolEdgeMap } from "./pool-water-maps";
import { IMPACT_SECONDS, MAX_IMPACTS } from "./pool-impacts";

const noSky = { subscribe: () => () => {}, snapshot: () => null };

const declarations = /* glsl */ `
  varying vec2 vPoolPosition;
  uniform float poolTime;
  uniform float poolDepth;
  uniform sampler2D poolWaves;
  uniform bool poolClouds;
  uniform sampler2D poolSky;
  uniform sampler2D poolEdges;
  uniform vec4 poolEdgeUV;
  uniform vec3 poolHits[${MAX_IMPACTS}];
`;

// Keep the scene's existing shadows, dimming, tone mapping and foreground fades.
// Coordinates are XZ metres regardless of the authored plan scale.
const surface = /* glsl */ `
  vec2 poolP = vPoolPosition;
  float edge = texture2D(poolEdges, poolP * poolEdgeUV.xy + poolEdgeUV.zw).r;
  mat2 turn = mat2(.8, -.6, .6, .8);
  vec2 drift = poolP / 3.25 + vec2(.021, -.034) * poolTime;
  vec4 swell = texture2D(poolWaves, drift);
  vec2 grain = turn * poolP / 1.17 + vec2(-.042, .057) * poolTime;
  vec4 chop = texture2D(poolWaves, grain + .09 * swell.rg);
  vec2 slope = .21 * (swell.rg - .5) + .13 * ((chop.rg - .5) * turn);
  float foam = 0.;
  for (int i = 0; i < ${MAX_IMPACTS}; ++i) {
    vec3 impact = poolHits[i];
    float age = impact.z;
    if (age >= 0. && age < ${IMPACT_SECONDS}) {
      vec2 offset = poolP - impact.xy;
      float radius = length(offset);
      float front = radius - age * 1.32;
      float envelope = (1. - smoothstep(.02, .32, abs(front + .12)))
                     * (1. - smoothstep(.05, ${IMPACT_SECONDS}, age));
      float phase = front * 35. + (swell.a + .5 * chop.a - .75);
      slope += offset / max(.001, radius) * cos(phase) * .32 * envelope;
      foam += envelope * (.16 + .14 * sin(phase)) * (.6 + .8 * chop.a);
    }
  }

  vec3 poolN = normalize(vec3(-slope.x, 1., -slope.y));
  normal = mat3(viewMatrix) * poolN * faceDirection;
  vec3 poolV = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
  float facingWater = clamp(dot(normal, poolV), 0., 1.);
  float fresnel = .025 + .76 * pow(1. - facingWater, 4.);
  // Refracted path through the water column, shortened as the wall comes into view.
  vec3 ray = refract(-(poolV * mat3(viewMatrix)), poolN, .75);
  float path = min(poolDepth / max(.55, -ray.y), (.08 + edge * 1.85) / max(.01, length(ray.xz)));
  float transmission = exp(-.72 * path);
  vec2 shift = ray.xz * poolDepth;
  float caustic = texture2D(poolWaves, drift + shift / 3.25).b
                + .64 * texture2D(poolWaves, grain + turn * shift / 1.17).b;
  float contact = 1. - smoothstep(.008, .067, edge);
  foam += contact * smoothstep(.22, .76, .58 * chop.a + .42 * swell.a) * .58;

  vec3 body = mix(diffuseColor.rgb, vec3(.19, .74, .72), transmission);
  body *= .91 + .14 * swell.a + .09 * chop.a;
  body *= .83 + .17 * smoothstep(.01, .31, edge);
  diffuseColor.rgb = mix(body, vec3(.85, .96, .97), min(.84, foam));
  diffuseColor.a = mix(1. - .82 * transmission, .97, min(1., fresnel + foam));
`;

const sunlight = /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
    // Gated by direct lighting so wave highlights die away in shade.
    vec3 halfWater = normalize(poolV + directionalLights[0].direction);
    float specular = max(0., dot(normal, halfWater));
    float glitter = .76 * pow(specular, 94.) + 9. * pow(specular, 610.);
    outgoingLight += reflectedLight.directDiffuse * ((.36 + 1.4 * transmission) * caustic + glitter);
    float daylight = clamp(directionalLights[0].color.r / 2.8, 0., 1.);
    vec3 reflection = reflect(-poolV, normal) * mat3(viewMatrix);
    vec3 sky = mix(vec3(.74, .88, .98), vec3(.23, .53, .83), max(0., reflection.y));
    if (poolClouds) {
      vec2 uv = vec2(.57 + atan(reflection.z, reflection.x) / 6.283185,
                     .2 + .8 * asin(clamp(reflection.y, -.35, 1.)) / 1.570796);
      vec2 dx = dFdx(uv), dy = dFdy(uv);
      dx.x -= round(dx.x);
      dy.x -= round(dy.x);
      sky = textureGrad(poolSky, uv, dx, dy).rgb;
    }
    outgoingLight = mix(outgoingLight, mix(vec3(.025, .04, .075), sky, daylight), fresnel);
  #endif
`;

export function PoolWaterMaterial({
  edge,
  time,
  depth,
  hits,
}: {
  edge: ReturnType<typeof poolEdgeMap>;
  time: { value: number };
  depth: number;
  hits: Vector3[];
}) {
  const source = useContext(CountryLawnContext) ? planetScans.daySky : noSky;
  const sky = useSyncExternalStore(source.subscribe, source.snapshot, noSky.snapshot);
  useEffect(retainWaves, []);
  const [settings] = useState(() => ({
    poolTime: time,
    poolDepth: { value: depth },
    poolEdges: { value: edge.map },
    poolEdgeUV: { value: edge.uv },
    poolHits: { value: hits },
    poolSky: { value: null as Texture | null },
    poolClouds: { value: false },
  }));
  useLayoutEffect(() => {
    settings.poolDepth.value = depth;
    settings.poolEdges.value = edge.map;
    settings.poolEdgeUV.value = edge.uv;
    settings.poolHits.value = hits;
    settings.poolSky.value = sky ?? null;
    settings.poolClouds.value = Boolean(sky);
  }, [depth, edge, hits, settings, sky]);
  const compile = useMemo<MeshToonMaterial["onBeforeCompile"]>(
    () => (shader) => {
      Object.assign(shader.uniforms, settings, { poolWaves: { value: waveTile() } });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPoolPosition;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvPoolPosition = vec2(position.x, -position.y);",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + declarations)
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + surface)
        .replace("#include <opaque_fragment>", sunlight + "\n#include <opaque_fragment>");
    },
    [settings],
  );
  return (
    <ToonMaterial
      color="#055b82"
      transparent
      side={DoubleSide}
      forceSinglePass
      depthWrite={false}
      onBeforeCompile={compile}
      customProgramCacheKey={() => "pool-water-v2"}
    />
  );
}
