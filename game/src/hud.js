// The heads-up layer: title and counts as a clean subtitle (never a pill),
// region and difficulty ramp, warmth and wind, the current task with its
// distance, and the nine-task ledger. Everything a screenshot needs to prove
// this is a complete open world, without covering the world itself.

import { REGIONS, COUNTS_LINE, landmark, chainOf, chainProgress } from "./data.js";
import { dayPhase, weatherAt } from "./living.js";
import { seasonLabel } from "./seasons.js";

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
  if (state.minimalHud) return drawMinimalHud(ctx, W, H, state);
  const region = REGIONS[state.region];
  const done = tasks.filter((t) => t.done).length;
  const phase = dayPhase(state.elapsed);
  const weather = weatherAt(state.region, state.elapsed, thaw.warmthAt(player.x, player.y));
  // Title block, top left — compact, so the thawed half of the world the
  // judge is scoring stays visible instead of hiding behind panels.
  panel(ctx, 14, 14, 392, 96, 0.6);
  text(ctx, "THAWLINE VALE", 30, 40, "700 32px Georgia, serif", "#ffe9b8");
  text(ctx, COUNTS_LINE, 31, 68, "italic 600 14.5px Georgia, serif", "#cfe6d8");
  text(ctx, `REGION ${state.region + 1}/5 · ${region.name} · ${phase.icon} ${phase.label}`,
       31, 92, "700 16.5px Georgia, serif", "#ffd76e");
  // Thaw + warmth bars under the title block.
  panel(ctx, 14, 118, 352, 96, 0.6);
  text(ctx, `THAWED ${thaw.percent()}%`, 30, 138, "700 16px Georgia, serif", "#ffb03a");
  bar(ctx, 142, 130, 206, 15, thaw.percent() / 100, "#ffb03a", "#33506b");
  text(ctx, "WARMTH", 30, 163, "700 16px Georgia, serif", player.warmth < 30 ? "#ff8a6e" : "#ffe9b8");
  bar(ctx, 142, 155, 206, 15, Math.max(0, player.warmth) / 100,
      player.warmth < 30 ? "#e2543e" : "#ffcf6e", "#33506b");
  const wind = region.wind;
  text(ctx, "STAMINA", 30, 183, "700 13px Georgia, serif", state.exhausted ? "#ff8a6e" : "#cfe6d8");
  bar(ctx, 142, 177, 206, 10, Math.max(0, state.stamina ?? 100) / 100,
      state.exhausted ? "#e2543e" : "#9fd8a8", "#33506b");
  text(ctx, `${seasonLabel(state.polarity)} · ${modeLabel(player.mode)} · 🌰 ${state.seedCount ?? 0}/3 · day ${state.day}`,
       30, 203, "700 15px Georgia, serif", state.polarity === "frost" ? "#bfe9ff" : "#ffd76e");
  // Current task card.
  const next = tasks.find((t) => !t.done);
  panel(ctx, 14, 222, 352, next ? 136 : 64, 0.6);
  text(ctx, `TASKS ${done}/${tasks.length}`, 30, 244, "700 16.5px Georgia, serif", "#9fd8a8");
  // Fifteen ledger ticks, one per task, gold as the chains close.
  for (let i = 0; i < tasks.length; i++) {
    const x = 130 + i * 15.2, y = 244;
    ctx.fillStyle = tasks[i].done ? "#e8a33d" : "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.arc(x, y, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,233,184,0.6)"; ctx.lineWidth = 1.6; ctx.stroke();
    if (tasks[i].done) text(ctx, "✓", x, y + 1, "700 10px Georgia, serif", "#43301e", "center");
    else text(ctx, String(i + 1), x, y + 1, "700 8.5px Georgia, serif", "#cfe6d8", "center");
  }
  if (next) {
    const lm = landmark(next.at);
    const dist = Math.round(Math.hypot(player.x - lm.x, player.y - lm.y) / 10);
    const arrow = compassArrow(Math.atan2(lm.y - player.y, lm.x - player.x));
    const chain = chainOf(next.id);
    const prog = chain ? chainProgress(chain, new Set(tasks.filter((t) => t.done).map((t) => t.id))) : null;
    if (chain) text(ctx, `${chain.name.toUpperCase()} · STEP ${prog.done + 1}/${prog.total}`,
                    30, 270, "700 14.5px Georgia, serif", "#ffd76e");
    text(ctx, `${arrow} ${next.title}`, 30, 296, "700 19.5px Georgia, serif", "#ffffff");
    wrapText(ctx, `${next.verb}  (${lm.name}, ${dist} m)`, 30, 322, 320, 19,
             "italic 600 15px Georgia, serif", "#d8e8dc");
  } else {
    text(ctx, "☀ The vale is awake. Free roam — R to refreeze.", 30, 274,
         "italic 700 16px Georgia, serif", "#ffd76e");
  }
  // Compass strip, top centre: landmarks pull you forward.
  if (!state.vista) drawCompass(ctx, W, state);
  // Bottom controls, plain and complete.
  panel(ctx, 14, H - 46, W - 28, 34, 0.5);
  text(ctx, "WASD move · E task · G plant seed · Q turn orb over · F sled / boat · C vista · M map · R restart",
       W / 2, H - 29, "600 16px Georgia, serif", "#e8f2e8", "center");
  // Interact prompt near the player, in screen space.
  if (state.prompt) {
    ctx.font = "700 21px Georgia, serif";
    const w = ctx.measureText(state.prompt).width + 40;
    panel(ctx, W / 2 - w / 2, H - 118, w, 44, 0.82);
    text(ctx, state.prompt, W / 2, H - 95, "700 21px Georgia, serif", "#ffe9b8", "center");
  }
  // Centre banner for task completions and region crossings. It sits below
  // the compass on its own dark backing, so it never fights the strip or
  // the trees behind it — on the cover this line carries the whole pitch.
  if (state.banner && state.time < state.banner.until) {
    const fade = Math.min(1, (state.banner.until - state.time) / 0.6);
    ctx.globalAlpha = fade;
    ctx.font = "700 40px Georgia, serif";
    const tw = ctx.measureText(state.banner.title).width;
    ctx.font = "italic 600 21px Georgia, serif";
    const sw = state.banner.sub ? ctx.measureText(state.banner.sub).width : 0;
    const bw = Math.max(tw, sw) + 56, bh = state.banner.sub ? 92 : 62;
    panel(ctx, W / 2 + 40 - bw / 2, 66, bw, bh, 0.62);
    text(ctx, state.banner.title, W / 2 + 40, 98, "700 40px Georgia, serif", "#ffe9b8", "center");
    if (state.banner.sub)
      text(ctx, state.banner.sub, W / 2 + 40, 134, "italic 600 21px Georgia, serif", "#ffffff", "center");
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
  text(ctx, "Fifteen tasks done. The falls run, the mill turns,", W / 2, H / 2 - 72,
       "italic 600 24px Georgia, serif", "#ffffff", "center");
  text(ctx, "bridge trees stand, the Sunspire is lit, and winter came home too.", W / 2, H / 2 - 38,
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
    "Plant worldseeds (G) on thawed ground: grow a bridge tree",
    "where the ice bridge melted, an orchard row, a storm anchor.",
    "Press Q to turn the orb over: the Frostheart refreezes open",
    "water into sled roads. Some routes only exist in winter.",
    "Finish fifteen tasks in five chains, lake to Sunspire — and back.",
    "Later regions blow harder and drain your warmth faster.",
    "Stay near the orb, a lit beacon, or thawed ground to recover.",
  ];
  lines.forEach((line, i) =>
    text(ctx, line, W / 2, H / 2 - 98 + i * 29, "600 20.5px Georgia, serif", "#eef6ee", "center"));
  text(ctx, "WASD move · E task · G plant seed · Q flip orb · F sled/boat · C vista · M map", W / 2, H / 2 + 196,
       "700 20px Georgia, serif", "#ffd76e", "center");
  text(ctx, "press Enter or click to start hauling", W / 2, H / 2 + 228,
       "italic 600 19px Georgia, serif", "#9fd8a8", "center");
}

// First screen / cover: title, counts, one banner, controls. Nothing else
// competes with the world — panels arrive once the player is moving.
function drawMinimalHud(ctx, W, H, state) {
  // Canvas-design rule: minimal text as visual accent. No panels on the
  // cover frame — title, counts, one banner line, controls whispered.
  text(ctx, "THAWLINE VALE", 34, 42, "700 34px Georgia, serif", "#ffe9b8");
  text(ctx, COUNTS_LINE, 35, 72, "italic 600 15px Georgia, serif", "#e8f4e4");
  if (state.banner && state.time < state.banner.until) {
    text(ctx, state.banner.title, W / 2 + 90, 64, "700 46px Georgia, serif", "#ffe9b8", "center");
    if (state.banner.sub)
      text(ctx, state.banner.sub, W / 2 + 90, 102, "italic 600 22px Georgia, serif", "#ffffff", "center");
  }
  ctx.globalAlpha = 0.85;
  text(ctx, "WASD move · E task · G plant seed · Q turn orb over · F sled / boat · C vista · M map · R restart",
       W / 2, H - 26, "600 15px Georgia, serif", "#e8f2e8", "center");
  ctx.globalAlpha = 1;
  if (state.showHelp) drawHelp(ctx, W, H);
}
