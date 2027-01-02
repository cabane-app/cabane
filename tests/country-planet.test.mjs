import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { withModules } from "./test-server.mjs";

await withModules(async (load) => {
  const { countryPlanet, planetGeometry } = await load(
    "/packages/engine/src/landscapes/country-planet.ts",
  );
  const { riverCourse, axleHeight, strikeX } = await load(
    "/packages/engine/src/landscapes/river-course.ts",
  );
  const lot = { centerX: 14, centerZ: -8, width: 51, depth: 17 };
  const plot = { plantingLot: lot, surveyX: 8, surveyZ: 25 };
  const grade = (x, z) => 0.021 * x - 0.014 * z;
  const world = countryPlanet(plot, grade);
  const { meadowEdge } = await load("/packages/engine/src/landscapes/meadow.ts");
  const { gardenLayout, gardenRandom } = await load(
    "/packages/engine/src/landscapes/garden-layout.ts",
  );
  const { gardenSite } = await load("/packages/engine/src/landscapes/garden-site.ts");
  const { plantParcel } = await load("/packages/engine/src/landscapes/parcel-meadow.ts");
  const rectangle = (x, z, right, bottom) => [
    [x, z],
    [right, z],
    [right, bottom],
    [x, bottom],
  ];

  test("short meadow roots stay in the measured clear margins of an off-centre garden", () => {
    const margins = { top: 0, bottom: 1.75, left: 2, right: 0 };
    const site = { ...plot, plantingLot: { ...lot, margins } };
    const roots = () => meadowEdge(site, world, gardenRandom(98412));
    const { flowers, grasses } = roots();
    assert.deepEqual(grasses, roots().grasses);
    assert.ok(flowers.length && grasses.length < 19000);
    let lawnCount = 0;
    for (const p of [...flowers, ...grasses]) {
      const x = p.x - world.cx + lot.width / 2,
        z = p.z - world.cz + lot.depth / 2;
      assert.ok(Number.isFinite(x + z) && p.size > 0);
      if (x < 0 || x > lot.width || z < 0 || z > lot.depth) continue;
      assert.ok(x < margins.left || z > lot.depth - margins.bottom);
      assert.ok(!flowers.includes(p));
      lawnCount++;
    }
    assert.ok(lawnCount > 0);
  });

  test("window borders respect scale, patios, entrances and apartment buildings", () => {
    const windowBorders = (home, devices) => gardenSite(home, devices)?.borders ?? [];
    const floor = {
      id: "base",
      coordinates: { origin: [10, 5], metersPerPlanUnit: 0.5 },
      footprint: rectangle(10, 5, 30, 15),
      rooms: [{ id: "inside", polygon: rectangle(10.2, 5.2, 29.8, 14.8) }],
      walls: [
        {
          id: "front",
          from: [10, 5],
          to: [30, 5],
          thicknessMeters: 0.2,
          classification: "exterior",
        },
      ],
      openings: [
        {
          kind: "window",
          wallId: "front",
          offsetFromWallStartPlanUnits: 4,
          widthPlanUnits: 8,
          sillHeightMeters: 0.75,
        },
        {
          kind: "door",
          wallId: "front",
          offsetFromWallStartPlanUnits: 12,
          widthPlanUnits: 2,
          sillHeightMeters: 0,
        },
      ],
    };
    const home = {
      home: {},
      floors: [floor],
      stairs: [],
      extensions: { deviceModels: {}, furnishingModels: {} },
      sceneItems: [],
    };
    const stale = {
      floorId: floor.id,
      kind: "device",
      modelId: "lamp",
      placement: { kind: "wall", wallId: "removed" },
    };
    const pending = gardenSite({ ...home, sceneItems: [stale] }, { lamp: {} });
    assert.deepEqual(pending.borders, []);
    assert.equal(pending.clearance(6.5, -0.7), 0, "wall edits retain the rest of the survey");
    const clear = windowBorders(home, {});
    assert.ok(clear.length > 1);
    assert.ok(clear.every(({ x, z }) => x < 4.8 && z < -0.5 && z > -1));
    assert.equal(gardenSite(home, {}).clearance(6.5, -0.7), 0, "door approach stays open");
    const gate = {
      ...floor,
      walls: [{ ...floor.walls[0], from: [10, -5], to: [30, -5] }],
      openings: [{ ...floor.openings[1], variant: "garden-wood" }],
    };
    const yard = gardenSite({ ...home, floors: [gate] }, {});
    for (const z of [-4, -6]) assert.equal(yard.clearance(6.5, z), 0, "both sides of a gate");
    assert.ok(yard.clearance(3, -6) > 0, "the lawn beside the gate stays available");
    const patio = { polygon: rectangle(10, 0, 30, 5) };
    for (const key of ["groundZones", "outdoorPlatforms", "pools"]) {
      assert.deepEqual(windowBorders({ ...home, floors: [{ ...floor, [key]: [patio] }] }, {}), []);
    }
    assert.deepEqual(windowBorders({ ...home, home: { apartmentFloor: 1 } }, {}), []);
  });

  test("planting skips terrace ramps but uses empty grass between detached platforms", () => {
    const platform = (id, polygon) => ({
      id,
      polygon,
      defaultEdge: { kind: "open" },
      finish: { kind: "preset", preset: "travertine" },
      edges: polygon.map((_, i) => ({ id: `${id}-${i}` })),
    });
    const terrace = platform("north", rectangle(2, 4, 8, 8));
    terrace.elevation = {
      offsetMeters: -0.5,
      edges: terrace.edges.map(({ id }, i) =>
        i === 0 ? { id, transition: { kind: "sloped", widthMeters: 1.6 } } : { id },
      ),
    };
    const floor = {
      id: "base",
      coordinates: { origin: [2, 4], metersPerPlanUnit: 0.5, scaleBasis: "measured" },
      footprint: rectangle(2, 4, 18, 20),
      rooms: [],
      walls: [],
      openings: [],
      outdoorPlatforms: [terrace, platform("south", rectangle(12, 16, 18, 20))],
    };
    const site = gardenSite(
      {
        home: {},
        floors: [floor],
        stairs: [],
        sceneItems: [],
        extensions: { deviceModels: {}, furnishingModels: {} },
      },
      {},
    );
    assert.equal(site.clearance(1.5, -1.2), 0, "inside the 1.6 m transition");
    assert.ok(site.clearance(1.5, -1.9) > 0, "grass beyond the transition");
    assert.equal(site.clearance(6, 7), 0, "second terrace");
    assert.ok(site.clearance(4, 4) > 0, "empty part of the platform envelope");
  });

  test("painted grass reopens paving only where it is visible", () => {
    const floor = {
      id: "base",
      coordinates: { origin: [0, 0], metersPerPlanUnit: 1, scaleBasis: "measured" },
      footprint: rectangle(11, 0, 14, 8),
      rooms: [],
      walls: [],
      openings: [],
      groundZones: [
        {
          id: "base",
          polygon: rectangle(0, 0, 10, 8),
          finish: { kind: "solid", color: "#abcabc" },
        },
        { id: "turf", polygon: rectangle(1, 1, 12, 7), finish: { kind: "grass" } },
        {
          id: "path",
          polygon: rectangle(4, 0, 5, 8),
          finish: { kind: "preset", preset: "gravel" },
        },
      ],
    };
    const site = gardenSite(
      {
        home: {},
        floors: [floor],
        stairs: [],
        sceneItems: [],
        extensions: { deviceModels: {}, furnishingModels: {} },
      },
      {},
    );
    assert.equal(site.clearance(0.5, 4), 0);
    assert.equal(site.clearance(1.125, 4), 0.125, "clearance stops where the grass ends");
    assert.ok(site.clearance(7, 4) > 1, "painted lawn");
    assert.equal(site.clearance(4.5, 4), 0, "walkway across the lawn");
    assert.equal(site.clearance(11.5, 4), 0, "foundation under the grass layer");
  });

  test("the understory fits a tree's bark bed and follows the exact angle of nearby furniture", () => {
    const floor = {
      id: "base",
      coordinates: { origin: [0, 0], metersPerPlanUnit: 1, scaleBasis: "measured" },
      footprint: rectangle(11, 0, 14, 8),
      rooms: [],
      walls: [],
      openings: [],
      groundZones: [rectangle(0, 0, 10, 4), rectangle(-3, 0, -0.2, 4)].map((polygon, i) => ({
        id: "bark-" + i,
        polygon,
        finish: { kind: "preset", preset: "pine-bark" },
      })),
    };
    const model = (category, height = 1) => ({
      category,
      defaultSize: [1, height, 1],
      bounds: { min: [-0.5, 0, -0.5], max: [0.5, height, 0.5] },
    });
    const furnishing = (modelId, size, at, rotationYRadians = 0) => ({
      kind: "furnishing",
      modelId,
      size,
      floorId: floor.id,
      placement: { kind: "absolute", at, rotationYRadians, elevationMeters: 0 },
    });
    const site = gardenSite(
      {
        home: {},
        floors: [floor],
        stairs: [],
        extensions: {
          deviceModels: {},
          furnishingModels: {
            tree: model("Vegetation", 4),
            seat: model("Seating"),
            hedge: model("Vegetation", 1.4),
          },
        },
        sceneItems: [
          furnishing("tree", [3, 4, 3], [2, 2]),
          furnishing("seat", [3, 0.4, 0.6], [6, 7], Math.PI / 4),
          furnishing("hedge", [6, 2.4, 1.3], [5, -2]),
        ],
      },
      {},
    );
    assert.equal(site.clearance(2, 2), 0, "tree trunk");
    assert.ok(site.clearance(3.2, 2) > 0.5, "under the canopy");
    assert.equal(site.clearance(7, 2), 0, "path extending from the tree bed");
    assert.equal(site.clearance(-0.4, 2), 0, "unplanted bark across a break");
    assert.equal(site.clearance(6.8, 6.2), 0, "bench seat");
    assert.ok(site.clearance(6.8, 7.8) > 0.5, "empty corner of the rotated bounds");
    assert.equal(site.clearance(7, -2), 0, "a resized hedge remains solid");
  });

  test("changing a distant margin thins a large meadow without sliding its roots", () => {
    function plant(extra) {
      const patch = {
        grasses: [],
        flowers: [],
        ferns: [],
        sedges: [],
        shrubs: [],
        rosettes: [],
        stones: [],
        drifts: [],
      };
      plantParcel(
        patch,
        {
          surveyX: 160,
          surveyZ: 25,
          plantingLot: { centerX: 160 + extra / 2, centerZ: 25, width: 59 + extra, depth: 57 },
          site: { clearance: (_x, _z, limit = 3) => limit, edges: [], canopies: [] },
        },
        gardenRandom,
      );
      assert.ok(patch.shrubs.length <= 44 && patch.stones.length <= 10);
      return patch.grasses.filter(({ x }) => x < -5).map(({ x, z }) => x + "," + z);
    }
    const original = plant(0);
    const wider = new Set(plant(0.5));
    assert.ok(original.length > 500);
    assert.ok(original.filter((p) => wider.has(p)).length > original.length * 0.95);
  });

  test("a split site with no margins keeps the same planted courtyard in Orbit and Walk", () => {
    const margins = { left: 0, top: 0, right: 0, bottom: 0 };
    const house = rectangle(29, -9, 39.5, 0.5);
    const floor = {
      id: "base",
      coordinates: { origin: [0, 0], metersPerPlanUnit: 1, scaleBasis: "measured" },
      footprint: house,
      footprintRegions: [house, rectangle(-11.5, -15, -4, -8)],
      walls: [],
      openings: [],
      rooms: [],
      pools: [{ id: "pool", polygon: rectangle(0, -13, 5, -9) }],
      groundZones: [
        {
          id: "drive",
          polygon: rectangle(32, -16.5, 36, -9),
          finish: { kind: "preset", preset: "gravel" },
        },
      ],
      hedges: [
        {
          id: "hedge",
          style: "clipped",
          from: [8, 0],
          to: [25, 0],
          widthMeters: 0.8,
          heightMeters: 1.4,
        },
      ],
    };
    const site = gardenSite(
      {
        home: { groundMargins: margins },
        floors: [floor],
        stairs: [],
        sceneItems: [],
        extensions: { deviceModels: {}, furnishingModels: {} },
      },
      {},
    );
    for (const [x, z] of [
      [30, -3],
      [-8, -11],
      [2, -10],
      [34, -13],
      [14, -0.3],
    ])
      assert.equal(site.clearance(x, z), 0, "buildings, water, driveway and hedge are occupied");
    const roots = (width, depth) => {
      const garden = gardenLayout(
        {
          ...plot,
          site,
          surveyScale: 1,
          terrain: null,
          plantingLot: { ...lot, margins },
          x: lot.centerX,
          z: lot.centerZ,
          width,
          depth,
        },
        world,
      );
      return ["grasses", "flowers", "ferns", "sedges", "rosettes", "shrubs"]
        .flatMap((kind) => garden[kind])
        .map(({ x, z }) => [x + plot.surveyX, z + plot.surveyZ])
        .filter(
          ([x, z]) =>
            Math.abs(x - lot.centerX) < lot.width / 2 && Math.abs(z - lot.centerZ) < lot.depth / 2,
        );
    };
    const walk = roots(lot.width, lot.depth);
    assert.ok(
      walk.some(([x]) => x > 8 && x < 25),
      "growth between the detached buildings",
    );
    assert.ok(
      walk.every(([x, z]) => site.clearance(x, z) > 0),
      "no roots on obstacles",
    );
    assert.deepEqual(roots(46, 14), walk);
  });

  test("curvature preserves authored grade through the corners of an off-centre parcel", () => {
    for (const dx of [-0.5, 0, 0.5])
      for (const dz of [-0.5, 0, 0.5]) {
        const x = world.cx + dx * lot.width,
          z = world.cz + dz * lot.depth;
        const p = new Vector3(),
          up = new Vector3();
        world.point(x, z, p, up, new Vector3());
        assert.ok(p.distanceTo(new Vector3(x, grade(x, z), z)) < 1e-8);
        assert.ok(up.distanceTo(new Vector3(0, 1, 0)) < 1e-8);
      }
  });
  test("the first grove remains visible from the parcel and the distant outline is round", () => {
    const planet = countryPlanet(plot, () => 0);
    const p = new Vector3(),
      up = new Vector3(),
      cover = new Vector3();
    planet.point(planet.cx + lot.width / 2 + 12, planet.cz, p, up, cover);
    assert.ok(p.y > -1.8 && p.y < 0, "near trees grow on a gentle descent");
    const equator = planet.distanceAt(Math.PI / 2);
    planet.point(planet.cx + equator, planet.cz, p, up, cover);
    assert.ok(Math.abs(p.y + planet.centerDepth) < 0.01);
    assert.ok(
      planet.centerDepth / planet.radius > 0.95,
      "home crown fits the spherical silhouette",
    );
  });
  test("the shoulder outside a parcel corner has a continuous slope in orbit", () => {
    const planet = countryPlanet(plot, () => 0);
    const x = planet.cx + lot.width / 2 + 21,
      z = planet.cz + lot.depth / 2 + 21;
    const p = new Vector3(),
      up = new Vector3(),
      cover = new Vector3();
    const height = (offset) => {
      planet.point(x + offset, z - offset, p, up, cover);
      return p.y;
    };
    const step = 0.005;
    const changeInSlope = (height(step) - 2 * height(0) + height(-step)) / step;
    assert.ok(Math.abs(changeInSlope) < 0.003);
  });
  test("the exterior is a closed outward-facing surface, including both poles", () => {
    const geometry = planetGeometry(world, 1);
    try {
      const index = geometry.getIndex().array,
        edges = new Map();
      for (let i = 0; i < index.length; i += 3)
        for (let side = 0; side < 3; side++) {
          const a = index[i + side],
            b = index[i + ((side + 1) % 3)];
          const key = Math.min(a, b) * 65536 + Math.max(a, b);
          edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
        }
      for (const balance of edges.values()) assert.equal(balance, 0);
      const normals = geometry.getAttribute("normal");
      assert.ok(normals.getY(0) > 0.99 && normals.getY(normals.count - 1) < 0);
      const p = new Vector3(),
        up = new Vector3();
      world.point(world.cx + world.distanceAt(Math.PI * 0.68), world.cz, p, up, new Vector3());
      assert.ok(up.x > 0.7 && up.y < 0 && p.y < -world.radius);
    } finally {
      geometry.dispose();
    }
  });
  test("the current rounds bends and anchors paddle strikes and rock foam to wet vertices", () => {
    const small = countryPlanet({ ...plot, plantingLot: { ...lot, width: 9, depth: 7 } }, () => 0);
    for (const planet of [world, small]) {
      const geometry = planetGeometry(planet, 1);
      try {
        const river = riverCourse(geometry, planet.radius, planet.cx, planet.cz);
        const { position, biome, riverFlow } = geometry.attributes;
        const downstream = new Vector3(1, 0, 0).applyQuaternion(river.rotation);
        const strike = new Vector3(strikeX, 0, 0)
          .multiplyScalar(river.size)
          .applyQuaternion(river.rotation)
          .add(river.origin);
        const hub = new Vector3(0, axleHeight, 0)
          .multiplyScalar(river.size)
          .applyQuaternion(river.rotation)
          .add(river.origin);
        assert.ok(Math.abs(hub.distanceTo(strike) - river.size) < 1e-6);
        assert.ok(strike.clone().sub(river.origin).dot(downstream) < 0);
        const contacts = [
          river.origin,
          ...river.riverRocks.map(({ x, y, z }) => new Vector3(x, y, z)),
        ];
        let matched = 0,
          turnsNorth = false,
          turnsSouth = false;
        const point = new Vector3();
        for (let i = 0; i < position.count; i++) {
          if (biome.getY(i) >= 0) continue;
          point.fromBufferAttribute(position, i);
          if (riverFlow.getX(i) > 0.4 && point.z > planet.cz + 0.55 * planet.radius) {
            turnsNorth ||= riverFlow.getZ(i) < -0.15;
            turnsSouth ||= riverFlow.getZ(i) > 0.15;
          }
          if (point.equals(river.origin)) {
            assert.ok(downstream.dot(new Vector3().fromBufferAttribute(riverFlow, i)) > 0.8);
          }
          if (contacts.some((site) => point.equals(site))) matched++;
        }
        assert.ok(turnsNorth && turnsSouth);
        assert.equal(matched, contacts.length);
      } finally {
        geometry.dispose();
      }
    }
  });
});
