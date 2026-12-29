import { BufferGeometry, Color, Float32BufferAttribute, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];

// Sewn panels, appliqué and eyes share a fabric material and a single static mesh.
function plushToy() {
  const parts: BufferGeometry[] = [];
  function panel(tint: string, at: Point, size: Point, roll = 0, segments = 6, rings = 3) {
    const piece = new SphereGeometry(1, segments, rings);
    piece
      .scale(...size)
      .rotateZ(roll)
      .translate(...at);
    const color = new Color(tint);
    const colors = new Float32Array(piece.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    piece.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(piece);
  }
  return {
    panel,
    assemble: () => {
      const toy = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      return toy;
    },
  };
}

function bear(fur: string) {
  const { panel, assemble } = plushToy();
  panel(fur, [0, 0.062, 0], [0.051, 0.063, 0.047], 0, 8, 4);
  panel(fur, [0, 0.134, 0.008], [0.053, 0.045, 0.046], 0, 8, 5);
  for (const s of [-1, 1]) {
    panel(fur, [s * 0.041, 0.166, 0.004], [0.02, 0.019, 0.015], 0, 6, 4);
    panel(fur, [s * 0.051, 0.068, 0.016], [0.016, 0.036, 0.019], s * 0.52);
    panel(fur, [s * 0.034, 0.022, 0.048], [0.026, 0.022, 0.027]);
    panel("#453329", [s * 0.021, 0.14, 0.05], [0.0045, 0.005, 0.004], 0, 5);
  }
  panel("#fcf1de", [0, 0.119, 0.051], [0.027, 0.02, 0.013], 0, 6, 4);
  panel("#694639", [0, 0.126, 0.063], [0.007, 0.005, 0.004], 0, 5);
  return assemble();
}

function giraffe() {
  const { panel, assemble } = plushToy();
  const fur = "#dc9d64";
  const spots = "#a46237";
  panel(fur, [0, 0.105, 0.056], [0.093, 0.112, 0.083], 0, 10, 6);
  panel(fur, [0, 0.236, 0.046], [0.047, 0.114, 0.044], -0.1, 10, 6);
  panel(fur, [0.012, 0.326, 0.06], [0.083, 0.068, 0.069], -0.1, 10, 6);
  panel("#f8d7a2", [0.005, 0.3, 0.121], [0.061, 0.036, 0.037], 0, 10, 6);
  for (const s of [-1, 1]) {
    panel(fur, [s * 0.077, 0.154, 0.092], [0.032, 0.09, 0.033], s * 0.52, 8, 4);
    panel(fur, [s * 0.064, 0.045, 0.135], [0.045, 0.045, 0.082], 0, 8, 4);
    panel(spots, [s * 0.064, 0.049, 0.21], [0.04, 0.039, 0.032], 0, 8, 4);
    panel(spots, [s * 0.041 + 0.009, 0.393, 0.049], [0.011, 0.029, 0.011], -s * 0.13, 6, 4);
    panel(fur, [s * 0.078 + 0.012, 0.356, 0.049], [0.041, 0.02, 0.021], s * 0.46, 8, 4);
    panel("#362822", [s * 0.035 + 0.008, 0.338, 0.12], [0.007, 0.008, 0.006]);
    panel(spots, [s * 0.02 + 0.005, 0.306, 0.156], [0.005, 0.005, 0.004]);
    panel(spots, [s * 0.027, 0.217 + s * 0.023, 0.082], [0.014, 0.015, 0.01]);
  }
  return assemble();
}

export const oatBear = bear("#ead7b9");
export const blushBear = bear("#d89889");
export const storageGiraffe = giraffe();
