import { ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { timber } from "../dining-room/photo-dining-set/dining-construction";

// Continuous rear uprights run beside the cushion and meet the bentwood rail.
const framePieces = [-1, 1].flatMap((side) => [
  timber([side * 0.191, 0, 0.204], [side * 0.178, 0.661, 0.19], 0.014, 0.018),
  timber([side * 0.18, 0, -0.188], [side * 0.167, 0.841, -0.178], 0.014, 0.018),
  timber([side * 0.171, 0.603, -0.181], [side * 0.179, 0.603, 0.191], 0.017),
]);
export const stoolFrame = mergeGeometries(framePieces);
framePieces.forEach((piece) => piece.dispose());

// Rails meet the splayed legs at their interpolated centers.
const railPieces = [
  timber([-0.187, 0.223, 0.199], [0.187, 0.223, 0.199], 0.014),
  timber([-0.177, 0.223, -0.185], [0.177, 0.223, -0.185], 0.011),
  ...[-1, 1].map((side) =>
    timber([side * 0.176, 0.255, -0.185], [side * 0.186, 0.255, 0.199], 0.011),
  ),
];
export const stoolFootrails = mergeGeometries(railPieces);
railPieces.forEach((piece) => piece.dispose());

const back = new Shape();
back.moveTo(-0.226, -0.126);
back.quadraticCurveTo(-0.19, -0.246, 0, -0.246);
back.quadraticCurveTo(0.19, -0.246, 0.226, -0.126);
back.quadraticCurveTo(0.23, -0.1, 0.21, -0.12);
back.quadraticCurveTo(0.157, -0.226, 0, -0.226);
back.quadraticCurveTo(-0.157, -0.226, -0.21, -0.12);
back.quadraticCurveTo(-0.23, -0.1, -0.226, -0.126);
export const stoolBentBack = new ExtrudeGeometry(back, {
  depth: 0.076,
  curveSegments: 9,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelSize: 0.004,
  bevelThickness: 0.004,
});
stoolBentBack.rotateX(Math.PI / 2);

// Keep the seat pan just inside the upholstery. The little return below the
// crown is sewn piping, continuous with the fabric so it follows color edits.
export const stoolSeatPan = new LatheGeometry(
  [
    new Vector2(0, 0.599),
    new Vector2(0.208, 0.599),
    new Vector2(0.22, 0.604),
    new Vector2(0.222, 0.614),
    new Vector2(0, 0.614),
  ],
  36,
);
export const stoolCushion = new LatheGeometry(
  [
    new Vector2(0, 0.613),
    new Vector2(0.213, 0.613),
    new Vector2(0.229, 0.615),
    new Vector2(0.236, 0.62),
    new Vector2(0.239, 0.629),
    new Vector2(0.239, 0.655),
    new Vector2(0.236, 0.662),
    new Vector2(0.239, 0.663),
    new Vector2(0.24, 0.665),
    new Vector2(0.238, 0.667),
    new Vector2(0.235, 0.667),
    new Vector2(0.23, 0.673),
    new Vector2(0.212, 0.68),
    new Vector2(0.175, 0.685),
    new Vector2(0.105, 0.689),
    new Vector2(0, 0.69),
  ],
  40,
);
