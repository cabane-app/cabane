import { Color, Float32BufferAttribute, IcosahedronGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createOliveLeafSprays, oliveShoot } from "./olive-leaf-sprays";
import { OLIVE_CROWN_LOBES } from "./olive-tree-structure";
import { leafSprays } from "../vegetation/leaf-sprays";

const shootLength = (phase: number) => 1.37 + 0.18 * Math.sin(phase);

function oliveSprays() {
  const sprays = leafSprays();
  OLIVE_CROWN_LOBES.forEach(({ center, radius }, lobe) => {
    for (let i = 0; i < 17; i++) {
      const { origin, stem } = oliveShoot(center, radius, lobe, i % 13);
      const phase = i * 2.4 + lobe * 3.78;
      if (i >= 13) {
        // Pendant shoots soften the exposed underside of the larger boughs.
        stem.y = -0.33 - 0.12 * Math.cos(phase);
        stem.x *= 0.86;
        stem.z *= 0.86;
      }
      stem.multiplyScalar(shootLength(phase));
      sprays.add(origin, stem, 0.51 + 0.19 * Math.cos(phase), phase, 1.12 + 0.56 * stem.y);
    }
  });
  return sprays.finish();
}

export function createOliveCrownGeometry(textured: boolean) {
  // Sparse, slightly oversized olives remain legible beneath the leafy sprays.
  const fruit = OLIVE_CROWN_LOBES.flatMap(({ center, radius }, lobe) =>
    [1, 5].map((shoot) => {
      const olive = new IcosahedronGeometry(1, 0);
      const { origin, stem } = oliveShoot(center, radius, lobe, shoot);
      if (textured) stem.multiplyScalar(shootLength(shoot * 2.4 + lobe * 3.78));
      const at = origin.addScaledVector(stem, textured ? 1 / 3 : 0.37);
      if (textured) {
        // The olive hangs from the first bend in the mapped twig.
        at.y += stem.length() * 0.12 * Math.sin(Math.PI / 3);
        olive.scale(0.022, 0.032, 0.022);
      } else {
        olive.scale(0.043, 0.062, 0.043);
      }
      olive.translate(at.x, at.y - (textured ? 0.021 : 0.045), at.z);
      const color = new Color(lobe % 3 === 0 ? "#8b914e" : "#424039");
      olive.setAttribute(
        "color",
        new Float32BufferAttribute(
          Array.from({ length: olive.getAttribute("position").count }, () => [
            color.r,
            color.g,
            color.b,
          ]).flat(),
          3,
        ),
      );
      return olive;
    }),
  );
  const leaves = textured ? oliveSprays() : createOliveLeafSprays();
  const olives = mergeGeometries(fruit);
  fruit.forEach((geometry) => geometry.dispose());
  return { leaves, olives };
}
