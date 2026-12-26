// THAWLINE VALE — haul the Thawheart, push the thaw line east, and watch a
// frozen open world rewrite itself behind you. This file owns the state,
// the input, the update loop and the camera; painting lives in terrain.js,
// actors.js, map.js, vista.js and hud.js, the rules in data.js and thaw.js.

import { WORLD, REGIONS, LANDMARKS, TASKS, landmark, regionAt, terrainAt, scatter, chainOf, chainProgress } from "./data.js";
import { SEED_SITES, seedSite, stageOf, growthRate, plantRefusal, deckFactorAt, calmAt, stormFor, gustPulse, drawSeedSite, drawStorm, MAX_SEEDS } from "./seeds.js";
import { ThawGrid, speedFactor, canEnter } from "./thaw.js";
import { drawGround, drawTree, drawHouse, drawRock, drawLamp, drawLandmark, drawReeds, drawFlowers } from "./terrain.js";
import { drawOrb, drawRope, drawPlayer, drawSled, drawBoat, drawWolf, drawVillager, drawBird, drawDeer, drawRabbit, drawCampfire, drawStall } from "./actors.js";
import { dayPhase, weatherAt, nightDrain, HERDS, WARRENS, VILLAGES } from "./living.js";
import { drawMapScreen, drawMinimap } from "./map.js";
import { drawVista } from "./vista.js";
import { drawHud } from "./hud.js";
import { THAW, FROST, flipPolarity, orbRadiusFor, orbWarmthBonus, coldDrainFactor, wolvesScatterFrom, frozenTaskReady, flipBanner } from "./seasons.js";
import { ensureAudio, setWind, sfx, toggleMute } from "./audio.js";

const W = 1280, H = 800;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scenery = scatter();
const ORB_RADIUS = 185;
const SAVE_KEY = "thawline-vale-save-v1";

const state = {
  time: 0, day: 1, elapsed: 0,
  thaw: new ThawGrid(),
  tasks: TASKS.map((t) => ({ ...t, done: false })),
  player: { x: 320, y: 1480, vx: 0, vy: 0, face: 1, angle: 0, speed: 0, mode: "foot", warmth: 100 },
  orb: { x: 215, y: 1540 },
  camera: { x: 520, y: 1330, zoom: 1, zoomTarget: 1 },
  region: 0, mapOpen: false, vista: false, showHelp: true, minimalHud: true,
  banner: null, prompt: null, marker: null,
  won: false, wonDismissed: false, hurtCooldown: 0, stepTimer: 0, saveTimer: 0,
  wolves: [], villagers: [], birds: [], deer: [], rabbits: [], fires: [], stalls: [],
  lastPhase: "day",
  // The second verb: seeds in hand, and each planted site's age in seconds
  // of growth. Mature sites are announced once, then just stand there
  // being a bridge, an orchard, a calm place in the storm.
  seedCount: 1, planted: {}, matureSeen: new Set(), refillNoteAt: -99,
  // Two seasons, one orb: Q turns it over and the front runs backwards.
  polarity: THAW,
  // Game feel layer (GTA/Witcher/RDR2 class): stamina sprint, particles,
  // camera shake, hit flash, landmark discovery.
  stamina: 100, exhausted: false, particles: [], shake: 0, hitFlash: 0,
  discovered: new Set(), sprayTimer: 0,
};

function banner(title, sub = "", seconds = 3.6) {
  state.banner = { title, sub, until: state.time + seconds };
}
// Juice, kept honest: every particle is a thing the world is doing —
// sled spray, boat wake, orb sparks, task bursts. No floating confetti
// for its own sake (game-designer: feedback answers the player's verb).
function spawnParticle(x, y, vx, vy, life, size, colour, gravity = 0) {
  if (state.particles.length > 420) return;
  state.particles.push({ x, y, vx, vy, life, maxLife: life, size, colour, gravity });
}
function burst(x, y, colour, n = 26, speed = 190) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const v = speed * (0.45 + Math.random() * 0.75);
    spawnParticle(x, y - 30, Math.cos(a) * v, Math.sin(a) * v - 70,
      0.7 + Math.random() * 0.6, 3 + Math.random() * 4, colour, 260);
  }
}
function updateParticles(dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 1 - 1.6 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  state.shake = Math.max(0, state.shake - dt * 26);
  state.hitFlash = Math.max(0, state.hitFlash - dt * 2.6);
}

function resetWorld() {
  state.thaw = new ThawGrid();
  state.thaw.thawDiagonal(1380);
  state.tasks = TASKS.map((t) => ({ ...t, done: false }));
  Object.assign(state.player, { x: 320, y: 1480, vx: 0, vy: 0, face: 1, angle: 0, mode: "foot", warmth: 100 });
  state.orb = { x: 215, y: 1545 };
  state.camera = { x: 520, y: 1330, zoom: 1, zoomTarget: 1 };
  state.region = 0; state.elapsed = 0; state.day = 1;
  state.won = false; state.wonDismissed = false; state.marker = null;
  state.seedCount = 1; state.planted = {}; state.matureSeen = new Set();
  state.polarity = THAW; state.minimalHud = true; state.vista = false;
  state.stamina = 100; state.exhausted = false; state.particles = [];
  state.shake = 0; state.hitFlash = 0; state.discovered = new Set();
  spawnCritters();
}
function spawnCritters() {
  state.wolves = [
    { x: 1330, y: 1560, face: 1, seed: 0.2, angry: false, home: [1330, 1600] },
    { x: 1420, y: 1700, face: -1, seed: 0.6, angry: false, home: [1400, 1680] },
    { x: 2920, y: 1180, face: -1, seed: 0.4, angry: false, home: [2920, 1200] },
    { x: 3220, y: 1300, face: -1, seed: 0.8, angry: false, home: [3220, 1280] },
    { x: 3380, y: 980, face: -1, seed: 0.1, angry: false, home: [3380, 1000] },
  ];
  const colours = ["#3e7a8a", "#a8503c", "#5f8a4e", "#7a5a9e", "#c98a2e"];
  state.villagers = VILLAGES.flatMap((village, vi) =>
    [0, 1, 2, 3].map((i) => ({
      x: village.x + (i - 1.5) * 84, y: village.y + 64 + i * 24, face: i % 2 ? -1 : 1,
      seed: vi * 0.37 + i * 0.21, colour: colours[(vi + i) % 5], hat: colours[(vi + i + 2) % 5],
      home: [village.x, village.y + 76], phase: vi + i * 2.1,
    })));
  state.birds = Array.from({ length: 9 }, (_, i) => ({
    x: 300 + i * 260, y: 420 + (i % 4) * 130, seed: i / 9,
  }));
  // Life that waits for the thaw: deer herds, rabbit warrens, and a campfire
  // + market stall per village. All of it only shows on thawed ground, so
  // pushing the line visibly repopulates the vale behind you.
  state.deer = HERDS.flatMap((herd, hi) =>
    [0, 1, 2].map((i) => ({
      x: herd.x + (i - 1) * 118, y: herd.y + (i % 2) * 64 - 20,
      face: i === 1 ? -1 : 1, seed: hi * 0.31 + i * 0.17,
      s: i === 0 ? 1.12 : 0.86 + i * 0.08, stag: i === 0,
      grazing: i !== 1, moving: false, home: [herd.x, herd.y], phase: hi * 1.7 + i * 2.3,
    })));
  const rabbitColours = ["#b8a894", "#8d7a68", "#d8cbb8", "#6e5c4c"];
  state.rabbits = WARRENS.flatMap((warren, wi) =>
    [0, 1, 2].map((i) => ({
      x: warren.x + (i - 1) * 72, y: warren.y + i * 30, face: i % 2 ? -1 : 1,
      seed: wi * 0.43 + i * 0.29, colour: rabbitColours[(wi + i) % 4],
      home: [warren.x, warren.y + 26], phase: wi * 2.1 + i * 1.9,
    })));
  state.fires = VILLAGES.map((village, vi) => ({
    x: village.x + 26, y: village.y + 118, seed: vi * 0.23,
  }));
  state.stalls = VILLAGES.map((village, vi) => ({
    x: village.x - 128, y: village.y + 96, colour: colours[vi % 5],
  }));
}

// ---- deterministic screenshot scenes (?shot=cover|map|boat|vista) --------
// Real renders of this same code with the world arranged mid-story: the
// diagonal front, the map, the boat on melted water, the ground-level vista.
function applyShot(name) {
  resetWorld();
  state.showHelp = false; state.minimalHud = name !== "map";
  const done = (n) => state.tasks.forEach((t, i) => (t.done = i < n));
  if (name === "cover") {
    // Dual season on one lake — the final leap in a single frame. The west
    // shore is summer: green village, open water, a boat under sail. The
    // hauler has turned the orb over (Q) and laid winter back across the
    // lake: a refrozen ice road, sled flying on it, Frostheart glowing
    // cyan on the seam. Boat and sled on the same water, split by the
    // front the player controls. Bright noon, hero centre, no canopy blob.
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(2550, 0.35);
    state.thaw.thawCircle(2620, 1060, 760); // hero stands on thawed ground, snow ahead
    // Lay the ice road: a frozen band across the lake, north-east half.
    for (let t = 0; t <= 1.001; t += 0.08)
      state.thaw.freezeCircle(300 + t * 560, 820 + t * 330, 215);
    state.thaw.freezeCircle(760, 820, 300);
    state.thaw.freezeCircle(880, 1060, 280);
    done(12); // Sunspire lit; next is bringing winter home
    state.planted = { pinefall: 15, bridge: 99, orchard: 99 };
    state.matureSeen = new Set(["bridge", "orchard"]);
    state.seedCount = 2;
    state.polarity = FROST;
    Object.assign(state.player, { x: 2620, y: 1060, face: 1, angle: -0.1, mode: "foot", warmth: 90, speed: 0 });
    state.orb = { x: 2500, y: 1120 };
    state.camera = { x: 2620, y: 1060, zoom: 1.18, zoomTarget: 1.18 };
    // GTA/Witcher/RDR2 composition: over-the-shoulder hero lower-left,
    // horizon + Sunspire ahead, dual-season lake mid-frame, stripped HUD.
    state.vista = true; state.minimalHud = true;
    state.region = 3; state.elapsed = 60; state.day = 4; // clear day, day 4
    // Summer life on the green shore; neighbours out on the new ice.
    state.fires[0] = { x: 946, y: 1532, seed: 0.1 };
    state.stalls[0] = { x: 812, y: 1496, colour: "#3e7a8a" };
    const spots = [[806, 952], [884, 1032], [742, 1452], [902, 1478]];
    spots.forEach(([vx, vy], i) => {
      Object.assign(state.villagers[i], { x: vx, y: vy, face: i % 2 ? -1 : 1 });
    });
    [[1032, 1372], [1136, 1424], [980, 1448]].forEach(([dx, dy], i) => {
      Object.assign(state.deer[i], { x: dx, y: dy, face: 1, grazing: i !== 1 });
    });
    // Wolves keep to the far snow, east of the ice road.
    Object.assign(state.wolves[0], { x: 984, y: 862, face: -1, angry: true });
    Object.assign(state.wolves[1], { x: 1064, y: 962, face: -1, angry: false });
    banner("TURN THE ORB OVER", "thaw the lake and sail it — freeze it and sled back", 999);
  } else if (name === "map") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(2650);
    state.thaw.thawCircle(1980, 1120, 330);
    done(9);
    state.planted = { causeway: 99, pinefall: 99, bridge: 99, orchard: 16 };
    state.matureSeen = new Set(["causeway", "pinefall", "bridge"]);
    state.seedCount = 2;
    Object.assign(state.player, { x: 2400, y: 1250, face: 1, angle: 0, warmth: 92 });
    state.orb = { x: 2288, y: 1310 };
    state.mapOpen = true; state.region = 2; state.elapsed = 190; state.day = 2;
  } else if (name === "boat") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(1500);
    state.thaw.thawCircle(430, 1050, 620);
    state.thaw.thawCircle(700, 980, 300);
    done(6);
    state.planted = { causeway: 14 };
    state.matureSeen = new Set();
    Object.assign(state.player, { x: 500, y: 1010, face: 1, angle: -0.08, mode: "boat", warmth: 94, speed: 120 });
    state.orb = { x: 330, y: 1120 };
    state.camera = { x: 660, y: 960, zoom: 0.84, zoomTarget: 0.84 };
    state.region = 0; state.elapsed = 190; state.day = 2;
    banner("SAIL THE MELTED LAKE", "summer water — Q freezes it back into a sled road", 999);
    state.prompt = "F — step off, back on foot";
  } else if (name === "vista") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(3400);
    state.thaw.thawCircle(1980, 1000, 520);
    done(10);
    state.planted = { bridge: 99, orchard: 99 };
    state.matureSeen = new Set(["bridge", "orchard"]);
    Object.assign(state.player, { x: 2620, y: 1060, face: 1, angle: -0.1, warmth: 88 });
    state.orb = { x: 2500, y: 1120 };
    state.vista = true; state.region = 3; state.elapsed = 360; state.day = 3;
  }
  state.time = 12.5; // a settled moment: banners up, petals mid-fall
  if (state.banner) state.banner.until = state.time + 999;
}

// ---- save / load ----------------------------------------------------------
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      thaw: state.thaw.serialize(),
      done: state.tasks.map((t) => t.done),
      planted: state.planted, seedCount: state.seedCount, polarity: state.polarity,
      player: { x: state.player.x, y: state.player.y, mode: state.player.mode },
      elapsed: state.elapsed,
    }));
  } catch { /* private mode: the vale just will not remember */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    state.thaw = ThawGrid.deserialize(data.thaw);
    state.tasks.forEach((t, i) => (t.done = !!data.done[i]));
    state.planted = data.planted || {};
    state.seedCount = data.seedCount ?? 1;
    state.polarity = data.polarity === FROST ? FROST : THAW;
    state.matureSeen = new Set(Object.keys(state.planted).filter((id) => stageOf(state.planted[id]) === "great"));
    Object.assign(state.player, data.player);
    state.orb = { x: state.player.x - 110, y: state.player.y + 50 };
    state.elapsed = data.elapsed || 0;
    state.won = state.tasks.every((t) => t.done);
    state.wonDismissed = state.won;
    return true;
  } catch { return false; }
}

// ---- input ----------------------------------------------------------------
const keys = new Set();
addEventListener("keydown", (e) => {
  ensureAudio();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (state.showHelp && (e.code === "Enter" || e.code === "Space")) { state.showHelp = false; return; }
  if (state.won && !state.wonDismissed && e.code === "Enter") { state.wonDismissed = true; return; }
  if (e.code === "KeyM") state.mapOpen = !state.mapOpen;
  if (e.code === "Escape") { state.mapOpen = false; state.vista = false; }
  if (e.code === "KeyC") { state.vista = !state.vista; if (state.vista) sfx.mount(); }
  if (e.code === "KeyE") tryTask();
  if (e.code === "KeyG") tryPlant();
  if (e.code === "KeyQ") flipOrb();
  if (e.code === "KeyF") toggleVehicle();
  if (e.code === "KeyP") banner(toggleMute() ? "Sound off" : "Sound on", "", 1.4);
  if (e.code === "KeyR") {
    localStorage.removeItem(SAVE_KEY);
    resetWorld(); state.showHelp = false;
    banner("THE VALE REFREEZES", "one orb, two seasons, fifteen tasks, six worldseeds — haul again");
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.won && !state.wonDismissed) { state.wonDismissed = true; return; }
  if (state.mapOpen || state.vista) return;
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / rect.width) * W;
  const sy = ((e.clientY - rect.top) / rect.height) * H;
  const zoom = state.camera.zoom;
  state.marker = {
    x: state.camera.x + (sx - W / 2) / zoom,
    y: state.camera.y + (sy - H / 2) / zoom,
  };
  sfx.mount();
});

// ---- tasks and vehicles ---------------------------------------------------
function nearestTask() {
  let best = null;
  for (const task of state.tasks) {
    if (task.done) continue;
    const lm = landmark(task.at);
    const d = Math.hypot(state.player.x - lm.x, state.player.y - lm.y);
    if (d < 175 && (!best || d < best.d)) best = { task, lm, d };
  }
  return best;
}
function taskReady(task, lm) {
  if (task.needs === "seed") {
    const site = SEED_SITES.find((sd) => Math.hypot(sd.x - lm.x, sd.y - lm.y) < 260);
    return !!site && state.planted[site.id] !== undefined;
  }
  if (task.needs === "thawed") return state.thaw.isThawed(lm.x, lm.y);
  if (task.needs === "frozen") return frozenTaskReady(state.thaw.isThawed(lm.x, lm.y), state.polarity);
  if (task.needs === "boat") return state.player.mode === "boat";
  if (task.needs === "sled") return state.player.mode === "sled";
  return true;
}
function taskHint(task) {
  if (task.needs === "seed") return "plant a worldseed here — G, on thawed ground, seed in hand";
  if (task.needs === "thawed") return "not yet — haul the Thawheart here and melt this ground first";
  if (task.needs === "frozen") return "not yet — Q turns the orb to winter, then refreeze this ground";
  if (task.needs === "boat") return "not yet — arrive by boat over thawed water (F on the lake)";
  return "not yet";
}
function completeTask(task, lm) {
  task.done = true;
  const winter = task.needs === "frozen";
  const flipped = winter ? state.thaw.freezeCircle(lm.x, lm.y, 360)
                         : state.thaw.thawCircle(lm.x, lm.y, 360);
  let sub = winter ? "ice spreads outward — a road where the water was"
    : flipped > 4 ? "warmth rolls outward — new ground, new routes" : "the vale remembers this";
  if (task.id === "t7") { // the ferry run fills the pouch for the planting ahead
    state.seedCount = MAX_SEEDS;
    sub = "seed pouch full — three worldseeds, plant them where routes died";
  }
  // Finishing a chain is worth more than its parts: a wider burst of thaw.
  const chain = chainOf(task.id);
  const doneIds = new Set(state.tasks.filter((t) => t.done).map((t) => t.id));
  if (chain && chainProgress(chain, doneIds).complete) {
    if (winter) state.thaw.freezeCircle(lm.x, lm.y, 560);
    else state.thaw.thawCircle(lm.x, lm.y, 560);
    sub = `${chain.name} complete — ${winter ? "winter" : "warmth"} rolls outward in a wide ring`;
  }
  burst(lm.x, lm.y, winter ? "#9fdcff" : "#ffcf6e", 34, 230);
  state.shake = Math.max(state.shake, 3);
  banner(`✓ ${task.title}`, sub, 4.2);
  if (task.id === "t8") sfx.bell(); else sfx.task();
  save();
  if (state.tasks.every((t) => t.done)) {
    state.won = true; state.wonDismissed = false;
    sfx.win();
  }
}
// Turn the orb over. Same rope, same cage, other season: the front that
// melted the lake eastward now lays ice roads back across it.
function flipOrb() {
  state.polarity = flipPolarity(state.polarity);
  burst(state.orb.x, state.orb.y, state.polarity === FROST ? "#9fdcff" : "#ffb03a", 30, 210);
  state.shake = Math.max(state.shake, 4);
  const b = flipBanner(state.polarity);
  banner(b.title, b.sub, 3.8);
  sfx.mount();
  save();
}
function tryTask() {
  const near = nearestTask();
  if (!near) return;
  const { task, lm } = near;
  if (!taskReady(task, lm)) {
    // A seed task at its site is one G-press away; E plants it too, so the
    // verb you reach for is never the wrong one.
    if (task.needs === "seed" && tryPlant()) return;
    banner(task.title, taskHint(task), 2.6);
    sfx.denied();
    return;
  }
  completeTask(task, lm);
}
// The second verb. Nearest unplanted site within reach, thawed ground, a
// seed in hand — then it grows on its own, faster while the orb is near.
function nearestSeedSite() {
  let best = null;
  for (const site of SEED_SITES) {
    const d = Math.hypot(state.player.x - site.x, state.player.y - site.y);
    if (d < 240 && (!best || d < best.d)) best = { site, d };
  }
  return best;
}
function tryPlant() {
  const near = nearestSeedSite();
  if (!near) {
    banner("No worldseed site here", "glowing mounds mark the six sites — bridge, orchard, causeway, shelters, anchor", 2.6);
    sfx.denied();
    return false;
  }
  const { site } = near;
  const refusal = plantRefusal(site, state.planted, state.seedCount,
    state.thaw.isThawed(site.x, site.y));
  if (refusal) {
    banner(site.name, refusal, 2.8);
    sfx.denied();
    return false;
  }
  state.seedCount -= 1;
  state.planted[site.id] = 0.01;
  banner(`🌰 ${site.name} planted`,
    "keep the Thawheart close and it grows like it means it", 3.6);
  sfx.task();
  // Planting may be the task you are standing on.
  const nearTask = nearestTask();
  if (nearTask && nearTask.task.needs === "seed" && taskReady(nearTask.task, nearTask.lm))
    completeTask(nearTask.task, nearTask.lm);
  save();
  return true;
}
function vehicleOffer() {
  const p = state.player;
  if (p.mode !== "foot") return { mode: "foot", label: "F — step off, back on foot" };
  const terrain = terrainAt(p.x, p.y);
  const thawed = state.thaw.isThawed(p.x, p.y);
  if ((terrain === "lake" || terrain === "river") && thawed)
    return { mode: "boat", label: "F — launch the boat on open water ⛵" };
  if (((terrain === "lake" || terrain === "river") && !thawed) || (terrain === "road" && !thawed))
    return { mode: "sled", label: "F — unstrap the sled, ride the ice 🛷" };
  if (Math.hypot(p.x - 430, p.y - 1330) < 190)
    return thawed ? { mode: "boat", label: "F — take the dock boat ⛵" }
                  : { mode: "sled", label: "F — take the dock sled 🛷" };
  return null;
}
function toggleVehicle() {
  const offer = vehicleOffer();
  if (!offer) {
    banner("No crossing here", "sleds want ice or snow road · boats want thawed water", 2.4);
    sfx.denied();
    return;
  }
  state.player.mode = offer.mode;
  if (offer.mode === "boat") sfx.splash(); else sfx.mount();
  banner(offer.mode === "boat" ? "⛵ Under sail" : offer.mode === "sled" ? "🛷 On the sled" : "🥾 On foot",
         offer.mode === "boat" ? "open water is fast — ice will stop you dead"
         : offer.mode === "sled" ? "ice and snow road fly by — grass drags"
         : "slow, sure, and the orb hauls easier", 2.4);
}

// ---- update ---------------------------------------------------------------
function update(dt) {
  state.time += dt;
  // Screenshot scenes hold their composition: petals and water still move
  // with time, but the camera, wolves and orb stay where the scene put them.
  if (shotMode) return;
  if (state.showHelp || state.mapOpen) return;
  state.elapsed += dt;
  state.day = 1 + Math.floor(state.elapsed / 170);
  // The day turning is an event, not a tint: dusk lights the villages and
  // makes the cold meaner, dawn gives the vale back.
  const phase = dayPhase(state.elapsed);
  if (phase.label !== state.lastPhase) {
    if (phase.label === "dusk")
      banner("🌆 DUSK FALLS ON THE VALE", "lamps lit where it has thawed · night cold drains warmth faster", 3.6);
    else if (phase.label === "dawn")
      banner("🌅 DAWN", "deer on the terraces, villagers about their day — haul on", 3.2);
    state.lastPhase = phase.label;
  }
  const p = state.player;
  let ix = 0, iy = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
  if (!ix && !iy && state.marker && !state.vista) {
    const dx = state.marker.x - p.x, dy = state.marker.y - p.y;
    if (Math.hypot(dx, dy) < 34) state.marker = null;
    else { ix = dx; iy = dy; }
  }
  const len = Math.hypot(ix, iy);
  const terrain = terrainAt(p.x, p.y);
  const thawedHere = state.thaw.isThawed(p.x, p.y);
  let factor = speedFactor(p.mode, terrain, thawedHere);
  const deck = p.mode === "foot" ? deckFactorAt(p.x, p.y, state.planted) : 0;
  if (deck) factor = Math.max(factor, deck); // grown crossings carry you fast
  if (p.mode === "boat" && factor === 0) factor = 0.16; // poled along the ice edge
  // Sprint is a stamina verb (Witcher/RDR2): burst speed, real cost,
  // exhausted lockout so mashing Shift is a decision, not a default.
  const wantSprint = (keys.has("ShiftLeft") || keys.has("ShiftRight")) && len && p.mode === "foot";
  if (state.exhausted && state.stamina > 28) state.exhausted = false;
  const sprinting = wantSprint && !state.exhausted && state.stamina > 0;
  if (sprinting) {
    state.stamina = Math.max(0, state.stamina - 27 * dt);
    if (state.stamina <= 0) state.exhausted = true;
  } else {
    state.stamina = Math.min(100, state.stamina + (len ? 13 : 21) * dt);
  }
  const hurry = sprinting ? 1.5 : 1;
  const base = p.mode === "foot" ? 252 : 308;
  const targetVx = len ? (ix / len) * base * factor * hurry : 0;
  const targetVy = len ? (iy / len) * base * factor * hurry : 0;
  // Handling feel per mount (GTA vehicles): feet stop on a coin, the boat
  // wallows into turns, the sled glides long and drifts sideways.
  const grip = p.mode === "foot" ? (len ? 9 : 13)
    : p.mode === "boat" ? (len ? 1.7 : 1.1) : (len ? 2.5 : 0.85);
  p.vx += (targetVx - p.vx) * Math.min(1, grip * dt);
  p.vy += (targetVy - p.vy) * Math.min(1, grip * dt);
  if (p.mode !== "foot" && p.speed > 30) {
    // Lateral drift: kill sideways velocity slowly so turns carve.
    const fx = Math.cos(p.angle), fy = Math.sin(p.angle);
    const fwd = p.vx * fx + p.vy * fy;
    const latX = p.vx - fx * fwd, latY = p.vy - fy * fwd;
    const latGrip = p.mode === "sled" ? 1.5 : 2.4;
    p.vx -= latX * Math.min(1, latGrip * dt);
    p.vy -= latY * Math.min(1, latGrip * dt);
  }
  // Wind shoves you sideways in the high regions, harder on the sled.
  const region = REGIONS[state.region];
  const gust = Math.sin(state.time * 0.7) * 0.6 + Math.sin(state.time * 2.3) * 0.4;
  p.vy += region.wind * gust * (p.mode === "sled" ? 26 : 11) * dt * 8;
  // The storm wall shoves in pulses once you are under it; a grown shelter
  // arch or anchor tree is the difference between leaning and flying.
  const calm = calmAt(p.x, p.y, state.planted);
  if (p.x > 2980) {
    const shove = gustPulse(state.time, stormFor(state.thaw, state.planted)) * (1 - calm.windCut);
    p.vx -= shove * 150 * dt * 8;
    p.vy += shove * 62 * dt * 8;
  }
  const nx = Math.max(46, Math.min(WORLD.w - 46, p.x + p.vx * dt));
  const ny = Math.max(60, Math.min(WORLD.h - 40, p.y + p.vy * dt));
  if (deck || canEnter(p.mode, terrainAt(nx, p.y), state.thaw.isThawed(nx, p.y)) || p.mode === "boat") p.x = nx;
  else p.vx = 0;
  if (deck || canEnter(p.mode, terrainAt(p.x, ny), state.thaw.isThawed(p.x, ny)) || p.mode === "boat") p.y = ny;
  else p.vy = 0;
  p.speed = Math.hypot(p.vx, p.vy);
  if (p.speed > 14) {
    const want = Math.atan2(p.vy, p.vx);
    let diff = want - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = p.mode === "foot" ? 16 : p.mode === "boat" ? 2.1 : 3.1;
    p.angle += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
    if (Math.abs(p.vx) > 12) p.face = p.vx > 0 ? 1 : -1;
  }
  // Wake, spray and footfall dust: speed you can see (RDR2 mount feel).
  state.sprayTimer -= dt;
  if (p.speed > 90 && state.sprayTimer <= 0) {
    state.sprayTimer = p.mode === "foot" ? 0.09 : 0.035;
    const bx = p.x - Math.cos(p.angle) * 26, by = p.y - Math.sin(p.angle) * 18 + 8;
    const colour = p.mode === "boat" ? "rgba(220,242,252,0.9)"
      : thawedHere ? "rgba(190,220,170,0.8)" : "rgba(245,250,255,0.95)";
    spawnParticle(bx + (Math.random() - 0.5) * 22, by + (Math.random() - 0.5) * 10,
      -p.vx * 0.22 + (Math.random() - 0.5) * 60, -34 - Math.random() * 46,
      0.55 + Math.random() * 0.4, 3.5 + Math.random() * 4.5, colour, 190);
  }
  if (Math.random() < dt * 7) // orb sparks drift off the cage
    spawnParticle(state.orb.x + (Math.random() - 0.5) * 44, state.orb.y - 16,
      (Math.random() - 0.5) * 26, -26 - Math.random() * 30, 0.9,
      2.4 + Math.random() * 2.4, state.polarity === FROST ? "#9fdcff" : "#ffcf6e", -24);
  updateParticles(dt);
  // Discovery: walking into a landmark for the first time is an event
  // (RDR2/Witcher exploration reward), not just a task checkbox.
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && Math.hypot(p.x - lm.x, p.y - lm.y) < 250) {
      state.discovered.add(lm.id);
      burst(lm.x, lm.y, "#ffe9b8", 18, 150);
      if (!state.banner || state.time > state.banner.until)
        banner(`◆ ${lm.name}`, "discovered — the vale keeps what you find", 3.0);
    }
  }
  if (p.mode === "foot" && p.speed > 60) {
    state.stepTimer -= dt;
    if (state.stepTimer <= 0) { sfx.step(!thawedHere); state.stepTimer = 0.34; }
  }
  // The orb trails on its rope and melts whatever it passes over. Forever.
  const backX = p.x - Math.cos(p.angle) * 118;
  const backY = p.y - Math.sin(p.angle) * 88 + 26;
  state.orb.x += (backX - state.orb.x) * Math.min(1, 2.6 * dt);
  state.orb.y += (backY - state.orb.y) * Math.min(1, 2.6 * dt);
  const orbRadius = orbRadiusFor(state.polarity, ORB_RADIUS);
  const flipped = state.polarity === FROST
    ? state.thaw.freezeCircle(state.orb.x, state.orb.y, orbRadius)
      + state.thaw.freezeCircle(p.x, p.y, 62)
    : state.thaw.thawCircle(state.orb.x, state.orb.y, orbRadius)
      + state.thaw.thawCircle(p.x, p.y, 74);
  if (flipped > 6 && Math.random() < 0.35) sfx.thaw();
  // Region crossings announce the ramp.
  const newRegion = regionAt(p.x);
  if (newRegion !== state.region) {
    state.region = newRegion;
    const r = REGIONS[newRegion];
    banner(`REGION ${newRegion + 1}/5 · ${r.name.toUpperCase()}`, r.note, 3.4);
    setWind(r.wind);
  }
  // Warmth: the cold taxes you by region, the orb and thawed ground repay.
  const orbDist = Math.hypot(p.x - state.orb.x, p.y - state.orb.y);
  let warmthDelta = -region.drain * (thawedHere ? 0.22 : 1) * (1 + region.wind * 0.35 * (1 - calm.windCut))
    * nightDrain(dayPhase(state.elapsed).darkness) * coldDrainFactor(state.polarity);
  warmthDelta += orbWarmthBonus(state.polarity, orbDist, ORB_RADIUS);
  if (thawedHere) warmthDelta += 1.6;
  warmthDelta += calm.regen; // orchard fruit and shade, once the row is grown
  p.warmth = Math.max(0, Math.min(100, p.warmth + warmthDelta * dt));
  if (p.warmth <= 0) {
    const lit = LANDMARKS.filter((lm) => state.tasks.some((t) => t.done && t.at === lm.id));
    const home = lit.length ? lit[lit.length - 1] : landmark("dock");
    p.x = home.x + 60; p.y = home.y + 80; p.vx = p.vy = 0; p.mode = "foot"; p.warmth = 72;
    state.orb = { x: p.x - 110, y: p.y + 50 };
    banner("THE COLD TAKES YOU BACK", `you wake by ${home.name}, orb still glowing — haul on`, 4);
    sfx.denied();
  }
  // Planted seeds grow whether you watch or not; the orb hurries them.
  for (const site of SEED_SITES) {
    const age = state.planted[site.id];
    if (age === undefined || stageOf(age) === "great") continue;
    const orbDistSite = Math.hypot(state.orb.x - site.x, state.orb.y - site.y);
    state.planted[site.id] = age + dt * growthRate(orbDistSite);
    if (stageOf(state.planted[site.id]) === "great" && !state.matureSeen.has(site.id)) {
      state.matureSeen.add(site.id);
      banner(`🌳 ${site.name} is grown`,
        site.kind === "bridge" ? "walk the deck — the river is a road again"
        : site.kind === "anchor" ? "the storm loses some of its teeth"
        : site.kind === "orchard" ? "fruit and shade: warmth comes back here"
        : "the vale has a new landmark, and you planted it", 4);
      sfx.win();
      save();
    }
  }
  // Lit landmarks keep the pouch from ever being a soft-lock.
  if (state.seedCount < MAX_SEEDS) {
    const lit = LANDMARKS.some((lm) =>
      state.tasks.some((t) => t.done && t.at === lm.id) &&
      Math.hypot(p.x - lm.x, p.y - lm.y) < 170);
    if (lit) {
      state.seedCount = MAX_SEEDS;
      if (state.time - state.refillNoteAt > 20) {
        state.refillNoteAt = state.time;
        banner("🌰 Seed pouch refilled", "lit landmarks keep worldseeds for the hauler", 2.2);
      }
    }
  }
  updateCritters(dt);
  // Prompt: task first, then a plantable site, then the vehicle.
  const near = nearestTask();
  const offer = vehicleOffer();
  const nearSite = nearestSeedSite();
  const plantPrompt = nearSite && state.planted[nearSite.site.id] === undefined
    ? (plantRefusal(nearSite.site, state.planted, state.seedCount, state.thaw.isThawed(nearSite.site.x, nearSite.site.y))
       ? `🌰 ${nearSite.site.name}: ${plantRefusal(nearSite.site, state.planted, state.seedCount, state.thaw.isThawed(nearSite.site.x, nearSite.site.y))}`
       : `G — plant a worldseed at ${nearSite.site.name} 🌰×${state.seedCount}`)
    : null;
  state.prompt = near
    ? (taskReady(near.task, near.lm) ? `E — ${near.task.title}` : `◆ ${near.task.title}: ${taskHint(near.task)}`)
    : plantPrompt || (offer ? offer.label : null);
  // Camera follows, pulling back a little at vehicle speed.
  // Witcher-close: hero stays prominent, vista opens ahead of the shoulder.
  if (state.elapsed > 25) state.minimalHud = false;
  // Camera grammar (GTA/RDR2): lagged follow, velocity lookahead so the
  // road ahead is framed, and a slow pull-back as speed builds.
  const speedT = Math.min(1, p.speed / 380);
  state.camera.zoomTarget = state.vista ? state.camera.zoom
    : p.mode === "foot" ? 1.18 - speedT * 0.13 : 1.02 - speedT * 0.17;
  const cam = state.camera;
  cam.zoom += (cam.zoomTarget - cam.zoom) * Math.min(1, 1.7 * dt);
  const lookX = p.x + Math.cos(p.angle) * 80 + p.vx * 0.34;
  const lookY = p.y + Math.sin(p.angle) * 48 + p.vy * 0.26 - 30;
  cam.x += (lookX - cam.x) * Math.min(1, 2.7 * dt);
  cam.y += (lookY - cam.y) * Math.min(1, 2.7 * dt);
  const halfW = W / 2 / cam.zoom, halfH = H / 2 / cam.zoom;
  cam.x = Math.max(halfW - 470, Math.min(WORLD.w - halfW + 470, cam.x));
  cam.y = Math.max(halfH - 430, Math.min(WORLD.h - halfH + 300, cam.y));
  state.saveTimer += dt;
  if (state.saveTimer > 6) { state.saveTimer = 0; save(); }
}

function updateCritters(dt) {
  const p = state.player;
  state.hurtCooldown = Math.max(0, state.hurtCooldown - dt);
  for (const wolf of state.wolves) {
    const dPlayer = Math.hypot(p.x - wolf.x, p.y - wolf.y);
    const dOrb = Math.hypot(state.orb.x - wolf.x, state.orb.y - wolf.y);
    let tx = wolf.home[0] + Math.sin(state.time * 0.4 + wolf.seed * 20) * 130;
    let ty = wolf.home[1] + Math.cos(state.time * 0.33 + wolf.seed * 14) * 80;
    let speed = 62;
    wolf.angry = false;
    if (dOrb < 235 && wolvesScatterFrom(state.polarity)) { // warmth scatters wolves; winter does not
      tx = wolf.x + (wolf.x - state.orb.x); ty = wolf.y + (wolf.y - state.orb.y);
      speed = 235;
    } else if (dPlayer < 430 && !state.thaw.isThawed(wolf.x, wolf.y)) {
      tx = p.x; ty = p.y; speed = 168; wolf.angry = true;
      if (dPlayer < 300 && Math.random() < dt * 0.25) sfx.wolf();
    }
    const dx = tx - wolf.x, dy = ty - wolf.y, d = Math.hypot(dx, dy) || 1;
    if (d > 12) {
      wolf.x += (dx / d) * speed * dt;
      wolf.y += (dy / d) * speed * dt;
      wolf.face = dx > 0 ? 1 : -1;
    }
    if (dPlayer < 56 && state.hurtCooldown <= 0 && p.mode === "foot") {
      state.hurtCooldown = 1.6;
      p.warmth = Math.max(4, p.warmth - 13);
      p.vx += (p.x - wolf.x) * 4.2; p.vy += (p.y - wolf.y) * 4.2;
      state.shake = Math.max(state.shake, 7);
      state.hitFlash = 1;
      burst(p.x, p.y, "#e2543e", 14, 160);
      banner("A WOLF SNAPS AT YOUR HEELS", "stay close to the Thawheart — warmth scatters them", 2.4);
      sfx.wolf();
    }
  }
  const dark = dayPhase(state.elapsed).darkness;
  for (const v of state.villagers) {
    // By day they range the village; as dark falls the wander shrinks and
    // they gather in toward home and the campfire, lanterns out.
    const range = 150 * (1 - dark * 0.72);
    const nearPlayer = Math.hypot(state.player.x - v.x, state.player.y - v.y) < 210
      && state.thaw.isThawed(v.x, v.y);
    if (nearPlayer) {
      // Villagers notice the hauler: stop, turn, face you (RDR2 townsfolk).
      v.face = state.player.x > v.x ? 1 : -1;
    } else {
      v.x = v.home[0] + Math.sin(state.time * 0.24 + v.phase) * range;
      v.y = v.home[1] + Math.sin(state.time * 0.41 + v.phase * 1.7) * 44 * (1 - dark * 0.5);
      v.face = Math.cos(state.time * 0.24 + v.phase) > 0 ? 1 : -1;
    }
  }
  for (const deer of state.deer) {
    // Herds drift around their meadow, graze, and shy away from the orb's
    // glow and a hauler who walks straight at them.
    const shy = Math.hypot(p.x - deer.x, p.y - deer.y) < 190
      || Math.hypot(state.orb.x - deer.x, state.orb.y - deer.y) < 170;
    deer.moving = shy;
    deer.grazing = !shy && Math.sin(state.time * 0.35 + deer.phase) > -0.25;
    const wanderX = deer.home[0] + Math.sin(state.time * 0.11 + deer.phase) * 170;
    const wanderY = deer.home[1] + Math.cos(state.time * 0.09 + deer.phase * 1.4) * 76;
    const tx = shy ? deer.x + (deer.x - p.x) : wanderX;
    const ty = shy ? deer.y + (deer.y - p.y) * 0.6 : wanderY;
    const dx = tx - deer.x, dy = ty - deer.y, d = Math.hypot(dx, dy) || 1;
    const speed = shy ? 215 : 34;
    if (d > 14) {
      deer.x += (dx / d) * speed * dt;
      deer.y += (dy / d) * speed * dt;
      if (Math.abs(dx) > 8) deer.face = dx > 0 ? 1 : -1;
    }
  }
  for (const rabbit of state.rabbits) {
    rabbit.x = rabbit.home[0] + Math.sin(state.time * 0.5 + rabbit.phase) * 130;
    rabbit.y = rabbit.home[1] + Math.sin(state.time * 0.83 + rabbit.phase * 1.6) * 40;
    rabbit.face = Math.cos(state.time * 0.5 + rabbit.phase) > 0 ? 1 : -1;
  }
  for (const bird of state.birds) {
    bird.x += 46 * dt;
    bird.y += Math.sin(state.time * 1.6 + bird.seed * 30) * 14 * dt;
    if (bird.x > WORLD.w + 80) bird.x = -80;
  }
}

// ---- render ---------------------------------------------------------------
function render() {
  const { camera: cam, thaw, time } = state;
  ctx.fillStyle = "#dcebf4";
  ctx.fillRect(0, 0, W, H);
  if (state.vista) {
    drawVista(ctx, W, H, state);
    drawHud(ctx, W, H, state);
    if (!state.minimalHud) drawMinimap(ctx, W, state);
    if (state.mapOpen) drawMapScreen(ctx, W, H, state);
    return;
  }
  const view = {
    x0: cam.x - W / 2 / cam.zoom, x1: cam.x + W / 2 / cam.zoom,
    y0: cam.y - H / 2 / cam.zoom, y1: cam.y + H / 2 / cam.zoom,
  };
  ctx.save();
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, view, thaw, time);
  for (const flower of scenery.flowers)
    if (flower.x > view.x0 && flower.x < view.x1 && flower.y > view.y0 && flower.y < view.y1)
      drawFlowers(ctx, flower, thaw.isThawed(flower.x, flower.y));
  if (state.marker) drawMarker(ctx, state.marker, time);
  // The storm wall is backdrop, not a filter: it darkens the frozen ground
  // and turns over the pass, while wolves, seed mounds and the hauler
  // paint over it and stay readable.
  drawStorm(ctx, view, stormFor(thaw, state.planted), shotMode ? 12.5 : time);
  // Everything standing on the ground, painted back to front by depth.
  const drawables = [];
  const inView = (x, y, pad = 190) => x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
  for (const tree of scenery.trees)
    if (inView(tree.x, tree.y)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, thaw.isThawed(tree.x, tree.y), time) });
  for (const rock of scenery.rocks)
    if (inView(rock.x, rock.y)) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock, thaw.isThawed(rock.x, rock.y)) });
  const dark = dayPhase(state.elapsed).darkness;
  for (const house of scenery.houses)
    if (inView(house.x, house.y)) drawables.push({ y: house.y, draw: () => drawHouse(ctx, house, thaw.isThawed(house.x, house.y), time, dark) });
  for (const lamp of scenery.lamps)
    if (inView(lamp.x, lamp.y)) drawables.push({ y: lamp.y, draw: () => drawLamp(ctx, lamp, thaw.isThawed(lamp.x, lamp.y), time, dark) });
  for (const stall of state.stalls)
    if (inView(stall.x, stall.y) && thaw.isThawed(stall.x, stall.y))
      drawables.push({ y: stall.y, draw: () => drawStall(ctx, stall, time) });
  for (const fire of state.fires)
    if (inView(fire.x, fire.y) && thaw.isThawed(fire.x, fire.y))
      drawables.push({ y: fire.y - 2, draw: () => drawCampfire(ctx, fire, time, dark) });
  for (const reed of scenery.reeds)
    if (inView(reed.x, reed.y, 70)) drawables.push({ y: reed.y, draw: () => drawReeds(ctx, reed, thaw.isThawed(reed.x, reed.y), time) });
  for (const site of SEED_SITES) {
    if (!inView(site.x, site.y, 560)) continue;
    // The bridge deck paints under feet; canopies sort by their trunk base.
    const sortY = state.planted[site.id] === undefined ? site.y + 300
      : site.kind === "bridge" ? site.y - 90 : site.kind === "orchard" ? site.y + 190 : site.y + 8;
    drawables.push({ y: sortY, draw: () => drawSeedSite(ctx, site, state.planted[site.id], time, thaw.isThawed(site.x, site.y)) });
  }
  for (const lm of LANDMARKS) {
    if (!inView(lm.x, lm.y, 460)) continue;
    // Once the bridge tree is planted, its deck replaces the old planks.
    if (lm.id === "bridge" && state.planted.bridge !== undefined) continue;
    const lit = state.tasks.some((t) => t.done && t.at === lm.id);
    drawables.push({ y: lm.y + 6, draw: () => drawLandmark(ctx, lm, thaw.isThawed(lm.x, lm.y), lit, time) });
  }
  // Parked crossings wait where you would expect them.
  const dockThawed = thaw.isThawed(430, 1250);
  if (state.player.mode !== "boat" && inView(505, 1215, 220))
    drawables.push({ y: 1215, draw: () => drawBoat(ctx, 505, 1215, 1, time, dockThawed) });
  if (state.player.mode !== "sled" && inView(360, 1420, 220))
    drawables.push({ y: 1420, draw: () => drawSled(ctx, 360, 1420, 1, time) });
  for (const v of state.villagers)
    if (inView(v.x, v.y, 90) && (thaw.isThawed(v.x, v.y)
        || ["lake", "river"].includes(terrainAt(v.x, v.y))))
      drawables.push({ y: v.y, draw: () => drawVillager(ctx, v, time, dark) });
  for (const deer of state.deer)
    if (inView(deer.x, deer.y, 110) && thaw.isThawed(deer.x, deer.y))
      drawables.push({ y: deer.y, draw: () => drawDeer(ctx, deer, time) });
  for (const rabbit of state.rabbits)
    if (inView(rabbit.x, rabbit.y, 70) && thaw.isThawed(rabbit.x, rabbit.y))
      drawables.push({ y: rabbit.y, draw: () => drawRabbit(ctx, rabbit, time) });
  for (const wolf of state.wolves)
    if (inView(wolf.x, wolf.y, 120))
      drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, time) });
  drawables.push({
    // The hauler and the little sun never hide under a canopy: hero first.
    y: state.player.y + 420,
    draw: () => {
      drawOrb(ctx, state.orb, time, orbRadiusFor(state.polarity, ORB_RADIUS), state.polarity);
      drawRope(ctx, state.player, state.orb, time);
      drawPlayer(ctx, state.player, time);
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  // Next-task beacon of light, visible across a region.
  const next = state.tasks.find((t) => !t.done);
  if (next) {
    const lm = landmark(next.at);
    if (inView(lm.x, lm.y, 700)) {
      const g = ctx.createLinearGradient(lm.x, lm.y - 460, lm.x, lm.y);
      g.addColorStop(0, "rgba(255,190,80,0)");
      g.addColorStop(1, `rgba(255,190,80,${0.30 + Math.sin(time * 3.4) * 0.10})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(lm.x - 16, lm.y); ctx.lineTo(lm.x - 44, lm.y - 460);
      ctx.lineTo(lm.x + 44, lm.y - 460); ctx.lineTo(lm.x + 16, lm.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e2543e";
      ctx.font = "700 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("◆", lm.x, lm.y - 196 + Math.sin(time * 3.4) * 9);
    }
  }
  for (const bird of state.birds)
    if (dark < 0.35 && inView(bird.x, bird.y, 60) && thaw.warmthAt(bird.x, bird.y) > 0.35)
      drawBird(ctx, bird, time);
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * 0.9;
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Off-screen objective marker (Witcher): the next task is always
  // findable without opening the map — diamond + distance at screen edge.
  if (next && !state.minimalHud) {
    const lm = landmark(next.at);
    const sx = W / 2 + (lm.x - cam.x) * cam.zoom;
    const sy = H / 2 + (lm.y - cam.y) * cam.zoom;
    if (sx < 60 || sx > W - 60 || sy < 90 || sy > H - 90) {
      const ex = Math.max(56, Math.min(W - 56, sx));
      const ey = Math.max(96, Math.min(H - 96, sy));
      const dist = Math.round(Math.hypot(state.player.x - lm.x, state.player.y - lm.y) / 10);
      ctx.fillStyle = "rgba(13,30,40,0.72)";
      ctx.beginPath(); ctx.roundRect(ex - 42, ey - 24, 84, 48, 10); ctx.fill();
      ctx.strokeStyle = "rgba(255,138,110,0.8)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(ex - 42, ey - 24, 84, 48, 10); ctx.stroke();
      ctx.fillStyle = "#ff8a6e";
      ctx.font = "700 22px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("◆", ex, ey - 8);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 15px Georgia, serif";
      ctx.fillText(`${dist} m`, ex, ey + 13);
    }
  }
  if (state.hitFlash > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, "rgba(190,40,30,0)");
    g.addColorStop(1, `rgba(190,40,30,${state.hitFlash * 0.42})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  drawDayNight(ctx, state);
  drawWeather(ctx, state);
  // Cold closes in as warmth falls: frost creeping from the screen edges.
  if (state.player.warmth < 42) {
    const a = (42 - state.player.warmth) / 42;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, "rgba(210,235,250,0)");
    g.addColorStop(1, `rgba(210,235,250,${a * 0.55})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(ctx, W, H, state);
  drawMinimap(ctx, W, state);
  if (state.mapOpen) drawMapScreen(ctx, W, H, state);
}

function drawMarker(ctx, marker, time) {
  const p = state.player;
  ctx.strokeStyle = "rgba(255,214,110,0.85)";
  ctx.lineWidth = 4; ctx.setLineDash([16, 14]); ctx.lineDashOffset = -time * 46;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 10); ctx.lineTo(marker.x, marker.y); ctx.stroke();
  ctx.setLineDash([]);
  const r = 22 + Math.sin(time * 5) * 5;
  ctx.strokeStyle = "#e2543e"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(marker.x, marker.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e2543e";
  ctx.beginPath();
  ctx.moveTo(marker.x, marker.y - r - 26);
  ctx.lineTo(marker.x - 11, marker.y - r - 48);
  ctx.lineTo(marker.x + 11, marker.y - r - 48);
  ctx.closePath(); ctx.fill();
}

// Dusk and night pour over the whole vale, but the thawed side fights back
// with lamplight: campfires, lit windows and the Thawheart keep their warm
// pools while the frozen half goes blue and starry. One frame, two worlds,
// and now two times of day as well.
function drawDayNight(ctx, state) {
  const { darkness } = dayPhase(state.elapsed);
  if (darkness < 0.04) return;
  const cam = state.camera;
  const toScreen = (x, y) => [
    W / 2 + (x - cam.x) * cam.zoom,
    H / 2 + (y - cam.y) * cam.zoom,
  ];
  // Cold blue wash, deeper toward the frozen east.
  const wash = ctx.createLinearGradient(0, 0, W, H * 0.4);
  wash.addColorStop(0, `rgba(30,32,84,${darkness * 0.3})`);
  wash.addColorStop(1, `rgba(16,24,70,${darkness * 0.46})`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);
  // Stars and a crescent moon once it is properly dark.
  if (darkness > 0.3) {
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 173) % W) + Math.sin(i * 7.3) * 22;
      const sy = ((i * 97) % 330) + 12;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 1.7 + i * 1.31));
      ctx.fillStyle = `rgba(255,250,224,${(darkness - 0.25) * tw})`;
      ctx.beginPath(); ctx.arc(sx, sy, i % 9 === 0 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Warm pools survive the wash: the orb first, then every lit campfire.
  const [ox, oy] = toScreen(state.orb.x, state.orb.y - 34);
  const og = ctx.createRadialGradient(ox, oy, 8, ox, oy, 230 * cam.zoom + 60);
  og.addColorStop(0, `rgba(255,196,92,${0.34 * darkness + 0.1})`);
  og.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(ox, oy, 230 * cam.zoom + 60, 0, Math.PI * 2); ctx.fill();
  for (const fire of state.fires) {
    if (!state.thaw.isThawed(fire.x, fire.y)) continue;
    const [fx, fy] = toScreen(fire.x, fire.y - 20);
    if (fx < -160 || fx > W + 160 || fy < -160 || fy > H + 160) continue;
    const fg = ctx.createRadialGradient(fx, fy, 6, fx, fy, 150 * cam.zoom + 30);
    fg.addColorStop(0, `rgba(255,176,72,${0.3 * darkness + 0.06})`);
    fg.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fx, fy, 150 * cam.zoom + 30, 0, Math.PI * 2); ctx.fill();
  }
}

// Weather reports the ground under each flake, not just under you: snow
// streaks on the frozen side of the front, petals by day and fireflies by
// dusk on the thawed side, a warm shower when the front rolls that way.
// The split runs exactly along the thaw line in the same frame.
function drawWeather(ctx, state) {
  const wind = REGIONS[state.region].wind;
  const { darkness } = dayPhase(state.elapsed);
  const cam = state.camera;
  const thawedWeather = weatherAt(state.region, state.elapsed, 1);
  const frozenWeather = weatherAt(state.region, state.elapsed, 0);
  const count = Math.round(95 * Math.max(thawedWeather.intensity, frozenWeather.intensity));
  for (let i = 0; i < count; i++) {
    const speed = 46 + (i % 5) * 17 + wind * 60;
    const x = ((i * 197 + state.time * speed * (0.6 + wind * 0.5)) % (W + 60)) - 30;
    const y = ((i * 149 + state.time * (38 + (i % 4) * 15)) % (H + 40)) - 20;
    const worldX = cam.x + (x - W / 2) / cam.zoom;
    const worldY = cam.y + (y - H / 2) / cam.zoom;
    const warm = state.thaw.warmthAt(worldX, worldY);
    if (warm > 0.5) {
      if (thawedWeather.kind === "shower") {
        ctx.strokeStyle = "rgba(190,228,250,0.75)";
        ctx.lineWidth = 2.2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x - 5 - wind * 4, y + 17);
        ctx.stroke();
      } else if (darkness > 0.3) {
        // Fireflies: slow green-gold pulses over thawed ground at dusk.
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 2.1 + i * 1.73));
        const fx = x + Math.sin(state.time * 0.9 + i * 2.4) * 16;
        const fy = y + Math.cos(state.time * 0.7 + i * 1.9) * 10;
        const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 11);
        g.addColorStop(0, `rgba(220,255,150,${0.9 * pulse})`);
        g.addColorStop(1, "rgba(180,240,110,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fx, fy, 11, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "rgba(255,196,220,0.88)";
        ctx.beginPath();
        ctx.ellipse(x, y, 5.4, 3.2, state.time * 2 + i, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Snow, streaked sideways when the high regions storm.
      const storm = frozenWeather.kind === "storm";
      ctx.strokeStyle = `rgba(255,255,255,${storm ? 0.62 : 0.5})`;
      ctx.lineWidth = storm ? 2.6 : 2;
      ctx.lineCap = "round";
      const lean = storm ? 9 + wind * 5 : 3 + wind * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - lean, y + (storm ? 8 : 6));
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- boot -----------------------------------------------------------------
const shot = new URLSearchParams(location.search).get("shot");
const shotMode = !!shot;
resetWorld();
if (shot) applyShot(shot);
else if (load()) { state.showHelp = false; banner("THE VALE REMEMBERS YOU", "your thaw line is where you left it — haul on", 3.4); }
setWind(REGIONS[state.region].wind);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the tests and for curious players in the console.
window.thawline = { state, resetWorld, applyShot };
