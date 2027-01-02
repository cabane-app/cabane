import type { MeshStandardMaterial } from "three";
import type { FloorPatternPresetId } from "../types";

export function floorDetail(preset?: FloorPatternPresetId) {
  switch (preset) {
    case "light-oak":
    case "light-oak-horizontal":
    case "dark-walnut":
      return "boards";
    case "oak-herringbone":
      return "parquet";
    case "limestone":
      return "limestone";
    case "pine-bark":
    case "pebbles":
    case "gravel":
    case "travertine":
      return "garden";
    case "light-dirt":
    case "dark-dirt":
    case "sand":
      return "earth";
    case "tomettes":
    case "terracotta-tile":
    case "terrazzo":
    case "stepping-stones":
    case "encaustic-tile":
    case "blue-quatrefoil-tile":
    case "black-white-patchwork":
      return "mineral";
    default:
      return undefined;
  }
}

// The oak and walnut scans each contain twenty 18 cm boards. Offset along
// each board, preserving the existing photographed end joints. Explicit
// gradients keep the texture sharp where adjacent boards have different UVs.
const boards = /* glsl */ `
  float plank = vMapUv.x * 20.;
  float cut = fract(52.982 * fract(floor(plank)*.06711));
  vec2 scanUv = vMapUv + vec2(0., cut);
  // A rounded edge spanning at least one pixel avoids dashed specular
  // highlights where the three-millimetre bevel falls below pixel size.
  float width = max(.0034, 4.5 * (abs(scanDx.x) + abs(scanDy.x)));
  float inset = clamp((fract(plank+.5)-.5)*.18/width,-1.,1.);
  float wear = (1.-inset*inset) * (.0034/width);
  float slope = inset * .24 * wear;
  vec2 lip = slope * 3.6 * vec2(scanDx.x,scanDy.x);
  float relief = .00135;
  float variation = .95 + .095 * (fract(cut*23.6)-.5);
`;

// The limestone photograph repeats four courses, with the last one
// crossing the image boundary. Move whole courses to hide repeated veins.
const limestone = /* glsl */ `
  float v = vMapUv.y - .003;
  float course = 4.*floor(v) + dot(step(vec3(.315,.552,.790),vec3(fract(v))),vec3(1.));
  float cut = fract(52.982 * fract(course*.06711));
  vec2 scanUv = vMapUv + vec2(cut,0.);
  vec2 lip = vec2(0.);
  float wear = 0.;
  float relief = .0028;
  float variation = .958 + .045 * (fract(cut*23.6)-.5);
`;

const parquet = /* glsl */ `
  vec2 scanUv = vMapUv;
  vec2 lip = vec2(0.);
  float wear = 0.;
  float relief = .0014;
  float variation = .97;
`;

function floorScan(profile: "limestone" | "boards" | "parquet") {
  const pattern = { limestone, boards, parquet }[profile];
  const onBeforeCompile: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec2 scanDx = dFdx(vMapUv), scanDy = dFdy(vMapUv);
        ${pattern}
        vec4 sampledDiffuseColor = textureGrad(map,scanUv,scanDx,scanDy);
        diffuseColor *= sampledDiffuseColor;
        diffuseColor.rgb *= variation;
      `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        vec2 grain = textureGrad(roughnessMap,scanUv,scanDx,scanDy).rg;
        float roughnessFactor = clamp(grain.g*${profile === "limestone" ? ".93" : ".89"},.31,.84);
      `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        // The red channel is displacement. Forward differences in metres
        // retain the same glints from either side, including rotated boards.
        vec2 heights = vec2(
          textureGrad(roughnessMap,scanUv+scanDx,scanDx,scanDy).r,
          textureGrad(roughnessMap,scanUv+scanDy,scanDx,scanDy).r);
        vec3 dx = -dFdx(vViewPosition);
        vec3 dy = -dFdy(vViewPosition);
        float px = max(length(dx),length(dy));
        float detail = 1.-smoothstep(.005,.024,px);
        vec2 dh = (heights-grain.r)*relief + lip*detail;
        normal = normalize(cross(dx + normal * dh.x,dy + normal * dh.y));
        diffuseColor.rgb *= 1. + ${profile === "limestone" ? ".18*(grain.r-.625)" : ".29*(grain.r-.50)"} - .13 * wear * detail;
        roughnessFactor += .084 * wear * detail;
      `,
      );
  };
  return { onBeforeCompile, customProgramCacheKey: () => "floor-" + profile };
}

// The neutral plaster scan packs a pair of height slopes around its luminance.
// Change their scale and weight for rough clay, smooth paint and loose soil.
function grainProfile(strength: number, scale: number, facade = false) {
  const onBeforeCompile: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
    if (facade) {
      shader.vertexShader =
        "attribute float facade; varying float vFacade;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vFacade = facade;",
        );
      shader.fragmentShader = "varying float vFacade;\n" + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
      vec3 plaster = texture2D(roughnessMap,vRoughnessMapUv*${scale}).rgb;
      float shade = dot(plaster,vec3(.2126,.7152,.0722));
      float grainStrength = ${strength};
      float reliefStrength = ${strength};
      ${
        facade
          ? /* glsl */ `
      // The exterior and interior share the same packed scan. Warm the lime
      // slightly and deepen its relief without changing the reverse face.
      float stucco = abs(vFacade);
      grainStrength += .135 * stucco;
      reliefStrength += .26 * stucco;
      float contact = max(0.,vFacade) * (1.-smoothstep(-.075,.33,vRoughnessMapUv.y));
      diffuseColor.rgb *= (1. + vec3(.005,-.002,-.018)*stucco) * (1. - .43*contact*contact);
      `
          : ""
      }
      float roughnessFactor = min(1., roughness + .20*(shade-.5));
      diffuseColor.rgb *= 1. + grainStrength*(shade-.5);
    `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
      #include <normal_fragment_begin>
      vec3 along = cross(viewMatrix[1].xyz,normal);
      if (dot(along,along)<.25) along = viewMatrix[0].xyz;
      normal = normalize(normal + 2.*reliefStrength * ((plaster.r-shade)*along + (plaster.b-shade)*cross(normal,along)));
    `,
      );
  };
  return {
    onBeforeCompile,
    customProgramCacheKey: () => (facade ? "stucco" : `grain-${strength}-${scale}`),
  };
}

// Keep the scale and registered normals of the garden scans. A broad,
// oblique sample of the same stone or mulch gives subtle weathering across
// multiple repeats without fetching a separate macro texture.
const garden: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    /* glsl */ `
    #include <map_fragment>
    vec2 weatherUv = mat2(.187,.113,-.113,.187)*vMapUv;
    float mottling = texture2D(map, weatherUv, 3.5).g;
    float average = textureLod(map, weatherUv, 10.).g;
    float weather = clamp((mottling-average)/max(average,.09),-.35,.35);
    diffuseColor.rgb *= .97 + vec3(.32,.27,.19) * weather;
  `,
  );
};

export const surfaceDetail = {
  boards: floorScan("boards"),
  parquet: floorScan("parquet"),
  limestone: floorScan("limestone"),
  plaster: grainProfile(0.14, 0.85),
  facade: grainProfile(0.14, 0.85, true),
  mineral: grainProfile(0.43, 0.64),
  earth: grainProfile(0.83, 1.63),
  garden: { onBeforeCompile: garden, customProgramCacheKey: () => "garden-finish" },
};
