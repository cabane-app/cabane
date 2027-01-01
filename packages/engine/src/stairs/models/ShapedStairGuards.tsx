import { useMemo } from "react";
import type { FloorCoordinates } from "../../types";
import type { StairFlight } from "../flight-geometry";
import { deriveStairGuardSegments } from "../guard-geometry";
import { StairStrokeSegments } from "./StairStrokeSegments";
import { useDetailedJoinery } from "../../architecture-scene/JoineryMaterial";
import { treadSpacers } from "./stair-hardware";

export function ShapedStairGuards({
  flight,
  coordinates,
  upper = false,
  plan = false,
}: {
  flight: StairFlight;
  coordinates: FloorCoordinates;
  upper?: boolean;
  plan?: boolean;
}) {
  const detailed = useDetailedJoinery() && !plan;
  const { strokes, posts, grips } = useMemo(() => {
    const strokes = deriveStairGuardSegments(flight, coordinates, upper);
    const posts = detailed && !upper && strokes.length ? treadSpacers(flight) : [];
    const grips: typeof strokes = [];
    for (const segment of strokes) {
      const { from, to } = segment;
      (from[0] === to[0] && from[2] === to[2] ? posts : grips).push(segment);
    }
    return { strokes, posts, grips };
  }, [flight, coordinates, upper, detailed]);
  if (!strokes.length) return null;
  if (!detailed) return <StairStrokeSegments strokes={strokes} color="#736c61" />;
  return (
    <>
      <StairStrokeSegments strokes={grips} color="#d4ab7f" profile="grip" />
      <StairStrokeSegments strokes={posts} color="#8c7358" profile="post" />
    </>
  );
}
