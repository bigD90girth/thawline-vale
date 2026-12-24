// First-person vista on C: drop to the hauler's eyes and look east down the
// vale. Layered ridges, the Sunspire on the horizon, blossom in the near
// ground where you have thawed it, snow where you have not. It is the same
// world state, read from ground level instead of above.

import { regionAt, REGIONS } from "./data.js";

export function drawVista(ctx, W, H, state) {
  const { player, thaw, time } = state;
  const warmHere = thaw.warmthAt(player.x, player.y);
  const region = REGIONS[regionAt(player.x)];
  const horizon = H * 0.52;
  // Dawn sky, colder and greyer the deeper into the frozen east you stand.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, warmHere > 0.5 ? "#7ec3e8" : "#8fb2cc");
  sky.addColorStop(0.55, warmHere > 0.5 ? "#cfe9f2" : "#c3d6e4");
  sky.addColorStop(1, "#ffe3ae");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);
  // Sun low over the spire, with drifting cloud bands.
  const sunX = W * 0.68, sunY = horizon - 210;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  sg.addColorStop(0, "rgba(255,230,160,0.95)");
  sg.addColorStop(0.25, "rgba(255,205,110,0.55)");
  sg.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = sg;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 340 + time * (6 + i * 2)) % (W + 420)) - 210;
    const cy = 56 + i * 44;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120 + i * 14, 17 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 70, cy + 8, 84, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds over thawed ground only.
  if (warmHere > 0.4) {
    ctx.strokeStyle = "rgba(38,58,72,0.8)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 230 + time * 26) % (W + 160)) - 80;
      const by = 110 + (i % 3) * 52 + Math.sin(time * 2 + i) * 8;
      const flap = Math.sin(time * 9 + i * 2) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - 14, by - flap); ctx.quadraticCurveTo(bx, by + 4, bx + 14, by - flap);
      ctx.stroke();
    }
  }
  // Far ridge: snow peaks all the way across, blue with distance.
  ridge(ctx, W, horizon, 190, "#7e9fbc", "#eef6fc", 0.7);
  ridge(ctx, W, horizon, 128, "#5d84a4", "#dcebf6", 2.3);
  // The Sunspire itself, standing out of the ridge line.
  drawSpireSilhouette(ctx, W * 0.68, horizon + 6, state.tasks.every((t) => t.done), time);
  // Near hills: green where thawed, white where not, split on the diagonal.
  const splitX = W * (0.18 + warmHere * 0.55);
  ctx.fillStyle = "#e9f2f8";
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(W * 0.3, horizon - 66, W * 0.55, horizon - 26);
  ctx.quadraticCurveTo(W * 0.8, horizon - 70, W, horizon - 30);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#69a856";
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(W * 0.3, horizon - 66, splitX, horizon - 44);
  ctx.lineTo(splitX - 190, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#7fbc62";
  ctx.beginPath();
  ctx.moveTo(0, horizon + 90);
  ctx.quadraticCurveTo(W * 0.24, horizon + 40, splitX - 90, horizon + 120);
  ctx.lineTo(splitX - 260, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  // Golden shimmer on the front where green meets snow.
  ctx.strokeStyle = "rgba(255,190,80,0.85)"; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(splitX, horizon - 44);
  ctx.quadraticCurveTo(splitX - 90, horizon + 120, splitX - 210, H);
  ctx.stroke();
  // The old road running away from your boots toward the tower.
  ctx.fillStyle = "#c9a86e";
  ctx.beginPath();
  ctx.moveTo(W * 0.40, H); ctx.lineTo(W * 0.635, horizon + 6);
  ctx.lineTo(W * 0.685, horizon + 6); ctx.lineTo(W * 0.66, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(233,242,248,0.92)";
  ctx.beginPath();
  ctx.moveTo(W * 0.60, H); ctx.lineTo(W * 0.668, horizon + 30);
  ctx.lineTo(W * 0.688, horizon + 30); ctx.lineTo(W * 0.66, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,110,0.95)"; ctx.lineWidth = 5;
  ctx.setLineDash([30, 26]); ctx.lineDashOffset = -time * 40;
  ctx.beginPath(); ctx.moveTo(W * 0.53, H); ctx.lineTo(W * 0.66, horizon + 8); ctx.stroke();
  ctx.setLineDash([]);
  // River glinting off to the left where the falls run again.
  if (thaw.isThawed(1900, 900)) {
    ctx.strokeStyle = "rgba(120,205,240,0.9)"; ctx.lineWidth = 15; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(W * 0.06, H);
    ctx.quadraticCurveTo(W * 0.20, horizon + 150, W * 0.34, horizon + 44);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 4;
    ctx.setLineDash([22, 30]); ctx.lineDashOffset = -time * 90;
    ctx.beginPath();
    ctx.moveTo(W * 0.06, H);
    ctx.quadraticCurveTo(W * 0.20, horizon + 150, W * 0.34, horizon + 44);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Foreground trees framing the shot: blossom left (thawed), pine right.
  vistaTree(ctx, -64, H + 36, 1.45, warmHere > 0.35 ? "blossom" : "pine", time, 1);
  vistaTree(ctx, 150, H + 66, 0.95, warmHere > 0.5 ? "blossom" : "leaf", time, 2);
  vistaTree(ctx, W + 58, H + 40, 1.5, "pine", time, 3);
  vistaTree(ctx, W - 158, H + 72, 0.9, warmHere > 0.75 ? "blossom" : "pine", time, 4);
  vistaTree(ctx, W * 0.30, horizon + 128, 0.85, warmHere > 0.4 ? "blossom" : "pine", time, 5);
  vistaTree(ctx, W * 0.86, horizon + 104, 0.8, "pine", time, 6);
  // Grass and flowers at your feet on thawed ground, snow sparkle on frozen.
  for (let i = 0; i < 90; i++) {
    const gx = ((i * 173) % W), gy = horizon + 90 + ((i * 97) % (H - horizon - 110));
    const thawedSide = gx < splitX - (gy - horizon) * 0.42;
    if (thawedSide) {
      ctx.strokeStyle = "rgba(46,110,52,0.8)"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 5, gy - 15);
      ctx.moveTo(gx + 6, gy); ctx.lineTo(gx + 8, gy - 18);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.fillStyle = ["#f6d34a", "#f28bb4", "#ffffff"][i % 3];
        ctx.beginPath(); ctx.arc(gx + 3, gy - 17, 4.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (i % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath(); ctx.arc(gx, gy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Signpost at the roadside, naming where you stand and where you are going.
  const sx = W * 0.735, sy = H - 118;
  ctx.fillStyle = "#5d4030"; ctx.fillRect(sx - 6, sy - 150, 12, 150);
  signBoard(ctx, sx, sy - 138, `☀ SUNSPIRE →`, "#43301e", "#f4ead2");
  signBoard(ctx, sx, sy - 92, `← ${region.name.toUpperCase()}`, "#43301e", "#e8dcc0");
  // The Thawheart at your feet, rope running out of frame to your hands.
  const ox = W * 0.5, oy = H - 94 + Math.sin(time * 2.2) * 4;
  const og = ctx.createRadialGradient(ox, oy, 6, ox, oy, 190);
  og.addColorStop(0, "rgba(255,214,110,0.75)");
  og.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(ox, oy, 190, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#6e5136"; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ox - 30, oy - 38); ctx.quadraticCurveTo(W * 0.36, H - 30, W * 0.30, H + 8);
  ctx.moveTo(ox + 30, oy - 38); ctx.quadraticCurveTo(W * 0.64, H - 30, W * 0.70, H + 8);
  ctx.stroke();
  ctx.strokeStyle = "#ffb03a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.7;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * 52, oy + Math.sin(a) * 52);
    ctx.lineTo(ox + Math.cos(a) * (70 + Math.sin(time * 5 + i) * 7), oy + Math.sin(a) * (70 + Math.sin(time * 5 + i) * 7));
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(ox - 14, oy - 16, 5, ox, oy, 54);
  core.addColorStop(0, "#fff6d8"); core.addColorStop(0.55, "#ffd76e"); core.addColorStop(1, "#ff9a2e");
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(ox, oy, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(ox, oy, 54, 19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(ox, oy, 19, 54, 0, 0, Math.PI * 2); ctx.stroke();
  // Falling snow on the frozen side, petals on the thawed side.
  for (let i = 0; i < 70; i++) {
    const fx = (i * 211 + time * (14 + (i % 5) * 6)) % W;
    const fy = (i * 131 + time * (34 + (i % 4) * 12)) % H;
    const thawedSide = fx < splitX - Math.max(0, fy - horizon) * 0.42;
    ctx.fillStyle = thawedSide ? "rgba(255,190,215,0.9)" : "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.ellipse(fx, fy, thawedSide ? 5 : 3, thawedSide ? 3 : 3, time + i, 0, Math.PI * 2);
    ctx.fill();
  }
  // Vignette to seat the eye.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(10,24,34,0)");
  vg.addColorStop(1, "rgba(10,24,34,0.34)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function ridge(ctx, W, horizon, height, colour, snow, phase) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const peaks = [];
  for (let i = 0; i <= 8; i++) {
    const x = (i / 8) * W;
    const y = horizon - height * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + phase)));
    peaks.push([x, y]);
    ctx.lineTo(x, y);
    if (i < 8) ctx.lineTo(x + W / 16, horizon - height * 0.30);
  }
  ctx.lineTo(W, horizon);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = snow;
  for (const [x, y] of peaks) {
    if (y > horizon - height * 0.72) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 34, y + 44); ctx.lineTo(x - 12, y + 34);
    ctx.lineTo(x + 4, y + 48); ctx.lineTo(x + 20, y + 32); ctx.lineTo(x + 36, y + 46);
    ctx.closePath(); ctx.fill();
  }
}

function drawSpireSilhouette(ctx, x, baseY, lit, time) {
  const grad = ctx.createLinearGradient(x - 44, baseY, x + 44, baseY);
  grad.addColorStop(0, "#8a7454"); grad.addColorStop(0.5, "#c9b18c"); grad.addColorStop(1, "#77603f");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 46, baseY); ctx.lineTo(x - 25, baseY - 268);
  ctx.lineTo(x + 25, baseY - 268); ctx.lineTo(x + 46, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? "#ffd76e" : "#3c5a74";
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 7, baseY - 84 - i * 46, 14, 22);
  ctx.fillStyle = "#b5502f";
  ctx.beginPath();
  ctx.moveTo(x - 36, baseY - 268); ctx.lineTo(x, baseY - 292); ctx.lineTo(x + 36, baseY - 268);
  ctx.closePath(); ctx.fill();
  if (lit) {
    const g = ctx.createRadialGradient(x, baseY - 332, 5, x, baseY - 332, 120);
    g.addColorStop(0, "rgba(255,205,90,0.9)"); g.addColorStop(1, "rgba(255,205,90,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, baseY - 332, 120, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? "#ffc93e" : "#cfe2f0";
  ctx.beginPath(); ctx.arc(x, baseY - 332, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lit ? "#e08a1e" : "#8fb0c8"; ctx.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (lit ? time * 0.25 : 0);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 40, baseY - 332 + Math.sin(a) * 40);
    ctx.lineTo(x + Math.cos(a) * 56, baseY - 332 + Math.sin(a) * 56);
    ctx.stroke();
  }
}

function vistaTree(ctx, x, baseY, s, kind, time, seed) {
  ctx.fillStyle = "#5d4030";
  ctx.fillRect(x - 7 * s, baseY - 92 * s, 14 * s, 92 * s);
  if (kind === "pine") {
    for (let tier = 0; tier < 3; tier++) {
      const w = (118 - tier * 28) * s, top = baseY - (300 - tier * 74) * s, base = baseY - (78 + tier * 62) * s;
      ctx.fillStyle = tier % 2 ? "#2c5f63" : "#37707a";
      ctx.beginPath();
      ctx.moveTo(x, top); ctx.lineTo(x - w / 2, base); ctx.lineTo(x + w / 2, base);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(244,250,255,0.92)";
      ctx.beginPath();
      ctx.moveTo(x, top); ctx.lineTo(x - w * 0.27, top + (base - top) * 0.44);
      ctx.lineTo(x + w * 0.27, top + (base - top) * 0.44);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const blossom = kind === "blossom";
    const blobs = [[0, -190, 96], [-72, -140, 66], [72, -146, 68], [0, -116, 74], [-38, -222, 58], [42, -226, 56]];
    for (const [ox, oy, r] of blobs) {
      ctx.fillStyle = blossom ? "#f0a0bf" : "#3e9e57";
      ctx.beginPath(); ctx.arc(x + ox * s, baseY + oy * s, r * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = blossom ? "rgba(255,218,234,0.85)" : "rgba(140,220,140,0.5)";
      ctx.beginPath(); ctx.arc(x + (ox - 22) * s, baseY + (oy - 26) * s, r * 0.55 * s, 0, Math.PI * 2); ctx.fill();
    }
    if (blossom) {
      ctx.fillStyle = "rgba(255,196,220,0.95)";
      for (let i = 0; i < 9; i++) {
        const px = x + Math.sin(time * 1.3 + seed * 9 + i * 1.9) * 110 * s;
        const py = baseY - 90 * s + ((time * 26 + i * 37 + seed * 50) % 120) * s;
        ctx.beginPath(); ctx.ellipse(px, py, 6 * s, 3.6 * s, time + i, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function signBoard(ctx, x, y, text, ink, board) {
  ctx.font = "700 25px Georgia, serif";
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = board;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 23, w, 46, 9); ctx.fill();
  ctx.strokeStyle = "#8a6f42"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 23, w, 46, 9); ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 1);
}
