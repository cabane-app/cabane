import type { MeshStandardMaterial } from "three";

/** Standing seams follow the fall of each roof plane, including an authored diagonal slope. */
export const roofFinish: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  const declarations = "varying vec3 sheetAxis; varying float sheetPosition;\n";
  shader.vertexShader =
    declarations +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec2 across = vec2(normal.z, -normal.x);
      bool pitched = dot(across,across) > .0001;
      across = pitched ? normalize(across) : vec2(1.,0.);
      sheetPosition = dot(position.xz,across) / (pitched ? .49 : .94);
      sheetAxis = normalMatrix * vec3(across.x,0.,across.y);`,
    );
  shader.fragmentShader =
    declarations +
    shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      // Integrate each fold across the pixel footprint to keep oblique views stable.
      float px = max(.001, fwidth(sheetPosition));
      float seam = fract(sheetPosition + .5) - .5;
      float visibleFold = 1. - smoothstep(.18,.65,px);
      float leftFold = clamp(min(.5*px-seam, .5*px+seam+.024) / px,0.,min(1.,.024/px));
      float rightFold = clamp(min(.5*px+seam, .5*px-seam+.024) / px,0.,min(1.,.024/px));
      float joint = 1. - smoothstep(.02,.064+.4*px,abs(seam));
      float sheet = sin(17.63*floor(sheetPosition));
      diffuseColor.rgb *= 1. + visibleFold*(.045*sheet - .35*joint + .43*leftFold - .14*rightFold);
      normal = normalize(normal + sheetAxis * visibleFold * (.85*(rightFold-leftFold)+.012*sheet));
      roughnessFactor -= .14*visibleFold*(leftFold+rightFold);`,
    );
};
