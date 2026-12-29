import { ExtrudeGeometry, Shape } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Octagonal section gives the lacquered slats a small highlight on each turned edge.
const section = new Shape();
section.moveTo(-0.009, -0.013);
section.lineTo(-0.006, -0.016);
section.lineTo(0.006, -0.016);
section.lineTo(0.009, -0.013);
section.lineTo(0.009, 0.013);
section.lineTo(0.006, 0.016);
section.lineTo(-0.006, 0.016);
section.lineTo(-0.009, 0.013);
section.closePath();
const spindles = Array.from({ length: 16 }, (_, index) =>
  new ExtrudeGeometry(section, { depth: 0.514, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, 0.345, (index - 7.5) * 0.084),
);
export const cribSpindles = mergeGeometries(spindles);
spindles.forEach((spindle) => spindle.dispose());

const end = new Shape();
end.moveTo(-0.345, 0.228);
end.lineTo(0.345, 0.228);
end.lineTo(0.345, 0.895);
end.quadraticCurveTo(0.345, 0.933, 0.299, 0.933);
end.lineTo(-0.299, 0.933);
end.quadraticCurveTo(-0.345, 0.933, -0.345, 0.895);
end.closePath();
export const cribEnd = new ExtrudeGeometry(end, {
  depth: 0.04,
  curveSegments: 5,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelSize: 0.005,
  bevelThickness: 0.005,
});
