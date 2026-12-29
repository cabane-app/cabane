import { LinenPillow } from "../../bedroom/linen-pillow";

/** Loose cushions lean into the back and rest on the sectional's seat pads. */
export function CozySofaCushions({ sage = false }: { sage?: boolean }) {
  return (
    <group name="cozy-sofa-cushions">
      <LinenPillow
        name="terracotta-throw-cushion"
        size={[0.43, 0.16, 0.43]}
        position={[-1.02, 0.88, -0.038]}
        rotation={[1.28, -0.08, -0.12]}
        color={sage ? "#8b9c7b" : "#a65850"}
      />
      <LinenPillow
        name="beige-throw-cushion"
        size={[0.4, 0.15, 0.4]}
        position={[1.04, 0.873, -0.035]}
        rotation={[1.3, 0.12, 0.15]}
        color="#cdbda8"
      />
      <LinenPillow
        name="clay-lumbar-cushion"
        size={[0.48, 0.18, 0.26]}
        position={[0.55, 0.804, -0.012]}
        rotation={[1.15, -0.08, -0.06]}
        color={sage ? "#687c63" : "#a24f49"}
      />
    </group>
  );
}
