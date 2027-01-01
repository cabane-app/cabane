import type { MeshStandardMaterial } from "three";

/** Standing seams follow the fall of each roof plane, including an authored diagonal slope. */
export const roofFinish: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  const declarations = "varying vec3 sheetAxis, panel; varying vec4 datum;\n";
  shader.vertexShader =
    "attribute vec4 roofDatum;\n" +
    declarations +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec2 across = vec2(normal.z, -normal.x);
      bool pitched = dot(across,across) > .0001;
      across = pitched ? normalize(across) : vec2(1.,0.);
      panel = vec3(dot(position.xz,across), dot(position.xz,vec2(-across.y,across.x))/max(.25,normal.y), pitched ? 1. : 0.);
      datum = roofDatum;
      sheetAxis = normalMatrix * vec3(across.x,0.,across.y);`,
    );
  shader.fragmentShader =
    declarations +
    shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        // Use the neutral surface scan already shared by the building.
        float patina = texture2D(roughnessMap,mat2(.31,.18,-.18,.31)*panel.xy).g - .50;
        roughnessFactor += patina * mix(.24,.10,panel.z);
        diffuseColor.rgb *= 1. + patina * mix(.48,.25,panel.z);
      #endif`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      float sheetPosition = panel.x / mix(1.05,.49,panel.z);
      // Integrate each fold across the pixel footprint to keep oblique views stable.
      float px = max(.001, fwidth(sheetPosition));
      float seam = fract(sheetPosition + .5) - .5;
      float visibleFold = 1. - smoothstep(.18,.65,px);
      float leftFold = clamp(min(.5*px-seam, .5*px+seam+.024) / px,0.,min(1.,.024/px));
      float rightFold = clamp(min(.5*px+seam, .5*px-seam+.024) / px,0.,min(1.,.024/px));
      float joint = 1. - smoothstep(.02,.064+.4*px,abs(seam));
      float sheet = floor(sheetPosition);
      float tint = sin(17.63*sheet);
      // Stop each sheet below the ridge cover and the folded perimeter return.
      // Distances travel with the triangles through holes and clipped roof planes.
      float verge = min(min(datum.z,datum.w), min(datum.y,mix(datum.x,100.,panel.z)));
      float jointDist = min(verge - mix(.135,.076,panel.z),mix(100.,datum.x-.165,panel.z));
      float filterWidth = max(.002,.58*fwidth(jointDist));
      float field = smoothstep(-filterWidth,filterWidth,jointDist);
      float fold = field*visibleFold*mix(.44,1.,panel.z);
      diffuseColor.rgb *= 1. + fold*(.068*tint - .39*joint + .47*leftFold - .15*rightFold);
      normal = normalize(normal + sheetAxis * fold * (.78*(rightFold-leftFold)+.012*tint));
      roughnessFactor -= .14*fold*(leftFold+rightFold);
      // Shallow staggered laps on level membranes, continuous pans on pitched metal.
      float gap = abs(fract(panel.y/2.95 + .5*mod(sheet,2.) + .5)-.5)*2.95;
      float along = max(.003, fwidth(panel.y));
      float lap = 1.-smoothstep(.004,.012+along*.55,gap);
      diffuseColor.rgb *= 1. - .31*field*(1.-panel.z)*lap*min(1.,.026/along);
      float bead = 1.-smoothstep(.005,.017+filterWidth,abs(jointDist));
      float ridge = (1.-smoothstep(.009,.032+filterWidth,abs(datum.x)))*panel.z;
      diffuseColor.rgb *= mix(.86,1.,field)+min(1.,.04/filterWidth)*(.22*ridge-.38*bead);
      roughnessFactor = mix(.43,roughnessFactor,field);`,
      );
};
