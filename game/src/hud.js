// The heads-up layer: title and counts as a clean subtitle (never a pill),
// region and difficulty ramp, warmth and wind, the current task with its
// distance, and the nine-task ledger. Everything a screenshot needs to prove
// this is a complete open world, without covering the world itself.

import { REGIONS, COUNTS_LINE, landmark } from "./data.js";

function panel(ctx, x, y, w, h, alpha = 0.66) {
  ctx.fillStyle = `rgba(13,30,40,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,233,184,0.35)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
}
function text(ctx, str, x, y, font, colour, align = "left") {
  ctx.font = font; ctx.fillStyle = colour;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(8,20,28,0.65)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

export function drawHud(ctx, W, H, state) {
  const { player, thaw, tasks } = state;
  const region = REGIONS[state.region];
  const done = tasks.filter((t) => t.done).length;
  // Title block, top left.
  panel(ctx, 16, 16, 430, 118);
  text(ctx, "THAWLINE VALE", 34, 46, "700 37px Georgia, serif", "#ffe9b8");
  text(ctx, COUNTS_LINE, 35, 80, "italic 600 19px Georgia, serif", "#cfe6d8");
  text(ctx, `REGION ${state.region + 1}/5 · ${region.name}`, 35, 108, "700 19px Georgia, serif", "#ffd76e");
  // Thaw + warmth bars under the title block.
  panel(ctx, 16, 144, 430, 86);
  text(ctx, `THAWED ${thaw.percent()}%`, 34, 166, "700 18px Georgia, serif", "#ffb03a");
  bar(ctx, 168, 157, 256, 17, thaw.percent() / 100, "#ffb03a", "#33506b");
  text(ctx, "WARMTH", 34, 196, "700 18px Georgia, serif", player.warmth < 30 ? "#ff8a6e" : "#ffe9b8");
  bar(ctx, 168, 187, 256, 17, Math.max(0, player.warmth) / 100,
      player.warmth < 30 ? "#e2543e" : "#ffcf6e", "#33506b");
  const wind = region.wind;
  text(ctx, `wind ${"≋".repeat(Math.max(1, Math.round(wind * 2)))} ${wind.toFixed(1)} · ${modeLabel(player.mode)} · day ${state.day}`,
       34, 219, "600 16.5px Georgia, serif", "#bcd6e4");
  // Current task card.
  const next = tasks.find((t) => !t.done);
  panel(ctx, 16, 240, 430, next ? 118 : 76);
  text(ctx, `TASKS ${done}/9`, 34, 264, "700 18px Georgia, serif", "#9fd8a8");
  // Nine ledger ticks.
  for (let i = 0; i < 9; i++) {
    const x = 150 + i * 31, y = 264;
    ctx.fillStyle = tasks[i].done ? "#e8a33d" : "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,233,184,0.6)"; ctx.lineWidth = 1.6; ctx.stroke();
    if (tasks[i].done) text(ctx, "✓", x, y + 1, "700 14px Georgia, serif", "#43301e", "center");
    else text(ctx, String(i + 1), x, y + 1, "700 12px Georgia, serif", "#cfe6d8", "center");
  }
  if (next) {
    const lm = landmark(next.at);
    const dist = Math.round(Math.hypot(player.x - lm.x, player.y - lm.y) / 10);
    const arrow = compassArrow(Math.atan2(lm.y - player.y, lm.x - player.x));
    text(ctx, `${arrow} ${next.title}`, 34, 298, "700 22px Georgia, serif", "#ffffff");
    wrapText(ctx, `${next.verb}  (${lm.name}, ${dist} m)`, 34, 326, 396, 20,
             "italic 600 16.5px Georgia, serif", "#d8e8dc");
  } else {
    text(ctx, "☀ The vale is awake. Free roam — R to refreeze.", 34, 298,
         "italic 700 18px Georgia, serif", "#ffd76e");
  }
  // Compass strip, top centre: landmarks pull you forward.
  if (!state.vista) drawCompass(ctx, W, state);
  // Bottom controls, plain and complete.
  panel(ctx, 16, H - 52, W - 32, 38, 0.55);
  text(ctx, "WASD / arrows move · mouse click sets a route marker · Shift hurry · E task · F sled / boat / foot · C first-person vista · M map · R refreeze",
       W / 2, H - 33, "600 17.5px Georgia, serif", "#e8f2e8", "center");
  // Interact prompt near the player, in screen space.
  if (state.prompt) {
    ctx.font = "700 21px Georgia, serif";
    const w = ctx.measureText(state.prompt).width + 40;
    panel(ctx, W / 2 - w / 2, H - 118, w, 44, 0.82);
    text(ctx, state.prompt, W / 2, H - 95, "700 21px Georgia, serif", "#ffe9b8", "center");
  }
  // Centre banner for task completions and region crossings.
  if (state.banner && state.time < state.banner.until) {
    const fade = Math.min(1, (state.banner.until - state.time) / 0.6);
    ctx.globalAlpha = fade;
    text(ctx, state.banner.title, W / 2 + 30, 92, "700 38px Georgia, serif", "#ffe9b8", "center");
    if (state.banner.sub)
      text(ctx, state.banner.sub, W / 2 + 30, 128, "italic 600 22px Georgia, serif", "#ffffff", "center");
    ctx.globalAlpha = 1;
  }
  if (state.vista) {
    panel(ctx, 462, 16, 500, 50, 0.72);
    text(ctx, `FIRST-PERSON VISTA · ${region.name} · C to return`, 712, 42,
         "700 20px Georgia, serif", "#ffe9b8", "center");
  }
  if (state.won && !state.wonDismissed) drawVictory(ctx, W, H, state);
  if (state.showHelp) drawHelp(ctx, W, H);
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (frac > 0.01) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
}

export function modeLabel(mode) {
  return mode === "boat" ? "⛵ BOAT" : mode === "sled" ? "🛷 SLED" : "🥾 ON FOOT";
}

function compassArrow(angle) {
  const dirs = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];
  const i = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return dirs[i];
}

function drawCompass(ctx, W, state) {
  const cx = W / 2, y = 34, w = 360;
  panel(ctx, cx - w / 2, 16, w, 40, 0.55);
  const heading = state.player.angle;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 6, 20, w - 12, 32, 8); ctx.clip();
  const marks = [[-Math.PI / 2, "N"], [0, "E ☀"], [Math.PI / 2, "S"], [Math.PI, "W"]];
  for (const [a, label] of marks) {
    let rel = a - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    text(ctx, label, cx + rel * 150, y + 3, "700 18px Georgia, serif",
         label.startsWith("E") ? "#ffd76e" : "#cfe6d8", "center");
  }
  const next = state.tasks.find((t) => !t.done);
  if (next) {
    const lm = landmark(next.at);
    let rel = Math.atan2(lm.y - state.player.y, lm.x - state.player.x) - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const x = cx + Math.max(-1.12, Math.min(1.12, rel)) * 150;
    text(ctx, "◆", x, y + 3, "700 19px Georgia, serif", "#ff8a6e", "center");
  }
  ctx.restore();
  ctx.fillStyle = "#ffe9b8";
  ctx.beginPath();
  ctx.moveTo(cx - 7, 14); ctx.lineTo(cx + 7, 14); ctx.lineTo(cx, 24);
  ctx.closePath(); ctx.fill();
}

function wrapText(ctx, str, x, y, maxW, lineH, font, colour) {
  ctx.font = font;
  const words = str.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, font, colour);
      line = ""; yy += lineH;
      if (yy > y + lineH) break;
    }
    line += word + " ";
  }
  if (line.trim() && yy <= y + lineH) text(ctx, line.trim(), x, yy, font, colour);
}

function drawVictory(ctx, W, H, state) {
  ctx.fillStyle = "rgba(10,24,34,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 380, H / 2 - 190, 760, 380, 0.92);
  text(ctx, "☀ THE VALE IS AWAKE ☀", W / 2, H / 2 - 128, "700 46px Georgia, serif", "#ffd76e", "center");
  text(ctx, "Nine tasks done. The falls run, the mill turns,", W / 2, H / 2 - 72,
       "italic 600 24px Georgia, serif", "#ffffff", "center");
  text(ctx, "the orchard is in blossom and the Sunspire is lit.", W / 2, H / 2 - 38,
       "italic 600 24px Georgia, serif", "#ffffff", "center");
  text(ctx, `thawed ${state.thaw.percent()}% of the vale · ${state.day} day${state.day > 1 ? "s" : ""} of hauling`,
       W / 2, H / 2 + 14, "700 23px Georgia, serif", "#9fd8a8", "center");
  text(ctx, COUNTS_LINE, W / 2, H / 2 + 56, "italic 600 20px Georgia, serif", "#cfe6d8", "center");
  text(ctx, "Enter to keep wandering · R to refreeze and haul again", W / 2, H / 2 + 118,
       "600 20px Georgia, serif", "#ffe9b8", "center");
}

function drawHelp(ctx, W, H) {
  panel(ctx, W / 2 - 400, H / 2 - 236, 800, 472, 0.94);
  text(ctx, "THAWLINE VALE", W / 2, H / 2 - 188, "700 48px Georgia, serif", "#ffe9b8", "center");
  text(ctx, COUNTS_LINE, W / 2, H / 2 - 144, "italic 600 21px Georgia, serif", "#cfe6d8", "center");
  const lines = [
    "The vale froze mid-summer. You haul the Thawheart, a caged",
    "little sun, and wherever its warmth passes the world changes",
    "for good: ice becomes water you can sail, the snow road turns",
    "green, the falls run, the mill wakes, the orchard blooms —",
    "and the ice bridge behind you melts into open water.",
    "",
    "Cross on foot, by sled over ice, or by boat over thawed water.",
    "Finish the nine tasks from Frostmere Lake to the Sunspire.",
    "Later regions blow harder and drain your warmth faster.",
    "Stay near the orb, a lit beacon, or thawed ground to recover.",
  ];
  lines.forEach((line, i) =>
    text(ctx, line, W / 2, H / 2 - 98 + i * 29, "600 20.5px Georgia, serif", "#eef6ee", "center"));
  text(ctx, "WASD move · E task · F sled/boat · C vista · M map", W / 2, H / 2 + 196,
       "700 20px Georgia, serif", "#ffd76e", "center");
  text(ctx, "press Enter or click to start hauling", W / 2, H / 2 + 228,
       "italic 600 19px Georgia, serif", "#9fd8a8", "center");
}
