import { LinenPillow } from "./linen-pillow";
import { RoundedFurniturePanel } from "../construction";
import { CozyBedCover } from "./cozy-bed-cover";

/** Four horizontal timber boards, within the original double-bed headboard envelope. */
export function CozyBedHeadboard() {
  return (
    <group name="cozy-timber-headboard">
      {["#97734f", "#a17b53", "#93704c", "#a47f56"].map((color, index) => (
        <RoundedFurniturePanel
          key={color}
          name="cozy-headboard-plank"
          finish="oak-horizontal"
          size={[1.7, 0.19025, 0.08]}
          position={[0, 0.425125 + index * 0.19325, -1.03]}
          color={color}
          radius={0.006}
          outlineColor="#75593e"
        />
      ))}
    </group>
  );
}

/** Layered ivory linen, navy throws and plump cushions inferred from the reference photo. */
export function CozyWhiteBlueBedding({
  variant = "cozy-white-blue",
  color,
}: {
  variant?: string;
  color?: string | undefined;
}) {
  const palette =
    variant === "cozy-sage"
      ? ["#8e9b78", "#bd8064"]
      : variant === "cozy-rose"
        ? ["#c99e96", "#a37863"]
        : variant === "cozy-oat"
          ? ["#b9a586", "#e3d2b7"]
          : ["#35404e", "#f5f4f1"];
  return (
    <group name="cozy-white-blue-bedding">
      <CozyBedCover
        name="cozy-ivory-duvet"
        back={-0.61}
        front={1.048}
        lift={0}
        thickness={0.095}
        color={color ?? "#eae9e5"}
      />
      <CozyBedCover
        name="cozy-navy-throw"
        back={0.265}
        front={1.056}
        lift={0.017}
        thickness={0.014}
        color={palette[0]}
      />
      <CozyBedCover
        name="cozy-plush-white-blanket"
        back={0.49}
        front={1.066}
        lift={0.037}
        thickness={0.018}
        color={palette[1]}
      />
      {[-0.39, 0.39].map((x) => (
        <group key={x}>
          <LinenPillow
            name="cozy-sleeping-pillow"
            size={[0.7, 0.14, 0.4]}
            position={[x, 0.598, -0.77]}
            color={color ?? "#eae9e5"}
            outlineColor="#b7ad9c"
          />
          <LinenPillow
            name="cozy-ivory-cushion"
            size={[0.48, 0.16, 0.47]}
            position={[x, 0.824, -0.625]}
            rotation={[1.04, x < 0 ? -0.08 : 0.08, x < 0 ? -0.06 : 0.06]}
            color="#f3f1ec"
            outlineColor="#b9af9d"
          />
          <LinenPillow
            name="cozy-navy-cushion"
            size={[0.4, 0.15, 0.4]}
            position={[x * 1.18, 0.793, -0.421]}
            rotation={[0.99, x < 0 ? -0.1 : 0.1, x < 0 ? -0.08 : 0.08]}
            color={palette[0]}
            outlineColor="#74685b"
          />
        </group>
      ))}
      <LinenPillow
        name="cozy-ivory-lumbar-cushion"
        size={[0.43, 0.14, 0.28]}
        position={[0, 0.73, -0.37]}
        rotation={[0.8, 0, -0.08]}
        color="#ebe9e1"
        outlineColor="#b9aa91"
      />
    </group>
  );
}
