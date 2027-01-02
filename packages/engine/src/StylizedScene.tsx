import { useGraphicsFeature } from "./graphics-features";
import { DashboardRenderFailureContext, DashboardSceneReadyContext } from "./DashboardSceneReady";
import { SceneEnvironment } from "./SceneEnvironment";
import { SurfaceScans } from "./InteriorLighting";
import { SceneStyleContext, useSceneStyle } from "./scene-style";
import { ImportedContourMask } from "./imported-models/contour-mask";
import { contourFragmentShader } from "./scene-contour-shader";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  DepthTexture,
  HalfFloatType,
  Matrix4,
  NearestFilter,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type DirectionalLight,
  type PerspectiveCamera,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { ShadowMapCache } from "./shadow-map-cache";
import { SceneGeometryLod } from "./scene-batching/SceneGeometryLod";
import { SceneToonBatcher } from "./scene-batching/SceneToonBatcher";
import { SceneLightWallMask, SceneLightWallMaskContext } from "./scene-light-wall-mask";
import { SceneShaderPreparation } from "./scene-shader-preparation";
import { completePlanetScenes } from "./landscapes/landscape-frame";

/** Decorative mesh shells are replaced by a single visible-depth contour pass. */
export const SceneContourContext = createContext(false);

function SceneContourPass({
  antialias,
  active,
  onFirstFrame,
  waitForPlanet,
  prepareMaterials,
  environmentPending,
}: {
  antialias: boolean;
  active: boolean;
  onFirstFrame?: (() => void) | null | undefined;
  waitForPlanet: boolean;
  prepareMaterials: boolean;
  environmentPending: RefObject<boolean> | undefined;
}) {
  const presented = useRef(false);
  const style = useSceneStyle();
  const detailedFinishes = useGraphicsFeature("finishes");
  const studioLighting = useGraphicsFeature("lighting");
  const contactShading = useGraphicsFeature("contact");
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const lightWalls = useContext(SceneLightWallMaskContext)!;
  const onRenderFailure = useContext(DashboardRenderFailureContext);
  const resources = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      depthTexture: new DepthTexture(1, 1),
      samples: antialias ? 4 : 0,
    });
    target.depthTexture!.minFilter = NearestFilter;
    target.depthTexture!.magFilter = NearestFilter;
    const importedMask = new ImportedContourMask();
    const material = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        simsStyle: { value: false },
        studioLighting: { value: false },
        contactShading: { value: false },
        lightContacts: { value: !antialias },
        airStrength: { value: 0 },
        sunInView: { value: new Vector3() },
        rayScale: { value: new Vector2() },
        viewToShadow: { value: new Matrix4() },
        sunDepth: { value: null },
        pixelScale: { value: 1 },
        inkStrength: { value: 0.72 },
        beauty: { value: target.texture },
        importedDepth: { value: importedMask.target.depthTexture },
        hasImportedModels: { value: false },
        sceneDepth: { value: target.depthTexture },
        texel: { value: new Vector2() },
        nearPlane: { value: 0.1 },
        farPlane: { value: 100 },
        perspective: { value: true },
        ink: { value: new Color("#35434c") },
      },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: contourFragmentShader,
    });
    return {
      target,
      importedMask,
      material,
      quad: new FullScreenQuad(material),
      size: new Vector2(),
      shadows: new ShadowMapCache(),
      batches: new SceneToonBatcher(),
      lod: new SceneGeometryLod(invalidate),
      preparation: prepareMaterials ? new SceneShaderPreparation() : null,
    };
  }, [antialias, invalidate, prepareMaterials]);
  useEffect(
    () => () => {
      resources.target.dispose();
      resources.importedMask.dispose();
      resources.material.dispose();
      resources.quad.dispose();
      resources.batches.dispose();
      resources.lod.dispose();
    },
    [resources],
  );
  useEffect(() => {
    const restored = () => {
      resources.shadows.reset();
      if (prepareMaterials) resources.preparation = new SceneShaderPreparation();
    };
    gl.domElement.addEventListener("webglcontextrestored", restored);
    return () => gl.domElement.removeEventListener("webglcontextrestored", restored);
  }, [gl, resources, prepareMaterials]);
  useEffect(() => {
    resources.material.uniforms.simsStyle.value = style === "sims";
    resources.material.uniforms.studioLighting.value = studioLighting && style === "default";
    resources.material.uniforms.contactShading.value = contactShading && style === "default";
    invalidate();
  }, [style, detailedFinishes, studioLighting, contactShading, resources, invalidate]);
  // Positive priority owns rendering, but never invalidates a resting demand canvas.
  useFrame(({ gl, scene, camera }) => {
    if (!active) {
      resources.shadows.reset();
      gl.render(scene, camera);
      return;
    }
    // Keep the previous complete frame (or the initial loading screen) until
    // terrain, vegetation and sky are mounted together in this canvas.
    if (
      waitForPlanet &&
      (!completePlanetScenes.has(scene) || (!presented.current && environmentPending?.current))
    )
      return;
    if (
      prepareMaterials &&
      !presented.current &&
      (environmentPending?.current || !scene.getObjectByName("architecture-scene"))
    )
      return;
    const { target, material, quad, size } = resources;
    gl.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    const lens = camera as PerspectiveCamera;
    material.uniforms.nearPlane.value = lens.near;
    material.uniforms.farPlane.value = lens.far;
    material.uniforms.perspective.value = Boolean(lens.isPerspectiveCamera);
    material.uniforms.inkStrength.value = detailedFinishes ? 0.35 : 0.72;
    // Sample symmetrically at fractional DPR. Half-texel ties in nearest depth
    // filtering can otherwise pick different distances on opposite slopes.
    const step = Math.max(1, Math.round(gl.getPixelRatio()));
    (material.uniforms.texel.value as Vector2).set(step / size.x, step / size.y);
    // Metres per sample, at unit view depth for a perspective lens.
    material.uniforms.pixelScale.value = (2 * step) / (size.y * lens.projectionMatrix.elements[5]);
    resources.preparation?.prepareScreen(gl, material, camera);
    const previousTarget = gl.getRenderTarget();
    const autoClear = gl.autoClear;
    let preparing = false;
    try {
      gl.autoClear = true;
      gl.setRenderTarget(target);
      resources.shadows.render(gl, scene, camera, () =>
        resources.lod.render(scene, camera, size.y / gl.getPixelRatio(), () => {
          const pending = resources.batches.render(gl, scene, camera, () => {
            lightWalls.prepare(scene, resources.preparation?.observe);
            if (resources.preparation && !resources.preparation.ready(gl, scene, camera)) {
              preparing = true;
              return;
            }
            lightWalls.renderPrepared(gl, scene, camera);
          });
          if (pending) invalidate();
        }),
      );
      if (preparing) {
        invalidate();
        return;
      }
      material.uniforms.hasImportedModels.value = resources.importedMask.render(
        gl,
        scene,
        camera,
        size.x,
        size.y,
      );
      // Reconstruct perspective rays after the main camera's matrices are
      // current. Use the same animated direction as the countryside sky.
      const sun =
        studioLighting && style === "default" && completePlanetScenes.has(scene)
          ? scene.children.find(
              (o): o is DirectionalLight =>
                (o as DirectionalLight).isDirectionalLight && o.castShadow,
            )
          : undefined;
      // Only full-size PCF maps have enough resolution for the shaft samples.
      // A comparison sampler must have a matching texture even in Orbit.
      const map = sun?.shadow.map;
      const depth = antialias && map && map.width >= 2048 ? map.depthTexture : null;
      const sampleSun = depth?.compareFunction != null;
      if (!!material.defines.GARDEN_SHAFTS !== sampleSun) {
        material.defines.GARDEN_SHAFTS = sampleSun;
        material.needsUpdate = true;
      }
      material.uniforms.sunDepth.value = sampleSun ? depth : null;
      material.uniforms.airStrength.value = 0;
      if (lens.isPerspectiveCamera && sun) {
        material.uniforms.airStrength.value = Math.min(1, sun.intensity / 3.2);
        const inverse = lens.projectionMatrixInverse.elements;
        (material.uniforms.rayScale.value as Vector2).set(inverse[0], inverse[5]);
        (material.uniforms.sunInView.value as Vector3)
          .subVectors(sun.position, sun.target.position)
          .transformDirection(lens.matrixWorldInverse);
        if (sampleSun)
          (material.uniforms.viewToShadow.value as Matrix4).multiplyMatrices(
            sun.shadow.matrix,
            lens.matrixWorld,
          );
      }
      gl.setRenderTarget(previousTarget);
      quad.render(gl);
    } catch (error) {
      if (!onRenderFailure) throw error;
      onRenderFailure(error);
      return;
    } finally {
      gl.setRenderTarget(previousTarget);
      gl.autoClear = autoClear;
    }
    // The architecture and compositor share a Suspense boundary. An empty
    // scene or a lost context can still let WebGL render an empty quad.
    if (
      (onFirstFrame || prepareMaterials) &&
      !presented.current &&
      (prepareMaterials ||
        scene.getObjectByName("architecture-scene")?.getObjectByProperty("isMesh", true))
    ) {
      if (gl.getContext().isContextLost()) {
        onRenderFailure?.(new Error("The WebGL context was lost."));
        return;
      }
      presented.current = true;
      onFirstFrame?.();
    }
  }, 1);
  return null;
}

export function StylizedScene({
  children,
  enabled = true,
  antialias = true,
  active = true,
  onFirstFrame,
  waitForPlanet = false,
  prepareMaterials = false,
}: {
  children: ReactNode;
  enabled?: boolean;
  antialias?: boolean;
  /** Suspend postprocessing without disposing its resources or changing model outlines. */
  active?: boolean;
  onFirstFrame?: (() => void) | null | undefined;
  waitForPlanet?: boolean;
  /** Prepare newly mounted editor materials and textures across frames so input can continue. */
  prepareMaterials?: boolean;
}) {
  const style = useSceneStyle();
  const studioLighting = useGraphicsFeature("lighting");
  const dashboardReady = useContext(DashboardSceneReadyContext);
  const finishes = useGraphicsFeature("finishes");
  const lightWalls = useMemo(() => new SceneLightWallMask(), []);
  const environmentPending = useRef(true);
  useEffect(() => () => lightWalls.dispose(), [lightWalls]);
  return (
    <SceneLightWallMaskContext.Provider value={lightWalls}>
      <SceneContourContext.Provider value={enabled}>
        <SceneStyleContext.Provider value={active ? style : "default"}>
          {(active || prepareMaterials) && studioLighting && style === "default" && (
            <SceneEnvironment active={active} pending={environmentPending} />
          )}
          {active && finishes && style === "default" && <SurfaceScans />}
          {children}
        </SceneStyleContext.Provider>
        {enabled && (
          <SceneContourPass
            antialias={antialias}
            active={active}
            onFirstFrame={onFirstFrame ?? dashboardReady}
            waitForPlanet={waitForPlanet}
            prepareMaterials={prepareMaterials}
            environmentPending={
              studioLighting && style === "default" ? environmentPending : undefined
            }
          />
        )}
      </SceneContourContext.Provider>
    </SceneLightWallMaskContext.Provider>
  );
}
