// Over-shoulder vista on C (and the cover frame): GTA/Witcher/RDR2 camera
// grammar — hero large in the lower-left third, back to us, looking across
// the thaw seam into a layered valley. Painted dense on purpose: faceted
// mountains, forested ridges, a lived-in village, reflective lake, ice
// road, hundreds of props. Flat shapes read as a diagram; this must read
// as a place you want to walk into at thumbnail size.

import { regionAt, REGIONS } from "./data.js";
import { drawVistaGL } from "./vista-gl.js";

// Deterministic scatter so the frame is identical every render.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;

// The painted scene is heavy (thousands of props); cache it offscreen and
// repaint at 2 fps so vista mode stays smooth. Composition is fixed-frame
// by design, so caching costs nothing visually.
let cache = null;
export function drawVista(ctx, W, H, state) {
  // WebGL raymarched vista first (shader-dev terrain/atmosphere/water);
  // the painted scene below is the no-WebGL fallback, same composition.
  // GL vista renders into the same 2 fps cache as the painted scene:
  // raymarching every frame would melt low-end GPUs for a fixed frame.
  const glKey = ["gl", W, H, state.polarity, regionAt(state.player.x)].join(":");
  const glBucket = Math.floor(state.time * 2);
  if (cache && cache.key === glKey) {
    if (cache.bucket !== glBucket) {
      const off = document.createElement("canvas");
      off.width = W; off.height = H;
      if (drawVistaGL(off.getContext("2d"), W, H, state)) cache = { key: glKey, bucket: glBucket, off };
    }
    ctx.drawImage(cache.off, 0, 0);
    return;
  }
  {
    const off = document.createElement("canvas");
    off.width = W; off.height = H;
    if (drawVistaGL(off.getContext("2d"), W, H, state)) {
      cache = { key: glKey, bucket: glBucket, off };
      ctx.drawImage(off, 0, 0);
      return;
    }
  }
  const key = [W, H, state.polarity, regionAt(state.player.x)].join(":");
  const bucket = Math.floor(state.time * 2);
  if (!cache || cache.key !== key || cache.bucket !== bucket) {
    const off = document.createElement("canvas");
    off.width = W; off.height = H;
    drawVistaScene(off.getContext("2d"), W, H, state);
    cache = { key, bucket, off };
  }
  ctx.drawImage(cache.off, 0, 0);
}

function drawVistaScene(ctx, W, H, state) {
  const { player, thaw, time } = state;
  const warmHere = thaw.warmthAt(player.x, player.y);
  const region = REGIONS[regionAt(player.x)];
  const horizon = H * 0.40;
  const R = rng(20261226);
  const frost = state.polarity === "frost";

  sky(ctx, W, horizon, time, R);
  mountains(ctx, W, horizon, R);
  forestedRidge(ctx, W, horizon, R);
  spire(ctx, W * 0.685, horizon + 26, time);
  valley(ctx, W, H, horizon, R, time);
  lakeAndIce(ctx, W, H, horizon, R, time);
  village(ctx, W, H, horizon, R, time);
  seam(ctx, W, H, horizon, time, R);
  actors(ctx, W, H, horizon, time, R);
  foreground(ctx, W, H, R, time);
  hero(ctx, W, H, time, frost);
  particles(ctx, W, H, horizon, time, R);
  grade(ctx, W, H);
  signpost(ctx, W, H, region);
}

// ---------------------------------------------------------------- sky
function sky(ctx, W, horizon, time, R) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  g.addColorStop(0, "#2e7fc4"); g.addColorStop(0.45, "#6db6e2");
  g.addColorStop(0.8, "#bfe3f0"); g.addColorStop(1, "#ffe0a8");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 62);
  // Sun, upper right, warm halo + rays.
  const sx = W * 0.80, sy = horizon - 215;
  const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 330);
  sg.addColorStop(0, "rgba(255,244,200,0.98)");
  sg.addColorStop(0.18, "rgba(255,220,140,0.55)");
  sg.addColorStop(1, "rgba(255,200,110,0)");
  ctx.fillStyle = sg; ctx.fillRect(sx - 340, sy - 340, 680, 680);
  ctx.fillStyle = "#fff7dc";
  ctx.beginPath(); ctx.arc(sx, sy, 40, 0, Math.PI * 2); ctx.fill();
  // Wispy high clouds, small and translucent — big opaque balls read as
  // clip-art and fight the banner.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 337 + time * (4 + i)) % (W + 480)) - 240;
    const cy = 26 + (i % 3) * 34 + R() * 14;
    const s = 0.5 + R() * 0.35;
    cloud(ctx, cx, cy, s, R);
  }
  // Birds.
  ctx.strokeStyle = "rgba(30,48,64,0.85)"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (let i = 0; i < 11; i++) {
    const bx = ((i * 173 + time * 24) % (W + 160)) - 80;
    const by = 74 + (i % 4) * 38 + Math.sin(time * 2 + i * 1.7) * 7;
    const flap = Math.sin(time * 9 + i * 2.1) * 6, w = 9 + (i % 3) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - w, by - flap); ctx.quadraticCurveTo(bx, by + 4, bx + w, by - flap);
    ctx.stroke();
  }
}
function cloud(ctx, cx, cy, s, R) {
  // Stretched translucent wisps: wide ellipses, soft edges, no hard balls.
  for (let i = 0; i < 6; i++) {
    const x = cx + (i - 2.5) * 52 * s + R() * 18;
    const y = cy + Math.sin(i * 1.4) * 5 * s;
    const rx = (46 - Math.abs(i - 2.5) * 8) * s, ry = rx * 0.30;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(0.6, "rgba(242,248,252,0.32)");
    g.addColorStop(1, "rgba(230,242,250,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------- mountains
function mountains(ctx, W, horizon, R) {
  // Two faceted ranges. Each peak: lit face, shadow face, snow cap with
  // drips, rock striations. Distance = paler + bluer.
  range(ctx, W, horizon + 8, 235, ["#7ea6c8", "#5d84ab", "#a8c4dc"], 11, R);
  fog(ctx, W, horizon - 66, 58, 0.30);
  range(ctx, W, horizon + 16, 168, ["#4f7396", "#38597a", "#7d9fbe"], 5, R);
  fog(ctx, W, horizon - 18, 44, 0.22);
}
function range(ctx, W, base, height, [lit, shade, snowTone], seed, R) {
  const peaks = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * (W + 160) - 80;
    const y = base - height * (0.42 + 0.58 * Math.abs(Math.sin(i * 1.83 + seed)));
    peaks.push([x, y]);
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = peaks[i], [nx, ny] = peaks[i + 1];
    const saddleX = (x + nx) / 2, saddleY = base - height * 0.26;
    // shadow face (right of peak)
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(saddleX, saddleY); ctx.lineTo(saddleX, base);
    ctx.lineTo(x - 30, base); ctx.closePath(); ctx.fill();
    // lit face (left)
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(saddleX, saddleY); ctx.lineTo(x - 90, base);
    ctx.lineTo(x - 150, saddleY + 30); ctx.closePath(); ctx.fill();
    // Facet shards: irregular rock planes so faces are not flat triangles.
    for (let k = 0; k < 9; k++) {
      const t = 0.12 + (k % 3) * 0.28, u = Math.floor(k / 3) * 0.3;
      const fx = lerp(x, saddleX, t + u * 0.4) - 26 + (k * 37 % 44);
      const fy = lerp(y, base, 0.22 + u + (k % 3) * 0.1);
      const fs = 26 + (k * 53 % 40);
      ctx.fillStyle = k % 2 ? "rgba(255,255,255,0.10)" : "rgba(18,38,58,0.16)";
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + fs, fy + fs * 0.42);
      ctx.lineTo(fx + fs * 0.34, fy + fs * 0.95); ctx.lineTo(fx - fs * 0.42, fy + fs * 0.5);
      ctx.closePath(); ctx.fill();
    }
    // Striations + scree strokes, denser near the base.
    ctx.strokeStyle = "rgba(255,255,255,0.13)"; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const t = 0.25 + k * 0.16;
      ctx.beginPath();
      ctx.moveTo(lerp(x, saddleX, t * 0.6), lerp(y, saddleY, t));
      ctx.lineTo(lerp(x - 60, saddleX, t * 0.5), lerp(y + 60, base, t * 0.8));
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(16,34,52,0.15)"; ctx.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      const gx = x - 70 + (k * 41 % 150), gy = lerp(y, base, 0.45 + (k % 4) * 0.13);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 10, gy + 17); ctx.stroke();
    }
    // snow cap with drips
    if (y < base - height * 0.62) {
      ctx.fillStyle = "#f4f9fd";
      ctx.beginPath(); ctx.moveTo(x, y);
      const capW = 52, capH = 58;
      ctx.lineTo(x - capW, y + capH * 0.8);
      for (let d = 0; d <= 6; d++) {
        const dx = x - capW + (d / 6) * capW * 2;
        ctx.lineTo(dx, y + capH * (0.72 + 0.34 * Math.abs(Math.sin(d * 2.4 + seed))));
      }
      ctx.lineTo(x + capW, y + capH * 0.8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = snowTone;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + capW, y + capH * 0.8);
      ctx.lineTo(x + 8, y + capH * 0.95); ctx.closePath(); ctx.fill();
    }
    void ny;
  }
}
function fog(ctx, W, y, h, a) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(235,244,250,0)");
  g.addColorStop(0.5, `rgba(235,244,250,${a})`);
  g.addColorStop(1, "rgba(235,244,250,0)");
  ctx.fillStyle = g; ctx.fillRect(0, y, W, h);
}
function forestedRidge(ctx, W, horizon, R) {
  // Dark forested foothills with hundreds of tiny pines — depth layer.
  const g = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 90);
  g.addColorStop(0, "#3d6b5e"); g.addColorStop(1, "#2c5247");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 26);
  for (let i = 0; i <= 10; i++)
    ctx.lineTo((i / 10) * W, horizon + 6 - Math.sin(i * 1.4) * 34 - (i % 3) * 9);
  ctx.lineTo(W, horizon + 96); ctx.lineTo(0, horizon + 96); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 340; i++) {
    const x = R() * W, y = horizon - 6 + R() * 88;
    const s = 0.35 + (y - horizon) / 90;
    pine(ctx, x, y, 15 * s, R() > 0.5 ? "#23493c" : "#2e5c4a", R() > 0.82);
  }
}
function pine(ctx, x, y, h, colour, snowy) {
  ctx.fillStyle = "#4c3626";
  ctx.fillRect(x - h * 0.05, y - h * 0.22, h * 0.1, h * 0.22);
  ctx.fillStyle = colour;
  for (let t = 0; t < 3; t++) {
    const w = h * (0.62 - t * 0.16), ty = y - h * (0.18 + t * 0.27);
    ctx.beginPath();
    ctx.moveTo(x, ty - h * 0.34); ctx.lineTo(x - w / 2, ty); ctx.lineTo(x + w / 2, ty);
    ctx.closePath(); ctx.fill();
    if (snowy) {
      ctx.fillStyle = "rgba(240,248,252,0.85)";
      ctx.beginPath();
      ctx.moveTo(x, ty - h * 0.34); ctx.lineTo(x - w * 0.2, ty - h * 0.16);
      ctx.lineTo(x + w * 0.2, ty - h * 0.16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = colour;
    }
  }
}

// ------------------------------------------------------------- spire
function spire(ctx, x, base, time) {
  const h = 252, w = 58;
  // Hill it stands on.
  ctx.fillStyle = "#57755f";
  ctx.beginPath(); ctx.ellipse(x, base + 16, 150, 44, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < 26; i++) pine(ctx, x - 140 + i * 11, base + 8 - Math.sin(i) * 8, 17, "#2e5c4a", i % 4 === 0);
  // Stone tower: tapered, lit/shadow halves, block courses.
  const top = base - h;
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, "#a68a68"); g.addColorStop(0.55, "#c9ae84"); g.addColorStop(1, "#7d6448");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w, base); ctx.lineTo(x - w * 0.62, top + 44);
  ctx.lineTo(x + w * 0.62, top + 44); ctx.lineTo(x + w, base); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,68,44,0.35)"; ctx.lineWidth = 1.6;
  for (let r = 0; r < 12; r++) {
    const y = base - 14 - r * 17, t = r / 12, hw = lerp(w, w * 0.66, t);
    ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x + hw, y); ctx.stroke();
    for (let b = 0; b < 4; b++) {
      const bx = x - hw + ((b + (r % 2) * 0.5) / 4) * hw * 2;
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx, y - 17); ctx.stroke();
    }
  }
  // Windows, warm lit.
  for (let r = 0; r < 5; r++) {
    const y = base - 46 - r * 40;
    ctx.fillStyle = "#3a2c1c";
    ctx.beginPath(); ctx.roundRect(x - 8, y - 15, 16, 26, 8); ctx.fill();
    ctx.fillStyle = r % 2 ? "#ffd98a" : "#9fd4ec";
    ctx.beginPath(); ctx.roundRect(x - 5, y - 12, 10, 20, 6); ctx.fill();
  }
  // Roof + banner + beacon.
  ctx.fillStyle = "#8c4a34";
  ctx.beginPath();
  ctx.moveTo(x - w * 0.85, top + 48); ctx.lineTo(x, top - 34); ctx.lineTo(x + w * 0.85, top + 48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a85a3e";
  ctx.beginPath();
  ctx.moveTo(x, top - 34); ctx.lineTo(x - w * 0.85, top + 48); ctx.lineTo(x, top + 48);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#4c3626"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, top - 34); ctx.lineTo(x, top - 66); ctx.stroke();
  ctx.fillStyle = "#d8402e";
  ctx.beginPath();
  const wave = Math.sin(time * 5) * 4;
  ctx.moveTo(x, top - 66); ctx.quadraticCurveTo(x + 26, top - 62 + wave, x + 46, top - 54 + wave);
  ctx.quadraticCurveTo(x + 24, top - 48, x, top - 42); ctx.closePath(); ctx.fill();
  const bg = ctx.createRadialGradient(x, top - 70, 2, x, top - 70, 54);
  bg.addColorStop(0, "rgba(255,230,150,0.95)"); bg.addColorStop(1, "rgba(255,210,110,0)");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(x, top - 70, 54, 0, Math.PI * 2); ctx.fill();
}

// ------------------------------------------------------------ valley
function valley(ctx, W, H, horizon, R, time) {
  // Meadow floor, perspective patches of varied green (left/thawed).
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, "#79b657"); g.addColorStop(0.5, "#57a047"); g.addColorStop(1, "#3f8438");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 40); ctx.lineTo(W * 0.66, horizon + 30);
  ctx.lineTo(W * 0.52, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  // Field patches + texture strokes.
  const patchCols = ["#8ac464", "#6db254", "#a4cf74", "#5da24a", "#c9d977"];
  for (let i = 0; i < 46; i++) {
    const x = R() * W * 0.62, y = horizon + 60 + R() * (H - horizon - 80);
    const s = 0.4 + (y - horizon) / (H - horizon);
    ctx.fillStyle = patchCols[i % patchCols.length] + "55";
    ctx.beginPath(); ctx.ellipse(x, y, 90 * s, 20 * s, R() * 0.6 - 0.3, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    const x = R() * W * 0.64, y = horizon + 54 + Math.pow(R(), 0.7) * (H - horizon - 64);
    const s = 0.4 + (y - horizon) / (H - horizon);
    ctx.strokeStyle = `rgba(${40 + R() * 40},${110 + R() * 60},44,0.75)`;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 7, y - 9 * s); ctx.stroke();
    if (R() > 0.86) {
      ctx.fillStyle = ["#f6d34a", "#f28bb4", "#ffffff", "#b48ce0"][i % 4];
      ctx.beginPath(); ctx.arc(x, y - 10 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Winding dirt road from foreground to village to spire hill.
  ctx.strokeStyle = "#c2a06c"; ctx.lineCap = "round";
  ctx.lineWidth = 44;
  ctx.beginPath();
  ctx.moveTo(W * 0.34, H + 10);
  ctx.bezierCurveTo(W * 0.30, H * 0.78, W * 0.44, H * 0.66, W * 0.52, horizon + 96);
  ctx.bezierCurveTo(W * 0.58, horizon + 66, W * 0.63, horizon + 44, W * 0.665, horizon + 30);
  ctx.stroke();
  ctx.strokeStyle = "#d8bc88"; ctx.lineWidth = 30; ctx.stroke();
  ctx.strokeStyle = "rgba(140,108,64,0.6)"; ctx.lineWidth = 3; ctx.setLineDash([16, 22]);
  ctx.stroke(); ctx.setLineDash([]);
  // Snowfield floor (right/frozen) with drift shading.
  const sg = ctx.createLinearGradient(W * 0.6, horizon, W, H);
  sg.addColorStop(0, "#eef5fa"); sg.addColorStop(0.6, "#ddeaf4"); sg.addColorStop(1, "#c4d9ea");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(W * 0.66, horizon + 30); ctx.lineTo(W, horizon + 24);
  ctx.lineTo(W, H); ctx.lineTo(W * 0.52, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 40; i++) {
    const x = W * 0.58 + R() * W * 0.42, y = horizon + 60 + R() * (H - horizon - 80);
    const s = 0.4 + (y - horizon) / (H - horizon);
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.65)" : "rgba(168,196,222,0.4)";
    ctx.beginPath(); ctx.ellipse(x, y, 110 * s, 17 * s, -0.12, 0, Math.PI * 2); ctx.fill();
  }
  // Snow pines scattered on the frozen side, depth-sorted.
  const trees = [];
  for (let i = 0; i < 60; i++) {
    const y = horizon + 52 + Math.pow(R(), 0.8) * (H - horizon - 90);
    const x = W * (0.70 + R() * 0.30) - (y - horizon) * 0.06;
    trees.push([x, y]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of trees) {
    const s = 0.35 + (y - horizon) / (H - horizon);
    pine(ctx, x, y, 74 * s, R() > 0.5 ? "#2a5a48" : "#356b54", true);
  }
  void time;
}

// -------------------------------------------------------- lake + ice
function lakeAndIce(ctx, W, H, horizon, R, time) {
  // Lake: perspective ellipse band centre, gradient + reflections + sparkle.
  const lx = W * 0.475, ly = horizon + 168, lw = W * 0.30, lh = 96;
  const g = ctx.createLinearGradient(0, ly - lh, 0, ly + lh);
  g.addColorStop(0, "#8fd0ee"); g.addColorStop(0.35, "#4aa3d4"); g.addColorStop(0.75, "#2a7ab4"); g.addColorStop(1, "#1c5c8e");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(lx, ly, lw, lh, -0.04, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(lx, ly, lw, lh, -0.04, 0, Math.PI * 2); ctx.clip();
  // Depth bands: dark deep centre, pale shallows at the rim.
  const deep = ctx.createRadialGradient(lx, ly, 20, lx, ly, lw);
  deep.addColorStop(0, "rgba(10,52,92,0.42)");
  deep.addColorStop(0.62, "rgba(16,80,130,0.14)");
  deep.addColorStop(1, "rgba(190,232,250,0.30)");
  ctx.fillStyle = deep; ctx.fillRect(lx - lw, ly - lh, lw * 2, lh * 2);
  // Reflected peaks: dark inverted triangles wobbling on the surface.
  for (let i = 0; i < 7; i++) {
    const px = lx - lw * 0.82 + i * lw * 0.27;
    ctx.fillStyle = "rgba(38,74,112,0.30)";
    ctx.beginPath();
    ctx.moveTo(px - 44, ly - lh * 0.72);
    ctx.lineTo(px + 44, ly - lh * 0.72);
    ctx.lineTo(px + Math.sin(time * 1.4 + i) * 7, ly + lh * 0.30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(240,248,252,0.30)";
    ctx.beginPath();
    ctx.moveTo(px - 15, ly - lh * 0.72); ctx.lineTo(px + 15, ly - lh * 0.72);
    ctx.lineTo(px, ly - lh * 0.30); ctx.closePath(); ctx.fill();
  }
  // Mountain/tree reflections: vertical streaks.
  for (let i = 0; i < 130; i++) {
    const x = lx - lw + R() * lw * 2, y = ly - lh + R() * lh * 1.5;
    ctx.strokeStyle = R() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(190,230,250,0.4)";
    ctx.lineWidth = 2 + R() * 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14 + R() * 34, y); ctx.stroke();
  }
  for (let i = 0; i < 46; i++) { // sun glitter
    const x = lx + lw * 0.25 + (R() - 0.5) * lw * 0.9, y = ly - lh * 0.6 + R() * lh * 1.3;
    ctx.fillStyle = `rgba(255,240,190,${0.35 + R() * 0.5})`;
    ctx.beginPath(); ctx.ellipse(x, y, 7 + R() * 13, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Shore: sand rim + rocks + reeds.
  ctx.strokeStyle = "#d9c08e"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(lx, ly, lw + 5, lh + 5, -0.04, 0.15, Math.PI - 0.4); ctx.stroke();
  for (let i = 0; i < 30; i++) {
    const a = R() * Math.PI * 2;
    const x = lx + Math.cos(a) * (lw + 8), y = ly + Math.sin(a) * (lh + 8);
    if (y < ly - lh * 0.4) continue;
    rock(ctx, x, y, 7 + R() * 13, R);
  }
  for (let i = 0; i < 42; i++) {
    const a = Math.PI * (0.05 + R() * 0.9);
    const x = lx + Math.cos(a) * (lw - 4), y = ly + Math.sin(a) * (lh - 2);
    reed(ctx, x, y, 20 + R() * 22, time + i);
  }
  boat(ctx, lx - lw * 0.28, ly + 8, 1.05, time);
  // Ice road on the frozen half: pale sheet, cracks, sled tracks.
  ctx.fillStyle = "rgba(205,232,248,0.34)";
  ctx.beginPath();
  ctx.moveTo(W * 0.60, ly - 66); ctx.lineTo(W * 0.86, ly - 40);
  ctx.lineTo(W * 0.80, H * 0.94); ctx.lineTo(W * 0.565, H * 0.90);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(120,175,215,0.75)"; ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    let x = W * (0.59 + R() * 0.24), y = ly - 50 + R() * (H * 0.9 - ly);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.4) * 44; y += R() * 30; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(150,190,225,0.8)"; ctx.lineWidth = 4;
  for (const off of [-13, 13]) {
    ctx.beginPath();
    ctx.moveTo(W * 0.735 + off, ly - 30);
    ctx.bezierCurveTo(W * 0.72 + off, H * 0.68, W * 0.68 + off, H * 0.82, W * 0.66 + off, H * 0.96);
    ctx.stroke();
  }
  // Ice depth: blue glass patches, trapped bubbles, sparkle facets.
  for (let i = 0; i < 26; i++) {
    const x = W * (0.58 + R() * 0.26), y = ly - 44 + R() * (H * 0.92 - ly);
    const s = 0.5 + (y - ly) / H;
    ctx.fillStyle = i % 3 ? "rgba(96,168,220,0.20)" : "rgba(255,255,255,0.42)";
    ctx.beginPath(); ctx.ellipse(x, y, 52 * s, 11 * s, -0.18, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const x = W * (0.57 + R() * 0.28), y = ly - 40 + R() * (H * 0.93 - ly);
    ctx.fillStyle = R() > 0.5 ? "rgba(255,255,255,0.85)" : "rgba(140,200,240,0.7)";
    ctx.beginPath(); ctx.arc(x, y, 1.4 + R() * 2.2, 0, Math.PI * 2); ctx.fill();
  }
}
function rock(ctx, x, y, s, R) {
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
  g.addColorStop(0, "#9aa4ac"); g.addColorStop(1, "#5e6a72");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.5, y - s * 0.8); ctx.lineTo(x + s * 0.25, y - s);
  ctx.lineTo(x + s, y - s * 0.3); ctx.lineTo(x + s * 0.7, y + s * 0.25); ctx.lineTo(x - s * 0.6, y + s * 0.25);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.8); ctx.lineTo(x + s * 0.25, y - s); ctx.lineTo(x, y - s * 0.3);
  ctx.closePath(); ctx.fill();
  if (R() > 0.55) { ctx.fillStyle = "rgba(90,150,80,0.7)"; ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.55, s * 0.4, s * 0.18, -0.4, 0, Math.PI * 2); ctx.fill(); }
}
function reed(ctx, x, y, h, t) {
  ctx.strokeStyle = "#4a7d46"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (let i = -1; i <= 1; i++) {
    const sway = Math.sin(t * 1.6 + i) * 3;
    ctx.beginPath(); ctx.moveTo(x + i * 4, y);
    ctx.quadraticCurveTo(x + i * 6, y - h * 0.6, x + i * 8 + sway, y - h); ctx.stroke();
  }
  ctx.fillStyle = "#7a5230";
  ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 1.6) * 3, y - h, 3.4, 8, 0.15, 0, Math.PI * 2); ctx.fill();
}
function boat(ctx, x, y, s, time) {
  const bob = Math.sin(time * 1.8) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
  // Wake + reflection.
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(-6, 26 + i * 9, 66 + i * 22, 7 + i * 3, 0, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  // Hull with planks.
  const g = ctx.createLinearGradient(0, -6, 0, 30);
  g.addColorStop(0, "#9a6238"); g.addColorStop(1, "#5f3a1e");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-72, -4); ctx.lineTo(76, -4); ctx.lineTo(52, 26); ctx.lineTo(-44, 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(60,36,16,0.55)"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-66 + i * 8, 5 + i * 8); ctx.lineTo(68 - i * 9, 5 + i * 8); ctx.stroke(); }
  ctx.fillStyle = "#c98d54"; ctx.fillRect(-74, -10, 152, 8);
  // Mast, rigging, shaded sails, flag.
  ctx.strokeStyle = "#4c3626"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(2, -118); ctx.stroke();
  ctx.lineWidth = 1.8; ctx.strokeStyle = "rgba(70,52,34,0.8)";
  ctx.beginPath(); ctx.moveTo(2, -116); ctx.lineTo(72, -6); ctx.moveTo(2, -116); ctx.lineTo(-68, -6); ctx.stroke();
  const sail = ctx.createLinearGradient(2, -116, 64, -10);
  sail.addColorStop(0, "#fff8ea"); sail.addColorStop(1, "#e8d3ac");
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(7, -114); ctx.quadraticCurveTo(58, -66, 62, -14); ctx.lineTo(7, -14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d8402e";
  ctx.beginPath(); ctx.moveTo(7, -114); ctx.quadraticCurveTo(30, -70, 30, -14); ctx.lineTo(7, -14); ctx.closePath(); ctx.fill();
  const sail2 = ctx.createLinearGradient(-58, -100, 0, -10);
  sail2.addColorStop(0, "#fdf2dc"); sail2.addColorStop(1, "#dfc69c");
  ctx.fillStyle = sail2;
  ctx.beginPath();
  ctx.moveTo(-3, -104); ctx.quadraticCurveTo(-52, -60, -56, -14); ctx.lineTo(-3, -14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2e7fc4";
  ctx.beginPath();
  ctx.moveTo(2, -118); ctx.quadraticCurveTo(24, -114 + Math.sin(time * 6) * 3, 38, -108);
  ctx.quadraticCurveTo(20, -104, 2, -102); ctx.closePath(); ctx.fill();
  // Sailor.
  person(ctx, -30, -12, 0.62, "#2e7fc4", "#e8b48c", time);
  ctx.restore();
}

// ----------------------------------------------------------- village
function village(ctx, W, H, horizon, R, time) {
  const houses = [
    [0.115, 0.30, 1.0, "#b8543e"], [0.185, 0.22, 0.8, "#8c5a8a"], [0.255, 0.34, 1.1, "#3e7a8a"],
    [0.085, 0.52, 1.25, "#c98a3e"], [0.315, 0.18, 0.7, "#a84848"], [0.205, 0.46, 0.95, "#5a8a4e"],
  ];
  for (const [fx, fy, s, roof] of houses)
    house(ctx, W * fx, horizon + 60 + fy * (H - horizon - 130), s, roof, time, R);
  // Fences along the road.
  ctx.strokeStyle = "#7a5a3c"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const t = i / 15, x = lerp(W * 0.30, W * 0.50, t), y = lerp(H * 0.92, horizon + 110, t);
    const s = lerp(1.15, 0.4, t);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26 * s); ctx.stroke();
    if (i < 15) { ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y - 18 * s); ctx.lineTo(x + 17, y - 20 * s); ctx.stroke(); ctx.lineWidth = 3.4; }
  }
  // Orchard blossom trees + leaf trees, depth sorted.
  const trees = [];
  for (let i = 0; i < 34; i++) {
    const y = horizon + 66 + Math.pow(R(), 0.85) * (H - horizon - 120);
    const x = R() * W * 0.58;
    trees.push([x, y, R()]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k] of trees) {
    const s = 0.35 + (y - horizon) / (H - horizon);
    if (k > 0.62) blossomTree(ctx, x, y, 58 * s, R, time);
    else if (k > 0.3) leafTree(ctx, x, y, 54 * s, R);
    else pine(ctx, x, y, 66 * s, "#2f6b4a", false);
  }
  // Market stall + campfire + villagers + deer.
  stall(ctx, W * 0.275, H * 0.735, 1.0, time);
  campfire(ctx, W * 0.205, H * 0.80, time);
  person(ctx, W * 0.245, H * 0.775, 0.85, "#8c5a8a", "#c98a64", time);
  person(ctx, W * 0.335, H * 0.70, 0.8, "#3e7a8a", "#e8b48c", time + 2);
  person(ctx, W * 0.155, H * 0.665, 0.72, "#c9a03e", "#8a5a3c", time + 4);
  deer(ctx, W * 0.415, H * 0.76, 0.95, false);
  deer(ctx, W * 0.455, H * 0.795, 0.8, true);
  deer(ctx, W * 0.375, H * 0.715, 0.66, true);
}
function house(ctx, x, y, s, roof, time, R) {
  const w = 92 * s, h = 62 * s;
  ctx.fillStyle = "rgba(40,60,40,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 4, w * 0.62, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, "#e8d9bc"); g.addColorStop(0.6, "#f6ecd4"); g.addColorStop(1, "#cbb691");
  ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.strokeStyle = "rgba(120,94,60,0.5)"; ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h, w, h);
  // Timber framing.
  ctx.strokeStyle = "#7a5a3c"; ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x + w / 2, y - h);
  ctx.moveTo(x - w / 2, y - h * 0.45); ctx.lineTo(x + w / 2, y - h * 0.45);
  ctx.moveTo(x - w / 6, y - h); ctx.lineTo(x - w / 6, y);
  ctx.moveTo(x + w / 6, y - h); ctx.lineTo(x + w / 6, y);
  ctx.stroke();
  // Roof with shingles.
  const rg = ctx.createLinearGradient(x, y - h - 44 * s, x, y - h);
  rg.addColorStop(0, roof); rg.addColorStop(1, "#00000033");
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - h + 4); ctx.lineTo(x, y - h - 46 * s); ctx.lineTo(x + w * 0.62, y - h + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.20)";
  ctx.beginPath();
  ctx.moveTo(x, y - h - 46 * s); ctx.lineTo(x - w * 0.62, y - h + 4); ctx.lineTo(x, y - h + 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(lerp(x, x - w * 0.62, t), lerp(y - h - 46 * s, y - h + 4, t));
    ctx.lineTo(lerp(x, x + w * 0.62, t), lerp(y - h - 46 * s, y - h + 4, t));
    ctx.stroke();
  }
  // Chimney + smoke.
  ctx.fillStyle = "#8a7a68"; ctx.fillRect(x + w * 0.24, y - h - 40 * s, 13 * s, 26 * s);
  for (let i = 0; i < 4; i++) {
    const t = (time * 0.24 + i * 0.25) % 1;
    ctx.fillStyle = `rgba(240,246,250,${0.5 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(x + w * 0.24 + 7 * s + t * 26 * s, y - h - 46 * s - t * 44 * s, (6 + t * 13) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Door + lit windows with frames + flower boxes.
  ctx.fillStyle = "#5f3f28";
  ctx.beginPath(); ctx.roundRect(x - 11 * s, y - 38 * s, 22 * s, 38 * s, 9 * s); ctx.fill();
  ctx.fillStyle = "#e8c86e";
  ctx.beginPath(); ctx.arc(x + 6 * s, y - 19 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  for (const wx of [x - w * 0.34, x + w * 0.24]) {
    ctx.fillStyle = "#5f4630"; ctx.fillRect(wx - 11 * s, y - h * 0.78, 22 * s, 24 * s);
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(wx - 8 * s, y - h * 0.78 + 3 * s, 16 * s, 18 * s);
    ctx.strokeStyle = "#5f4630"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx, y - h * 0.78); ctx.lineTo(wx, y - h * 0.78 + 24 * s);
    ctx.moveTo(wx - 11 * s, y - h * 0.78 + 12 * s); ctx.lineTo(wx + 11 * s, y - h * 0.78 + 12 * s);
    ctx.stroke();
    for (let f = 0; f < 5; f++) {
      ctx.fillStyle = ["#e85a7a", "#f6d34a", "#ffffff"][f % 3];
      ctx.beginPath(); ctx.arc(wx - 9 * s + f * 4.6 * s, y - h * 0.78 + 27 * s, 2.8 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  void R;
}
function blossomTree(ctx, x, y, h, R, time) {
  ctx.strokeStyle = "#4c3626"; ctx.lineCap = "round";
  ctx.lineWidth = h * 0.09;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * 0.06, y - h * 0.5, x - h * 0.05, y - h * 0.78); ctx.stroke();
  ctx.lineWidth = h * 0.05;
  for (const [dx, dy] of [[-0.34, -0.95], [0.3, -1.0], [0.02, -1.12], [-0.16, -0.8], [0.22, -0.82]]) {
    ctx.beginPath();
    ctx.moveTo(x - h * 0.03, y - h * 0.66);
    ctx.quadraticCurveTo(x + dx * h * 0.6, y + dy * h * 0.8, x + dx * h, y + dy * h);
    ctx.stroke();
  }
  const cols = ["#f4a8c4", "#f8c3d8", "#ee8fb4", "#fbd9e6"];
  for (let i = 0; i < 42; i++) {
    const a = R() * Math.PI * 2, d = Math.pow(R(), 0.6) * h * 0.52;
    const cx = x + Math.cos(a) * d, cy = y - h * 0.98 + Math.sin(a) * d * 0.72;
    const r = h * (0.10 + R() * 0.13);
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
    g.addColorStop(0, "#fff0f6"); g.addColorStop(0.6, cols[i % 4]); g.addColorStop(1, "#e07ba2");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  void time;
}
function leafTree(ctx, x, y, h, R) {
  ctx.strokeStyle = "#4c3626"; ctx.lineWidth = h * 0.09; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + h * 0.04, y - h * 0.72); ctx.stroke();
  const cols = ["#3f8a44", "#57a84e", "#6fbc58", "#2f7438"];
  for (let i = 0; i < 36; i++) {
    const a = R() * Math.PI * 2, d = Math.pow(R(), 0.6) * h * 0.5;
    const cx = x + Math.cos(a) * d, cy = y - h * 0.95 + Math.sin(a) * d * 0.74;
    const r = h * (0.10 + R() * 0.13);
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
    g.addColorStop(0, "#a8dc8a"); g.addColorStop(0.6, cols[i % 4]); g.addColorStop(1, "#2c6630");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
}
function stall(ctx, x, y, s, time) {
  ctx.fillStyle = "rgba(40,60,40,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 4, 58 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a6238"; ctx.fillRect(x - 48 * s, y - 34 * s, 96 * s, 34 * s);
  ctx.strokeStyle = "rgba(70,46,22,0.6)"; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 48 * s, y - 26 * s + i * 9 * s); ctx.lineTo(x + 48 * s, y - 26 * s + i * 9 * s); ctx.stroke(); }
  for (const px of [-46, 46]) { ctx.fillStyle = "#5f4630"; ctx.fillRect(x + px * s - 3, y - 86 * s, 6, 86 * s); }
  for (let i = 0; i < 7; i++) { // striped awning
    ctx.fillStyle = i % 2 ? "#f6ecd4" : "#c94a3a";
    ctx.beginPath();
    ctx.moveTo(x + (-56 + i * 16) * s, y - 86 * s);
    ctx.lineTo(x + (-48 + i * 16) * s, y - 108 * s);
    ctx.lineTo(x + (-32 + i * 16) * s, y - 108 * s);
    ctx.lineTo(x + (-40 + i * 16) * s, y - 86 * s);
    ctx.closePath(); ctx.fill();
  }
  const goods = ["#e85a3a", "#f6b73e", "#7ab84e", "#b48ce0", "#e85a7a"];
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = goods[i % 5];
    ctx.beginPath(); ctx.arc(x - 40 * s + (i % 7) * 13 * s, y - 40 * s - Math.floor(i / 7) * 9 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
  }
  void time;
}
function campfire(ctx, x, y, time) {
  ctx.fillStyle = "rgba(40,40,40,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y + 3, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = "#7d868e";
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 7, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#5f3f28"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 14, y - 6);
  ctx.moveTo(x + 16, y); ctx.lineTo(x - 12, y - 7); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const f = 1 - i * 0.26, sway = Math.sin(time * 7 + i * 2) * 4;
    ctx.fillStyle = ["#f07a2e", "#f6a83e", "#ffd76e"][i];
    ctx.beginPath();
    ctx.moveTo(x - 13 * f, y - 4);
    ctx.quadraticCurveTo(x - 10 * f, y - 26 * f, x + sway, y - 44 * f);
    ctx.quadraticCurveTo(x + 11 * f, y - 24 * f, x + 13 * f, y - 4);
    ctx.closePath(); ctx.fill();
  }
  const g = ctx.createRadialGradient(x, y - 16, 4, x, y - 16, 76);
  g.addColorStop(0, "rgba(255,190,90,0.4)"); g.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 16, 76, 0, Math.PI * 2); ctx.fill();
}
function person(ctx, x, y, s, coat, skin, time) {
  const bob = Math.sin(time * 2.4 + x) * 1.6;
  ctx.fillStyle = "rgba(40,60,40,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y + 2, 15 * s, 4.4 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4a3a2c"; // legs/boots
  ctx.fillRect(x - 9 * s, y - 20 * s + bob, 7 * s, 20 * s);
  ctx.fillRect(x + 3 * s, y - 20 * s - bob, 7 * s, 20 * s);
  const g = ctx.createLinearGradient(x - 14 * s, 0, x + 14 * s, 0);
  g.addColorStop(0, coat); g.addColorStop(1, "#00000044");
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.roundRect(x - 14 * s, y - 52 * s, 28 * s, 36 * s, 9 * s); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath(); ctx.roundRect(x + 4 * s, y - 52 * s, 10 * s, 36 * s, 8 * s); ctx.fill();
  ctx.strokeStyle = coat; ctx.lineWidth = 8 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - 13 * s, y - 46 * s); ctx.lineTo(x - 19 * s, y - 26 * s + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 13 * s, y - 46 * s); ctx.lineTo(x + 19 * s, y - 26 * s - bob); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x - 19 * s, y - 24 * s + bob, 4.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 19 * s, y - 24 * s - bob, 4.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 62 * s, 11.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4c3220"; // hair cap
  ctx.beginPath(); ctx.arc(x, y - 65 * s, 11.5 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(x - 11.5 * s, y - 66 * s, 23 * s, 4 * s);
}
function deer(ctx, x, y, s, grazing) {
  ctx.fillStyle = "rgba(40,60,40,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y + 2, 30 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 5 * s; ctx.lineCap = "round";
  for (const lx of [-20, -12, 14, 22]) {
    ctx.beginPath(); ctx.moveTo(x + lx * s, y - 26 * s); ctx.lineTo(x + lx * s, y); ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, y - 52 * s, 0, y - 22 * s);
  g.addColorStop(0, "#b07a48"); g.addColorStop(1, "#7a5230");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y - 38 * s, 30 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,244,220,0.8)";
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x - 18 * s + i * 8 * s, y - 42 * s + (i % 2) * 7 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill(); }
  const hx = x + 34 * s, hy = grazing ? y - 18 * s : y - 58 * s;
  ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 11 * s;
  ctx.beginPath(); ctx.moveTo(x + 24 * s, y - 44 * s); ctx.lineTo(hx, hy + 6 * s); ctx.stroke();
  ctx.fillStyle = "#a06c3e";
  ctx.beginPath(); ctx.ellipse(hx + 6 * s, hy, 13 * s, 8 * s, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath(); ctx.arc(hx + 17 * s, hy + 3 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 4 * s, hy - 3 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  if (!grazing) { // antlers
    ctx.strokeStyle = "#6e4f30"; ctx.lineWidth = 3 * s;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx - 2 * s, hy - 7 * s);
      ctx.quadraticCurveTo(hx + d * 6 * s, hy - 24 * s, hx + d * 13 * s, hy - 32 * s);
      ctx.moveTo(hx + d * 4 * s, hy - 18 * s); ctx.lineTo(hx + d * 13 * s, hy - 22 * s);
      ctx.stroke();
    }
  }
}

// -------------------------------------------------------------- seam
function seam(ctx, W, H, horizon, time, R) {
  // The thaw front itself: glowing diagonal, steam where seasons meet.
  const x0 = W * 0.665, y0 = horizon + 26, x1 = W * 0.515, y1 = H;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "rgba(255,220,140,0)");
  const grad = ctx.createLinearGradient(x0 - 46, 0, x0 + 46, 0);
  grad.addColorStop(0, "rgba(255,190,90,0)");
  grad.addColorStop(0.5, "rgba(255,205,110,0.42)");
  grad.addColorStop(1, "rgba(160,220,250,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0 - 52, y0); ctx.lineTo(x0 + 52, y0); ctx.lineTo(x1 + 66, y1); ctx.lineTo(x1 - 66, y1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,226,160,0.95)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.setLineDash([26, 20]); ctx.lineDashOffset = -time * 46;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 26; i++) { // steam puffs along the front
    const t = R(), x = lerp(x0, x1, t) + (R() - 0.5) * 60, y = lerp(y0, y1, t);
    const r = 7 + R() * 15 * (0.4 + t);
    ctx.fillStyle = `rgba(248,252,255,${0.08 + R() * 0.10})`;
    ctx.beginPath(); ctx.arc(x, y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
  }
  void g;
}

// ------------------------------------------------------------ actors
function actors(ctx, W, H, horizon, time, R) {
  // Sled kid flying down the ice road, scarf streaming.
  const sx = W * 0.715, sy = H * 0.655;
  ctx.fillStyle = "rgba(90,130,170,0.35)";
  ctx.beginPath(); ctx.ellipse(sx, sy + 8, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) { // spray
    ctx.beginPath();
    ctx.moveTo(sx + 34, sy + 2);
    ctx.quadraticCurveTo(sx + 62 + i * 7, sy - 8 - i * 3, sx + 88 + i * 10, sy - 2 - i * 5);
    ctx.stroke();
  }
  ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(sx - 58, sy); ctx.lineTo(sx + 44, sy);
  ctx.quadraticCurveTo(sx + 66, sy - 2, sx + 64, sy - 20); ctx.stroke();
  ctx.fillStyle = "#a85a34"; ctx.fillRect(sx - 46, sy - 13, 84, 9);
  // Empty sled carrying only the Frostheart — the hero is the big figure
  // in the foreground; a second tiny hero on the sled read as a double.
  const og = ctx.createRadialGradient(sx - 8, sy - 44, 3, sx - 8, sy - 44, 46);
  og.addColorStop(0, "rgba(170,232,252,0.9)"); og.addColorStop(1, "rgba(120,200,240,0)");
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(sx - 8, sy - 44, 46, 0, Math.PI * 2); ctx.fill();
  const oc = ctx.createRadialGradient(sx - 16, sy - 54, 3, sx - 8, sy - 44, 26);
  oc.addColorStop(0, "#eaf9ff"); oc.addColorStop(0.4, "#7fd4f2"); oc.addColorStop(1, "#1668a8");
  ctx.fillStyle = oc;
  ctx.beginPath(); ctx.arc(sx - 8, sy - 46, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#6e5232"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(sx - 8, sy - 46, 34, 12, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 0.4;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 44);
    ctx.lineTo(sx - 8 + Math.cos(a) * 16, sy - 44 + Math.sin(a) * 16);
    ctx.stroke();
  }
  // Draped scarf on the sled bed, streaming in the wind.
  ctx.strokeStyle = "#2e8a9e"; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx + 18, sy - 16);
  ctx.quadraticCurveTo(sx + 52, sy - 26 + Math.sin(time * 8) * 5, sx + 88, sy - 14 + Math.sin(time * 8 + 1) * 7);
  ctx.stroke();
  ctx.strokeStyle = "#f6d34a"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + 30, sy - 18);
  ctx.quadraticCurveTo(sx + 56, sy - 25 + Math.sin(time * 8) * 5, sx + 84, sy - 15 + Math.sin(time * 8 + 1) * 7);
  ctx.stroke();
  // Wolves on the far snow.
  wolf(ctx, W * 0.845, H * 0.545, 0.9, time);
  wolf(ctx, W * 0.905, H * 0.585, 1.05, time + 2);
  wolf(ctx, W * 0.795, H * 0.505, 0.7, time + 4);
  void horizon; void R;
}
function wolf(ctx, x, y, s, time) {
  ctx.fillStyle = "rgba(90,130,170,0.35)";
  ctx.beginPath(); ctx.ellipse(x, y + 2, 34 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5a6672"; ctx.lineWidth = 6 * s; ctx.lineCap = "round";
  const trot = Math.sin(time * 6 + x) * 6 * s;
  for (const [lx, ph] of [[-20, 0], [-12, 1], [16, 1], [24, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + lx * s, y - 24 * s);
    ctx.lineTo(x + lx * s + (ph ? trot : -trot), y); ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, y - 50 * s, 0, y - 20 * s);
  g.addColorStop(0, "#8a97a4"); g.addColorStop(1, "#525e6a");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y - 36 * s, 34 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#6e7a86"; ctx.lineWidth = 9 * s; // tail
  ctx.beginPath(); ctx.moveTo(x - 32 * s, y - 42 * s);
  ctx.quadraticCurveTo(x - 52 * s, y - 38 * s, x - 56 * s, y - 24 * s); ctx.stroke();
  ctx.fillStyle = "#79868f"; // head + snout + ears
  ctx.beginPath(); ctx.ellipse(x + 38 * s, y - 48 * s, 15 * s, 11 * s, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 46 * s, y - 52 * s); ctx.lineTo(x + 64 * s, y - 44 * s); ctx.lineTo(x + 46 * s, y - 40 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#4c565f";
  for (const ex of [30, 42]) {
    ctx.beginPath();
    ctx.moveTo(x + ex * s, y - 56 * s); ctx.lineTo(x + (ex + 4) * s, y - 70 * s); ctx.lineTo(x + (ex + 9) * s, y - 55 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#f6c84e";
  ctx.beginPath(); ctx.arc(x + 42 * s, y - 50 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2c343c";
  ctx.beginPath(); ctx.arc(x + 63 * s, y - 44 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
}

// -------------------------------------------------------- foreground
function foreground(ctx, W, H, R, time) {
  // Dense grass/flowers/rocks along the bottom, both seasons.
  for (let i = 0; i < 520; i++) {
    const x = R() * W, y = H * 0.80 + Math.pow(R(), 0.6) * H * 0.20;
    const s = 0.7 + (y / H) * 0.9;
    if (x < W * 0.54) {
      ctx.strokeStyle = `rgba(${34 + R() * 36},${104 + R() * 58},42,0.92)`;
      ctx.lineWidth = 2.6 * s; ctx.lineCap = "round";
      const lean = Math.sin(time * 1.8 + i) * 3;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean, y - 16 * s, x + lean * 2 + (R() - 0.5) * 8, y - 26 * s);
      ctx.stroke();
      if (R() > 0.82) {
        ctx.fillStyle = ["#f6d34a", "#f28bb4", "#ffffff", "#e85a7a"][i % 4];
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4 * s, y - 28 * s + Math.sin(a) * 4 * s, 3.2 * s, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#f6a83e";
        ctx.beginPath(); ctx.arc(x, y - 28 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
      }
    } else if (R() > 0.4) {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath(); ctx.arc(x, y, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 16; i++)
    rock(ctx, R() * W, H * 0.88 + R() * H * 0.11, 12 + R() * 30, R);
  // Framing branches: blossom top-left, pine top-right.
  ctx.strokeStyle = "#4c3626"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-20, -14); ctx.quadraticCurveTo(W * 0.16, 26, W * 0.30, 6); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(W * 0.10, 8); ctx.quadraticCurveTo(W * 0.18, 52, W * 0.26, 58); ctx.stroke();
  for (let i = 0; i < 64; i++) {
    const t = R(), x = lerp(-10, W * 0.31, t), y = 4 + Math.sin(t * 5) * 20 + R() * 44;
    const r = 13 + R() * 22;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.2, x, y, r);
    g.addColorStop(0, "#fff0f6"); g.addColorStop(0.6, "#f4a8c4"); g.addColorStop(1, "#e07ba2");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#3c2c1e"; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(W + 20, -10); ctx.quadraticCurveTo(W * 0.88, 30, W * 0.76, 10); ctx.stroke();
  for (let i = 0; i < 30; i++) {
    const t = R(), x = lerp(W + 6, W * 0.75, t), y = 2 + Math.sin(t * 4) * 18 + R() * 36;
    pine(ctx, x, y + 34, 44 + R() * 30, "#2a5a48", true);
  }
}

// -------------------------------------------------------------- hero
function hero(ctx, W, H, time, frost) {
  // The hauler from behind, lower-left, detailed: hair, scarf, coat folds,
  // strap, belt pouches, arm gripping the orb rope. GTA shoulder grammar.
  const x = W * 0.175, base = H + 26;
  // v3: shrink the foreground hero so the valley, not her coat, is the
  // subject — she frames the shot, the dual-season lake sells it.
  ctx.save();
  ctx.translate(x, H); ctx.scale(0.83, 0.83); ctx.translate(-x, -H);
  ctx.fillStyle = "rgba(30,50,36,0.35)";
  ctx.beginPath(); ctx.ellipse(x + 30, H - 8, 190, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Coat body, gradient + folds.
  const g = ctx.createLinearGradient(x - 150, 0, x + 170, 0);
  g.addColorStop(0, "#a83226"); g.addColorStop(0.45, "#d8402e");
  g.addColorStop(0.8, "#b03428"); g.addColorStop(1, "#7e241c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 148, base);
  ctx.quadraticCurveTo(x - 156, H * 0.62, x - 96, H * 0.545);
  ctx.quadraticCurveTo(x - 40, H * 0.50, x + 6, H * 0.50);
  ctx.quadraticCurveTo(x + 96, H * 0.50, x + 138, H * 0.575);
  ctx.quadraticCurveTo(x + 168, H * 0.72, x + 158, base);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(110,26,18,0.55)"; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const fx = x - 110 + i * 38;
    ctx.beginPath();
    ctx.moveTo(fx, H * 0.60 + (i % 3) * 16);
    ctx.quadraticCurveTo(fx + 12, H * 0.80, fx - 6, base - 8);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,170,140,0.35)"; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const fx = x - 92 + i * 44;
    ctx.beginPath(); ctx.moveTo(fx, H * 0.62); ctx.quadraticCurveTo(fx + 16, H * 0.82, fx + 2, base - 10); ctx.stroke();
  }
  // Fur trim hem + cuffs.
  ctx.fillStyle = "#e8dcc4";
  for (let i = 0; i < 22; i++) {
    ctx.beginPath();
    ctx.arc(x - 140 + i * 14, base - 16 + Math.sin(i * 2.2) * 5, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  // Diagonal strap + buckle + pouches.
  ctx.strokeStyle = "#5f4630"; ctx.lineWidth = 30;
  ctx.beginPath(); ctx.moveTo(x - 108, H * 0.60); ctx.lineTo(x + 96, H * 0.90); ctx.stroke();
  ctx.strokeStyle = "#7a5c3e"; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(x - 108, H * 0.60); ctx.lineTo(x + 96, H * 0.90); ctx.stroke();
  ctx.fillStyle = "#e8c86e";
  ctx.fillRect(x - 16, H * 0.735, 34, 26);
  ctx.fillStyle = "#8a6c2e"; ctx.fillRect(x - 8, H * 0.735 + 7, 18, 12);
  // Belt.
  ctx.fillStyle = "#4c3626"; ctx.fillRect(x - 146, H * 0.925, 300, 30);
  ctx.fillStyle = "#e8c86e"; ctx.fillRect(x - 22, H * 0.925 + 4, 44, 22);
  for (const px of [-112, 74]) {
    ctx.fillStyle = "#7a5230";
    ctx.beginPath(); ctx.roundRect(x + px, H * 0.945, 52, 46, 9); ctx.fill();
    ctx.fillStyle = "#96683e";
    ctx.beginPath(); ctx.roundRect(x + px, H * 0.945, 52, 20, 9); ctx.fill();
  }
  // Right arm reaching to the rope, sleeve + fur cuff + hand.
  ctx.strokeStyle = "#c23a2a"; ctx.lineWidth = 50; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 118, H * 0.60);
  ctx.quadraticCurveTo(x + 212, H * 0.70, x + 252, H * 0.815);
  ctx.stroke();
  ctx.strokeStyle = "rgba(110,26,18,0.5)"; ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 150, H * 0.66); ctx.quadraticCurveTo(x + 216, H * 0.74, x + 244, H * 0.80);
  ctx.stroke();
  ctx.fillStyle = "#e8dcc4";
  ctx.beginPath(); ctx.arc(x + 252, H * 0.825, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e0a878";
  ctx.beginPath(); ctx.arc(x + 272, H * 0.845, 25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(150,96,60,0.7)"; ctx.lineWidth = 3.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x + 262 + i * 9, H * 0.845 - 8 + i * 5, 8, 0.4, 2.4);
    ctx.stroke();
  }
  // Scarf: wrap + flowing tail with stripes and fringe.
  const sway = Math.sin(time * 2.6) * 9;
  ctx.fillStyle = "#1f7a8c";
  ctx.beginPath();
  ctx.moveTo(x - 58, H * 0.505);
  ctx.quadraticCurveTo(x - 150, H * 0.50 + sway, x - 196, H * 0.555 + sway * 1.6);
  ctx.quadraticCurveTo(x - 150, H * 0.585 + sway, x - 62, H * 0.565);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f6d34a"; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 238, H * 0.545 + sway * 1.4);
  ctx.quadraticCurveTo(x - 160, H * 0.555 + sway, x - 70, H * 0.545);
  ctx.stroke();
  ctx.strokeStyle = "#1f7a8c"; ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 266 + i * 5, H * 0.545 + sway * 1.6 + i * 3);
    ctx.lineTo(x - 284 + i * 5, H * 0.575 + sway * 1.6 + i * 3);
    ctx.stroke();
  }
  const sg2 = ctx.createLinearGradient(x - 84, 0, x + 84, 0);
  sg2.addColorStop(0, "#16616f"); sg2.addColorStop(0.5, "#2a94a8"); sg2.addColorStop(1, "#14525e");
  ctx.fillStyle = sg2;
  ctx.beginPath(); ctx.ellipse(x, H * 0.518, 86, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(10,60,70,0.5)"; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(x, H * 0.518, 86 - i * 9, 34 - i * 3, 0, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }
  // Head from behind: ears, hair mass with strands + highlight.
  const hx = x, hy = H * 0.435;
  ctx.fillStyle = "#e0a878";
  ctx.beginPath(); ctx.arc(hx - 66, hy + 12, 17, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 66, hy + 12, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(170,110,70,0.8)";
  ctx.beginPath(); ctx.arc(hx - 66, hy + 12, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 66, hy + 12, 8, 0, Math.PI * 2); ctx.fill();
  const hg = ctx.createRadialGradient(hx - 26, hy - 40, 18, hx, hy, 86);
  hg.addColorStop(0, "#7a4a2a"); hg.addColorStop(0.55, "#5a3620"); hg.addColorStop(1, "#3a2214");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(hx, hy, 72, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(46,28,16,0.75)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (0.08 + (i / 26) * 0.92);
    const sx2 = hx + Math.cos(a + Math.PI) * 30, sy2 = hy - 56 + (i % 5) * 7;
    ctx.beginPath();
    ctx.moveTo(sx2, sy2);
    ctx.quadraticCurveTo(hx + Math.cos(a + Math.PI) * 62, hy - 18, hx + Math.cos(a + Math.PI) * 68, hy + 46 + (i % 4) * 7);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(220,160,100,0.55)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(hx, hy, 60, Math.PI * 1.18, Math.PI * 1.62); ctx.stroke();
  // Hair tie + braid over the shoulder.
  ctx.fillStyle = "#d8402e";
  ctx.beginPath(); ctx.arc(hx + 52, hy + 52, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5a3620"; ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(hx + 52, hy + 56);
  ctx.quadraticCurveTo(hx + 92, hy + 118, hx + 76, hy + 186);
  ctx.stroke();
  ctx.strokeStyle = "rgba(220,160,100,0.5)"; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + 64 + i * 3, hy + 78 + i * 26);
    ctx.lineTo(hx + 88 - i * 2, hy + 92 + i * 26);
    ctx.stroke();
  }
  orb(ctx, x + 330, H * 0.875, time, frost, x + 272, H * 0.845);
  ctx.restore();
}
function orb(ctx, ox, oy, time, frost, handX, handY) {
  const bob = Math.sin(time * 2.2) * 4;
  oy += bob;
  ctx.strokeStyle = "#4a3520"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo((handX + ox) / 2, oy - 34, ox - 40, oy - 26);
  ctx.stroke();
  const glow = ctx.createRadialGradient(ox, oy, 8, ox, oy, 170);
  glow.addColorStop(0, frost ? "rgba(150,225,250,0.75)" : "rgba(255,214,110,0.8)");
  glow.addColorStop(1, frost ? "rgba(120,200,240,0)" : "rgba(255,180,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ox, oy, 170, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = frost ? "#8fdcf6" : "#ffb03a"; ctx.lineWidth = 7;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.7;
    const r1 = 62, r2 = 84 + Math.sin(time * 5 + i * 1.4) * 9;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * r1, oy + Math.sin(a) * r1);
    ctx.lineTo(ox + Math.cos(a) * r2, oy + Math.sin(a) * r2);
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(ox - 18, oy - 20, 6, ox, oy, 64);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.45, frost ? "#bdeafc" : "#ffe08a");
  core.addColorStop(0.8, frost ? "#54b4e0" : "#ffa63e");
  core.addColorStop(1, frost ? "#2c7fb4" : "#e07a1e");
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(ox, oy, 60, 0, Math.PI * 2); ctx.fill();
  // Inner swirl / snowflake face.
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 4;
  if (frost) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.3;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a) * 40, oy + Math.sin(a) * 40);
      ctx.moveTo(ox + Math.cos(a) * 26, oy + Math.sin(a) * 26);
      ctx.lineTo(ox + Math.cos(a + 0.7) * 36, oy + Math.sin(a + 0.7) * 36);
      ctx.moveTo(ox + Math.cos(a) * 26, oy + Math.sin(a) * 26);
      ctx.lineTo(ox + Math.cos(a - 0.7) * 36, oy + Math.sin(a - 0.7) * 36);
      ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.arc(ox, oy, 34, time * 0.8, time * 0.8 + 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(ox, oy, 20, -time * 1.1, -time * 1.1 + 4.0); ctx.stroke();
  }
  // Brass armillary rings with rivets.
  ctx.strokeStyle = "#6e5232"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(ox, oy, 64, 22, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(ox, oy, 22, 64, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e8c86e";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ox + Math.cos(a) * 64, oy + Math.sin(a) * 22 - Math.cos(a) * 11, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.ellipse(ox - 24, oy - 30, 15, 9, -0.7, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------- finishing
function particles(ctx, W, H, horizon, time, R) {
  for (let i = 0; i < 120; i++) {
    const fx = (R() * W + time * (12 + (i % 5) * 5)) % W;
    const fy = (R() * H + time * (26 + (i % 4) * 11)) % H;
    const thawed = fx < W * 0.60 - Math.max(0, fy - horizon) * 0.16;
    ctx.fillStyle = thawed ? "rgba(255,183,213,0.92)" : "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.ellipse(fx, fy, thawed ? 5 : 3.2, thawed ? 3 : 3.2, time + i, 0, Math.PI * 2);
    ctx.fill();
  }
}
function grade(ctx, W, H) {
  // Atmospheric depth: warm haze hugging the horizon, cool shade low.
  const hz = ctx.createLinearGradient(0, H * 0.30, 0, H * 0.58);
  hz.addColorStop(0, "rgba(255,232,190,0)");
  hz.addColorStop(0.55, "rgba(255,232,190,0.16)");
  hz.addColorStop(1, "rgba(255,232,190,0)");
  ctx.fillStyle = hz; ctx.fillRect(0, H * 0.30, W, H * 0.28);
  // Sun shaft raking in from the upper right.
  const shaft = ctx.createLinearGradient(W, 0, W * 0.34, H);
  shaft.addColorStop(0, "rgba(255,214,130,0.20)");
  shaft.addColorStop(0.45, "rgba(255,214,130,0.05)");
  shaft.addColorStop(1, "rgba(255,214,130,0)");
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(W * 0.86, 0); ctx.lineTo(W, 0); ctx.lineTo(W * 0.52, H); ctx.lineTo(W * 0.30, H);
  ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(W, 0, 0, H);
  g.addColorStop(0, "rgba(255,196,96,0.15)");
  g.addColorStop(0.5, "rgba(255,196,96,0)");
  g.addColorStop(1, "rgba(20,52,78,0.13)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.46, W / 2, H / 2, H * 1.02);
  vg.addColorStop(0, "rgba(10,24,34,0)");
  vg.addColorStop(1, "rgba(10,24,34,0.30)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // Painterly grain: deterministic speckle breaks flat vector fills.
  const R = rng(777001);
  for (let i = 0; i < 5200; i++) {
    const x = R() * W, y = R() * H;
    ctx.fillStyle = R() > 0.5 ? "rgba(255,252,240,0.055)" : "rgba(12,26,38,0.055)";
    ctx.fillRect(x, y, 1.7, 1.7);
  }
  // Short directional brush dabs in the sky and snow for texture.
  for (let i = 0; i < 260; i++) {
    const x = R() * W, y = R() * H * 0.36;
    ctx.strokeStyle = `rgba(255,255,255,${0.04 + R() * 0.05})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16 + R() * 30, y - 2); ctx.stroke();
  }
}
function signpost(ctx, W, H, region) {
  const sx = W * 0.918, sy = H - 66;
  ctx.fillStyle = "rgba(70,100,140,0.35)";
  ctx.beginPath(); ctx.ellipse(sx, sy + 4, 66, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5d4030"; ctx.fillRect(sx - 6, sy - 132, 12, 132);
  ctx.fillStyle = "#7a5a3c"; ctx.fillRect(sx - 6, sy - 132, 5, 132);
  board(ctx, sx, sy - 124, "☀ SUNSPIRE →");
  board(ctx, sx, sy - 80, `← ${region.name.toUpperCase()}`);
}
function board(ctx, cx, y, text) {
  ctx.font = "700 21px Georgia, serif";
  const w = ctx.measureText(text).width + 34;
  const g = ctx.createLinearGradient(0, y, 0, y + 36);
  g.addColorStop(0, "#f2e4c4"); g.addColorStop(1, "#dcc49c");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, 36, 7); ctx.fill();
  ctx.strokeStyle = "#7a5c3e"; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = "#43301e"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, cx, y + 19);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}
