import { ToonMaterial } from "@cabane/engine";
import { useMemo } from "react";
import { Vector2 } from "three";

/** One turned section from the socket to a flared ceiling rose. */
export function PendantCord({
  socket,
  ceiling,
  color,
}: {
  socket: number;
  ceiling: number;
  color: string;
}) {
  const section = useMemo(
    () => [
      new Vector2(0.004, socket),
      new Vector2(0.004, ceiling - 0.044),
      new Vector2(0.009, ceiling - 0.043),
      new Vector2(0.011, ceiling - 0.033),
      new Vector2(0.045, ceiling - 0.026),
      new Vector2(0.051, ceiling - 0.021),
      new Vector2(0.051, ceiling - 0.003),
      new Vector2(0.048, ceiling),
      new Vector2(0, ceiling),
    ],
    [socket, ceiling],
  );
  return (
    <mesh name="pendant-cord-and-rose" castShadow>
      <latheGeometry args={[section, 16]} />
      <ToonMaterial color={color} finish="metal" />
    </mesh>
  );
}
