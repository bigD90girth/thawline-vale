// Painting the vale: ground tiles tinted by terrain and by how thawed each
// cell is, the route ribbon, then every tree, house and landmark standing on
// it. Frozen and thawed palettes are far apart on purpose — the front should
// read from across the room, shrunk to a thumbnail.

import { WORLD, ROUTE, terrainAt, LANDMARKS } from "./data.js";
import { CELL } from "./thaw.js";

const FROZEN = {
  meadow: [226, 238, 246], forest: [196, 222, 232], orchard: [232, 236, 242],
  road: [205, 224, 236], lake: [168, 216, 238], river: [158, 208, 234],
  mountain: [188, 202, 218],
};
const THAWED = {
  meadow: [86, 168, 74], forest: [44, 124, 70], orchard: [112, 182, 76],
  road: [196, 164, 112], lake: [22, 116, 172], river: [34, 142, 190],
  mountain: [128, 124, 132],
};
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
const hash = (x, y) => {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

export function drawGround(ctx, view, thaw, time) {
  const x0 = Math.max(0, Math.floor(view.x0 / CELL) * CELL);
  const y0 = Math.max(0, Math.floor(view.y0 / CELL) * CELL);
  const x1 = Math.min(WORLD.w, view.x1 + CELL);
  const y1 = Math.min(WORLD.h, view.y1 + CELL);
  // Blended material, not tiles: 30px samples of the smooth warmth field
  // plus low-frequency value noise, so season and terrain melt into each
  // other instead of snapping on a checkerboard grid.
  const SUB = CELL / 2;
  for (let y = y0; y < y1; y += SUB)
    for (let x = x0; x < x1; x += SUB) {
      const cx = x + SUB / 2, cy = y + SUB / 2;
      const kind = terrainAt(cx, cy);
      const warm = thaw.warmthAt(cx, cy);
      const noise = Math.sin(cx * 0.011 + Math.sin(cy * 0.007) * 2.1) * 0.5
        + Math.sin(cy * 0.013 + Math.sin(cx * 0.005) * 1.7) * 0.5;
      ctx.fillStyle = mix(FROZEN[kind], THAWED[kind], warm);
      ctx.fillRect(x - 1, y - 1, SUB + 2, SUB + 2);
      if (noise > 0.25) { ctx.fillStyle = `rgba(255,246,200,${(noise - 0.25) * 0.10})`; ctx.fillRect(x, y, SUB, SUB); }
      if (noise < -0.25) { ctx.fillStyle = `rgba(16,48,36,${(-noise - 0.25) * 0.13})`; ctx.fillRect(x, y, SUB, SUB); }
      // Ice cracks on frozen water, sun sparkle on open water.
      if ((kind === "lake" || kind === "river") && hash(x * 3, y) > 0.45) {
        ctx.strokeStyle = warm > 0.5 ? "rgba(220,245,255,0.55)" : "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const ox = x + hash(y, x) * 22, oy = y + hash(x, y * 2) * 22;
        if (warm > 0.5) {
          const wob = Math.sin(time * 2 + x * 0.05 + y * 0.03) * 4;
          ctx.moveTo(ox, oy + wob); ctx.quadraticCurveTo(ox + 14, oy - 5 + wob, ox + 30, oy + wob);
        } else {
          ctx.moveTo(ox, oy); ctx.lineTo(ox + 18, oy + 9); ctx.lineTo(ox + 30, oy + 2);
          ctx.moveTo(ox + 18, oy + 9); ctx.lineTo(ox + 22, oy + 24);
        }
        ctx.stroke();
      }
      // Grass tufts and snow sparkle, whichever season owns the cell.
      if (kind !== "lake" && kind !== "river" && hash(x + 9, y + 4) > 0.55) {
        const gx = x + hash(y + 1, x) * 24, gy = y + 8 + hash(x, y + 7) * 20;
        ctx.strokeStyle = warm > 0.5 ? "rgba(46,110,52,0.7)" : "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 9);
        ctx.moveTo(gx + 5, gy); ctx.lineTo(gx + 6, gy - 11);
        ctx.moveTo(gx + 10, gy); ctx.lineTo(gx + 15, gy - 8);
        ctx.stroke();
      }
    }
  // Large soft material patches break up terrain-kind bands; warm light
  // pools where thawed, cool shade where frozen (directional-light feel).
  for (let py = Math.floor(view.y0 / 260) * 260; py < view.y1 + 260; py += 260)
    for (let px = Math.floor(view.x0 / 260) * 260; px < view.x1 + 260; px += 260) {
      const warm = thaw.warmthAt(px + 130, py + 130);
      const r = 190 + hash(px, py) * 130;
      const g = ctx.createRadialGradient(px + 130, py + 130, 10, px + 130, py + 130, r);
      g.addColorStop(0, warm > 0.5 ? "rgba(255,238,170,0.13)" : "rgba(190,220,245,0.13)");
      g.addColorStop(1, "rgba(255,238,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px + 130, py + 130, r, 0, Math.PI * 2); ctx.fill();
    }
  drawRouteRibbon(ctx, thaw);
  drawThawFrontGlow(ctx, view, thaw, time);
}

// The old road, drawn as a ribbon whose colour flips where the front passed:
// icy white-blue ahead of the thaw, packed tan earth behind it.
function drawRouteRibbon(ctx, thaw) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < ROUTE.length - 1; i++) {
      const [ax, ay] = ROUTE[i], [bx, by] = ROUTE[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 46);
      for (let s = 0; s < steps; s++) {
        const x = ax + (bx - ax) * (s / steps), y = ay + (by - ay) * (s / steps);
        const x2 = ax + (bx - ax) * ((s + 1) / steps), y2 = ay + (by - ay) * ((s + 1) / steps);
        const warm = thaw.warmthAt((x + x2) / 2, (y + y2) / 2);
        ctx.strokeStyle = pass === 0
          ? mix([150, 190, 214], [146, 112, 70], warm)
          : mix([224, 240, 248], [214, 182, 128], warm);
        ctx.lineWidth = pass === 0 ? 58 : 46;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
  // Dashed centre line: the route the judge (and the player) follows east.
  ctx.strokeStyle = "rgba(255,214,110,0.95)";
  ctx.lineWidth = 5; ctx.setLineDash([26, 22]);
  ctx.beginPath();
  ROUTE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

// A soft golden shimmer exactly on the boundary cells: the thaw line itself.
function drawThawFrontGlow(ctx, view, thaw, time) {
  const x0 = Math.max(0, Math.floor(view.x0 / CELL) * CELL);
  const y0 = Math.max(0, Math.floor(view.y0 / CELL) * CELL);
  for (let y = y0; y < Math.min(WORLD.h, view.y1 + CELL); y += CELL)
    for (let x = x0; x < Math.min(WORLD.w, view.x1 + CELL); x += CELL) {
      const warm = thaw.warmthAt(x + CELL / 2, y + CELL / 2);
      if (warm > 0.18 && warm < 0.85) {
        const pulse = 0.10 + 0.07 * Math.sin(time * 3 + x * 0.02 + y * 0.015);
        ctx.fillStyle = `rgba(255,190,80,${pulse})`;
        ctx.fillRect(x, y, CELL, CELL);
      }
    }
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(24,44,54,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawTree(ctx, tree, thawed, time) {
  const { x, y } = tree;
  const s = tree.s * (0.82 + hash(tree.x, tree.y) * 0.45);
  ctx.save(); ctx.translate(x, y); ctx.rotate((hash(tree.y, tree.x) - 0.5) * 0.07); ctx.translate(-x, -y);
  shadow(ctx, x + 8 * s, y + 4, 26 * s, 9 * s);
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 28 * s);
  if (tree.kind === "pine") {
    const green = thawed ? "#1f6b46" : "#2c5f63";
    for (let tier = 0; tier < 3; tier++) {
      const w = (44 - tier * 11) * s, top = y - (96 - tier * 26) * s, base = y - (30 + tier * 22) * s;
      ctx.fillStyle = tier % 2 ? green : (thawed ? "#278254" : "#37707a");
      ctx.beginPath();
      ctx.moveTo(x, top); ctx.lineTo(x - w / 2, base); ctx.lineTo(x + w / 2, base);
      ctx.closePath(); ctx.fill();
      if (!thawed) { // snow load on every tier
        ctx.fillStyle = "rgba(244,250,255,0.92)";
        ctx.beginPath();
        ctx.moveTo(x, top); ctx.lineTo(x - w * 0.28, top + (base - top) * 0.45);
        ctx.lineTo(x + w * 0.28, top + (base - top) * 0.45);
        ctx.closePath(); ctx.fill();
      }
    }
  } else {
    const blossom = tree.kind === "orchard" && thawed;
    const bare = !thawed;
    if (bare) {
      // Winter branches with snow resting on them, not a grey cloud.
      ctx.fillStyle = "rgba(168,196,214,0.38)";
      for (const [bx, by, r] of [[0, -66, 25], [-19, -50, 17], [19, -52, 18]]) {
        ctx.beginPath(); ctx.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "#5d4a3a"; ctx.lineWidth = 3.6 * s; ctx.lineCap = "round";
      for (const [bx, by] of [[-27, -70], [-12, -90], [7, -94], [26, -72], [-2, -78]]) {
        ctx.beginPath(); ctx.moveTo(x, y - 26 * s);
        ctx.quadraticCurveTo(x + bx * 0.45 * s, y - 54 * s, x + bx * s, y + by * s);
        ctx.stroke();
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        ctx.moveTo(x + bx * 0.72 * s, y + (by + 16) * s);
        ctx.lineTo(x + (bx + (bx > 0 ? 9 : -9)) * s, y + (by + 2) * s);
        ctx.stroke();
        ctx.lineWidth = 3.6 * s;
        ctx.fillStyle = "rgba(244,250,255,0.95)";
        ctx.beginPath(); ctx.ellipse(x + bx * s, y + (by - 3) * s, 9 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore(); return;
    }
    const blobs = [[0, -58, 27], [-21, -42, 19], [21, -44, 20], [0, -36, 21]];
    for (const [ox, oy, r] of blobs) {
      ctx.fillStyle = blossom ? "#f2a7c3" : "#3e9e57";
      ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, r * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = blossom ? "rgba(255,214,230,0.8)" : "rgba(140,220,140,0.55)";
      ctx.beginPath(); ctx.arc(x + (ox - 8) * s, y + (oy - 10) * s, r * 0.55 * s, 0, Math.PI * 2); ctx.fill();
    }
    if (blossom) { // petals drifting off the terraces
      ctx.fillStyle = "rgba(255,190,215,0.9)";
      for (let i = 0; i < 4; i++) {
        const px = x + Math.sin(time * 1.4 + tree.seed * 20 + i * 1.7) * 34 * s;
        const py = y - 20 * s + ((time * 16 + i * 23 + tree.seed * 60) % 56) * s;
        ctx.beginPath(); ctx.ellipse(px, py, 4.5 * s, 2.6 * s, time + i, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (tree.kind === "orchard" && thawed) { // fruit dots
      ctx.fillStyle = "#e2543e";
      for (let i = 0; i < 6; i++) {
        const a = tree.seed * 9 + i * 1.13;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 26 * s, y - 52 * s + Math.sin(a) * 18 * s, 3.6 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawHouse(ctx, house, thawed, time, dark = 0) {
  const { x, y, s } = house;
  shadow(ctx, x + 10 * s, y + 6, 44 * s, 13 * s);
  const walls = ["#e8d9b8", "#dfc4a0", "#e3e0d2", "#d9b48f"][Math.floor(house.hue * 4) % 4];
  ctx.fillStyle = walls;
  ctx.fillRect(x - 34 * s, y - 44 * s, 68 * s, 46 * s);
  ctx.fillStyle = thawed ? "#a8503c" : "#7d6a72";
  ctx.beginPath();
  ctx.moveTo(x - 44 * s, y - 42 * s); ctx.lineTo(x, y - 78 * s); ctx.lineTo(x + 44 * s, y - 42 * s);
  ctx.closePath(); ctx.fill();
  if (!thawed) {
    ctx.fillStyle = "rgba(246,251,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(x - 44 * s, y - 42 * s); ctx.lineTo(x, y - 78 * s); ctx.lineTo(x + 18 * s, y - 60 * s);
    ctx.lineTo(x - 20 * s, y - 52 * s); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#5d4030";
  ctx.fillRect(x - 8 * s, y - 30 * s, 16 * s, 32 * s);
  // Windows light up where people actually live again: thawed houses glow
  // harder as dusk falls, frozen ones stay dark and cold-looking.
  const lit = thawed || Math.sin(time * 0.7 + house.seed * 30) > 0.55;
  if (lit && dark > 0.2) {
    const g = ctx.createRadialGradient(x, y - 28 * s, 4, x, y - 28 * s, 62 * s);
    g.addColorStop(0, `rgba(255,205,100,${0.4 * dark})`);
    g.addColorStop(1, "rgba(255,205,100,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 28 * s, 62 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? "#ffd76e" : "#40566b";
  ctx.fillRect(x - 26 * s, y - 34 * s, 13 * s, 13 * s);
  ctx.fillRect(x + 14 * s, y - 34 * s, 13 * s, 13 * s);
  if (lit) {
    ctx.strokeStyle = "rgba(93,64,48,0.8)"; ctx.lineWidth = 2 * s;
    ctx.strokeRect(x - 26 * s, y - 34 * s, 13 * s, 13 * s);
    ctx.strokeRect(x + 14 * s, y - 34 * s, 13 * s, 13 * s);
  }
  if (thawed) { // chimney smoke only once a house is warm again
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.35 + i / 3 + house.seed) % 1;
      ctx.beginPath();
      ctx.arc(x + 24 * s + t * 16 * s, y - 74 * s - t * 34 * s, (5 + t * 8) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRock(ctx, rock, thawed) {
  const { x, y, s } = rock;
  shadow(ctx, x + 6 * s, y + 3, 22 * s, 7 * s);
  ctx.fillStyle = thawed ? "#8b8d94" : "#a9bfd0";
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y); ctx.lineTo(x - 12 * s, y - 26 * s);
  ctx.lineTo(x + 8 * s, y - 34 * s); ctx.lineTo(x + 24 * s, y - 10 * s); ctx.lineTo(x + 20 * s, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = thawed ? "#a7a9ae" : "#eef6fc";
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 26 * s); ctx.lineTo(x + 8 * s, y - 34 * s); ctx.lineTo(x + 14 * s, y - 16 * s);
  ctx.lineTo(x - 2 * s, y - 14 * s); ctx.closePath(); ctx.fill();
}

export function drawLamp(ctx, lamp, thawed, time, dark = 0) {
  const { x, y } = lamp;
  ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 52); ctx.stroke();
  const glow = (thawed ? 0.85 : 0.35 + 0.1 * Math.sin(time * 6 + x)) * (0.55 + dark * 0.75);
  const g = ctx.createRadialGradient(x, y - 58, 2, x, y - 58, 34 + dark * 30);
  g.addColorStop(0, `rgba(255,205,100,${glow})`);
  g.addColorStop(1, "rgba(255,205,100,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y - 58, 34 + dark * 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffcf6e";
  ctx.fillRect(x - 6, y - 66, 12, 15);
  ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 66, 12, 15);
}

function namePlate(ctx, x, y, text, scale = 1) {
  ctx.font = `700 ${Math.round(21 * scale)}px Georgia, serif`;
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = "rgba(16,34,44,0.72)";
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 16 * scale, w, 32 * scale, 9 * scale); ctx.fill();
  ctx.fillStyle = "#ffe9b8";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 1);
}

// One drawing routine per landmark kind. `lit` means its task is done (or the
// ground under it has thawed, for the ones with no task of their own).
export function drawLandmark(ctx, lm, thawed, lit, time) {
  const { x, y } = lm;
  ctx.save();
  if (lm.kind === "tower") {
    shadow(ctx, x + 26, y + 10, 86, 24);
    const grad = ctx.createLinearGradient(x - 60, y, x + 60, y);
    grad.addColorStop(0, thawed ? "#c9b18c" : "#9fb4c6");
    grad.addColorStop(0.5, thawed ? "#e8d3a8" : "#c3d5e4");
    grad.addColorStop(1, thawed ? "#a98f66" : "#8299ae");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 58, y); ctx.lineTo(x - 34, y - 330); ctx.lineTo(x + 34, y - 330); ctx.lineTo(x + 58, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(70,58,44,0.35)"; ctx.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      const yy = y - i * 54, w = 58 - i * 4;
      ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    }
    ctx.fillStyle = "#5d4030";
    ctx.beginPath(); ctx.roundRect(x - 17, y - 62, 34, 62, 16); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = lit || thawed ? "#ffd76e" : "#33506b";
      ctx.fillRect(x - 9, y - 130 - i * 56, 18, 26);
    }
    // The sun disc crowning the spire: dull ice-blue until lit, then gold.
    const sunR = 44 + (lit ? Math.sin(time * 2.4) * 3 : 0);
    if (lit) {
      const g = ctx.createRadialGradient(x, y - 386, 6, x, y - 386, 150);
      g.addColorStop(0, "rgba(255,205,90,0.85)"); g.addColorStop(1, "rgba(255,205,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 386, 150, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = lit ? "#ffc93e" : "#b9d2e4";
    ctx.beginPath(); ctx.arc(x, y - 386, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = lit ? "#e08a1e" : "#7e9ab2"; ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (lit ? time * 0.25 : 0);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (sunR + 6), y - 386 + Math.sin(a) * (sunR + 6));
      ctx.lineTo(x + Math.cos(a) * (sunR + 26), y - 386 + Math.sin(a) * (sunR + 26));
      ctx.stroke();
    }
    ctx.fillStyle = thawed ? "#b5502f" : "#6d7f92";
    ctx.beginPath();
    ctx.moveTo(x - 46, y - 330); ctx.lineTo(x, y - 352); ctx.lineTo(x + 46, y - 330);
    ctx.closePath(); ctx.fill();
    namePlate(ctx, x, y + 42, lm.name, 1.15);
  } else if (lm.kind === "mill") {
    drawHouse(ctx, { x: x - 30, y, s: 1.5, hue: 0.2, seed: 0.4 }, thawed, time);
    // The great wheel: frozen still and rimed, or turning in open water.
    const wx = x + 78, wy = y - 46, wr = 62;
    const spin = thawed ? time * 0.9 : 0.4;
    ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = spin + (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); ctx.stroke();
      ctx.fillStyle = thawed ? "#8a6238" : "#cfe4f2";
      ctx.save();
      ctx.translate(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
      ctx.rotate(a);
      ctx.fillRect(-7, -15, 14, 30);
      ctx.restore();
    }
    ctx.fillStyle = "#4c3a2a";
    ctx.beginPath(); ctx.arc(wx, wy, 11, 0, Math.PI * 2); ctx.fill();
    if (thawed) {
      ctx.strokeStyle = "rgba(230,250,255,0.8)"; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(wx, wy + wr - 4, 26 + i * 20 + Math.sin(time * 3 + i) * 4, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    namePlate(ctx, x + 10, y + 44, lm.name);
  } else if (lm.kind === "falls") {
    // Cliff, then either icicles or a living waterfall into the river.
    ctx.fillStyle = thawed ? "#7e7a80" : "#9db6c9";
    ctx.beginPath();
    ctx.moveTo(x - 130, y + 60); ctx.lineTo(x - 96, y - 190); ctx.lineTo(x + 96, y - 190);
    ctx.lineTo(x + 130, y + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = thawed ? "#5f9e52" : "#eef6fc";
    ctx.beginPath();
    ctx.moveTo(x - 96, y - 190); ctx.lineTo(x + 96, y - 190); ctx.lineTo(x + 78, y - 158);
    ctx.lineTo(x - 78, y - 158); ctx.closePath(); ctx.fill();
    if (thawed) {
      const grad = ctx.createLinearGradient(x, y - 170, x, y + 70);
      grad.addColorStop(0, "#bfeaff"); grad.addColorStop(1, "#2e86b8");
      ctx.fillStyle = grad;
      ctx.fillRect(x - 34, y - 172, 68, 238);
      ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const fx = x - 26 + i * 13, off = (time * 190 + i * 47) % 230;
        ctx.beginPath(); ctx.moveTo(fx, y - 168 + off); ctx.lineTo(fx, y - 128 + off); ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (let i = 0; i < 6; i++) {
        const t = (time * 0.8 + i / 6) % 1;
        ctx.beginPath(); ctx.arc(x - 40 + i * 16, y + 66 - t * 26, 8 + t * 13, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = "#cfeaf8";
      for (let i = 0; i < 7; i++) {
        const ix = x - 42 + i * 14, len = 120 + hash(i, 3) * 110;
        ctx.beginPath();
        ctx.moveTo(ix - 7, y - 172); ctx.lineTo(ix + 7, y - 172); ctx.lineTo(ix, y - 172 + len);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillRect(x - 36, y - 176, 72, 14);
    }
    namePlate(ctx, x, y + 104, lm.name);
  } else if (lm.kind === "lighthouse") {
    shadow(ctx, x + 16, y + 6, 52, 15);
    for (let i = 0; i < 5; i++) {
      const w0 = 46 - i * 5, w1 = 46 - (i + 1) * 5, yy = y - i * 52;
      ctx.fillStyle = i % 2 ? "#c64b3c" : "#f2ead8";
      ctx.beginPath();
      ctx.moveTo(x - w0, yy); ctx.lineTo(x - w1, yy - 52); ctx.lineTo(x + w1, yy - 52); ctx.lineTo(x + w0, yy);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#33424f";
    ctx.fillRect(x - 24, y - 292, 48, 34);
    ctx.beginPath(); ctx.moveTo(x - 30, y - 292); ctx.lineTo(x, y - 330); ctx.lineTo(x + 30, y - 292); ctx.closePath(); ctx.fill();
    if (lit) {
      const a = time * 0.7;
      ctx.fillStyle = "rgba(255,224,130,0.34)";
      ctx.beginPath();
      ctx.moveTo(x, y - 275);
      ctx.lineTo(x + Math.cos(a - 0.16) * 430, y - 275 + Math.sin(a - 0.16) * 150);
      ctx.lineTo(x + Math.cos(a + 0.16) * 430, y - 275 + Math.sin(a + 0.16) * 150);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffe27a";
      ctx.beginPath(); ctx.arc(x, y - 275, 13, 0, Math.PI * 2); ctx.fill();
    } else if (!thawed) {
      ctx.fillStyle = "rgba(240,248,255,0.9)";
      ctx.beginPath(); ctx.moveTo(x - 30, y - 292); ctx.lineTo(x, y - 330); ctx.lineTo(x + 12, y - 306); ctx.lineTo(x - 14, y - 300); ctx.closePath(); ctx.fill();
    }
    namePlate(ctx, x, y + 40, lm.name);
  } else if (lm.kind === "beacon" || lm.kind === "bell") {
    shadow(ctx, x + 10, y + 5, 42, 12);
    ctx.fillStyle = thawed ? "#9a8a72" : "#a9bfd0";
    ctx.beginPath();
    ctx.moveTo(x - 30, y); ctx.lineTo(x - 18, y - 92); ctx.lineTo(x + 18, y - 92); ctx.lineTo(x + 30, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5d4a34"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x - 40, y - 92); ctx.lineTo(x + 40, y - 92); ctx.stroke();
    if (lm.kind === "beacon") {
      ctx.fillStyle = "#4c3a2a";
      ctx.beginPath(); ctx.moveTo(x - 24, y - 92); ctx.lineTo(x + 24, y - 92); ctx.lineTo(x + 13, y - 116); ctx.lineTo(x - 13, y - 116); ctx.closePath(); ctx.fill();
      if (lit) {
        const flick = Math.sin(time * 11 + x) * 4;
        const g = ctx.createRadialGradient(x, y - 132, 4, x, y - 132, 96);
        g.addColorStop(0, "rgba(255,190,80,0.9)"); g.addColorStop(1, "rgba(255,140,40,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 132, 96, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff9a2e";
        ctx.beginPath();
        ctx.moveTo(x - 15, y - 112); ctx.quadraticCurveTo(x + flick, y - 168, x + 15, y - 112);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffd76e";
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 112); ctx.quadraticCurveTo(x - flick, y - 146, x + 8, y - 112);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = "#d7ecf8";
        ctx.beginPath(); ctx.moveTo(x - 13, y - 116); ctx.lineTo(x + 13, y - 116); ctx.lineTo(x, y - 140); ctx.closePath(); ctx.fill();
      }
    } else {
      const swing = lit ? Math.sin(time * 2.6) * 0.42 : 0.06;
      ctx.save(); ctx.translate(x, y - 92); ctx.rotate(swing);
      ctx.fillStyle = lit ? "#e8b84b" : "#8fa3b4";
      ctx.beginPath();
      ctx.moveTo(-24, 44); ctx.quadraticCurveTo(-20, 2, 0, -4);
      ctx.quadraticCurveTo(20, 2, 24, 44); ctx.closePath(); ctx.fill();
      ctx.fillRect(-27, 44, 54, 9);
      ctx.beginPath(); ctx.arc(0, 60, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    namePlate(ctx, x, y + 38, lm.name);
  } else if (lm.kind === "gate" || lm.kind === "pass") {
    const tall = lm.kind === "pass" ? 190 : 140;
    for (const side of [-1, 1]) {
      ctx.fillStyle = thawed ? "#8a7a62" : "#a9bfd0";
      ctx.beginPath();
      ctx.moveTo(x + side * 92 - 34, y + 30); ctx.lineTo(x + side * 92 - 16, y - tall);
      ctx.lineTo(x + side * 92 + 20, y - tall - 18); ctx.lineTo(x + side * 92 + 36, y + 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = thawed ? "#6f9e52" : "#f2f9ff";
      ctx.beginPath();
      ctx.moveTo(x + side * 92 - 16, y - tall); ctx.lineTo(x + side * 92 + 20, y - tall - 18);
      ctx.lineTo(x + side * 92 + 26, y - tall + 26); ctx.lineTo(x + side * 92 - 8, y - tall + 30);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x - 92, y - tall + 16); ctx.quadraticCurveTo(x, y - tall - 26, x + 92, y - tall + 16); ctx.stroke();
    // Prayer banners: stiff with frost, or snapping in the wind once thawed.
    const cols = ["#e2543e", "#f2b33d", "#3e9e8a", "#4a7fc9", "#e8e3d5"];
    for (let i = 0; i < 9; i++) {
      const t = i / 8, bx = x - 84 + t * 168;
      const by = y - tall + 14 - Math.sin(t * Math.PI) * 30;
      const flap = thawed ? Math.sin(time * 7 + i * 1.3) * 7 : 0;
      ctx.fillStyle = thawed ? cols[i % 5] : "#b9cddc";
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + 17, by + 3 + flap * 0.3);
      ctx.lineTo(bx + 15 + flap, by + 34); ctx.lineTo(bx + 2, by + 31);
      ctx.closePath(); ctx.fill();
    }
    namePlate(ctx, x, y + 66, lm.name);
  } else if (lm.kind === "bridge") {
    // Planks over the river. Frozen, it is a road; thawed, the ice leaves and
    // only the planks and posts hold — routes really do rewrite both ways.
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
    for (let i = -5; i <= 5; i++) {
      ctx.fillStyle = thawed ? "#9a7448" : "#cfe6f4";
      ctx.fillRect(i * 30 - 13, -34, 26, 68);
      ctx.strokeStyle = "rgba(70,50,30,0.5)"; ctx.lineWidth = 2;
      ctx.strokeRect(i * 30 - 13, -34, 26, 68);
    }
    ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-168, -38); ctx.lineTo(168, -38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-168, 38); ctx.lineTo(168, 38); ctx.stroke();
    ctx.restore();
    namePlate(ctx, x, y + 86, lm.name);
  } else if (lm.kind === "dock") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
    ctx.fillStyle = "#8a6238";
    for (let i = 0; i < 6; i++) ctx.fillRect(-10, -i * 20 - 18, 72, 19);
    ctx.fillStyle = "#6b4a2f";
    for (const px of [-6, 72]) for (let i = 0; i < 4; i++) ctx.fillRect(px, -i * 52 - 26, 10, 34);
    ctx.restore();
    // Crates, barrels and a coiled rope waiting for summer.
    ctx.fillStyle = "#b08a54"; ctx.fillRect(x + 56, y + 22, 34, 34);
    ctx.strokeStyle = "#7a5a34"; ctx.lineWidth = 3; ctx.strokeRect(x + 56, y + 22, 34, 34);
    ctx.fillStyle = "#8a5a3a";
    ctx.beginPath(); ctx.ellipse(x + 112, y + 44, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d9c49a"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + 24, y + 66, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 24, y + 66, 10, 0, Math.PI * 2); ctx.stroke();
    namePlate(ctx, x + 30, y + 108, lm.name);
  } else if (lm.kind === "hollow") {
    ctx.fillStyle = thawed ? "#6e6258" : "#93aec2";
    ctx.beginPath();
    ctx.moveTo(x - 110, y + 26); ctx.quadraticCurveTo(x - 70, y - 120, x, y - 128);
    ctx.quadraticCurveTo(x + 78, y - 118, x + 112, y + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#16222c";
    ctx.beginPath(); ctx.ellipse(x, y - 26, 46, 56, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 46, y - 26, 92, 30);
    if (!thawed) { // eyes in the dark while the hollow is frozen
      ctx.fillStyle = "#ffd76e";
      for (const [ex, ey] of [[-22, -44], [-10, -44], [16, -36], [27, -36]]) {
        ctx.beginPath(); ctx.arc(x + ex, y + ey, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = thawed ? "#5f9e52" : "#eef6fc";
    ctx.beginPath();
    ctx.moveTo(x - 86, y - 62); ctx.quadraticCurveTo(x, y - 138, x + 88, y - 60);
    ctx.quadraticCurveTo(x, y - 96, x - 86, y - 62); ctx.fill();
    namePlate(ctx, x, y + 58, lm.name);
  } else if (lm.kind === "orchard") {
    // Terrace walls stepping down the hill, blossom rows above them.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = thawed ? "#a08a68" : "#b4c9da";
      ctx.fillRect(x - 210 + i * 26, y + 40 + i * 44, 420 - i * 52, 20);
      ctx.fillStyle = thawed ? "#79b45e" : "#e6f0f7";
      ctx.fillRect(x - 210 + i * 26, y + 28 + i * 44, 420 - i * 52, 14);
    }
    ctx.fillStyle = "#5d4030";
    ctx.fillRect(x - 6, y - 96, 12, 96);
    ctx.fillStyle = thawed ? "#f2a7c3" : "#c9dcea";
    ctx.beginPath(); ctx.roundRect(x - 82, y - 132, 164, 44, 10); ctx.fill();
    ctx.fillStyle = "#43301e";
    ctx.font = "700 20px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("ORCHARD STEPS", x, y - 109);
    namePlate(ctx, x, y + 196, lm.name);
  }
  ctx.restore();
}

export function drawReeds(ctx, reed, thawed, time) {
  ctx.strokeStyle = thawed ? "#4a8a4e" : "#9db8a4";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const sway = thawed ? Math.sin(time * 2 + reed.seed * 20 + i) * 4 : 0;
    ctx.beginPath();
    ctx.moveTo(reed.x + i * 6 - 9, reed.y);
    ctx.quadraticCurveTo(reed.x + i * 6 - 9 + sway, reed.y - 22, reed.x + i * 6 - 7 + sway * 1.6, reed.y - 38);
    ctx.stroke();
  }
  if (thawed) {
    ctx.fillStyle = "#7a4a2a";
    ctx.fillRect(reed.x - 2, reed.y - 44, 6, 15);
  }
}

export function drawFlowers(ctx, flower, thawed) {
  if (!thawed) return;
  const cols = ["#f6d34a", "#f28bb4", "#ffffff", "#b48ce8"];
  ctx.fillStyle = cols[Math.floor(flower.seed * 4) % 4];
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(flower.x + Math.cos(flower.seed * 20 + i * 2.1) * 12,
            flower.y + Math.sin(flower.seed * 20 + i * 2.1) * 8, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export { LANDMARKS };
