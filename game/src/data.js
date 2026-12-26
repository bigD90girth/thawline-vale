// The vale itself: five regions west to east, twelve named landmarks, fifteen
// tasks in five chains, and the old road that stitches them together. Pure data and terrain
// maths, no DOM, so the tests can import it straight into Node.

export const WORLD = { w: 3800, h: 2400 };

export const REGIONS = [
  { name: "Frostmere Lake", x0: 0,    x1: 820,  wind: 0.0, drain: 0.55, note: "Calm ice. Learn the haul." },
  { name: "Pinefall",       x0: 820,  x1: 1560, wind: 0.4, drain: 0.85, note: "Pines, drifts, first gusts." },
  { name: "Millrace",       x0: 1560, x1: 2280, wind: 0.8, drain: 1.15, note: "The frozen falls guard the mill." },
  { name: "Orchard Steps",  x0: 2280, x1: 3060, wind: 1.3, drain: 1.5,  note: "Terraced trees. Wolves at dusk." },
  { name: "Sunspire",       x0: 3060, x1: 3800, wind: 2.0, drain: 2.0,  note: "Storm pass. Night cold bites." },
];

export function regionAt(x) {
  for (let i = REGIONS.length - 1; i >= 0; i--) if (x >= REGIONS[i].x0) return i;
  return 0;
}

// Twelve landmarks. Every one is drawn, named on the map, and worth walking to.
export const LANDMARKS = [
  { id: "dock",      name: "Frostmere Dock",   x: 430,  y: 1330, kind: "dock" },
  { id: "lighthouse",name: "Pale Lighthouse",  x: 250,  y: 620,  kind: "lighthouse" },
  { id: "shrine",    name: "First Beacon",     x: 880,  y: 895,  kind: "beacon" },
  { id: "pinegate",  name: "Pinefall Gate",    x: 1080, y: 1080, kind: "gate" },
  { id: "hollow",    name: "Wolf Hollow",      x: 1330, y: 1640, kind: "hollow" },
  { id: "falls",     name: "Hush Falls",       x: 1830, y: 560,  kind: "falls" },
  { id: "mill",      name: "Millrace Mill",    x: 1980, y: 1120, kind: "mill" },
  { id: "bridge",    name: "Ice Bridge",       x: 2140, y: 1480, kind: "bridge" },
  { id: "orchard",   name: "Orchard Steps",    x: 2580, y: 980,  kind: "orchard" },
  { id: "bell",      name: "Terrace Bell",     x: 2820, y: 1420, kind: "bell" },
  { id: "pass",      name: "Howling Pass",     x: 3220, y: 1180, kind: "pass" },
  { id: "spire",    name: "Sunspire Tower",   x: 3520, y: 760,  kind: "tower" },
];
export const landmark = (id) => LANDMARKS.find((l) => l.id === id);

// Fifteen tasks in five chains of three. `needs` is checked when you press E
// at the marker: some want the ground thawed first, one wants you arriving
// by boat, three want a worldseed planted in thawed ground (G works too),
// and the last three want the opposite — ground refrozen by the Frostheart
// (Q turns the orb over). Array order is the road east, then the road home.
export const TASKS = [
  { id: "t1", title: "Relight the First Beacon", at: "shrine",    needs: "thawed", verb: "Haul the Thawheart close, then press E." },
  { id: "t2", title: "Wake the Pale Lighthouse", at: "lighthouse",needs: "thawed", verb: "Thaw the shore beneath it, then press E." },
  { id: "t3", title: "Open Pinefall Gate",       at: "pinegate",  needs: "any",    verb: "Push through the drifted gate. Press E." },
  { id: "t4", title: "Scatter the Wolf Hollow",  at: "hollow",    needs: "thawed", verb: "Warmth empties a hollow. Thaw it, press E." },
  { id: "t5", title: "Free Hush Falls",          at: "falls",     needs: "thawed", verb: "Melt the frozen falls back into a river." },
  { id: "t6", title: "Turn the Millrace Mill",   at: "mill",      needs: "boat",   verb: "Sail thawed water to the mill wheel. Press E." },
  { id: "t7", title: "Ferry Seed to the Orchard",at: "orchard",   needs: "thawed", verb: "Blossom opens on thawed terraces — and fills your seed pouch." },
  { id: "t10",title: "Plant the Bridge Seed",    at: "bridge",    needs: "seed",   verb: "The ice bridge melted. Grow a better one: G on thawed ground." },
  { id: "t11",title: "Grow the Orchard Row",     at: "orchard",   needs: "seed",   verb: "Plant a worldseed under the terraces. Fruit repays warmth." },
  { id: "t8", title: "Ring the Terrace Bell",    at: "bell",      needs: "any",    verb: "One good pull. The vale hears it. Press E." },
  { id: "t12",title: "Anchor the Storm",         at: "pass",      needs: "seed",   verb: "Thaw the pass, plant a worldseed, and hold the storm back." },
  { id: "t9", title: "Light the Sunspire",       at: "spire",     needs: "thawed", verb: "Carry summer up the storm pass. Press E." },
  { id: "t13",title: "Refreeze the Lake Road",   at: "dock",      needs: "frozen", verb: "Q turns the orb to winter. Freeze the lake back into a sled road." },
  { id: "t14",title: "Freeze the River Crossing",at: "bridge",    needs: "frozen", verb: "The bridge tree grew. Now lay ice beside it and cross on a sled." },
  { id: "t15",title: "Bring Winter Home",        at: "lighthouse",needs: "frozen", verb: "Refreeze the shore under the lighthouse. Both seasons, one vale." },
];

// Five chains of three: finish one and the season rolls outward in a burst.
// The worldseed chain is the second verb in miniature — ferry seed east,
// grow the bridge the thaw took away, then grow food where you stand.
export const CHAINS = [
  { id: "road",  name: "Road Chain",      tasks: ["t2", "t3", "t4"] },
  { id: "river", name: "River Chain",     tasks: ["t1", "t5", "t6"] },
  { id: "seed",  name: "Worldseed Chain", tasks: ["t7", "t10", "t11"] },
  { id: "storm", name: "Storm Chain",     tasks: ["t8", "t12", "t9"] },
  { id: "return",name: "Return Chain",    tasks: ["t13", "t14", "t15"] },
];
export function chainOf(taskId) {
  return CHAINS.find((c) => c.tasks.includes(taskId)) || null;
}
export function chainProgress(chain, doneIds) {
  const done = chain.tasks.filter((id) => doneIds.has(id)).length;
  return { done, total: chain.tasks.length, complete: done === chain.tasks.length };
}

// The old road: a route ribbon crossing every region, frozen white where the
// thaw has not reached, packed earth and grass where it has.
export const ROUTE = [
  [180, 1500], [430, 1330], [700, 1140], [1080, 1080], [1420, 1180],
  [1760, 1060], [1980, 1120], [2260, 1240], [2580, 1100], [2820, 1300],
  [3100, 1220], [3220, 1180], [3380, 980], [3520, 800],
];

export const LAKE = { x: 430, y: 1050, rx: 430, ry: 560 };
export const RIVER = [[1830, 300], [1880, 700], [1960, 1120], [2050, 1560], [2140, 2050], [2200, 2400]];

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  const ex = ax + dx * t - px, ey = ay + dy * t - py;
  return Math.hypot(ex, ey);
}
export function distToRoute(x, y) {
  let d = 1e9;
  for (let i = 0; i < ROUTE.length - 1; i++)
    d = Math.min(d, distToSeg(x, y, ROUTE[i][0], ROUTE[i][1], ROUTE[i + 1][0], ROUTE[i + 1][1]));
  return d;
}
export function distToRiver(x, y) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++)
    d = Math.min(d, distToSeg(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
  return d;
}
export const inLake = (x, y) =>
  ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2 < 1;

// Terrain kinds drive both the painting and how each way of crossing behaves.
export function terrainAt(x, y) {
  if (inLake(x, y)) return "lake";
  if (distToRiver(x, y) < 74) return "river";
  if (x > 3060 && (y < 620 || y > 1780)) return "mountain";
  if (x > 2280 && x < 3060 && y > 640 && y < 1680) return "orchard";
  if (distToRoute(x, y) < 52) return "road";
  if (x > 820 && x < 1700 && y > 380 && y < 2050) return "forest";
  return "meadow";
}

// Deterministic scatter so every visit (and every screenshot) grows the same
// trees, rocks, houses and reeds in the same places.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function scatter() {
  const rnd = seeded(20261224);
  const trees = [], rocks = [], houses = [], reeds = [], flowers = [], lamps = [];
  for (let i = 0; i < 1900; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 90 + rnd() * (WORLD.h - 180);
    const t = terrainAt(x, y);
    if (t === "lake" || t === "river" || t === "road") continue;
    // Keep the old road and every landmark in a clearing: the route ribbon
    // and the named places must read at a glance, not hide under canopy.
    // Spacing is tight enough that the frozen half reads as a real winter
    // forest, not scattered sticks on blank snow.
    if (distToRoute(x, y) < 112) continue;
    if (LANDMARKS.some((lm) => Math.hypot(x - lm.x, y - lm.y) < 146)) continue;
    if (trees.some((o) => Math.hypot(x - o.x, y - o.y) < 64)) continue;
    const orchard = t === "orchard";
    const pineBias = x < 1900 ? 0.85 : 0.35;
    trees.push({ x, y, s: 0.62 + rnd() * 0.55, kind: orchard ? "orchard" : rnd() < pineBias ? "pine" : "leaf", seed: rnd() });
  }
  // Orchard terraces get their neat rows on top of the wild scatter.
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 9; col++)
      trees.push({ x: 2380 + col * 78 + (row % 2) * 34, y: 760 + row * 148, s: 0.78, kind: "orchard", seed: (row * 9 + col) / 54 });
  for (let i = 0; i < 360; i++) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 60 + rnd() * (WORLD.h - 120);
    if (terrainAt(x, y) === "lake") continue;
    rocks.push({ x, y, s: 0.5 + rnd() * 1.3, seed: rnd() });
  }
  const villages = [[560, 1560], [1180, 880], [2050, 880], [2660, 1580], [3300, 1420]];
  for (const [vx, vy] of villages)
    for (let i = 0; i < 6; i++)
      houses.push({ x: vx + (rnd() - 0.5) * 340, y: vy + (rnd() - 0.5) * 260, s: 0.85 + rnd() * 0.5, hue: rnd(), seed: rnd() });
  for (let i = 0; i < 320; i++) {
    const a = rnd() * Math.PI * 2;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * (0.92 + rnd() * 0.12);
    const y = LAKE.y + Math.sin(a) * LAKE.ry * (0.92 + rnd() * 0.12);
    reeds.push({ x, y, seed: rnd() });
  }
  for (let i = 0; i < 700; i++)
    flowers.push({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, seed: rnd() });
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const [ax, ay] = ROUTE[i], [bx, by] = ROUTE[i + 1];
    const n = Math.floor(Math.hypot(bx - ax, by - ay) / 190);
    for (let k = 1; k <= n; k++)
      lamps.push({ x: ax + (bx - ax) * (k / (n + 1)) + 44, y: ay + (by - ay) * (k / (n + 1)) - 30 });
  }
  return { trees, rocks, houses, reeds, flowers, lamps };
}

export const COUNTS_LINE = "5 regions · 12 landmarks · 15 tasks · 6 worldseeds · 2 seasons";
