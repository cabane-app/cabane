import {
  Frustum,
  HalfFloatType,
  Matrix4,
  PerspectiveCamera,
  Vector3,
  WebGLRenderTarget,
  type Material,
  type Mesh,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { WindowLight } from "./window-light";

export type MirrorImage = { material: Material; texture: Texture; projection: Matrix4 };

/** A mirror is authored on local XY with the silvered side facing +Z.
 * Look straight through its bounds from the reflected eye. An asymmetric
 * frustum puts every texel on the mirror and clips the wall behind it. */
export function frameMirror(lens: PerspectiveCamera, face: Mesh, eye: Vector3) {
  const { geometry, matrixWorld } = face;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const center = bounds.getCenter(new Vector3()).applyMatrix4(matrixWorld);
  const normal = new Vector3().setFromMatrixColumn(matrixWorld, 2).normalize();
  const distance = normal.dot(eye.clone().sub(center));
  if (distance < 0.02) return false;
  lens.position.copy(eye).addScaledVector(normal, -2 * distance);
  lens.up.setFromMatrixColumn(matrixWorld, 1).normalize();
  lens.lookAt(normal.add(lens.position));
  lens.updateMatrixWorld();
  const size = bounds
    .getSize(new Vector3())
    .multiply(new Vector3().setFromMatrixScale(matrixWorld));
  if (size.x <= 0 || size.y <= 0) return false;
  const { x, y } = center.applyMatrix4(lens.matrixWorldInverse);
  lens.near = distance + 0.001;
  lens.far = distance + 35;
  const scale = lens.near / distance;
  lens.projectionMatrix.makePerspective(
    (x - size.x / 2) * scale,
    (x + size.x / 2) * scale,
    (y + size.y / 2) * scale,
    (y - size.y / 2) * scale,
    lens.near,
    lens.far,
  );
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
  return true;
}

/** One bounded reflection in Walk, reusing the sun's existing shadow map.
 * A turn in place doesn't move the eye and needs no new reflection. */
export class PlanarMirror {
  private target?: WebGLRenderTarget;
  private readonly lens = new PerspectiveCamera();
  private readonly frustum = new Frustum();
  private readonly view = new Matrix4();
  private readonly eye = new Vector3();
  private readonly center = new Vector3();
  private readonly last = new Matrix4();
  private lastFace: Mesh | null = null;
  private updated = -Infinity;

  render(renderer: WebGLRenderer, scene: Scene, camera: Camera, faces: Mesh[], field: WindowLight) {
    camera.updateWorldMatrix(true, false);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(
      this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    let closest = 5 * 5;
    let face: Mesh | undefined;
    for (const mirror of faces) {
      if (!camera.layers.test(mirror.layers) || !this.frustum.intersectsObject(mirror)) continue;
      this.center.copy(mirror.geometry.boundingSphere!.center).applyMatrix4(mirror.matrixWorld);
      const square = this.center.distanceToSquared(this.eye);
      if (square >= closest || !field.visible(this.eye, this.center)) continue;
      if (!frameMirror(this.lens, mirror, this.eye)) continue;
      closest = square;
      face = mirror;
    }
    if (!face) return;
    this.lens.layers.mask = camera.layers.mask;
    this.view.multiplyMatrices(this.lens.projectionMatrix, this.lens.matrixWorldInverse);
    const now = performance.now();
    const target = (this.target ??= new WebGLRenderTarget(320, 512, { type: HalfFloatType }));
    if (
      face !== this.lastFace ||
      !this.last.equals(this.view) ||
      now - this.updated > 200 ||
      renderer.shadowMap.needsUpdate
    ) {
      const previous = renderer.getRenderTarget();
      const autoUpdate = renderer.shadowMap.autoUpdate;
      try {
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, this.lens);
        this.updated = now;
        this.lastFace = face;
        this.last.copy(this.view);
      } finally {
        renderer.setRenderTarget(previous);
        renderer.shadowMap.autoUpdate = autoUpdate;
      }
    }
    return { material: face.material as Material, texture: target.texture, projection: this.last };
  }

  dispose() {
    this.target?.dispose();
    this.lastFace = null;
  }
}
