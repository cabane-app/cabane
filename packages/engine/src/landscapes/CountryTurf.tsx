import {
  createContext,
  useCallback,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";
import { Color, Vector2, Vector4, type MeshStandardMaterial, type Texture } from "three";
import { useFrame } from "@react-three/fiber";
import { parcelBeds, type plantingMask } from "./planting-mask";
import { countryDepth, type FieldPlot } from "./country-survey";
import { planetScans } from "./planet-scans";
import { lawn, uplands } from "./country-soil";
import type { River } from "./river-course";
import { riverReflection, riverSurface, riverUniforms } from "./river-shader";
import { waveTile } from "../water/wave-tile";

export const CountryLawnContext = createContext(false);
const { grass: grassScan, duff: duffScan, duffNormal: duffRelief } = planetScans;
const none = () => null;
const idle = { subscribe: () => () => {}, snapshot: none };

// The detailed sun map covers the house. Let canopy shadows yield to the
// landscape's baked shelter before a receiver crosses any face of that map.
const countrysideLights = /* glsl */ `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow canopyShadows[ NUM_DIR_LIGHT_SHADOWS ];
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
      {
        vec3 coord = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w;
        vec3 margin = min(coord, 1.0 - coord);
        canopyShadows[ i ] = directionalLightShadows[ i ];
        canopyShadows[ i ].shadowIntensity *= smoothstep(0.0, 0.14, min(min(margin.x, margin.y), margin.z));
      }
    }
    #pragma unroll_loop_end
    #define directionalLightShadows canopyShadows
  #endif
  #include <lights_fragment_begin>
  #undef directionalLightShadows
`;

type Props = Pick<
  ComponentProps<"meshStandardMaterial">,
  | "alphaMap"
  | "vertexColors"
  | "transparent"
  | "depthWrite"
  | "polygonOffset"
  | "polygonOffsetFactor"
  | "polygonOffsetUnits"
> & {
  color: string;
  aoMap?: Texture | null;
  plot?: FieldPlot;
  shade?: Texture | null | undefined;
  cover?: ReturnType<typeof plantingMask>;
  daylight?: number;
  river?: River;
};

// Two independently oriented blade samples share a continuous world-space finish.
// The scan carries only fine detail. Broad changes in colour never repeat with the image.
const turfNoise = /* glsl */ `
  float turfHash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float turfNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(turfHash(i),turfHash(i+vec2(1.,0.)),f.x),
               mix(turfHash(i+vec2(0.,1.)),turfHash(i+1.),f.x),f.y);
  }
`;

export function CountryTurf({
  color,
  aoMap = null,
  plot,
  shade,
  cover,
  river,
  daylight = 1,
  ...surface
}: Props) {
  const grass = useSyncExternalStore(grassScan.subscribe, grassScan.snapshot, none);
  const floorSource = duffScan,
    reliefSource = cover ? duffRelief : idle;
  const duff = useSyncExternalStore(floorSource.subscribe, floorSource.snapshot, none),
    relief = useSyncExternalStore(reliefSource.subscribe, reliefSource.snapshot, none);
  const mountain = cover ? planetScans.fell : idle;
  const fell = useSyncExternalStore(mountain.subscribe, mountain.snapshot, none);
  const profile = plot ? "garden" : "lawn";
  const [settings] = useState(() => ({
    riverClock: { value: river?.clock },
    riverRocks: { value: river?.riverRocks },
    wheelFrame: { value: river?.wheelFrame },
    fell: { value: null as Texture | null },
    hasFell: { value: false },
    bedMask: { value: null as Texture | null },
    bedBounds: { value: new Vector4() },
    duff: { value: null as Texture | null },
    duffNormal: { value: null as Texture | null },
    hasDuff: { value: false },
    treeShade: { value: null as Texture | null },
    plotCenter: { value: new Vector2() },
    plotHalf: { value: new Vector2() },
    airColor: { value: new Color() },
  }));
  useLayoutEffect(() => {
    settings.riverClock.value = river?.clock;
    settings.riverRocks.value = river?.riverRocks;
    settings.wheelFrame.value = river?.wheelFrame;
    settings.fell.value = fell ?? null;
    settings.hasFell.value = Boolean(fell);
    settings.bedMask.value = cover?.texture ?? null;
    if (cover) settings.bedBounds.value.copy(cover.bounds);
    settings.duff.value = duff ?? null;
    settings.duffNormal.value = relief ?? null;
    settings.hasDuff.value = Boolean(duff && relief);
    settings.treeShade.value = shade ?? null;
    if (plot) {
      settings.plotCenter.value.set(plot.x, plot.z);
      settings.plotHalf.value.set(plot.width / 2, plot.depth / 2);
    }
    settings.airColor.value.setRGB(
      0.052 + 0.418 * daylight,
      0.07 + 0.52 * daylight,
      0.1 + 0.58 * daylight,
    );
  }, [plot, shade, daylight, settings, cover, duff, relief, river, fell]);
  useFrame(({ scene }) => {
    if (plot) return;
    const mask = parcelBeds.get(scene);
    settings.bedMask.value = mask?.texture ?? null;
    settings.hasDuff.value = !!(mask && duff);
    if (mask) settings.bedBounds.value.copy(mask.bounds);
  });
  const compile = useCallback<NonNullable<MeshStandardMaterial["onBeforeCompile"]>>(
    (shader) => {
      const varyings = "varying vec2 lawnMeters, terrainUv; varying float eyeDepth;\n";
      const planetVaryings = plot ? "varying vec3 planetBiome, planetMeters, vRiverFlow;\n" : "";
      shader.vertexShader =
        (plot ? "attribute vec2 surveyPoint; attribute vec3 biome, riverFlow;\n" : "") +
        planetVaryings +
        varyings +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
       lawnMeters=(modelMatrix*vec4(transformed,1.)).xz;
       ${plot ? "planetBiome=biome; planetMeters=transformed; vRiverFlow=riverFlow; lawnMeters=(modelMatrix*vec4(surveyPoint.x,0.,surveyPoint.y,1.)).xz;" : ""}
       terrainUv=uv;
       eyeDepth=-mvPosition.z;
       ${profile === "lawn" ? "" : countryDepth}`,
        );
      shader.fragmentShader =
        planetVaryings +
        varyings +
        turfNoise +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            "vec2 grassNormal=vec2(0.); float grassRoughness=1.;\n" + lawn,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\n roughnessFactor*=grassRoughness;",
          )
          .replace(
            "#include <normal_fragment_maps>",
            "normal=normalize(normal+mat3(viewMatrix)*vec3(grassNormal.x,0.,grassNormal.y)*.45);\n#include <normal_fragment_maps>",
          );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_begin>",
        countrysideLights,
      );
      if (profile === "lawn") {
        Object.assign(shader.uniforms, {
          bedMask: settings.bedMask,
          bedBounds: settings.bedBounds,
          duff: settings.duff,
          hasDuff: settings.hasDuff,
        });
        shader.fragmentShader =
          "uniform sampler2D bedMask,duff; uniform vec4 bedBounds; uniform bool hasDuff;\n" +
          shader.fragmentShader.replace(
            lawn,
            lawn +
              `
          if(hasDuff){
            float bed=texture2D(bedMask,(lawnMeters-bedBounds.xy)/bedBounds.zw).a;
            if(bed>.01) {
              vec3 mulch=texture2D(duff,lawnMeters/2.4).rgb;
              float soil=smoothstep(.04,.44,bed+.28*blades);
              diffuseColor.rgb=mix(diffuseColor.rgb,mulch*vec3(.62,.54,.42),soil*.86)*(1.-.56*bed);
            }
          }
        `,
          );
        return;
      }
      Object.assign(shader.uniforms, settings, { riverWaves: { value: waveTile() } });
      shader.fragmentShader =
        riverUniforms +
        "uniform sampler2D treeShade,bedMask,duff,duffNormal,fell;uniform bool hasFell;uniform vec4 bedBounds;uniform bool hasDuff; uniform vec2 plotCenter,plotHalf; uniform vec3 airColor;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          lawn,
          `
      vec2 debrisUv=vec2(0.);
      float coverage=0.;

      vec2 box=abs(lawnMeters-plotCenter)-plotHalf+.39;
      float edge=length(max(box,0.))+min(max(box.x,box.y),0.)-.39;
      if(planetBiome.x < .5 && edge < -.06) discard;
      if(edge < 36.) {
        ${lawn}

        vec2 bedUv=(lawnMeters-bedBounds.xy)/bedBounds.zw;
        vec2 maskEdge=min(bedUv,1.-bedUv)*bedBounds.zw;
        // The surveyed cap and the parcel sample the same lawn at their shared edge.
        float verge=smoothstep(.06,1.25+.85*growth,edge);
        vec3 bed=texture2D(bedMask,bedUv).rgb*verge*smoothstep(0.,1.5,min(maskEdge.x,maskEdge.y));
        debrisUv=mat2(.89,.456,-.456,.89)*lawnMeters/2.4;
        float shelter=bed.b;
        coverage=smoothstep(.09,.78,bed.r*(.67+.6*turfNoise(lawnMeters*1.5)));
        vec3 understory=mix(vec3(.65,.82,.59),vec3(.36,.52,.39),shelter);
        diffuseColor.rgb*=mix(vec3(1.),understory,bed.r);
        if(hasDuff && coverage>.001){
          vec3 leaves=texture2D(duff,debrisUv).rgb;
          float pockets=smoothstep(.22,.74,turfNoise(lawnMeters*.38)*.62+turfNoise(lawnMeters*1.77)*.38);
          diffuseColor.rgb=mix(diffuseColor.rgb,leaves*vec3(.59,.66,.53),coverage*(.16+.54*pockets));
        }
        diffuseColor.rgb*=1.-shelter*.30;
        diffuseColor.rgb*=1.-max(.38*bed.g,.21*texture2D(treeShade,terrainUv).g)*smoothstep(.1,1.4,edge);
      }
      if(edge > 14.){
        ${uplands}
      }
      ${riverSurface}

    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      ${riverReflection}
      #if NUM_DIR_LIGHTS > 0
        float terminator=smoothstep(-.50,.28,dot(normal,directionalLights[0].direction));
        // Planet-scale lighting starts beyond the flat parcel, including at night.
        float globe=smoothstep(2.,15.,edge);
        outgoingLight*=mix(vec3(1.),vec3(.41,.53,.65),(1.-terminator)*globe);
      #endif
      float limb=pow(1.-clamp(dot(normal, isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition)),0.,1.),4.);
      outgoingLight+=vec3(.047,.129,.185)*smoothstep(2.,15.,edge)*limb*(.1+.9*airColor.g)*smoothstep(30.,110.,eyeDepth);
      float haze=1.-exp(-max(0.,eyeDepth-65.)*.0017);
      if(!isOrthographic) outgoingLight=mix(outgoingLight,airColor,haze*.65*smoothstep(2.,15.,edge));
      #include <opaque_fragment>
    `,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.34+.34*foam,seaMask);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        if(planetBiome.z>.17){
          vec3 facet=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
          normal=normalize(mix(normal,facet,.28*smoothstep(.17,.8,planetBiome.z)));
        }
        if(hasDuff && coverage>.001){vec2 grainNormal=texture2D(duffNormal,debrisUv).rg*2.-1.;
          normal=normalize(normal+mat3(viewMatrix)*vec3(grainNormal.x,0.,-grainNormal.y)*coverage*.53);}
        if(seaMask>0.) normal=normalize(normal+mat3(viewMatrix)*slope*seaMask);
      `,
        );
    },
    [profile, settings, plot],
  );
  return (
    <meshStandardMaterial
      {...surface}
      key={profile}
      customProgramCacheKey={() => "country-lawn-" + profile}
      onBeforeCompile={compile}
      map={grass ?? null}
      aoMap={aoMap}
      color={color}
      roughness={1}
    />
  );
}
