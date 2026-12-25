// The second verb: plant a worldseed and grow the crossing you need.
// Hauling the Thawheart melts the vale; seeds rebuild it. Six named sites
// wait for a seed on thawed ground — a bridge tree where the ice bridge
// melted, an orchard row, a lake causeway, two shelter arches and a storm
// anchor — and each one grows sprout, sapling, great tree while the orb
// hurries it along. The Sunspire storm is the other half of this file: a
// wall of weather over the frozen east that calms as the thaw and the
// anchor trees take hold. Pure rules up top, painting below, no DOM.

export const SEED_SITES = [
  { id: "causeway", name: "Lake Causeway",   kind: "causeway", x: 565,  y: 1235 },
  { id: "pinefall", name: "Pinefall Shelter",kind: "shelter",  x: 1280, y: 905 },
  { id: "bridge",   name: "Bridge Tree",     kind: "bridge",   x: 2080, y: 1470 },
  { id: "orchard",  name: "Orchard Row",     kind: "orchard",  x: 2520, y: 1320 },
  { id: "pass",     name: "Pass Shelter",    kind: "shelter",  x: 3220, y: 1390 },
  { id: "anchor",   name: "Storm Anchor",    kind: "anchor",   x: 3200, y: 960 },
];
export const seedSite = (id) => SEED_SITES.find((s) => s.id === id);

export const GROW_SECONDS = 24; // sprout to great tree, orb permitting
export const MAX_SEEDS = 3;

export function stageOf(age) {
  if (age === undefined || age === null) return "unplanted";
  if (age < 6) return "sprout";
  if (age < GROW_SECONDS) return "sapling";
  return "great";
}
// Eased 0..1 growth for painting: fast first leaves, slow last canopy.
export function growthOf(age) {
  if (!age) return 0;
  const t = Math.min(1, age / GROW_SECONDS);
  return 1 - (1 - t) * (1 - t);
}
// The Thawheart is sunlight on a rope; a seed near it grows like it means it.
export function growthRate(orbDist) {
  return orbDist < 260 ? 2.6 : orbDist < 520 ? 1.5 : 1;
}
// Why a planting fails, or null when it takes. Seeds only root in thawed
// ground — you carry the weather there first, then you plant in it.
export function plantRefusal(site, planted, seedCount, thawed) {
  if (planted[site.id] !== undefined) return "already growing";
  if (seedCount <= 0) return "no worldseed in hand — refill at a lit landmark";
  if (!thawed) return "frozen ground — haul the Thawheart here and melt it first";
  return null;
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
// Grown crossings are real ground: the bridge deck and the causeway carry
// you fast over water that would otherwise stop a sled and soak your boots.
const DECKS = [
  { site: "bridge",   ax: 1890, ay: 1520, bx: 2270, by: 1420, width: 52, factor: 1.32 },
  { site: "causeway", ax: 430,  ay: 1330, bx: 705,  by: 1140, width: 44, factor: 1.26 },
];
export function deckFactorAt(x, y, planted) {
  for (const deck of DECKS)
    if (stageOf(planted[deck.site]) === "great" &&
        distToSeg(x, y, deck.ax, deck.ay, deck.bx, deck.by) < deck.width)
      return deck.factor;
  return 0;
}
// What a mature planting does for the ground around it: orchard fruit and
// shade repay warmth, shelter arches and the anchor cut the wind's teeth.
export function calmAt(x, y, planted) {
  let windCut = 0, regen = 0;
  for (const site of SEED_SITES) {
    if (stageOf(planted[site.id]) !== "great") continue;
    const d = Math.hypot(x - site.x, y - site.y);
    if (site.kind === "orchard" && d < 330) regen = Math.max(regen, 2.4);
    if (site.kind === "shelter" && d < 310) windCut = Math.max(windCut, 0.75);
    if (site.kind === "anchor" && d < 540) windCut = Math.max(windCut, 0.88);
  }
  return { windCut, regen };
}

// ---- the Sunspire storm ---------------------------------------------------
// Full wall while the east is frozen; every patch of thaw and every mature
// anchor tree in the high country takes some of the storm out of the sky.
export function stormIntensity(thawShare, matureAnchors) {
  return Math.max(0.05, Math.min(1, 1 - thawShare * 0.55 - matureAnchors * 0.3));
}
export function sunspireThawShare(thaw) {
  let thawed = 0, total = 0;
  for (let x = 3120; x <= 3740; x += 124)
    for (let y = 220; y <= 2220; y += 200) {
      total++;
      if (thaw.isThawed(x, y)) thawed++;
    }
  return total ? thawed / total : 0;
}
export function stormFor(thaw, planted) {
  const anchors = ["pass", "anchor"]
    .filter((id) => stageOf(planted[id]) === "great").length;
  return stormIntensity(sunspireThawShare(thaw), anchors);
}
// Gusts come in pulses you can lean against, not a constant shove.
export function gustPulse(time, intensity) {
  const swell = Math.max(0, Math.sin(time * 0.55) + 0.35 * Math.sin(time * 1.7 + 1.3));
  return intensity * swell * swell * swell;
}

// ---- painting -------------------------------------------------------------
function plate(ctx, x, y, label, scale = 1) {
  ctx.font = `700 ${Math.round(19 * scale)}px Georgia, serif`;
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = "rgba(20,38,30,0.78)";
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15 * scale, w, 30 * scale, 8); ctx.fill();
  ctx.strokeStyle = "rgba(255,233,184,0.55)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15 * scale, w, 30 * scale, 8); ctx.stroke();
  ctx.fillStyle = "#ffe9b8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, x, y + 1);
}
function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(24,44,54,0.22)";
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
// One great-tree canopy: layered green masses, blossom on the sun side,
// fruit dots, lanterns swinging underneath. Reads as a tree at 768px, not
// as a green blob, because the silhouette is scalloped and the trunk shows.
function canopy(ctx, x, y, r, time, seed = 0) {
  const blobs = [
    [0, 0, 1], [-0.62, 0.18, 0.68], [0.62, 0.16, 0.7], [-0.3, -0.42, 0.66],
    [0.34, -0.4, 0.64], [0, 0.34, 0.72], [-0.85, -0.12, 0.46], [0.88, -0.1, 0.48],
  ];
  for (const [bx, by, br] of blobs) {
    const sway = Math.sin(time * 0.9 + seed * 9 + bx * 4) * r * 0.012;
    ctx.fillStyle = by < -0.2 ? "#4d9e57" : "#3c8a4e";
    ctx.beginPath(); ctx.arc(x + bx * r + sway, y + by * r, br * r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(28,74,38,0.4)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + bx * r + sway, y + by * r, br * r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  // Blossom as clusters of small pink dots on the sun side of each mass —
  // big translucent circles just turn the canopy grey.
  for (let i = 0; i < 42; i++) {
    const a = i * 2.399 + seed * 11, d = r * (0.18 + (i % 7) * 0.11);
    const px = x + Math.cos(a) * d - r * 0.16, py = y + Math.sin(a) * d * 0.74 - r * 0.2;
    ctx.fillStyle = i % 3 ? "rgba(246,168,200,0.92)" : "rgba(255,214,232,0.95)";
    ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, r * 0.045), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#f6d34a";
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + seed * 7, d = r * (0.35 + (i % 5) * 0.13);
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.72, Math.max(2.4, r * 0.028), 0, Math.PI * 2); ctx.fill();
  }
  // Lanterns under the canopy edge.
  for (let i = -2; i <= 2; i++) {
    const lx = x + i * r * 0.42, ly = y + r * 0.78 + Math.abs(i) * r * 0.05;
    const swing = Math.sin(time * 1.8 + i * 1.7 + seed * 5) * 5;
    ctx.strokeStyle = "rgba(70,50,30,0.8)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, ly - r * 0.24); ctx.lineTo(lx + swing, ly); ctx.stroke();
    const g = ctx.createRadialGradient(lx + swing, ly + 8, 2, lx + swing, ly + 8, 30);
    g.addColorStop(0, "rgba(255,205,100,0.95)"); g.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx + swing, ly + 8, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf6e";
    ctx.beginPath(); ctx.roundRect(lx + swing - 6, ly, 12, 16, 4); ctx.fill();
    ctx.strokeStyle = "#8a5a2a"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(lx + swing - 6, ly, 12, 16, 4); ctx.stroke();
  }
}
function trunk(ctx, x, y, h, w, lean = 0) {
  ctx.fillStyle = "#6b4a2f";
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.55 + lean * h * 0.4, y - h * 0.55, x - w * 0.34 + lean * h, y - h);
  ctx.lineTo(x + w * 0.34 + lean * h, y - h);
  ctx.quadraticCurveTo(x + w * 0.55 + lean * h * 0.4, y - h * 0.55, x + w, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(52,34,20,0.55)"; ctx.lineWidth = 3;
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(x + f * w, y - 4);
    ctx.quadraticCurveTo(x + f * w * 0.7 + lean * h * 0.5, y - h * 0.55, x + f * w * 0.4 + lean * h, y - h + 6);
    ctx.stroke();
  }
  // Roots gripping the bank.
  ctx.strokeStyle = "#5d4030"; ctx.lineWidth = Math.max(4, w * 0.34); ctx.lineCap = "round";
  for (const dir of [-1, -0.4, 0.45, 1]) {
    ctx.beginPath(); ctx.moveTo(x + dir * w * 0.4, y - h * 0.1);
    ctx.quadraticCurveTo(x + dir * w * 1.5, y + 2, x + dir * w * 2.3, y + 12);
    ctx.stroke();
  }
}
function greatTree(ctx, x, y, growth, time, seed) {
  const h = 46 + 214 * growth, r = 30 + 120 * growth;
  shadow(ctx, x + r * 0.22, y + 14, r * 1.05, r * 0.24);
  trunk(ctx, x, y, h, 13 + 30 * growth);
  // Branches reaching into the canopy.
  ctx.strokeStyle = "#5d4030"; ctx.lineCap = "round";
  for (const dir of [-1, -0.45, 0.5, 1]) {
    ctx.lineWidth = 6 + 9 * growth;
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.72);
    ctx.quadraticCurveTo(x + dir * r * 0.5, y - h * 0.94, x + dir * r * 0.82, y - h - r * 0.18);
    ctx.stroke();
  }
  canopy(ctx, x, y - h - r * 0.34, r, time, seed);
}

export function drawSeedSite(ctx, site, age, time, thawed) {
  const { x, y } = site;
  const stage = stageOf(age);
  if (stage === "unplanted") {
    // A waiting mound: dark earth ring, one glowing seed, a small sign.
    // Even frozen in the storm it glows — that is the point of it.
    shadow(ctx, x, y + 8, 58, 16);
    ctx.fillStyle = thawed ? "#7a5a3a" : "#a9c4d8";
    ctx.beginPath(); ctx.ellipse(x, y, 54, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,205,100,0.9)"; ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]); ctx.lineDashOffset = -time * 26;
    ctx.beginPath(); ctx.ellipse(x, y, 66, 32, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(time * 3.2 + x) * 0.14;
    const g = ctx.createRadialGradient(x, y - 20, 3, x, y - 20, 58);
    g.addColorStop(0, "rgba(255,220,130,0.95)"); g.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 20, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8a33d";
    ctx.beginPath(); ctx.ellipse(x, y - 20, 15 * pulse, 19 * pulse, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#8a5a2a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y - 20, 15 * pulse, 19 * pulse, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#4d9e57"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + 4, y - 36);
    ctx.quadraticCurveTo(x + 16, y - 52, x + 28, y - 50); ctx.stroke();
    plate(ctx, x, y + 52, `🌰 ${site.name}`, 0.92);
    return;
  }
  const growth = growthOf(age);
  if (stage === "sprout") {
    shadow(ctx, x, y + 6, 40, 12);
    ctx.strokeStyle = "#3c8a4e"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 4, y - 34, x, y - 58); ctx.stroke();
    ctx.fillStyle = "#5fbb6a";
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + dir * 24, y - 62, 27, 13, dir * -0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#f2a7c3";
    ctx.beginPath(); ctx.arc(x, y - 72, 10, 0, Math.PI * 2); ctx.fill();
    plate(ctx, x, y + 40, `${site.name} · sprouting`, 0.88);
    return;
  }
  if (site.kind === "bridge") {
    // The deck first, so feet and villagers paint over it: root planks
    // arcing bank to bank where the ice bridge used to be.
    const deck = DECKS[0];
    const ang = Math.atan2(deck.by - deck.ay, deck.bx - deck.ax);
    const len = Math.hypot(deck.bx - deck.ax, deck.by - deck.ay);
    ctx.save(); ctx.translate(deck.ax, deck.ay); ctx.rotate(ang);
    shadow(ctx, len / 2, 26, len / 2, 30);
    for (let i = 0; i < 13; i++) {
      const px = (i / 12) * len, arc = -Math.sin((i / 12) * Math.PI) * 30 * growth;
      ctx.fillStyle = i % 2 ? "#9a7448" : "#b08a54";
      ctx.beginPath(); ctx.roundRect(px - 15, arc - 34, 30, 68, 5); ctx.fill();
      ctx.strokeStyle = "rgba(70,50,30,0.55)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(px - 15, arc - 34, 30, 68, 5); ctx.stroke();
    }
    ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (const side of [-40, 40]) {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const px = (i / 12) * len, arc = -Math.sin((i / 12) * Math.PI) * 30 * growth;
        i ? ctx.lineTo(px, arc + side) : ctx.moveTo(px, arc + side);
      }
      ctx.stroke();
      for (let i = 0; i <= 6; i++) {
        const px = (i / 6) * len, arc = -Math.sin((i / 6) * Math.PI) * 30 * growth;
        ctx.beginPath(); ctx.moveTo(px, arc + side); ctx.lineTo(px, arc + side * 0.55); ctx.stroke();
      }
    }
    ctx.restore();
    // Twin trunks lean in from both banks and meet over the river.
    trunk(ctx, deck.ax + 6, deck.ay + 34, 120 + 190 * growth, 12 + 26 * growth, 0.34);
    trunk(ctx, deck.bx - 6, deck.by + 40, 120 + 190 * growth, 12 + 26 * growth, -0.34);
    canopy(ctx, x, y - 138 - 168 * growth, 42 + 132 * growth, time, 0.37);
    plate(ctx, x, y + 104, "🌳 Bridge Tree", 1.02);
    return;
  }
  if (site.kind === "orchard") {
    for (let i = -2; i <= 2; i++)
      greatTree(ctx, x + i * 116, y + Math.abs(i) * 18, growth * (i === 0 ? 0.92 : 0.7), time, 0.2 + i * 0.13);
    plate(ctx, x, y + 74, "🌳 Orchard Row", 0.98);
    return;
  }
  if (site.kind === "causeway") {
    const deck = DECKS[1];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, px = deck.ax + (deck.bx - deck.ax) * t, py = deck.ay + (deck.by - deck.ay) * t;
      ctx.fillStyle = "#8a9a6a";
      ctx.beginPath(); ctx.ellipse(px, py, 46 * growth + 10, 24 * growth + 6, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6f9e52";
      ctx.beginPath(); ctx.ellipse(px, py - 5, 38 * growth + 8, 19 * growth + 5, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    greatTree(ctx, x - 120, y + 96, growth * 0.82, time, 0.51);
    greatTree(ctx, x + 132, y - 92, growth * 0.82, time, 0.73);
    plate(ctx, x, y + 78, "🌳 Lake Causeway", 0.95);
    return;
  }
  if (site.kind === "shelter") {
    // Two trunks bent into an arch: stand under it and the wind forgets you.
    trunk(ctx, x - 96, y + 26, 110 + 170 * growth, 11 + 22 * growth, 0.42);
    trunk(ctx, x + 96, y + 26, 110 + 170 * growth, 11 + 22 * growth, -0.42);
    canopy(ctx, x, y - 122 - 152 * growth, 38 + 118 * growth, time, 0.61);
    ctx.strokeStyle = `rgba(255,220,140,${0.35 + 0.2 * Math.sin(time * 2.4)})`;
    ctx.lineWidth = 4; ctx.setLineDash([10, 12]);
    ctx.beginPath(); ctx.ellipse(x, y + 18, 150 * growth + 30, 52 * growth + 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    plate(ctx, x, y + 84, `🌳 ${site.name}`, 0.95);
    return;
  }
  // Storm anchor: the tallest thing in the pass, rings of stored summer
  // turning slowly against the weather it is holding back.
  greatTree(ctx, x, y, growth, time, 0.89);
  for (let i = 0; i < 3; i++) {
    const ry = y - 90 - i * 92 * growth - 40;
    const rr = (58 + i * 26) * growth + 18;
    ctx.strokeStyle = `rgba(255,205,100,${0.75 - i * 0.18})`;
    ctx.lineWidth = 5; ctx.setLineDash([16, 11]);
    ctx.lineDashOffset = time * (i % 2 ? -34 : 34);
    ctx.beginPath(); ctx.ellipse(x, ry, rr, rr * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  plate(ctx, x, y + 56, "🌳 Storm Anchor", 0.98);
}

// The storm wall over the frozen east, in world space so it sits on the
// pass and the spire rather than on the camera. Dark wash, swirling cloud
// masses, snow streaks leaning with the gust, and lightning that finds
// the high ground. Intensity fades the whole wall as the vale thaws.
export function drawStorm(ctx, view, intensity, time) {
  if (intensity < 0.07 || view.x1 < 2920) return;
  const a = intensity;
  const grad = ctx.createLinearGradient(2920, 0, 3520, 0);
  grad.addColorStop(0, "rgba(34,48,76,0)");
  grad.addColorStop(1, `rgba(30,44,72,${0.34 * a})`);
  ctx.fillStyle = grad;
  ctx.fillRect(2920, view.y0 - 80, view.x1 - 2920 + 80, view.y1 - view.y0 + 160);
  const clouds = [
    [3220, 430, 330], [3540, 360, 390], [3720, 720, 350], [3340, 900, 300],
    [3660, 1240, 380], [3240, 1420, 300], [3560, 1720, 360], [3300, 1980, 320],
  ];
  for (const [cx, cy, r] of clouds) {
    if (cx + r < view.x0 || cx - r > view.x1 || cy + r < view.y0 || cy - r > view.y1) continue;
    ctx.fillStyle = `rgba(42,58,86,${0.34 * a})`;
    for (const [ox, oy, orr] of [[0, 0, 1], [-0.55, 0.16, 0.66], [0.55, 0.14, 0.7], [0, -0.34, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r * 0.6, orr * r, orr * r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spiral strokes: the wall is turning, not just hanging there. Only
    // the high clouds get them — low spirals read as rings on the ground.
    if (cy > 1150) continue;
    ctx.strokeStyle = `rgba(214,232,248,${0.26 * a})`;
    ctx.lineWidth = 4; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const rr = r * (0.32 + i * 0.24), start = time * (0.5 + i * 0.16) + cx * 0.01 + i * 2.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * 0.5, 0, start, start + 2.4);
      ctx.stroke();
    }
  }
  // Snow streaks inside the wall, leaning harder as gusts pulse.
  const lean = 26 + gustPulse(time, a) * 46;
  ctx.strokeStyle = `rgba(255,255,255,${0.55 * a})`;
  ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    const sx = 3040 + ((i * 173 + time * (190 + (i % 5) * 44)) % 820);
    const sy = view.y0 + ((i * 211 + time * (120 + (i % 4) * 36)) % Math.max(200, view.y1 - view.y0));
    if (sx < view.x0 - 60 || sx > view.x1 + 60) continue;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - lean, sy + 15); ctx.stroke();
  }
  // Lightning finds the high ground in brief, deterministic flashes.
  const phase = (time * 0.17 + 0.9) % 1;
  if (phase < 0.055 && a > 0.3) {
    const bolt = [[3180, 470], [3108, 668], [3154, 680], [3084, 908], [3124, 912], [3062, 1104]];
    ctx.strokeStyle = "rgba(255,246,190,0.98)";
    ctx.lineWidth = 10; ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(255,220,110,0.9)"; ctx.shadowBlur = 26;
    ctx.beginPath();
    bolt.forEach(([bx, by], i) => (i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by)));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(230,240,255,${0.16 * a})`;
    ctx.fillRect(3000, view.y0 - 60, view.x1 - 3000 + 60, view.y1 - view.y0 + 120);
  }
}
