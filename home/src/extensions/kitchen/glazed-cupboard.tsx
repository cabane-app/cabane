import { ToonMaterial } from "@cabane/engine";
import { KITCHEN_CREAM_LIGHT } from "./kitchen-finish";
import { block, MilledSurface, turned, type Face } from "./milled-surface";

const rail = 0.031;
const mullion = 0.014;
const height = 0.64;
const tier = (height - 2 * rail - 2 * mullion) / 3;
const centres = [-tier - mullion, 0, tier + mullion];

function grille(width: number) {
  const pieces: Face[] = [];
  for (const sign of [-1, 1]) {
    pieces.push(
      ...block([(sign * (width - rail)) / 2, 0, 0.007], [rail, height, 0.048]),
      ...block([0, (sign * (height - rail)) / 2, 0.007], [width - 2 * rail, rail, 0.048]),
      ...block([0, (sign * (tier + mullion)) / 2, 0.019], [width - 2 * rail, mullion, 0.018]),
    );
  }
  for (const y of centres) pieces.push(...block([0, y, 0.019], [mullion, tier, 0.018]));
  return pieces;
}

/** Separate shelves, china and doors keep a visible depth behind the muntins. */
export function GlazedUpperDoor({ width }: { width: number }) {
  return (
    <group position={[0, 1.35, 0.235]}>
      <mesh name="painted-frame" castShadow receiveShadow>
        <MilledSurface faces={grille(width)} />
        <ToonMaterial color={KITCHEN_CREAM_LIGHT} />
      </mesh>
      <mesh position-z={0.009} receiveShadow>
        <planeGeometry args={[width - rail * 2, height - rail * 2]} />
        <ToonMaterial
          color="#a4b3b1"
          finish="glass"
          transparent
          opacity={0.23}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

const caseParts = [
  ...block([0, 0, -0.143], [1.2, 0.66, 0.114]),
  ...[-1, 1].flatMap((sign) => [
    ...block([0, sign * 0.321, 0.057], [1.2, 0.018, 0.286]),
    ...block([0, (sign * (tier + mullion)) / 2, 0.046], [1.2, 0.011, 0.264]),
  ]),
  ...block([0.08, 0, 0.057], [0.012, 0.624, 0.286]),
];

const dishes: Face[] = [];
const shelfTop = (level: number) =>
  level === -1 ? -0.312 : (level - 0.5) * (tier + mullion) + 0.0055;
// A stack of small plates and a few taller bowls with visible turned rims.
for (const [x, level, count, deep] of [
  [-0.427, -1, 4, false],
  [-0.113, -1, 3, true],
  [0.216, -1, 4, false],
  [0.46, -1, 2, true],
  [-0.412, 0, 2, true],
  [0.33, 0, 3, false],
  [0.191, 1, 3, true],
] as const) {
  const base = shelfTop(level);
  for (let i = 0; i < count; i++) {
    const y = base + i * (deep ? 0.026 : 0.015);
    const rise = deep ? 0.054 : 0.02;
    const profile = [
      [0.056, 0],
      [0.071, rise * 0.37],
      [0.083, rise - 0.007],
      [0.083, rise],
      [0.078, rise],
      [0.056, 0.009],
      [0, 0.009],
    ] as const;
    dishes.push(...turned([x, y, 0.063], profile, 16));
  }
}

// Inverted glasses leave a narrow highlight along the foot and the rolled lip.
const tumblers = [
  [-0.281, -1],
  [0.011, -1],
  [-0.172, 0],
  [-0.069, 0],
  [-0.498, 1],
  [-0.384, 1],
  [0.452, 1],
].flatMap(([x, level]) =>
  turned(
    [x, shelfTop(level), 0.093],
    [
      [0.037, 0],
      [0.041, 0],
      [0.041, 0.004],
      [0.032, 0.107],
      [0.03, 0.11],
      [0, 0.11],
    ],
    14,
  ),
);

export function CupboardInterior({ y }: { y: number }) {
  return (
    <group position={[2.99, y, 0.25]}>
      <mesh name="cupboard-shelves" castShadow receiveShadow>
        <MilledSurface faces={caseParts} />
        <ToonMaterial color="#a7a093" />
      </mesh>
      <mesh name="stacked-stoneware" castShadow receiveShadow>
        <MilledSurface faces={dishes} />
        <ToonMaterial color="#efe6d6" finish="ceramic" />
      </mesh>
      <mesh name="tumblers" receiveShadow>
        <MilledSurface faces={tumblers} />
        <ToonMaterial
          color="#8c9f9e"
          finish="glass"
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
