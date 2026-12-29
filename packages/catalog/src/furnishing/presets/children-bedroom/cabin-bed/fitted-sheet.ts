import { BoxGeometry, Float32BufferAttribute, Vector3 } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Pack the samples near the rolled edge. Soft diagonal creases taper off towards
// the centre of the fitted sheet rather than repeating over the whole bed.
function sheetGeometry() {
  const shell = new BoxGeometry(1, 1, 1, 10, 4, 20);
  shell.deleteAttribute("normal");
  shell.deleteAttribute("uv");
  const fabric = mergeVertices(shell);
  shell.dispose();
  const positions = fabric.attributes.position;
  const colors: number[] = [];
  const point = new Vector3();
  const core = new Vector3();
  const radius = 0.042;
  const high = new Vector3(0.5235 - radius, 0.076 - radius, 1.145 - radius);
  const low = high.clone().negate();
  for (let i = 0; i < positions.count; i++) {
    point.set(
      0.5235 * Math.sin(Math.PI * positions.getX(i)),
      0.076 * Math.sin(Math.PI * positions.getY(i)),
      1.145 * Math.sin(Math.PI * positions.getZ(i)),
    );
    core.copy(point).clamp(low, high);
    point.sub(core).setLength(radius).add(core);
    const { x, y, z } = point;
    const folds = Math.sin(22 * z + 14 * x) + 0.48 * Math.sin(10 * z - 22 * x);
    const gather = (Math.abs(x) / 0.524) ** 3 * Math.max(0, y / 0.076);
    const tone =
      1 +
      0.044 * gather * folds -
      0.18 * (Math.abs(z) / 1.146) ** 6 -
      0.13 * Math.max(0, -x / 0.524) ** 3;
    colors.push(tone, tone, tone);
    positions.setXYZ(i, x, y + 0.005 * gather * folds, z);
  }
  fabric.setAttribute("color", new Float32BufferAttribute(colors, 3));
  fabric.computeVertexNormals();
  return fabric;
}

export const fittedSheet = sheetGeometry();
