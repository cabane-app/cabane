import { useContext } from "react";
import type { MeshStandardMaterial } from "three";
import { ToonMaterial } from "../rendering";
import { SceneStyleContext } from "../scene-style";
import { useGraphicsFeature } from "../graphics-features";

const glassIncidence: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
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
        float altitude=reflect(-roomView,facing).y;
        vec3 sky=mix(vec3(.55,.69,.79),vec3(.24,.45,.72),smoothstep(.1,.75,altitude));
        vec3 panorama=mix(vec3(.08,.106,.08),sky,smoothstep(-.06,.18,altitude));
        vec3 clearPane=.19*outgoingLight+min(vec3(.9),reflectedLight.indirectSpecular)
          +day*mix(vec3(.21,.19,.16),panorama,outside);
        // Privacy glass diffuses daylight. Compress its highlights while keeping
        // the pane dense enough to obscure sharp silhouettes on the far side.
        vec3 scatter=.55*outgoingLight+day*mix(vec3(1.,.95,.87),.21+.53*panorama,outside);
        vec3 frostedPane=vec3(.86,.96,1.)*scatter/(.89+scatter);
        outgoingLight=mix(clearPane,frostedPane,frost);
        diffuseColor.a=min(.97,diffuseColor.a*mix(mix(.44,1.27,outside),1.65,frost));
      }
    #endif
    #include <opaque_fragment>`,
  );
};

/** Thin glazing with environment reflections, drawn in the usual transparent pass. */
export function ArchitecturalGlass({ privacy = false }: { privacy?: boolean }) {
  const style = useContext(SceneStyleContext);
  const detailed = useGraphicsFeature("joinery");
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
      onBeforeCompile={glassIncidence}
    />
  );
}
