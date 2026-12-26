// Pure-rules tests: the honest counts, the persistent thaw, and the way each
// crossing behaves before and after the front passes. Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { REGIONS, LANDMARKS, TASKS, ROUTE, terrainAt, regionAt, landmark, scatter, CHAINS, chainOf, chainProgress, COUNTS_LINE } from "../game/src/data.js";
import { SEED_SITES, stageOf, growthOf, growthRate, plantRefusal, deckFactorAt, calmAt, stormIntensity, gustPulse, GROW_SECONDS } from "../game/src/seeds.js";
import { ThawGrid, speedFactor, canEnter } from "../game/src/thaw.js";
import { dayPhase, weatherAt, nightDrain, HERDS, WARRENS, VILLAGES, DAY_LENGTH } from "../game/src/living.js";
import { THAW, FROST, flipPolarity, orbRadiusFor, orbWarmthBonus, coldDrainFactor, wolvesScatterFrom, frozenTaskReady } from "../game/src/seasons.js";

test("the counts on the tin are the counts in the world", () => {
  assert.equal(REGIONS.length, 5);
  assert.equal(LANDMARKS.length, 12);
  assert.equal(TASKS.length, 15);
  assert.equal(SEED_SITES.length, 6);
  assert.ok(COUNTS_LINE.includes("15 tasks") && COUNTS_LINE.includes("6 worldseeds") && COUNTS_LINE.includes("2 seasons"));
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
    assert.ok(["any", "thawed", "boat", "sled", "seed", "frozen"].includes(task.needs), task.id);
  assert.ok(TASKS.some((t) => t.needs === "boat"), "the mill wants a boat arrival");
  assert.ok(TASKS.filter((t) => t.needs === "thawed").length >= 4);
});

test("the day turns: noon is clear, dusk falls, night is darkest", () => {
  const noon = dayPhase(DAY_LENGTH * 0.3);
  const dusk = dayPhase(DAY_LENGTH * 0.66);
  const night = dayPhase(DAY_LENGTH * 0.8);
  assert.equal(noon.darkness, 0);
  assert.equal(noon.label, "day");
  assert.equal(dusk.label, "dusk");
  assert.ok(dusk.darkness > 0.35 && dusk.darkness < night.darkness);
  assert.ok(night.darkness > 0.75 && night.isNight);
  // The cycle wraps cleanly into the next day.
  assert.equal(dayPhase(DAY_LENGTH * 2.3).label, "day");
  assert.ok(dayPhase(DAY_LENGTH * 0.04).darkness < night.darkness);
});

test("night cold taxes warmth harder than noon", () => {
  assert.equal(nightDrain(0), 1);
  assert.ok(nightDrain(0.82) > 1.7);
  assert.ok(nightDrain(0.5) > nightDrain(0.2));
});

test("weather reads the ground: snow on frozen, summer on thawed", () => {
  for (let region = 0; region < 5; region++)
    for (let front = 0; front < 24; front++) {
      const elapsed = front * 45 + 3;
      const frozen = weatherAt(region, elapsed, 0);
      const thawed = weatherAt(region, elapsed, 1);
      assert.ok(["snowfall", "storm", "calm-cold"].includes(frozen.kind), frozen.kind);
      assert.ok(["petals", "shower", "clear"].includes(thawed.kind), thawed.kind);
      // Deterministic: the same front never rerolls between frames.
      assert.deepEqual(weatherAt(region, elapsed + 20, 0), frozen);
    }
  // Storms belong to the high frozen regions only.
  let sawStorm = false;
  for (let front = 0; front < 40; front++)
    if (weatherAt(4, front * 45, 0).kind === "storm") sawStorm = true;
  assert.ok(sawStorm);
  for (let front = 0; front < 40; front++)
    assert.notEqual(weatherAt(0, front * 45, 0).kind, "storm");
});

test("life returns to real places: herds, warrens and villages in the vale", () => {
  assert.equal(VILLAGES.length, 5);
  assert.ok(HERDS.length >= 5 && WARRENS.length >= 4);
  for (const spot of [...HERDS, ...WARRENS, ...VILLAGES])
    assert.ok(spot.x > 0 && spot.x < 3800 && spot.y > 0 && spot.y < 2400);
  // Animals graze and burrow on land, never in the lake.
  for (const spot of [...HERDS, ...WARRENS])
    assert.notEqual(terrainAt(spot.x, spot.y), "lake");
  // Every region gets a village to come home to.
  assert.equal(new Set(VILLAGES.map((v) => regionAt(v.x))).size, 5);
});

test("worldseeds only root in thawed ground, with a seed in hand, once", () => {
  const bridge = SEED_SITES.find((sd) => sd.id === "bridge");
  assert.equal(plantRefusal(bridge, {}, 2, true), null);
  assert.match(plantRefusal(bridge, {}, 2, false), /frozen/);
  assert.match(plantRefusal(bridge, {}, 0, true), /no worldseed/);
  assert.match(plantRefusal(bridge, { bridge: 3 }, 2, true), /already/);
  // Every site is a real place in the vale, and three tasks plant seeds.
  for (const site of SEED_SITES)
    assert.ok(site.x > 0 && site.x < 3800 && site.y > 0 && site.y < 2400, site.id);
  assert.equal(TASKS.filter((t) => t.needs === "seed").length, 3);
});

test("a seed grows sprout to great tree, faster beside the orb", () => {
  assert.equal(stageOf(undefined), "unplanted");
  assert.equal(stageOf(2), "sprout");
  assert.equal(stageOf(12), "sapling");
  assert.equal(stageOf(GROW_SECONDS), "great");
  assert.ok(growthOf(6) > 0.3 && growthOf(6) < growthOf(18) && growthOf(99) === 1);
  assert.ok(growthRate(120) > growthRate(400) && growthRate(400) > growthRate(900));
});

test("grown crossings carry you: bridge deck and causeway beat wading", () => {
  assert.equal(deckFactorAt(2140, 1480, {}), 0);
  assert.equal(deckFactorAt(2140, 1480, { bridge: 10 }), 0); // sapling is not a road yet
  assert.ok(deckFactorAt(2140, 1480, { bridge: 99 }) > 1.2);
  assert.ok(deckFactorAt(565, 1235, { causeway: 99 }) > 1.2);
  assert.equal(deckFactorAt(2140, 900, { bridge: 99 }), 0); // off the deck, back to the river
});

test("mature plantings calm their ground: orchard regen, shelter wind-cut", () => {
  assert.deepEqual(calmAt(2520, 1320, {}), { windCut: 0, regen: 0 });
  assert.ok(calmAt(2520, 1320, { orchard: 99 }).regen > 0);
  assert.ok(calmAt(3220, 1390, { pass: 99 }).windCut > 0.5);
  assert.ok(calmAt(3200, 960, { anchor: 99 }).windCut > calmAt(3220, 1390, { pass: 99 }).windCut);
  assert.equal(calmAt(600, 600, { orchard: 99 }).regen, 0); // too far to help
});

test("the storm wall calms as the east thaws and anchors grow", () => {
  assert.equal(stormIntensity(0, 0), 1);
  assert.ok(stormIntensity(0.5, 0) < stormIntensity(0, 0));
  assert.ok(stormIntensity(0.5, 2) < stormIntensity(0.5, 0));
  assert.ok(stormIntensity(1, 2) <= 0.1);
  assert.ok(stormIntensity(0, 0) > stormIntensity(0, 2));
  // Gusts pulse: some moments shove, some moments let you lean and walk.
  let peak = 0, trough = 1;
  for (let t = 0; t < 40; t += 0.25) {
    peak = Math.max(peak, gustPulse(t, 1));
    trough = Math.min(trough, gustPulse(t, 1));
  }
  assert.ok(peak > 0.7 && trough < 0.05);
  assert.equal(gustPulse(3, 0), 0);
});

test("five chains of three partition the fifteen tasks", () => {
  assert.equal(CHAINS.length, 5);
  const all = CHAINS.flatMap((c) => c.tasks);
  assert.equal(new Set(all).size, 15);
  for (const id of all) assert.ok(TASKS.some((t) => t.id === id), id);
  const seed = chainOf("t10");
  assert.equal(seed.name, "Worldseed Chain");
  assert.deepEqual(chainProgress(seed, new Set(["t7", "t10"])),
    { done: 2, total: 3, complete: false });
  assert.equal(chainProgress(seed, new Set(["t7", "t10", "t11"])).complete, true);
});

test("the orb turns over: frost refreezes what thaw melted", () => {
  const grid = new ThawGrid();
  grid.thawCircle(430, 1050, 420); // melt the lake
  assert.ok(grid.isThawed(430, 1050));
  assert.equal(speedFactor("boat", "lake", grid.isThawed(430, 1050)) > 1.4, true);
  const before = grid.percent();
  const flipped = grid.freezeCircle(430, 1050, 300); // lay the ice road back
  assert.ok(flipped > 20);
  assert.ok(!grid.isThawed(430, 1050));
  assert.ok(grid.percent() < before);
  // The same water, other season: sled flies where the boat floated.
  assert.ok(speedFactor("sled", "lake", grid.isThawed(430, 1050)) > 1.4);
  assert.equal(speedFactor("boat", "lake", grid.isThawed(430, 1050)), 0);
  // Refreezing frozen ground is a no-op, and thaw still wins it back.
  assert.equal(grid.freezeCircle(430, 1050, 300), 0);
  grid.thawCircle(430, 1050, 300);
  assert.ok(grid.isThawed(430, 1050));
});

test("two seasons, one orb: flip rules and return tasks", () => {
  assert.equal(flipPolarity(THAW), FROST);
  assert.equal(flipPolarity(FROST), THAW);
  assert.ok(orbRadiusFor(FROST, 185) < orbRadiusFor(THAW, 185));
  assert.ok(orbWarmthBonus(THAW, 80, 185) > 0);
  assert.equal(orbWarmthBonus(FROST, 80, 185), 0);
  assert.ok(coldDrainFactor(FROST) < coldDrainFactor(THAW));
  assert.equal(wolvesScatterFrom(THAW), true);
  assert.equal(wolvesScatterFrom(FROST), false);
  // A return task needs refrozen ground AND the winter orb still turned.
  assert.equal(frozenTaskReady(false, FROST), true);
  assert.equal(frozenTaskReady(false, THAW), false);
  assert.equal(frozenTaskReady(true, FROST), false);
  const ret = TASKS.filter((t) => t.needs === "frozen");
  assert.equal(ret.length, 3);
  assert.deepEqual(chainOf("t13").name, "Return Chain");
});
