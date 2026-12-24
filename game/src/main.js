// THAWLINE VALE — haul the Thawheart, push the thaw line east, and watch a
// frozen open world rewrite itself behind you. This file owns the state,
// the input, the update loop and the camera; painting lives in terrain.js,
// actors.js, map.js, vista.js and hud.js, the rules in data.js and thaw.js.

import { WORLD, REGIONS, LANDMARKS, TASKS, landmark, regionAt, terrainAt, scatter } from "./data.js";
import { ThawGrid, speedFactor, canEnter } from "./thaw.js";
import { drawGround, drawTree, drawHouse, drawRock, drawLamp, drawLandmark, drawReeds, drawFlowers } from "./terrain.js";
import { drawOrb, drawRope, drawPlayer, drawSled, drawBoat, drawWolf, drawVillager, drawBird } from "./actors.js";
import { drawMapScreen, drawMinimap } from "./map.js";
import { drawVista } from "./vista.js";
import { drawHud } from "./hud.js";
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
  region: 0, mapOpen: false, vista: false, showHelp: true,
  banner: null, prompt: null, marker: null,
  won: false, wonDismissed: false, hurtCooldown: 0, stepTimer: 0, saveTimer: 0,
  wolves: [], villagers: [], birds: [],
};

function banner(title, sub = "", seconds = 3.6) {
  state.banner = { title, sub, until: state.time + seconds };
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
  const villages = [[560, 1560], [1180, 880], [2050, 880], [2660, 1580], [3300, 1420]];
  const colours = ["#3e7a8a", "#a8503c", "#5f8a4e", "#7a5a9e", "#c98a2e"];
  state.villagers = villages.flatMap(([vx, vy], vi) =>
    [0, 1, 2].map((i) => ({
      x: vx + (i - 1) * 90, y: vy + 60 + i * 26, face: i % 2 ? -1 : 1,
      seed: vi * 0.37 + i * 0.21, colour: colours[(vi + i) % 5], hat: colours[(vi + i + 2) % 5],
      home: [vx, vy + 70], phase: vi + i * 2.1,
    })));
  state.birds = Array.from({ length: 9 }, (_, i) => ({
    x: 300 + i * 260, y: 420 + (i % 4) * 130, seed: i / 9,
  }));
}

// ---- deterministic screenshot scenes (?shot=cover|map|boat|vista) --------
// Real renders of this same code with the world arranged mid-story: the
// diagonal front, the map, the boat on melted water, the ground-level vista.
function applyShot(name) {
  resetWorld();
  state.showHelp = false;
  const done = (n) => state.tasks.forEach((t, i) => (t.done = i < n));
  if (name === "cover") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(3290);
    done(7);
    Object.assign(state.player, { x: 2720, y: 1150, face: 1, angle: -0.12, mode: "foot", warmth: 86, speed: 60 });
    state.orb = { x: 2538, y: 1162 };
    state.camera = { x: 3005, y: 820, zoom: 0.68, zoomTarget: 0.68 };
    state.region = 3; state.elapsed = 360; state.day = 3;
    banner("PUSH THE THAW LINE", "blossom behind you · snow ahead", 999);
  } else if (name === "map") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(2650);
    state.thaw.thawCircle(1980, 1120, 330);
    done(4);
    Object.assign(state.player, { x: 1720, y: 1240, face: 1, angle: 0, warmth: 92 });
    state.orb = { x: 1608, y: 1305 };
    state.mapOpen = true; state.region = 2; state.elapsed = 190; state.day = 2;
  } else if (name === "boat") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(1500);
    state.thaw.thawCircle(430, 1050, 620);
    state.thaw.thawCircle(700, 980, 300);
    done(5);
    Object.assign(state.player, { x: 500, y: 1010, face: 1, angle: -0.08, mode: "boat", warmth: 94, speed: 120 });
    state.orb = { x: 330, y: 1120 };
    state.camera = { x: 660, y: 960, zoom: 0.84, zoomTarget: 0.84 };
    state.region = 0; state.elapsed = 190; state.day = 2;
    banner("SAIL THE MELTED LAKE", "the ice road is open water — east to the mill", 999);
    state.prompt = "F — step off, back on foot";
  } else if (name === "vista") {
    state.thaw = new ThawGrid();
    state.thaw.thawDiagonal(3400);
    state.thaw.thawCircle(1980, 1000, 520);
    done(7);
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
  if (e.code === "KeyF") toggleVehicle();
  if (e.code === "KeyP") banner(toggleMute() ? "Sound off" : "Sound on", "", 1.4);
  if (e.code === "KeyR") {
    localStorage.removeItem(SAVE_KEY);
    resetWorld(); state.showHelp = false;
    banner("THE VALE REFREEZES", "one orb, one road east, nine tasks — haul again");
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
  if (task.needs === "thawed") return state.thaw.isThawed(lm.x, lm.y);
  if (task.needs === "boat") return state.player.mode === "boat";
  if (task.needs === "sled") return state.player.mode === "sled";
  return true;
}
function taskHint(task) {
  if (task.needs === "thawed") return "not yet — haul the Thawheart here and melt this ground first";
  if (task.needs === "boat") return "not yet — arrive by boat over thawed water (F on the lake)";
  return "not yet";
}
function tryTask() {
  const near = nearestTask();
  if (!near) return;
  const { task, lm } = near;
  if (!taskReady(task, lm)) {
    banner(task.title, taskHint(task), 2.6);
    sfx.denied();
    return;
  }
  task.done = true;
  const flipped = state.thaw.thawCircle(lm.x, lm.y, 360);
  banner(`✓ ${task.title}`, flipped > 4 ? "warmth rolls outward — new ground, new routes" : "the vale remembers this", 4);
  if (task.id === "t8") sfx.bell(); else sfx.task();
  save();
  if (state.tasks.every((t) => t.done)) {
    state.won = true; state.wonDismissed = false;
    sfx.win();
  }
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
  if (p.mode === "boat" && factor === 0) factor = 0.16; // poled along the ice edge
  const hurry = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1.45 : 1;
  const base = p.mode === "foot" ? 252 : 308;
  const targetVx = len ? (ix / len) * base * factor * hurry : 0;
  const targetVy = len ? (iy / len) * base * factor * hurry : 0;
  const grip = p.mode === "foot" ? 10 : 3.2; // vehicles carry momentum
  p.vx += (targetVx - p.vx) * Math.min(1, grip * dt);
  p.vy += (targetVy - p.vy) * Math.min(1, grip * dt);
  // Wind shoves you sideways in the high regions, harder on the sled.
  const region = REGIONS[state.region];
  const gust = Math.sin(state.time * 0.7) * 0.6 + Math.sin(state.time * 2.3) * 0.4;
  p.vy += region.wind * gust * (p.mode === "sled" ? 26 : 11) * dt * 8;
  const nx = Math.max(46, Math.min(WORLD.w - 46, p.x + p.vx * dt));
  const ny = Math.max(60, Math.min(WORLD.h - 40, p.y + p.vy * dt));
  if (canEnter(p.mode, terrainAt(nx, p.y), state.thaw.isThawed(nx, p.y)) || p.mode === "boat") p.x = nx;
  else p.vx = 0;
  if (canEnter(p.mode, terrainAt(p.x, ny), state.thaw.isThawed(p.x, ny)) || p.mode === "boat") p.y = ny;
  else p.vy = 0;
  p.speed = Math.hypot(p.vx, p.vy);
  if (p.speed > 14) {
    p.angle = Math.atan2(p.vy, p.vx);
    if (Math.abs(p.vx) > 12) p.face = p.vx > 0 ? 1 : -1;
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
  const flipped = state.thaw.thawCircle(state.orb.x, state.orb.y, ORB_RADIUS)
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
  let warmthDelta = -region.drain * (thawedHere ? 0.22 : 1) * (1 + region.wind * 0.35);
  if (orbDist < ORB_RADIUS * 0.95) warmthDelta += 5.2;
  if (thawedHere) warmthDelta += 1.6;
  p.warmth = Math.max(0, Math.min(100, p.warmth + warmthDelta * dt));
  if (p.warmth <= 0) {
    const lit = LANDMARKS.filter((lm) => state.tasks.some((t) => t.done && t.at === lm.id));
    const home = lit.length ? lit[lit.length - 1] : landmark("dock");
    p.x = home.x + 60; p.y = home.y + 80; p.vx = p.vy = 0; p.mode = "foot"; p.warmth = 72;
    state.orb = { x: p.x - 110, y: p.y + 50 };
    banner("THE COLD TAKES YOU BACK", `you wake by ${home.name}, orb still glowing — haul on`, 4);
    sfx.denied();
  }
  updateCritters(dt);
  // Prompt: task first, vehicle second.
  const near = nearestTask();
  const offer = vehicleOffer();
  state.prompt = near
    ? (taskReady(near.task, near.lm) ? `E — ${near.task.title}` : `◆ ${near.task.title}: ${taskHint(near.task)}`)
    : offer ? offer.label : null;
  // Camera follows, pulling back a little at vehicle speed.
  state.camera.zoomTarget = state.vista ? state.camera.zoom : p.mode === "foot" ? 1 : 0.88;
  const cam = state.camera;
  cam.zoom += (cam.zoomTarget - cam.zoom) * Math.min(1, 2.2 * dt);
  const lookX = p.x + Math.cos(p.angle) * 90, lookY = p.y + Math.sin(p.angle) * 54 - 30;
  cam.x += (lookX - cam.x) * Math.min(1, 3.4 * dt);
  cam.y += (lookY - cam.y) * Math.min(1, 3.4 * dt);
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
    if (dOrb < 235) { // warmth scatters wolves — the orb is also a shield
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
      banner("A WOLF SNAPS AT YOUR HEELS", "stay close to the Thawheart — warmth scatters them", 2.4);
      sfx.wolf();
    }
  }
  for (const v of state.villagers) {
    v.x = v.home[0] + Math.sin(state.time * 0.24 + v.phase) * 150;
    v.y = v.home[1] + Math.sin(state.time * 0.41 + v.phase * 1.7) * 44;
    v.face = Math.cos(state.time * 0.24 + v.phase) > 0 ? 1 : -1;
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
    drawMinimap(ctx, W, state);
    if (state.mapOpen) drawMapScreen(ctx, W, H, state);
    return;
  }
  const view = {
    x0: cam.x - W / 2 / cam.zoom, x1: cam.x + W / 2 / cam.zoom,
    y0: cam.y - H / 2 / cam.zoom, y1: cam.y + H / 2 / cam.zoom,
  };
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, view, thaw, time);
  for (const flower of scenery.flowers)
    if (flower.x > view.x0 && flower.x < view.x1 && flower.y > view.y0 && flower.y < view.y1)
      drawFlowers(ctx, flower, thaw.isThawed(flower.x, flower.y));
  if (state.marker) drawMarker(ctx, state.marker, time);
  // Everything standing on the ground, painted back to front by depth.
  const drawables = [];
  const inView = (x, y, pad = 190) => x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
  for (const tree of scenery.trees)
    if (inView(tree.x, tree.y)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, thaw.isThawed(tree.x, tree.y), time) });
  for (const rock of scenery.rocks)
    if (inView(rock.x, rock.y)) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock, thaw.isThawed(rock.x, rock.y)) });
  for (const house of scenery.houses)
    if (inView(house.x, house.y)) drawables.push({ y: house.y, draw: () => drawHouse(ctx, house, thaw.isThawed(house.x, house.y), time) });
  for (const lamp of scenery.lamps)
    if (inView(lamp.x, lamp.y)) drawables.push({ y: lamp.y, draw: () => drawLamp(ctx, lamp, thaw.isThawed(lamp.x, lamp.y), time) });
  for (const reed of scenery.reeds)
    if (inView(reed.x, reed.y, 70)) drawables.push({ y: reed.y, draw: () => drawReeds(ctx, reed, thaw.isThawed(reed.x, reed.y), time) });
  for (const lm of LANDMARKS) {
    if (!inView(lm.x, lm.y, 460)) continue;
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
    if (inView(v.x, v.y, 90) && thaw.isThawed(v.x, v.y))
      drawables.push({ y: v.y, draw: () => drawVillager(ctx, v, time) });
  for (const wolf of state.wolves)
    if (inView(wolf.x, wolf.y, 120))
      drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, time) });
  drawables.push({
    y: state.player.y + 4,
    draw: () => {
      drawOrb(ctx, state.orb, time, ORB_RADIUS);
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
    if (inView(bird.x, bird.y, 60) && thaw.warmthAt(bird.x, bird.y) > 0.35)
      drawBird(ctx, bird, time);
  ctx.restore();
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

// Snow where the vale is frozen, petals where it has thawed — weather that
// reports the state of the ground under you.
function drawWeather(ctx, state) {
  const warm = state.thaw.warmthAt(state.player.x, state.player.y);
  const wind = REGIONS[state.region].wind;
  for (let i = 0; i < 80; i++) {
    const speed = 46 + (i % 5) * 17 + wind * 60;
    const x = ((i * 197 + state.time * speed * (0.6 + wind * 0.5)) % (W + 60)) - 30;
    const y = ((i * 149 + state.time * (38 + (i % 4) * 15)) % (H + 40)) - 20;
    if (warm > 0.55) {
      ctx.fillStyle = "rgba(255,196,220,0.85)";
      ctx.beginPath();
      ctx.ellipse(x, y, 5, 3, state.time * 2 + i, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,255,255,${0.55 + warm * 0.3})`;
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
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
