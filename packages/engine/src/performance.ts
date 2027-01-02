import type { GraphicsQuality } from "./graphics-quality";

export interface SceneRenderingQuality {
  dpr: [minimum: number, maximum: number];
  shadowMapSize: 1024 | 2048;
  antialias: boolean;
}

export const sceneRenderingQuality = (
  coarsePointer: boolean,
  walkMode: boolean,
  qualityTier: 0 | 1 | 2,
  preference: GraphicsQuality = "auto",
): SceneRenderingQuality => {
  if (preference === "low") {
    // Drop the four-sample HDR buffer. Keep touch Walk's adaptive downshifts.
    const cap = walkMode && coarsePointer ? [0.75, 0.85, 1][qualityTier] : 1;
    return { dpr: [0.75, cap], shadowMapSize: 1024, antialias: false };
  }
  if (!coarsePointer) {
    return { dpr: [1.25, 2], shadowMapSize: 2048, antialias: true };
  }
  if (!walkMode) {
    return { dpr: [0.75, 1.25], shadowMapSize: 1024, antialias: true };
  }
  if (qualityTier === 2) {
    return { dpr: [0.85, 1.25], shadowMapSize: 1024, antialias: true };
  }
  if (qualityTier === 1) {
    return { dpr: [0.75, 1], shadowMapSize: 1024, antialias: true };
  }
  return { dpr: [0.65, 0.85], shadowMapSize: 1024, antialias: true };
};

export const foregroundRenderingDpr = (
  quality: SceneRenderingQuality,
): [minimum: number, maximum: number] => [
  Math.min(quality.dpr[1], Math.max(1, quality.dpr[0])),
  quality.dpr[1],
];
