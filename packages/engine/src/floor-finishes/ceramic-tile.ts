import type { MeshStandardMaterial } from "three";

type CeramicPattern = "square-tile" | "subway-tile" | "checkerboard-tile";

export function ceramicColumns(pattern: string | undefined): 2 | 4 | undefined {
  if (pattern === "subway-tile") return 2;
  if (pattern === "square-tile" || pattern === "checkerboard-tile") return 4;
  return undefined;
}

// 4.7 mm joints on the standard 1.2 m repeat. Keep the wide lines legible in plan.
const halfJoint = 1 / 512;

export const paintCeramicTile = (
  context: CanvasRenderingContext2D,
  pattern: CeramicPattern,
  color: string,
  plan: boolean,
) => {
  const size = context.canvas.width;
  const columns = ceramicColumns(pattern)!;
  const rows = 4;
  const width = size / columns;
  const height = size / rows;
  const grout = plan ? size / 96 : size * halfJoint;
  context.fillStyle = "#99978f";
  context.fillRect(0, 0, size, size);
  for (let row = 0; row < rows; row += 1) {
    const offset = pattern === "subway-tile" && row % 2 ? width / 2 : 0;
    for (let column = -1; column < columns; column += 1) {
      context.fillStyle =
        pattern === "checkerboard-tile" && (row + column) % 2 === 0 ? "#f2eee4" : color;
      context.fillRect(
        column * width + offset + grout,
        row * height + grout,
        width - grout * 2,
        height - grout * 2,
      );
    }
  }
};

// Form the rounded lip directly from the same UV grid as the colour map.
// The canvas starts at the top, Three's map UVs at the bottom. Filter the
// bevel away at a distance, where the canvas mip chain carries the grout.
function glaze(columns: 2 | 4) {
  const onBeforeCompile: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
      float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        float glaze = texture2D(roughnessMap,vRoughnessMapUv*.74).g-.50;
        roughnessFactor += glaze*.16;
        diffuseColor.rgb *= 1.+glaze*.19;
      #endif
    `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
      #ifdef USE_MAP
        vec2 repeatGrid = vec2(${columns}.0, 4.);
        vec2 tile = vec2(vMapUv.x,-vMapUv.y)*repeatGrid;
        ${columns === 2 ? "tile.x -= .5*mod(floor(tile.y),2.);" : ""}
        vec2 offset = fract(tile)-.5;
        vec2 inset = (.5 - abs(offset)) / repeatGrid;
        float bevel = clamp((min(inset.x,inset.y)-${halfJoint})/.005,0.,1.);
        // Differentiate the smoothstep lip analytically. Screen-space
        // height differences give a dashed highlight on diagonal joints.
        vec2 slope = step(inset,inset.yx)*sign(offset)*vec2(-1.,1.);
        slope *= (.0015/.005)*6.*bevel*(1.-bevel);
        vec2 footprint = fwidth(vMapUv);
        float detail = 1.-smoothstep(.003,.012,max(footprint.x,footprint.y));
        vec3 dx = -dFdx(vViewPosition) + normal*dot(slope,dFdx(vMapUv));
        vec3 dy = -dFdy(vViewPosition) + normal*dot(slope,dFdy(vMapUv));
        normal = normalize(mix(normal,normalize(cross(dx,dy)),detail));
        float firing = fract(52.982*fract(dot(floor(tile),vec2(.06711,.00584))))-.5;
        diffuseColor.rgb *= 1.+.052*firing;
        roughnessFactor = mix(roughnessFactor+.09*firing,.81,detail*(1.-smoothstep(0.,.66,bevel)));
      #endif`,
      );
  };
  return { onBeforeCompile, customProgramCacheKey: () => `ceramic-${columns}` };
}

export const ceramicGlaze = { 2: glaze(2), 4: glaze(4) };
