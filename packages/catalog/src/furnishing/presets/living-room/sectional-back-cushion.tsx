import { Outlines, ToonMaterial } from "@cabane/engine";
import { backrestSkin } from "./sofa-upholstery/sewn-cushion";

// The back leans into the frame, compressing towards the seat and folding
// gently inwards on either side of the lumbar support.
function backrest(phase: number) {
  const cushion = backrestSkin();
  const { position, color } = cushion.attributes;
  let peak = 0;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * 0.848;
    const y = 0.924 - position.getZ(i) * 0.606;
    const center = -0.181 - (y - 0.621) * 0.117;
    const depth = 0.17 + 0.038 * Math.exp(-((y - 0.83) ** 2) / 0.018);
    const tuck = 0.018 * Math.exp(-((Math.abs(x) - 0.19) ** 2 / 0.003 + (y - 0.888) ** 2 / 0.005));
    // Narrow gathers radiate out of the top welt. Relax them away from the seam.
    const top = Math.max(0, (y - 1.055) / 0.172);
    const distance = position.getY(i);
    const ripple = Math.sin(109 * x + phase + 1.8 * Math.cos(24 * x) + 2.5 * distance);
    const pinch = top ** 3 * Math.max(0, ripple) ** 3;
    const sag = top * (0.023 - 0.14 * x ** 2 + 0.005 * Math.cos(14 * x + phase));
    const height = y - sag - 0.004 * pinch;
    const tint = color.getX(i) * (1 - 0.155 * pinch);
    position.setXYZ(i, x, height, center + (depth - 0.008 * pinch) * distance - tuck);
    color.setXYZ(i, tint, tint, tint);
    peak = Math.max(peak, height);
  }
  // Fit the natural dip between the lifted corners to the original height.
  for (let i = 0; i < position.count; i++) {
    position.setY(i, 0.621 + (position.getY(i) - 0.621) * (0.606 / (peak - 0.621)));
  }
  cushion.computeVertexNormals();
  return cushion;
}

const backs = [backrest(1.3), backrest(2.7), backrest(4.6)];

export function SectionalBackCushion({ x, color }: { x: number; color: string }) {
  return (
    <mesh
      name="sectional-back-cushion"
      geometry={backs[x < -0.5 ? 0 : x > 0.5 ? 2 : 1]}
      dispose={null}
      position={[x, 0, 0]}
      castShadow
      receiveShadow
    >
      <ToonMaterial color={color} finish="linen" vertexColors />
      <Outlines color="#998774" thickness={0.0013} screenspace={false} />
    </mesh>
  );
}
