// Two maps, one truth: the corner minimap that never leaves, and the full
// parchment map on M. Both paint thawed ground green and frozen ground pale
// from the same grid, so the map always matches the world you are standing in.

import { WORLD, REGIONS, LANDMARKS, ROUTE, LAKE, RIVER, COUNTS_LINE } from "./data.js";
import { SEED_SITES, stageOf, stormFor } from "./seeds.js";

const FROZEN = "#dcebf4", THAWED = "#7ab45e", WATER_F = "#a8d8ee", WATER_T = "#2e86b8";

function paintVale(ctx, thaw, ox, oy, scale, detail) {
  // Ground truth first: one cell per patch of vale, green where thawed,
  // pale where frozen, so the diagonal front shows on the map as it does
  // in the world.
  const step = detail ? 100 : 140;
  for (let gy = 0; gy < WORLD.h; gy += step)
    for (let gx = 0; gx < WORLD.w; gx += step) {
      const warm = thaw.warmthAt(gx + step / 2, gy + step / 2);
      ctx.fillStyle = warm > 0.66 ? THAWED : warm > 0.34 ? "#b9cf9e" : warm > 0.08 ? "#cfe0d8" : FROZEN;
      ctx.fillRect(ox + gx * scale - 0.5, oy + gy * scale - 0.5, step * scale + 1, step * scale + 1);
    }
  // Lake and river.
  let lakeWarm = 0;
  for (let a = 0; a < 12; a++)
    lakeWarm += thaw.isThawed(LAKE.x + Math.cos(a) * LAKE.rx * 0.5, LAKE.y + Math.sin(a) * LAKE.ry * 0.5) ? 1 : 0;
  ctx.fillStyle = lakeWarm > 6 ? WATER_T : WATER_F;
  ctx.beginPath();
  ctx.ellipse(ox + LAKE.x * scale, oy + LAKE.y * scale, LAKE.rx * scale, LAKE.ry * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lakeWarm > 6 ? WATER_T : WATER_F;
  ctx.lineWidth = Math.max(2, 90 * scale); ctx.lineCap = "round";
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * scale, oy + y * scale) : ctx.moveTo(ox + x * scale, oy + y * scale)));
  ctx.stroke();
  // The thaw front itself, sampled down the vale.
  ctx.strokeStyle = "rgba(255,170,60,0.9)";
  ctx.lineWidth = Math.max(2, 7 * scale);
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  let started = false;
  for (let y = 60; y < WORLD.h; y += 90) {
    let front = null;
    for (let x = 40; x < WORLD.w; x += 40)
      if (thaw.isThawed(x, y)) front = x;
    if (front !== null) {
      const px = ox + front * scale, py = oy + y * scale;
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Route ribbon with its golden centre line.
  ctx.strokeStyle = "rgba(120,92,58,0.85)";
  ctx.lineWidth = Math.max(2.5, 30 * scale); ctx.lineJoin = "round";
  ctx.beginPath();
  ROUTE.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * scale, oy + y * scale) : ctx.moveTo(ox + x * scale, oy + y * scale)));
  ctx.stroke();
  ctx.strokeStyle = "#ffd76e";
  ctx.lineWidth = Math.max(1.4, 6 * scale);
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ROUTE.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * scale, oy + y * scale) : ctx.moveTo(ox + x * scale, oy + y * scale)));
  ctx.stroke();
  ctx.setLineDash([]);
  if (!detail) return;
  // Region names across the top, landmark pins with names.
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "700 21px Georgia, serif";
  for (const region of REGIONS) {
    const cx = ox + ((region.x0 + region.x1) / 2) * scale;
    ctx.fillStyle = "rgba(24,48,58,0.88)";
    ctx.fillText(region.name.toUpperCase(), cx, oy + 30);
    ctx.strokeStyle = "rgba(24,48,58,0.35)"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + region.x1 * scale, oy + 8);
    ctx.lineTo(ox + region.x1 * scale, oy + WORLD.h * scale - 8);
    ctx.stroke();
  }
}

function pin(ctx, x, y, colour, glyph, r = 13) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff8e8"; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = "#fff8e8";
  ctx.font = `700 ${r + 3}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(glyph, x, y + 1);
}

const GLYPH = {
  dock: "⚓", lighthouse: "✦", beacon: "♨", gate: "∩", hollow: "☾", falls: "≋",
  mill: "✿", bridge: "=", orchard: "❀", bell: "♪", pass: "⋀", tower: "☀",
};

export function drawMapScreen(ctx, W, H, state) {
  ctx.fillStyle = "rgba(10,24,34,0.82)";
  ctx.fillRect(0, 0, W, H);
  const mw = W - 120, mh = mw * (WORLD.h / WORLD.w);
  const ox = 60, oy = (H - mh) / 2 + 26;
  const scale = mw / WORLD.w;
  // Parchment.
  ctx.fillStyle = "#efe3c2";
  ctx.beginPath(); ctx.roundRect(ox - 18, oy - 58, mw + 36, mh + 118, 16); ctx.fill();
  ctx.strokeStyle = "#a98a58"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(ox - 18, oy - 58, mw + 36, mh + 118, 16); ctx.stroke();
  ctx.fillStyle = "#43301e";
  ctx.font = "700 38px Georgia, serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("THAWLINE VALE", ox, oy - 30);
  ctx.font = "italic 22px Georgia, serif";
  ctx.fillStyle = "#6e5136";
  ctx.fillText(COUNTS_LINE, ox + 330, oy - 28);
  ctx.textAlign = "right";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillStyle = "#b85a1e";
  ctx.fillText(`thawed ${state.thaw.percent()}%`, ox + mw, oy - 30);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(ox, oy, mw, mh, 10); ctx.clip();
  paintVale(ctx, state.thaw, ox, oy, scale, true);
  ctx.restore();
  ctx.strokeStyle = "#8a6f42"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(ox, oy, mw, mh, 10); ctx.stroke();
  // Landmarks: gold once their task is done, slate while still frozen work.
  const doneAt = new Set(state.tasks.filter((t) => t.done).map((t) => t.at));
  for (const lm of LANDMARKS) {
    const x = ox + lm.x * scale, y = oy + lm.y * scale;
    pin(ctx, x, y, doneAt.has(lm.id) ? "#e8a33d" : "#40657e", GLYPH[lm.kind] || "•", 14);
    ctx.font = "700 17px Georgia, serif";
    const label = lm.name;
    const w = ctx.measureText(label).width + 14;
    const lx = Math.max(ox + w / 2, Math.min(ox + mw - w / 2, x));
    ctx.fillStyle = "rgba(250,244,224,0.92)";
    ctx.beginPath(); ctx.roundRect(lx - w / 2, y + 17, w, 24, 7); ctx.fill();
    ctx.fillStyle = "#33424f"; ctx.textAlign = "center";
    ctx.fillText(label, lx, y + 30);
  }
  // The storm wall over Sunspire, as dark as it currently is.
  const storm = stormFor(state.thaw, state.planted || {});
  if (storm > 0.12) {
    const sx = ox + REGIONS[4].x0 * scale;
    const grad = ctx.createLinearGradient(sx, 0, ox + mw, 0);
    grad.addColorStop(0, "rgba(34,48,76,0)");
    grad.addColorStop(1, `rgba(30,44,72,${0.5 * storm})`);
    ctx.fillStyle = grad;
    ctx.fillRect(sx, oy, ox + mw - sx, mh);
    ctx.fillStyle = "rgba(240,248,255,0.92)";
    ctx.font = "700 20px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("⚡ THE STORM", ox + ((REGIONS[4].x0 + WORLD.w) / 2) * scale, oy + mh - 26);
  }
  // Worldseed sites: a tree once grown, a glowing seed while waiting.
  for (const site of SEED_SITES) {
    const x = ox + site.x * scale, y = oy + site.y * scale;
    const stage = stageOf((state.planted || {})[site.id]);
    pin(ctx, x, y, stage === "great" ? "#3c8a4e" : stage === "unplanted" ? "#e8a33d" : "#7ab45e",
        stage === "great" ? "♣" : "🌰", 12);
  }
  // Next task marker, pulsing.
  const next = state.tasks.find((t) => !t.done);
  if (next) {
    const lm = LANDMARKS.find((l) => l.id === next.at);
    const x = ox + lm.x * scale, y = oy + lm.y * scale;
    const r = 24 + Math.sin(state.time * 4) * 5;
    ctx.strokeStyle = "#e2543e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#e2543e";
    ctx.font = "700 26px Georgia, serif";
    ctx.fillText("!", x, y - r - 14);
  }
  // You are here: rust arrow with the orb beside it.
  const px = ox + state.player.x * scale, py = oy + state.player.y * scale;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.angle);
  ctx.fillStyle = "#d8542e";
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-11, -10); ctx.lineTo(-5, 0); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#fff8e8"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = state.polarity === "frost" ? "#7cc7ee" : "#ffc93e";
  ctx.beginPath(); ctx.arc(ox + state.orb.x * scale, oy + state.orb.y * scale, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = state.polarity === "frost" ? "#1f7fc4" : "#e08a1e"; ctx.lineWidth = 2.4; ctx.stroke();
  // Legend along the bottom of the parchment.
  ctx.textAlign = "left";
  ctx.font = "600 19px Georgia, serif";
  ctx.fillStyle = "#43301e";
  const ly = oy + mh + 34;
  const items = [
    ["#7ab45e", "thawed"], ["#dcebf4", "frozen"], ["#ffd76e", "old road"],
    ["#3c8a4e", "🌳 grown"], ["#e8a33d", "🌰 site"], ["#e2543e", "next task"],
  ];
  let lx = ox;
  for (const [colour, text] of items) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(lx, ly - 10, 26, 18, 5); ctx.fill();
    ctx.strokeStyle = "rgba(67,48,30,0.5)"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#43301e";
    ctx.fillText(text, lx + 34, ly);
    lx += 34 + ctx.measureText(text).width + 30;
  }
  ctx.textAlign = "right";
  ctx.fillStyle = "#6e5136";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("Q turns the orb over · M or Esc to close", ox + mw, ly);
}

export function drawMinimap(ctx, W, state) {
  const mw = 252, mh = mw * (WORLD.h / WORLD.w);
  const ox = W - mw - 18, oy = 18;
  const scale = mw / WORLD.w;
  ctx.fillStyle = "rgba(16,34,44,0.78)";
  ctx.beginPath(); ctx.roundRect(ox - 8, oy - 8, mw + 16, mh + 40, 12); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(ox, oy, mw, mh, 8); ctx.clip();
  paintVale(ctx, state.thaw, ox, oy, scale, false);
  ctx.restore();
  for (const lm of LANDMARKS) {
    const done = state.tasks.some((t) => t.done && t.at === lm.id);
    ctx.fillStyle = done ? "#e8a33d" : "#40657e";
    ctx.beginPath(); ctx.arc(ox + lm.x * scale, oy + lm.y * scale, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const site of SEED_SITES) {
    const stage = stageOf((state.planted || {})[site.id]);
    ctx.fillStyle = stage === "great" ? "#3c8a4e" : "#e8a33d";
    ctx.beginPath(); ctx.arc(ox + site.x * scale, oy + site.y * scale, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  const next = state.tasks.find((t) => !t.done);
  if (next) {
    const lm = LANDMARKS.find((l) => l.id === next.at);
    ctx.strokeStyle = "#e2543e"; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(ox + lm.x * scale, oy + lm.y * scale, 8 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffc93e";
  ctx.beginPath(); ctx.arc(ox + state.orb.x * scale, oy + state.orb.y * scale, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(ox + state.player.x * scale, oy + state.player.y * scale);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = "#d8542e";
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5.4); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#ffe9b8";
  ctx.font = "700 15px Georgia, serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(`VALE MAP · thawed ${state.thaw.percent()}% · M`, ox, oy + mh + 16);
}
