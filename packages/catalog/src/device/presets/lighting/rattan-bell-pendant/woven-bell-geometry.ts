import { BufferGeometry, CatmullRomCurve3, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Radius/height profile: a generous open skirt flows into a slender bottle neck.
const profile = new CatmullRomCurve3([
  new Vector3(0.246, 0.004, 0),
  new Vector3(0.2398, 0.09, 0),
  new Vector3(0.218, 0.19, 0),
  new Vector3(0.155, 0.28, 0),
  new Vector3(0.075, 0.355, 0),
  new Vector3(0.039, 0.405, 0),
  new Vector3(0.037, 0.48, 0),
]);

export function createWovenBellGeometry() {
  const bundles: BufferGeometry[][] = [[], [], []];
  const strands = 136;
  const rows = 12;
  const sections = profile.getSpacedPoints(2 * rows);
  // Only the two alternating over/under paths need spline frames.
  const templates = [1, -1].map((sign) => {
    const points = sections.map((p, i) => {
      const gap = 0.0026 + 0.0009 * Math.min(1, p.x / 0.156);
      const deflection = i === 0 ? 0 : gap * sign * Math.cos((i * Math.PI) / 2);
      return new Vector3(p.x + deflection, p.y, 0);
    });
    const path = new CatmullRomCurve3(points);
    const cane = new TubeGeometry(path, 2 * rows, 0.0031, 4, false);
    // Narrow the splints where the neck draws them together.
    const position = cane.attributes.position;
    const point = new Vector3();
    for (let i = 0; i <= 2 * rows; i++) {
      const center = path.getPointAt(i / (2 * rows));
      const scale = Math.min(1, sections[i].x / 0.156);
      for (let j = 0; j <= 4; j++) {
        const index = i * 5 + j;
        point.fromBufferAttribute(position, index).sub(center).multiplyScalar(scale).add(points[i]);
        position.setXYZ(index, point.x, point.y, point.z);
      }
    }
    return cane;
  });
  for (let strand = 0; strand < strands; strand++) {
    const angle = ((strand + Math.sin(strand * 4.1) * 0.065) / strands) * Math.PI * 2;
    const cane = new BufferGeometry().copy(templates[strand % 2]).rotateY(-angle);
    bundles[strand % 3].push(cane);
  }
  templates.forEach((geometry) => geometry.dispose());
  const hoops = [0.018, 0.98, ...Array.from({ length: rows + 1 }, (_, i) => i / rows)];
  for (const [ring, t] of hoops.entries()) {
    const p = profile.getPointAt(t);
    const geometry = new TorusGeometry(p.x, t === 0 ? 0.004 : 0.0025, 5, 72);
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, p.y, 0);
    bundles[ring % 3].push(geometry);
  }
  return bundles.map((parts) => {
    const merged = mergeGeometries(parts)!;
    parts.forEach((part) => part.dispose());
    return merged;
  });
}
