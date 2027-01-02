import { useCallback, useContext, useLayoutEffect, useState } from "react";
import { Vector4, type MeshStandardMaterial } from "three";
import { ToonMaterial } from "../rendering";
import { SceneStyleContext } from "../scene-style";
import { useGraphicsFeature } from "../graphics-features";

function glassIncidence(
  shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0],
  grid: Vector4,
) {
  shader.uniforms.paneGrid = { value: grid };
  shader.vertexShader =
    "varying vec2 panePoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n panePoint = position.xy;",
    );
  shader.fragmentShader =
    "uniform vec4 paneGrid; varying vec2 panePoint;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `// The reflection of a dielectric pane strengthens at a grazing angle.
    vec3 glassView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
    float grazing = pow(1.0 - clamp(dot(normal, glassView), 0.0, 1.0), 5.0);
    diffuseColor.a *= 1.0 + 3.0 * (1.0 - roughness) * (1.0 - roughness) * grazing;
    #ifdef CABANE_INTERIOR
      if (cabaneWalk) {
        float frost=smoothstep(.22,.54,roughness);
        // The probe field records the occupied footprint. Keep views out clear and
        // let the outdoor face pick up a cool sky above a darker garden horizon.
        vec2 eye=(cameraPosition.xz-cabaneLower.xy)*cabaneScale.xy;
        float outside=any(greaterThan(abs(eye-.5),vec2(.5))) ? 1.
          : 1.-smoothstep(.005,.062,texture(cabaneField,vec3(eye,.5)).a);
        vec3 reflection=reflect(-roomView,facing);
        float altitude=reflection.y;
        vec3 sky=mix(vec3(.55,.69,.79),vec3(.24,.45,.72),smoothstep(.1,.75,altitude));
        vec3 panorama=mix(vec3(.08,.106,.08),sky,smoothstep(-.06,.18,altitude));
        // A shared, sunless capture of the countryside avoids rendering a
        // second scene per pane. Only the outside face reflects the garden.
        float gardenFace=cabaneHasGrove ? outside*cabaneCanopyWeight : 0.;
        float openSky=smoothstep(.015,.38,altitude);
        if(gardenFace>.01 && day>0.) {
          vec3 ray=normalize(reflection*vec3(1.,.89,1.));
          vec2 uv=vec2(.5+atan(ray.z,ray.x)/6.283185,.5+asin(clamp(ray.y,-1.,1.))/3.141593);
          vec2 dx=dFdx(uv),dy=dFdy(uv);
          dx.x-=round(dx.x);
          dy.x-=round(dy.x);
          vec3 grove=frost>.5 ? textureLod(cabaneGrove,uv,4.5).rgb : textureGrad(cabaneGrove,uv,dx,dy).rgb;
          // Keep the treeline distinct from the cooler sky. The reflected
          // image gives way to the room on a direct view through the pane.
          vec3 landscape=mix(grove*vec3(.44,.55,.72),sky*(.04+.56*grove.b),.09+.22*openSky);
          panorama=mix(panorama,landscape,cabaneCanopyWeight);
        }
        // A thin veil of daylight at grazing angles, strongest when looking
        // towards the actual sun. Preserve a clear view out at normal incidence.
        float againstSun=max(0.,dot(-roomView,windowSun));
        float glare=againstSun*againstSun;
        glare*=glare;
        vec3 haze=vec3(1.,.72,.4)*(.22+.75*glare+1.28*glare*glare*glare);
        vec3 clearPane=.15*outgoingLight+min(vec3(.85),reflectedLight.indirectSpecular)
          +day*mix(haze,panorama,outside);
        // Privacy glass retains a broad, blurred reflection without exposing
        // the room. Both finishes meet the same gasket and recessed frame.
        vec3 scatter=.55*outgoingLight+day*mix(vec3(1.,.95,.87),.21+.53*panorama,outside);
        vec3 frostedPane=vec3(.86,.96,1.)*scatter/(.89+scatter);
        if(gardenFace>.01) {
          // A clerestory seen against the sky reflects much more daylight
          // than the lower panes seen head-on at eye level.
          float incidence=mix(.54,1.16+1.94*openSky,day)*(1.-.24*grazing);
          diffuseColor.a*=mix(1.,incidence,gardenFace*(1.-frost));
          clearPane*=mix(vec3(1.),vec3(.59,.82,.96),gardenFace);
          clearPane=mix(clearPane,panorama*vec3(.43,.71,.99),gardenFace*openSky*day*.79);
          frostedPane=mix(frostedPane,vec3(.075,.097,.119)+.78*panorama,.6*gardenFace*day);
          if(paneGrid.z>0. && paneGrid.w>0.) {
            // The four outer rails and any internal muntins meet the glass at
            // different offsets. Resolve the seal and its penumbra in metres.
            vec2 cell=paneGrid.xy/paneGrid.zw;
            vec2 edge=.5*paneGrid.xy-abs(panePoint);
            vec2 rail=cell*max(vec2(1.),round(edge/cell));
            vec2 bar=min(vec2(.013),cell*.23)*step(vec2(2.),paneGrid.zw);
            vec2 dist=min(edge,abs(rail-edge)-bar);
            float inset=min(dist.x,dist.y);
            float pixel=max(.001,fwidth(inset));
            float gasket=1.-smoothstep(.001,.007+pixel*.5,inset);
            float shade=1.-smoothstep(.001,.046,inset);
            float head=1.-smoothstep(.0,.093,.5*paneGrid.y-panePoint.y);
            float contact=(.63*gasket+.28*shade+.09*head)*gardenFace;
            clearPane*=1.-contact;
            frostedPane*=1.-contact;
            diffuseColor.a*=1.+contact*1.19;
            float bevel=max(0.,1.-abs(inset-.009)/max(.002,pixel));
            clearPane+=vec3(.56,.64,.71)*bevel*min(1.,.002/pixel)*gardenFace*day;
          }
        }
        outgoingLight=mix(clearPane,frostedPane,frost);
        diffuseColor.a=min(.97,diffuseColor.a*mix(mix(.39,1.27,outside),1.65,frost));
      }
    #endif
    #include <opaque_fragment>`,
    );
}

/** Thin glazing with environment reflections, drawn in the usual transparent pass. */
export function ArchitecturalGlass({
  privacy = false,
  pane,
}: {
  privacy?: boolean;
  pane?: { width: number; height: number; columns: number; rows: number };
}) {
  const style = useContext(SceneStyleContext);
  const detailed = useGraphicsFeature("joinery");
  const [grid] = useState(() => new Vector4());
  useLayoutEffect(() => {
    if (pane) grid.set(pane.width, pane.height, pane.columns, pane.rows);
    else grid.set(0, 0, 0, 0);
  }, [pane, grid]);
  const prepare = useCallback<MeshStandardMaterial["onBeforeCompile"]>(
    (shader) => glassIncidence(shader, grid),
    [grid],
  );
  if (!detailed || style === "sims") {
    return (
      <ToonMaterial
        color={privacy ? "#aed8dc" : "#9bcbd2"}
        transparent
        opacity={privacy ? 0.43 : 0.48}
        depthWrite={false}
      />
    );
  }
  // The contour pass should stop at frosted glass instead of tracing objects behind it.
  return (
    <meshStandardMaterial
      key={privacy ? "privacy" : "clear"}
      color={privacy ? "#c9d8d5" : "#cadad8"}
      roughness={privacy ? 0.56 : 0.11}
      metalness={0}
      opacity={privacy ? 0.57 : 0.21}
      transparent
      depthWrite={privacy}
      onBeforeCompile={prepare}
    />
  );
}
