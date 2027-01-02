import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { withModules } from "./test-server.mjs";

const rectangle = (x1, y1, x2, y2) => [
  [x1, y1],
  [x2, y1],
  [x2, y2],
  [x1, y2],
];
const stone = { kind: "preset", preset: "limestone" };
const grass = { kind: "grass" };
const bark = { kind: "preset", preset: "pine-bark" };
const floor = {
  coordinates: { origin: [0, 0], metersPerPlanUnit: 1 },
  rooms: [],
  footprint: [],
};
const zone = (id, finish, polygon) => ({ id, finish, polygon });
const span = (edge) => [edge.from[0], edge.to[0]].sort((a, b) => a - b);
const alongBottom = (edges, id) =>
  edges.filter((edge) => edge.surfaceId === id && edge.from[1] === 0 && edge.to[1] === 0);

await withModules(async (load) => {
  const { groundMargins } = await load("/packages/engine/src/floor-finishes/ground-lawn-edges.ts");

  test("contiguous finishes expose only turf-facing intervals, including reversed outlines and partial T-junctions", () => {
    const paving = zone("paving", stone, rectangle(0, 0, 9, 2).reverse());
    const mulch = zone("bed", bark, rectangle(3, -1, 6, 0));
    const lawn = zone("lawn", grass, rectangle(6, -1, 9, 0));
    // A partly overlapping, higher zone obscures the left metre of paving.
    const cover = zone("cover", bark, rectangle(-2, -1, 1, 3));
    const areas = [paving, mulch, lawn, cover];
    const { lawnEdges: edges, bedEdges } = groundMargins({ ...floor, groundZones: areas });
    assert.equal(bedEdges.length, 2);
    const mulchSeam = bedEdges.find(({ from, to }) => from[1] === 0 && to[1] === 0);
    assert.deepEqual(span(mulchSeam), [3, 6]);
    assert.ok(mulchSeam.bark && mulchSeam.spillNormal[1] === 1);
    assert.deepEqual(
      groundMargins({ ...floor, groundZones: [mulch, { ...paving, finish: bark }] }).bedEdges,
      [],
    );
    const bottom = alongBottom(edges, "paving").sort((a, b) => span(a)[0] - span(b)[0]);
    assert.deepEqual(bottom.map(span), [
      [1, 3],
      [6, 9],
    ]);
    assert.deepEqual(
      bottom.map((edge) => edge.explicitGrass),
      [false, true],
    );
    assert.ok(bottom.every((edge) => edge.lawnNormal[0] === 0 && edge.lawnNormal[1] === -1));
    assert.ok(bottom.every((edge) => edge.finish === stone && !edge.platform));
    assert.ok(edges.every((edge) => edge.sourceId !== "lawn" || edge.explicitGrass));
  });

  test("a rotated grass island painted over a finish owns its inner boundary", () => {
    const bounds = rectangle(5, 3, 405, 403);
    const island = [
      [205, 100],
      [305, 200],
      [205, 300],
      [105, 200],
    ];
    const { lawnEdges: edges } = groundMargins({
      ...floor,
      coordinates: { origin: [10, -100], metersPerPlanUnit: 0.01 },
      groundZones: [zone("paving", stone, bounds), zone("turf", grass, island)],
    });
    const inner = edges.filter((edge) => edge.explicitGrass);
    assert.equal(inner.length, 4);
    for (const edge of inner) {
      const midpoint = edge.from.map((v, i) => (v + edge.to[i]) / 2);
      const intoIsland =
        (205 - midpoint[0]) * edge.lawnNormal[0] + (200 - midpoint[1]) * edge.lawnNormal[1];
      assert.ok(intoIsland > 0);
      assert.equal(edge.sourceId, "turf");
      assert.equal(edge.surfaceId, "paving");
    }
    assert.equal(edges.length, 8);
  });

  test("no lawn is placed against building walls, raised surfaces, stair openings or pool coping", () => {
    const path = zone("path", stone, rectangle(0, 0, 12, 1));
    const raised = {
      ...zone("deck", stone, rectangle(0, -2, 2, 0)),
      defaultEdge: { kind: "open" },
      edges: [],
      elevation: { offsetMeters: 0.8, edges: [] },
    };
    const { lawnEdges: edges, bedEdges } = groundMargins(
      {
        ...floor,
        rooms: [{ id: "inside", polygon: rectangle(7, -1, 8, 0) }],
        footprint: rectangle(7, -1, 8, 0),
        groundZones: [path],
        outdoorPlatforms: [raised],
        pools: [{ id: "basin", polygon: rectangle(4, -2, 6, 0) }],
      },
      [rectangle(9, -1, 11, 1)],
    );
    assert.ok(edges.every((edge) => edge.sourceId !== "deck"));
    assert.equal(bedEdges.length, 0);
    assert.deepEqual(alongBottom(edges, "path").map(span), [
      [2, 3.75],
      [6.25, 7],
      [8, 9],
      [11, 12],
    ]);
  });

  test("an open platform edge meets lawn while a configured low wall keeps its hard edge", () => {
    const platform = {
      ...zone("patio", stone, rectangle(0, 0, 4, 2)),
      edges: [
        { id: "garden" },
        { id: "parapet", configuration: { kind: "low-wall", heightMeters: 0.4 } },
        { id: "back" },
        { id: "front" },
      ],
      defaultEdge: { kind: "open" },
    };
    const { lawnEdges: edges } = groundMargins({ ...floor, outdoorPlatforms: [platform] });
    assert.deepEqual(
      edges.map((edge) => edge.edgeIndex),
      [0, 2, 3],
    );
    assert.ok(edges.every((edge) => edge.platform && !edge.explicitGrass));
  });
  const { createTerrainSurface } = await load("/packages/engine/src/terrain/terrain-surface.ts");
  const { createFloorFinishGeometry } = await load(
    "/packages/engine/src/floor-finishes/finish-geometry.ts",
  );
  const { conformToTerrain } = await load("/packages/engine/src/terrain/terrain-geometry.ts");
  const { createTurfFringe } = await load("/packages/engine/src/floor-finishes/turf-fringe.ts");
  const { finishJoins } = await load("/packages/engine/src/floor-finishes/finish-joins.ts");
  const { pointInsidePolygon } = await load("/packages/engine/src/geometry.ts");
  const covered = (site, point) =>
    [...finishJoins(site).values()].flat().some((p) => pointInsidePolygon(point, p));

  test("a shortfall at a T junction gets continuous stone UVs, no double grass fringe and a real aperture", () => {
    const paving = zone("drive", stone, rectangle(0, 0, 4, 2));
    const gravel = zone(
      "path",
      { kind: "preset", preset: "gravel" },
      rectangle(1, 2.01, 3, 5).reverse(),
    );
    const site = { ...floor, groundZones: [paving, gravel] };
    const original = structuredClone(site);
    const joins = finishJoins(site);
    const { lawnEdges, bedEdges } = groundMargins(site);
    assert.deepEqual(site, original);
    assert.equal(finishJoins(site), joins);
    assert.ok(covered(site, [1.5, 2.005]));
    assert.ok(!covered(site, [0.95, 2.005]));
    assert.ok(
      !lawnEdges.some(
        ({ from, to }) =>
          Math.min(from[0], to[0]) < 2 &&
          Math.max(from[0], to[0]) > 2 &&
          from[1] >= 2 &&
          from[1] < 2.02,
      ),
    );
    assert.deepEqual(bedEdges.map(span), [[1, 3]]);
    const geometry = createFloorFinishGeometry(
      paving.polygon,
      site.coordinates,
      2,
      [rectangle(1.9, 1, 2.1, 3)],
      site,
      joins.get(paving),
    );
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const surface = new Mesh(geometry, material);
    const hit = (x) =>
      new Raycaster(new Vector3(x, -2.005, 1), new Vector3(0, 0, -1)).intersectObject(surface);
    assert.equal(hit(2).length, 0);
    const uv = hit(1.5)[0].uv;
    assert.ok(Math.abs(uv.x - 0.75) < 1e-6 && Math.abs(uv.y - 1.0025) < 1e-6);
    geometry.dispose();
    material.dispose();
  });

  test("joins use physical widths on rotated plans, including tapered gaps, without rounding off corners", () => {
    const rotate = ([x, z]) => [250 + 80 * x - 60 * z, 360 + 60 * x + 80 * z];
    const base = zone("base", stone, rectangle(0, 0, 4, 1).map(rotate));
    const site = {
      ...floor,
      coordinates: { metersPerPlanUnit: 0.01, origin: [250, 360] },
      groundZones: [
        base,
        zone(
          "angled",
          bark,
          [
            [0, 1],
            [2, 1.03],
            [2, 3],
            [0, 3],
          ].map(rotate),
        ),
        zone("short", stone, rectangle(2.1, 1.025, 2.2, 2).map(rotate)),
        zone("wide", stone, rectangle(2.4, 1.07, 5, 2).map(rotate)),
      ],
    };
    assert.ok(covered(site, rotate([1, 1.01])));
    assert.ok(!covered(site, rotate([2.15, 1.01])));
    assert.ok(!covered(site, rotate([3, 1.01])));
    assert.ok(!covered(site, rotate([4.01, 1.01])));
  });

  test("a path can reach the house and an open terrace without covering a painted border or a raised step", () => {
    const path = zone("path", stone, rectangle(0, 0, 6, 2));
    const deck = {
      ...zone("deck", stone, rectangle(1, 2.01, 3, 4)),
      edges: [],
      defaultEdge: { kind: "open" },
    };
    const step = {
      ...deck,
      id: "step",
      polygon: rectangle(3, 2.01, 4, 4),
      elevation: { offsetMeters: 0.6, edges: [] },
    };
    const site = {
      ...floor,
      footprint: rectangle(0, -2, 4, -0.014),
      groundZones: [
        path,
        zone("bark", bark, rectangle(4, 2.03, 6, 3)),
        zone("strip", grass, rectangle(4, 2, 6, 2.03)),
      ],
      outdoorPlatforms: [deck, step],
      rooms: [{ id: "room" }],
    };
    assert.ok(covered(site, [1, -0.005]));
    assert.ok(covered(site, [2, 2.007]));
    assert.ok(!covered(site, [3.5, 2.007]));
    assert.ok(!covered(site, [5, 2.012]));
    assert.ok(
      !groundMargins(site).lawnEdges.some(
        ({ from, to }) =>
          Math.min(from[0], to[0]) < 2 && Math.max(from[0], to[0]) > 2 && from[1] < 2.02,
      ),
    );
  });

  test("interior joins stay in their own room even when a narrow notch separates two painted zones", () => {
    const site = {
      ...floor,
      rooms: [
        {
          id: "L",
          polygon: [
            [0, 0],
            [4, 0],
            [4, 3],
            [2.02, 3],
            [2.02, 1],
            [2, 1],
            [2, 3],
            [0, 3],
          ],
          floorZones: [
            zone("a", stone, rectangle(0, 0, 2, 3)),
            zone("b", bark, rectangle(2.02, 0, 4, 3)),
          ],
        },
      ],
    };
    assert.ok(covered(site, [2.01, 0.5]));
    assert.ok(!covered(site, [2.01, 2.5]));
  });

  test("a painted lawn under four paths leaves neither a pinhole nor grass at the crossing", () => {
    const site = {
      ...floor,
      groundZones: [
        zone("background", grass, rectangle(-1, -1, 5, 5)),
        zone("nw", stone, rectangle(0, 0, 2, 2)),
        zone("ne", bark, rectangle(2.03, 0, 4, 2)),
        zone("sw", bark, rectangle(0, 2.03, 2, 4)),
        zone("se", stone, rectangle(2.03, 2.03, 4, 4)),
      ],
    };
    assert.ok(covered(site, [2.015, 2.015]));
    assert.ok(covered(site, [2.015, 1]));
    for (const { from, to } of groundMargins(site).lawnEdges) {
      assert.ok([0, 1].some((axis) => from[axis] === to[axis] && [0, 4].includes(from[axis])));
    }
    const open = { ...site, groundZones: site.groundZones.slice(0, -1) };
    assert.ok(!covered(open, [2.015, 2.015]), "the open corner stays grass");
  });

  test("edit handles on a straight run do not shorten the join or hide a narrow intentional island", () => {
    const left = zone("left", stone, rectangle(0, 0, 2, 4));
    const right = zone("right", stone, [
      ...rectangle(2.03, 0, 4, 4),
      ...Array.from({ length: 15 }, (_, i) => [2.03, 3.75 - i * 0.25]),
    ]);
    const strip = zone("strip", grass, rectangle(2.005, 0.5, 2.025, 3.5));
    const site = { ...floor, groundZones: [left, right, strip] };
    assert.ok(covered(site, [2.015, 0.23]));
    assert.ok(covered(site, [2.015, 3.8]));
    assert.ok(!covered(site, [2.015, 2.2]));
  });

  test("only the unpainted half of two slightly crossing paths is filled", () => {
    const site = {
      ...floor,
      groundZones: [
        zone("a", stone, rectangle(0, 0, 4, 2)),
        zone("b", bark, [
          [0, 1.98],
          [4, 2.02],
          [4, 4],
          [0, 4],
        ]),
      ],
    };
    assert.ok(!covered(site, [1, 1.995]));
    assert.ok(covered(site, [3, 2.005]));
  });

  test("a T rotated 45 degrees closes at the centre with rounded drawing coordinates", () => {
    for (const [width, gap, precision, offsetX, offsetZ] of [
      [1, 0.02, 6, 0, 0],
      [1, 0.04, 6, 0, 0],
      [1.2, 0.03, 2, 5.03, -2.8],
    ]) {
      const rotate = ([x, z]) =>
        [offsetX + (x - z) * Math.SQRT1_2, offsetZ + (x + z) * Math.SQRT1_2].map((n) =>
          Number(n.toFixed(precision)),
        );
      const far = width + gap;
      const site = {
        ...floor,
        groundZones: [
          zone("nw", stone, rectangle(0, 0, width, width).map(rotate)),
          zone("sw", bark, rectangle(0, far, width, far + width).map(rotate)),
          zone("east", stone, rectangle(far, 0, far + width, far + width).map(rotate)),
        ],
      };
      assert.ok(covered(site, rotate([width + gap / 2, width + gap / 2])));
    }
  });

  test("the translucent margin stays above the triangulated finish on a 1.6m grade", () => {
    const bed = zone("bed", bark, rectangle(-1, -2, 11.5, -1));
    const site = {
      ...floor,
      id: "site",
      floorToFloorHeightMeters: 3,
      footprint: rectangle(0, 0, 12, 12),
      groundZones: [bed],
    };
    const terrain = createTerrainSurface(
      { topLeftMeters: 0, topRightMeters: 1.6, bottomLeftMeters: 0, bottomRightMeters: 1.6 },
      [site],
    );
    const receiver = conformToTerrain(
      createFloorFinishGeometry(bed.polygon, site.coordinates, 1),
      terrain,
    );
    receiver.rotateX(-Math.PI / 2).translate(0, -0.044, 0);
    const fringe = createTurfFringe(groundMargins(site).lawnEdges, site.coordinates, terrain);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const top = new Mesh(fringe, material),
      finish = new Mesh(receiver, material);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    // Intersect both *rendered triangles*, including the space between generated vertices.
    for (let x = 0.1; x < 11.4; x += 0.07) {
      ray.ray.origin.set(x, 5, -1.02);
      const marginY = ray.intersectObject(top)[0].point.y;
      const finishY = ray.intersectObject(finish)[0].point.y;
      const clearance = marginY - finishY;
      assert.ok(clearance > 0 && clearance < 0.007, `Clearance ${clearance}m at x=${x}`);
    }
    fringe.dispose();
    receiver.dispose();
    material.dispose();
  });
});
