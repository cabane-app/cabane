import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { turnedHardware } from "../turned-hardware";

/** Two through-bolted round pulls on the pane, within the original sweep depth. */
export function glassPullGeometry() {
  const parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const grip = turnedHardware(
      [
        [0, -0.152, 0.66],
        [0.009, -0.152, 0.95],
        [0.012, -0.149, 1],
        [0.012, 0.149, 1],
        [0.009, 0.152, 0.95],
        [0, 0.152, 0.66],
      ],
      16,
    );
    parts.push(grip.translate(0, 0, side * 0.071));
    for (const height of [-0.104, 0.104]) {
      // The compression washer sits on the 24 mm glass and shades the base
      // of the ferrule. The reduced neck disappears into the grip.
      const post = turnedHardware(
        [
          [0.005, 0, 0.55],
          [0.005, 0.0118, 0.42],
          [0.021, 0.0118, 0.22],
          [0.021, 0.014, 0.29],
          [0.019, 0.014, 0.8],
          [0.018, 0.019, 1],
          [0.01, 0.019, 0.78],
          [0.008, 0.021, 0.9],
          [0.008, 0.07, 1],
        ],
        16,
      );
      parts.push(post.rotateX((side * Math.PI) / 2).translate(0, height, 0));
    }
  }
  const result = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  result.userData.preservePlanarFaces = true;
  return result;
}
