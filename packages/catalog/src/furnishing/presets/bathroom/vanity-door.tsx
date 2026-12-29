import { ToonMaterial } from "@cabane/engine";
import { ExtrudeGeometry, Path, Shape } from "three";

function framedDoor(width: number, height: number, stile: number) {
  const half = width / 2,
    top = height / 2;
  const frame = new Shape();
  frame.moveTo(-half, -top);
  frame.lineTo(half, -top);
  frame.lineTo(half, top);
  frame.lineTo(-half, top);
  frame.closePath();
  const hole = new Path();
  hole.moveTo(-half + stile, -top + stile);
  hole.lineTo(-half + stile, top - stile);
  hole.lineTo(half - stile, top - stile);
  hole.lineTo(half - stile, -top + stile);
  hole.closePath();
  frame.holes.push(hole);
  return frame;
}

const slattedFrame = framedDoor(0.49, 0.616, 0.038);
const pull = new Path();
pull.absarc(0.226, 0.176, 0.012, 0, 2 * Math.PI, true);
slattedFrame.holes.push(pull);
const panelFrame = framedDoor(0.366, 0.657, 0.04);
// A pitched blade with a thin eased nose casts a separate shadow on the next blade.
const blades = Array.from({ length: 14 }, (_, i) => {
  const y = (i - 6.5) * 0.0385;
  const blade = new Shape();
  blade.moveTo(-0.003, y + 0.0185);
  blade.lineTo(-0.012, y + 0.0185);
  blade.lineTo(-0.025, y - 0.014);
  blade.lineTo(-0.024, y - 0.018);
  blade.lineTo(-0.021, y - 0.019);
  blade.lineTo(-0.003, y - 0.014);
  blade.closePath();
  return blade;
});
const louvers = new ExtrudeGeometry(blades, { depth: 0.414, bevelEnabled: false })
  .rotateY(Math.PI / 2)
  .translate(-0.207, 0, 0);

export function VanityDoor({ louvered = false, color }: { louvered?: boolean; color: string }) {
  return (
    <group>
      <mesh castShadow receiveShadow>
        <extrudeGeometry
          args={[
            louvered ? slattedFrame : panelFrame,
            {
              depth: 0.017,
              bevelEnabled: true,
              bevelSegments: 1,
              bevelSize: 0.002,
              bevelThickness: 0.002,
            },
          ]}
        />
        <ToonMaterial color={color} finish="oak" />
      </mesh>
      {louvered ? (
        <mesh geometry={louvers} castShadow receiveShadow>
          <ToonMaterial color="#b9895b" finish="oak" />
        </mesh>
      ) : (
        <mesh position={[0, 0, 0.001]} receiveShadow>
          <boxGeometry args={[0.295, 0.588, 0.01]} />
          <ToonMaterial color="#493229" />
        </mesh>
      )}
    </group>
  );
}
