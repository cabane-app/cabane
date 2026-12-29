import type { LatheGeometry } from "three";

/** A profile closing on the rotation axis has a triangle fan at that end.
 * Keep one triangle per sector there instead of a quad with a collapsed edge. */
export function finishTurnedProfile(geometry: LatheGeometry) {
  const { points, segments } = geometry.parameters;
  const rows = points.length;
  const faces: number[] = [];
  for (let sector = 0; sector < segments; sector++) {
    for (let i = 0; i < rows - 1; i++) {
      const a = sector * rows + i;
      const b = a + rows;
      if (points[i].x > 0) faces.push(a, b, a + 1);
      if (points[i + 1].x > 0) faces.push(b + 1, a + 1, b);
    }
  }
  geometry.setIndex(faces);
  // At the UV seam each fan has one unused pole copy. After deformation,
  // recomputed normals there are zero. Match the adjacent copy for export.
  const normals = geometry.attributes.normal;
  const last = normals.count - 1;
  const align = (to: number, from: number) =>
    normals.setXYZ(to, normals.getX(from), normals.getY(from), normals.getZ(from));
  if (points[0].x === 0) align(0, rows);
  if (points[rows - 1].x === 0) align(last, last - rows);
  geometry.normalizeNormals();
  return geometry;
}
