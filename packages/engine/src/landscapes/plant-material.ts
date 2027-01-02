import { withStockShadowDepth } from "../shadow-map-cache";
import { MeshLambertMaterial, type MeshStandardMaterial, type Color, type Vector4 } from "three";
import { countryDepth } from "./country-survey";

export type GardenLight = {
  breeze: { value: number };
  air: { value: Color };
  halfHeight: { value: number };
  parcel: { value: Vector4 };
};

// Both meshes keep their opaque depth writes during the short screen-door transition.
export type PlantLod = { near: boolean; pixels: number };
const spread = 0.16;
const stagger = 0.12;
export const plantLodLow = 1 - spread - stagger;
export const plantLodHigh = 1 + spread + stagger;

/** Fixed stems, moving tips, and aerial perspective on the distant trees. */
export function plantMaterial(
  source: MeshStandardMaterial,
  light: GardenLight,
  foliage: boolean,
  distant: boolean,
  lowCover: boolean | "meadow" = false,
  lod?: PlantLod,
) {
  // Slender blades and small horizon crowns only need diffuse light. Nearby
  // tree canopies retain their full material and their shadows on the lawn.
  const material =
    lowCover || distant
      ? new MeshLambertMaterial({
          map: source.map,
          color: source.color,
          side: source.side,
          alphaTest: source.alphaTest,
          vertexColors: source.vertexColors,
          alphaMap: source.alphaMap,
        })
      : source.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gardenTime = light.breeze;
    shader.uniforms.gardenAir = light.air;
    shader.vertexShader =
      "uniform float gardenTime; varying float gardenDepth;\n" + shader.vertexShader;
    if (foliage)
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec2 stem=instanceMatrix[3].xz;
      float tip=clamp(position.y*${lowCover ? "3.2" : "1."},0.,1.);
      float gust=sin(stem.x*.18+stem.y*.09+gardenTime*1.72)+.34*sin(stem.y*.39+gardenTime*2.61+position.y*5.);
      transformed.xz+=vec2(.012,.006)*gust*tip*tip;
      #ifdef USE_INSTANCING_COLOR
        ${
          lowCover
            ? `float leaf=clamp(position.y*4.9,0.,1.);
             vColor.rgb*=mix(vec3(.58,.69,.66),vec3(1.69,1.56,1.18),leaf);`
            : `float crown=clamp(position.y*1.15,0.,1.);
             vColor.rgb*=mix(vec3(.68,.77,.78),vec3(1.29,1.23,1.05),crown);`
        }
      #endif
    `,
      );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      #include <project_vertex>
      gardenDepth=-mvPosition.z;
      ${distant ? countryDepth : ""}
    `,
    );
    // At close Orbit zooms, project the crown back to ground along the
    // viewing ray. Reveal the parcel through intervening crowns only.
    // The shadow pass still sees the entire tree.
    if (!distant && !lowCover && !lod) {
      shader.uniforms.gardenParcel = light.parcel;
      shader.vertexShader =
        "uniform vec4 gardenParcel; varying float treeCut;\n" +
        shader.vertexShader.replace(
          "#include <fog_vertex>",
          `#include <fog_vertex>
        treeCut=0.;
        if(isOrthographic) {
          float height=length(instanceMatrix[1].xyz);
          vec3 eye=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
          vec2 offset=instanceMatrix[3].xz-gardenParcel.xy;
          vec2 reach=eye.xz*(height/max(.12,eye.y));
          vec2 p=abs(offset-reach)-gardenParcel.zw;
          vec2 q=abs(offset-reach*.55)-gardenParcel.zw;
          float overlap=min(max(p.x,p.y),max(q.x,q.y));
          treeCut=(1.-smoothstep(-.8,1.3,overlap))*smoothstep(.42,.88,projectionMatrix[1][1]*height)
             *smoothstep(2.,3.,height)*smoothstep(0.,.16,eye.y);
          if(treeCut>=.999) gl_Position=vec4(2.,2.,2.,1.);
        }`,
        );
      shader.fragmentShader =
        "varying float treeCut;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
        if(treeCut>0. && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<treeCut) discard;`,
        );
    }
    if (lod) {
      shader.uniforms.gardenHalfHeight = light.halfHeight;
      shader.vertexShader =
        "uniform float gardenHalfHeight; varying float gardenMix;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        vec3 base = (modelViewMatrix * instanceMatrix[3]).xyz;
        float scale = gardenHalfHeight * projectionMatrix[1][1] / max(1., length(base));
        float middle = 1. + ${2 * stagger} * (fract(dot(instanceMatrix[3].xz, vec2(.37,.61))) - .5);
        gardenMix = smoothstep(middle - ${spread}, middle + ${spread}, scale / ${lod.pixels.toFixed(1)});
      `,
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <fog_vertex>",
        `
        #include <fog_vertex>
        if (gardenMix ${lod.near ? "<= 0." : ">= 1."}) gl_Position = vec4(2.,2.,2.,1.);
      `,
      );
      shader.fragmentShader = "varying float gardenMix;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `
        #include <clipping_planes_fragment>
        if (gardenMix > 0. && gardenMix < 1.) {
          float threshold = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715))));
          if (threshold ${lod.near ? ">=" : "<"} gardenMix) discard;
        }
      `,
      );
    }
    if (lowCover) {
      // Slender blades take most of their diffuse light from the sky dome.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        vec3 skyUp=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
        normal=normalize(normal*${lowCover === "meadow" ? ".23" : ".39"}+skyUp*.89);`,
      );
      // Only blades lit by the sun catch its warm glint. Reuse the direct
      // light already attenuated by the shadow map, including at dusk.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#if NUM_DIR_LIGHTS > 0
          float facingSun=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
          // The back of a blade still transmits sunlight when its card is
          // nearly perpendicular to the key. Retain the actual shadow.
          vec3 beam = diffuseColor.rgb*directLight.color*RECIPROCAL_PI;
          outgoingLight += (reflectedLight.directDiffuse*.28+beam*.26)
            * vec3(1.22,1.,.52)*facingSun*facingSun;
        #endif
        #include <opaque_fragment>`,
      );
    }
    if (lowCover === "meadow") {
      // The bottom half of the botanical atlas contains the flowering stems.
      // Tint only their bright petals. Nearby stems bloom in the same colour.
      shader.vertexShader =
        "varying vec3 petalTint;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
        #ifdef USE_INSTANCING_COLOR
          float cropped=1.-smoothstep(.24,.57,length(instanceMatrix[1].xyz));
          vColor.rgb*=mix(vec3(1.),vec3(1.29,1.38,1.22),cropped);
        #endif
        float bank=sin(dot(stem,vec2(.69,.78)))+.63*sin(dot(stem,vec2(-.83,1.24)));
        petalTint=mix(vec3(1.3,1.04,.83),vec3(1.48,.24,.31),smoothstep(.12,.79,bank));
        petalTint=mix(petalTint,vec3(.69,.46,1.24),smoothstep(.58,1.07,-bank));`,
        );
      shader.fragmentShader =
        "varying vec3 petalTint;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        #ifdef USE_MAP
          float blade=step(.5,vMapUv.y);
          float flower=(1.-blade)*smoothstep(.22,.58,min(diffuseColor.r,diffuseColor.g));
          // The atlas carries its own dense interior shade. Recover the
          // colour of fine blades before applying the live garden lighting.
          diffuseColor.rgb+=blade*vec3(.086,.119,.052);
          diffuseColor.rgb*=mix(vec3(1.),petalTint,flower);
        #endif`,
        );
    }
    if (foliage && !lowCover) {
      // Leaves transmit warm light when viewed against the sun. Keep bark
      // opaque and use the same solar source as the room looking out.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#if NUM_DIR_LIGHTS > 0
          if(!isOrthographic) {
            vec3 key = directionalLights[0].direction;
            float through = max(0.,-dot(normalize(vViewPosition),key));
            float edge = smoothstep(-.05,.82,-dot(normal,key));
            vec3 sun = min(vec3(1.),directionalLights[0].color*.35);
            outgoingLight += vec3(1.38,1.55,.65)*sun*diffuseColor.rgb*
              (.14+edge*(.47+2.25*through*through));
          }
        #endif
        #include <opaque_fragment>`,
      );
    }
    if (distant) {
      shader.fragmentShader =
        "uniform vec3 gardenAir; varying float gardenDepth;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        float mist=1.-exp(-max(0.,gardenDepth-32.)*.0038);
        if(!isOrthographic) outgoingLight=mix(outgoingLight,gardenAir,mist*.78);
        #include <opaque_fragment>
      `,
      );
    }
  };
  material.customProgramCacheKey = () =>
    ["garden-surface", foliage, distant, lowCover, lod?.pixels, lod?.near].join("-");
  return material instanceof MeshLambertMaterial ? material : withStockShadowDepth(material);
}
