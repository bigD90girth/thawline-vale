// Pure-rules tests: the honest counts, the persistent thaw, and the way each
// crossing behaves before and after the front passes. Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { REGIONS, LANDMARKS, TASKS, ROUTE, terrainAt, regionAt, landmark, scatter } from "../game/src/data.js";
import { ThawGrid, speedFactor, canEnter } from "../game/src/thaw.js";

test("the counts on the tin are the counts in the world", () => {
  assert.equal(REGIONS.length, 5);
  assert.equal(LANDMARKS.length, 12);
  assert.equal(TASKS.length, 9);
  assert.equal(new Set(LANDMARKS.map((l) => l.id)).size, 12);
  for (const task of TASKS) assert.ok(landmark(task.at), `task ${task.id} points at a real landmark`);
});

test("regions ramp: wind and warmth drain rise eastward", () => {
  for (let i = 1; i < REGIONS.length; i++) {
    assert.ok(REGIONS[i].wind > REGIONS[i - 1].wind);
    assert.ok(REGIONS[i].drain > REGIONS[i - 1].drain);
    assert.equal(REGIONS[i].x0, REGIONS[i - 1].x1);
  }
  assert.equal(regionAt(100), 0);
  assert.equal(regionAt(3700), 4);
});

test("the route crosses every region and ends at the Sunspire", () => {
  const crossed = new Set(ROUTE.map(([x]) => regionAt(x)));
  assert.equal(crossed.size, 5);
  const [lx, ly] = ROUTE[ROUTE.length - 1];
  const spire = landmark("spire");
  assert.ok(Math.hypot(lx - spire.x, ly - spire.y) < 90);
});

test("thaw is persistent and only ever spreads", () => {
  const grid = new ThawGrid();
  assert.equal(grid.percent(), 0);
  const flipped = grid.thawCircle(1000, 1000, 200);
  assert.ok(flipped > 20);
  assert.ok(grid.isThawed(1000, 1000));
  assert.ok(!grid.isThawed(3000, 300));
  const before = grid.percent();
  grid.thawCircle(1000, 1000, 200); // hauling over old ground changes nothing back
  assert.equal(grid.percent(), before);
});

test("the starting diagonal leaves both worlds on the first screen", () => {
  const grid = new ThawGrid();
  grid.thawDiagonal(1380);
  assert.ok(grid.isThawed(320, 1480), "the dock start is thawed");
  assert.ok(!grid.isThawed(3520, 760), "the Sunspire starts frozen");
  assert.ok(grid.percent() > 3 && grid.percent() < 40);
});

test("warmth blends across the front instead of stepping", () => {
  const grid = new ThawGrid();
  grid.thawDiagonal(2000);
  let sawBlend = false;
  for (let x = 200; x < 3600; x += 30) {
    const w = grid.warmthAt(x, 1200);
    if (w > 0.05 && w < 0.95) sawBlend = true;
  }
  assert.ok(sawBlend);
});

test("save round-trip keeps the thaw line where it was left", () => {
  const grid = new ThawGrid();
  grid.thawDiagonal(2200);
  grid.thawCircle(3000, 800, 260);
  const restored = ThawGrid.deserialize(grid.serialize());
  assert.equal(restored.percent(), grid.percent());
  assert.equal(restored.isThawed(3000, 800), grid.isThawed(3000, 800));
  assert.equal(restored.isThawed(3600, 200), grid.isThawed(3600, 200));
});

test("crossings flip with the season: sled loves ice, boat needs open water", () => {
  assert.ok(speedFactor("sled", "lake", false) > 1.4);
  assert.ok(speedFactor("sled", "lake", true) < 0.3);
  assert.equal(speedFactor("boat", "lake", false), 0);
  assert.ok(speedFactor("boat", "lake", true) > 1.4);
  assert.ok(speedFactor("boat", "river", true) > 1.4);
  assert.equal(speedFactor("boat", "meadow", true), 0);
  assert.ok(speedFactor("foot", "lake", true) < speedFactor("foot", "lake", false));
  assert.ok(speedFactor("foot", "road", true) > 1);
});

test("vehicles cannot climb the Sunspire mountains, feet can", () => {
  assert.equal(canEnter("boat", "mountain", true), false);
  assert.equal(canEnter("sled", "mountain", false), false);
  assert.equal(canEnter("foot", "mountain", false), true);
});

test("terrain reads the map the judge sees", () => {
  assert.equal(terrainAt(430, 1050), "lake");
  assert.equal(terrainAt(1980, 1120), "river");
  assert.equal(terrainAt(2580, 980), "orchard");
  assert.equal(terrainAt(3520, 300), "mountain");
});

test("scatter is deterministic and dense enough to feel lived in", () => {
  const a = scatter(), b = scatter();
  assert.equal(a.trees.length, b.trees.length);
  assert.deepEqual(a.trees[10], b.trees[10]);
  assert.ok(a.trees.length > 420); // dense woods, but the road stays clear
  assert.ok(a.houses.length >= 25);
  assert.ok(a.lamps.length >= 12);
  assert.ok(a.trees.some((t) => t.kind === "orchard"));
  assert.ok(a.trees.some((t) => t.kind === "pine"));
});

test("every task gate is one the game can actually open", () => {
  for (const task of TASKS)
    assert.ok(["any", "thawed", "boat", "sled"].includes(task.needs), task.id);
  assert.ok(TASKS.some((t) => t.needs === "boat"), "the mill wants a boat arrival");
  assert.ok(TASKS.filter((t) => t.needs === "thawed").length >= 4);
});
