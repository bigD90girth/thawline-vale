// First-person vista on C: drop to the hauler's eyes and look east down the
// vale. Layered ridges, the Sunspire on the horizon, blossom in the near
// ground where you have thawed it, snow where you have not. It is the same
// world state, read from ground level instead of above.

import { regionAt, REGIONS } from "./data.js";

export function drawVista(ctx, W, H, state) {
  const { player, thaw, time } = state;
  const warmHere = thaw.warmthAt(player.x, player.y);
  const region = REGIONS[regionAt(player.x)];
  const horizon = H * 0.46; // RDR2: low horizon, landscape owns the frame
  // Dawn sky, colder and greyer the deeper into the frozen east you stand.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, warmHere > 0.5 ? "#3f9fd8" : "#6f9fc4");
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
  ridge(ctx, W, horizon, 190, "#8fb0cc", "#eef6fc", 0.7);
  fogBand(ctx, W, horizon - 92, 64, 0.34);
  ridge(ctx, W, horizon, 128, "#5d84a4", "#dcebf6", 2.3);
  fogBand(ctx, W, horizon - 40, 52, 0.26);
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
  ctx.fillStyle = "#4da344";
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(W * 0.3, horizon - 66, splitX, horizon - 44);
  ctx.lineTo(splitX - 190, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#63c24e";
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
  drawSeasonLake(ctx, W, horizon, splitX, time);
  // Foreground trees framing the shot: blossom left (thawed), pine right.
  vistaTree(ctx, -110, H + 36, 1.15, warmHere > 0.35 ? "blossom" : "pine", time, 1);
  vistaTree(ctx, 96, H + 90, 0.7, warmHere > 0.5 ? "blossom" : "leaf", time, 2);
  vistaTree(ctx, W + 58, H + 40, 1.5, "pine", time, 3);
  vistaTree(ctx, W - 158, H + 72, 0.9, "pine", time, 4);
  vistaTree(ctx, W * 0.375, horizon + 96, 0.62, warmHere > 0.4 ? "blossom" : "pine", time, 5);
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
  const sx = W * 0.885, sy = H - 118;
  ctx.fillStyle = "#5d4030"; ctx.fillRect(sx - 6, sy - 150, 12, 150);
  signBoard(ctx, sx, sy - 138, `☀ SUNSPIRE →`, "#43301e", "#f4ead2");
  signBoard(ctx, sx, sy - 92, `← ${region.name.toUpperCase()}`, "#43301e", "#e8dcc0");
  // The Thawheart at your feet, rope running out of frame to your hands.
  const ox = W * 0.47, oy = H - 150 + Math.sin(time * 2.2) * 4;
  const og = ctx.createRadialGradient(ox, oy, 6, ox, oy, 190);
  og.addColorStop(0, "rgba(255,214,110,0.75)");
  og.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(ox, oy, 190, 0, Math.PI * 2); ctx.fill();
  // Rope runs to the hauler's hand, lower-left foreground.
  ctx.strokeStyle = "#4a3520"; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(ox - 34, oy - 30); ctx.quadraticCurveTo(W * 0.33, H - 190, W * 0.235, H - 215);
  ctx.stroke();
  const frost = state.polarity === "frost";
  ctx.strokeStyle = frost ? "#7fd4f2" : "#ffb03a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.7;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * 52, oy + Math.sin(a) * 52);
    ctx.lineTo(ox + Math.cos(a) * (70 + Math.sin(time * 5 + i) * 7), oy + Math.sin(a) * (70 + Math.sin(time * 5 + i) * 7));
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(ox - 14, oy - 16, 5, ox, oy, 54);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.55, frost ? "#aee6fa" : "#ffd76e");
  core.addColorStop(1, frost ? "#3fa8d8" : "#ff9a2e");
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(ox, oy, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(ox, oy, 54, 19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(ox, oy, 19, 54, 0, 0, Math.PI * 2); ctx.stroke();
  drawHaulerShoulder(ctx, W, H, time);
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
  drawForegroundProps(ctx, W, H, time);
  // Warm directional grade: sun wash from upper right, cool shade below.
  const grade = ctx.createLinearGradient(W, 0, 0, H);
  grade.addColorStop(0, "rgba(255,196,96,0.16)");
  grade.addColorStop(0.5, "rgba(255,196,96,0)");
  grade.addColorStop(1, "rgba(24,58,84,0.14)");
  ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H);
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

// The dual-season lake mid-frame: open water + sailboat on the thawed
// side, ice road + sled on the frozen side, seam running to the horizon.
function drawSeasonLake(ctx, W, horizon, splitX, time) {
  const y = horizon + 64, h = 104;
  ctx.fillStyle = "#2e8fc7";
  ctx.beginPath();
  ctx.moveTo(W * 0.28, y + h); ctx.lineTo(W * 0.38, y);
  ctx.lineTo(splitX - 60, y); ctx.lineTo(splitX - 150, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 5; i++) ctx.fillRect(W * 0.34 + i * 52, y + 18 + (i % 3) * 22, 34, 4);
  // Sun glitter + sail reflection: water reads as a surface, not a swatch.
  for (let i = 0; i < 26; i++) {
    const gx = W * 0.36 + ((i * 67) % (W * 0.24)), gy = y + 10 + ((i * 29) % (h - 18));
    ctx.fillStyle = `rgba(255,236,170,${0.25 + (i % 4) * 0.14})`;
    ctx.fillRect(gx, gy, 16 + (i % 3) * 12, 3);
  }
  ctx.fillStyle = "#eef7fc";
  ctx.beginPath();
  ctx.moveTo(splitX - 150, y + h); ctx.lineTo(splitX - 60, y);
  ctx.lineTo(W * 0.92, y); ctx.lineTo(W * 0.98, y + h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,190,80,0.95)"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(splitX - 60, y); ctx.lineTo(splitX - 150, y + h); ctx.stroke();
  // Boat under sail, thawed side.
  const bx = W * 0.46, by = y + 58 + Math.sin(time * 1.8) * 3;
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath(); ctx.moveTo(bx - 52, by); ctx.lineTo(bx + 56, by); ctx.lineTo(bx + 34, by + 22); ctx.lineTo(bx - 34, by + 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5d4030"; ctx.fillRect(bx - 3, by - 96, 6, 96);
  ctx.fillStyle = "#fff6e0";
  ctx.beginPath(); ctx.moveTo(bx + 6, by - 94); ctx.lineTo(bx + 6, by - 8); ctx.lineTo(bx + 62, by - 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.moveTo(bx - 6, by - 84); ctx.lineTo(bx - 6, by - 8); ctx.lineTo(bx - 46, by - 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,246,224,0.35)";
  ctx.beginPath(); ctx.moveTo(bx + 4, by + 26); ctx.lineTo(bx + 44, by + 26); ctx.lineTo(bx + 8, by + 62); ctx.closePath(); ctx.fill();
  // Sled + driver flying the ice road, frozen side.
  const sx2 = W * 0.74, sy2 = y + 52;
  ctx.strokeStyle = "#8a5a30"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx2 - 58, sy2 + 26); ctx.lineTo(sx2 + 62, sy2 + 26);
  ctx.quadraticCurveTo(sx2 + 82, sy2 + 24, sx2 + 84, sy2 + 6); ctx.stroke();
  ctx.fillStyle = "#a03a2a"; ctx.fillRect(sx2 - 44, sy2 + 8, 92, 14);
  ctx.fillStyle = "#c0392b";
  ctx.beginPath(); ctx.roundRect(sx2 - 16, sy2 - 52, 40, 62, 14); ctx.fill();
  ctx.fillStyle = "#e8b08a"; ctx.beginPath(); ctx.arc(sx2 + 4, sy2 - 66, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5d4030"; ctx.beginPath(); ctx.arc(sx2 + 4, sy2 - 74, 17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#2e7d74"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(sx2 - 8, sy2 - 44); ctx.quadraticCurveTo(sx2 - 52, sy2 - 40, sx2 - 78, sy2 - 54); ctx.stroke();
}

// GTA/Witcher over-the-shoulder: the hauler huge in the lower-left third,
// back to camera, scarf flying, one hand on the orb rope, vista ahead.
function drawHaulerShoulder(ctx, W, H, time) {
  const x = W * 0.185, base = H + 30, bob = Math.sin(time * 2.2) * 4;
  // Soft shadow seat.
  ctx.fillStyle = "rgba(20,40,30,0.28)";
  ctx.beginPath(); ctx.ellipse(x + 30, H - 18, 190, 30, 0, 0, Math.PI * 2); ctx.fill();
  // Coat: big tapered back, warm red against green/snow.
  const coat = ctx.createLinearGradient(x - 130, base - 430, x + 150, base);
  coat.addColorStop(0, "#d64533"); coat.addColorStop(0.6, "#b53327"); coat.addColorStop(1, "#7e2118");
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 138, base);
  ctx.quadraticCurveTo(x - 128, base - 300 + bob, x - 62, base - 392 + bob);
  ctx.quadraticCurveTo(x + 10, base - 438 + bob, x + 84, base - 390 + bob);
  ctx.quadraticCurveTo(x + 150, base - 290 + bob, x + 158, base);
  ctx.closePath(); ctx.fill();
  // Belt + pack strap across the back.
  ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(x - 92, base - 330 + bob); ctx.lineTo(x + 104, base - 150 + bob); ctx.stroke();
  ctx.fillStyle = "#6e4a26"; ctx.fillRect(x - 140, base - 128 + bob, 292, 30);
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(x - 16, base - 124 + bob, 36, 22);
  // Right arm reaching forward-down to the orb rope.
  ctx.strokeStyle = "#a52f22"; ctx.lineWidth = 52; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 96, base - 350 + bob);
  ctx.quadraticCurveTo(x + 190, base - 300 + bob, x + 218, base - 228 + bob);
  ctx.stroke();
  ctx.fillStyle = "#e8b08a";
  ctx.beginPath(); ctx.arc(x + 222, base - 222 + bob, 24, 0, Math.PI * 2); ctx.fill();
  // Head from behind: hair, ears, teal scarf flying left in the wind.
  const hy = base - 468 + bob;
  ctx.strokeStyle = "#2e7d74"; ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(x - 30, hy + 52);
  ctx.quadraticCurveTo(x - 150, hy + 30 + Math.sin(time * 3.1) * 12, x - 218, hy + 74 + Math.sin(time * 2.6) * 16);
  ctx.stroke();
  ctx.fillStyle = "#e8b08a";
  ctx.beginPath(); ctx.arc(x - 56, hy + 8, 15, 0, Math.PI * 2); ctx.arc(x + 56, hy + 8, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4a2e1c";
  ctx.beginPath(); ctx.arc(x, hy, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#63402a";
  ctx.beginPath(); ctx.ellipse(x - 18, hy - 26, 40, 26, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2e7d74";
  ctx.beginPath(); ctx.roundRect(x - 58, hy + 40, 116, 34, 16); ctx.fill();
}

function fogBand(ctx, W, y, h, alpha) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(226,240,248,0)");
  g.addColorStop(0.5, `rgba(226,240,248,${alpha})`);
  g.addColorStop(1, "rgba(226,240,248,0)");
  ctx.fillStyle = g; ctx.fillRect(0, y, W, h);
}

// Foreground framing: rocks, grass clumps and flowers at the frame edges,
// varied scale — the near layer GTA/RDR2 shots use to seat the camera.
function drawForegroundProps(ctx, W, H, time) {
  for (let i = 0; i < 46; i++) {
    const left = i % 2 === 0;
    const x = left ? (i * 37) % (W * 0.16) : W * 0.97 - ((i * 41) % (W * 0.07));
    const y = H - 18 - ((i * 53) % 74), s = 0.7 + (i % 5) * 0.22;
    ctx.strokeStyle = "rgba(38,104,48,0.9)"; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let b = -2; b <= 2; b++) {
      ctx.moveTo(x + b * 7 * s, y);
      ctx.quadraticCurveTo(x + b * 10 * s, y - 26 * s, x + (b * 13 + Math.sin(time * 2 + i) * 3) * s, y - 44 * s);
    }
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = ["#f6d34a", "#f28bb4", "#ffffff"][i % 3];
      ctx.beginPath(); ctx.arc(x, y - 46 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const [x, y, s] of [[W * 0.06, H - 30, 1.2], [W * 0.94, H - 44, 1.5], [W * 0.88, H - 16, 0.9]]) {
    ctx.fillStyle = "rgba(24,44,54,0.25)";
    ctx.beginPath(); ctx.ellipse(x + 14, y + 8, 64 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7d8a94";
    ctx.beginPath();
    ctx.moveTo(x - 58 * s, y); ctx.lineTo(x - 30 * s, y - 46 * s); ctx.lineTo(x + 12 * s, y - 58 * s);
    ctx.lineTo(x + 54 * s, y - 22 * s); ctx.lineTo(x + 62 * s, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#9fb2bc";
    ctx.beginPath();
    ctx.moveTo(x - 30 * s, y - 46 * s); ctx.lineTo(x + 12 * s, y - 58 * s); ctx.lineTo(x + 20 * s, y - 18 * s);
    ctx.lineTo(x - 18 * s, y - 14 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(246,251,255,0.9)";
    ctx.beginPath(); ctx.ellipse(x - 6 * s, y - 52 * s, 30 * s, 8 * s, -0.15, 0, Math.PI * 2); ctx.fill();
  }
}
