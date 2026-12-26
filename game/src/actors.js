// Everything that moves: the hauler, the two-season orb on its rope, the sled
// and boat you cross the vale with, and the wolves who object to summer.

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(24,44,54,0.32)";
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

// The Thawheart: a caged little sun you haul behind you. Its glow is the
// thaw radius made visible, so the player can see exactly what they melt.
export function drawOrb(ctx, orb, time, radius, polarity = "thaw") {
  const frost = polarity === "frost";
  const bob = Math.sin(time * 2.2) * 4;
  const x = orb.x, y = orb.y - 34 + bob;
  const g = ctx.createRadialGradient(x, y, 6, x, y, radius);
  if (frost) {
    g.addColorStop(0, "rgba(190,232,255,0.55)");
    g.addColorStop(0.45, "rgba(120,200,250,0.22)");
    g.addColorStop(1, "rgba(110,190,245,0)");
  } else {
    g.addColorStop(0, "rgba(255,214,110,0.50)");
    g.addColorStop(0.45, "rgba(255,176,72,0.20)");
    g.addColorStop(1, "rgba(255,160,60,0)");
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  shadow(ctx, orb.x, orb.y + 8, 30, 9);
  // The front ring where the orb's season meets the other one.
  ctx.strokeStyle = frost ? "rgba(150,220,255,0.75)" : "rgba(255,196,92,0.55)";
  ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
  ctx.beginPath(); ctx.ellipse(orb.x, orb.y + 6, radius * 0.94, radius * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (frost) {
    // A caged winter: crystal shards instead of rays, snow falling out of it.
    ctx.strokeStyle = "#5db9ec"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - time * 0.45;
      const r0 = 30, r1 = 52 + Math.sin(time * 4 + i * 2.1) * 5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      ctx.moveTo(x + Math.cos(a + 0.32) * (r1 - 12), y + Math.sin(a + 0.32) * (r1 - 12));
      ctx.lineTo(x + Math.cos(a) * (r1 - 4), y + Math.sin(a) * (r1 - 4));
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(x - 10, y - 12, 4, x, y, 36);
    core.addColorStop(0, "#eaf7ff"); core.addColorStop(0.5, "#7cc7ee"); core.addColorStop(1, "#1f7fc4");
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    // Snowflake face, big enough to read at thumbnail size.
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5.5;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + time * 0.3;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * 20, y - Math.sin(a) * 20);
      ctx.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (let i = 0; i < 12; i++) {
      const t = (time * 0.4 + i / 12) % 1;
      const ex = x + Math.sin(i * 2.7 + time * 1.6) * (18 + t * 44);
      ctx.globalAlpha = 1 - t * 0.7;
      ctx.beginPath(); ctx.arc(ex, y - 6 + t * 86, 3.2 - t * 1.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Rays.
    ctx.strokeStyle = "#ffb03a"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 0.7;
      const r0 = 34, r1 = 48 + Math.sin(time * 5 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(x - 10, y - 12, 4, x, y, 36);
    core.addColorStop(0, "#fff6d8"); core.addColorStop(0.55, "#ffd76e"); core.addColorStop(1, "#ff9a2e");
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    // Rising embers.
    ctx.fillStyle = "rgba(255,190,90,0.9)";
    for (let i = 0; i < 10; i++) {
      const t = (time * 0.5 + i / 10) % 1;
      const ex = x + Math.sin(i * 2.4 + time * 2) * (16 + t * 30);
      ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(ex, y - 20 - t * 74, 3.4 - t * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Iron cage bands the hauler actually pulls on, either season up.
  ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, 36, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, 13, 36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#5a4632";
  ctx.beginPath(); ctx.arc(x, y - 40, 7, 0, Math.PI * 2); ctx.fill();
}

export function drawRope(ctx, player, orb, time) {
  const hx = player.x - player.face * 14, hy = player.y - 46;
  const ox = orb.x, oy = orb.y - 72 + Math.sin(time * 2.2) * 4;
  ctx.strokeStyle = "#6e5136"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo((hx + ox) / 2, Math.max(hy, oy) + 26, ox, oy);
  ctx.stroke();
}

// The hauler: rust-red cloak, teal scarf, pack and staff. Big enough to read
// at thumbnail size, because the cover duel is won or lost on that.
export function drawPlayer(ctx, p, time) {
  const moving = p.speed > 8;
  const step = moving ? Math.sin(time * (p.mode === "foot" ? 11 : 5)) : 0;
  const bob = moving && p.mode === "foot" ? Math.abs(Math.sin(time * 11)) * 4 : Math.sin(time * 2) * 1.6;
  const x = p.x, y = p.y - bob;
  shadow(ctx, p.x, p.y + 8, 26, 9);
  if (p.mode === "sled") drawSled(ctx, p.x, p.y + 6, p.face, time);
  if (p.mode === "boat") drawBoat(ctx, p.x, p.y + 12, p.face, time, true, 1.28);
  const lift = p.mode === "boat" ? -34 : p.mode === "sled" ? -12 : 0;
  ctx.save();
  ctx.translate(x, y + lift);
  ctx.scale(p.face, 1);
  // Legs and boots.
  if (p.mode === "foot") {
    ctx.strokeStyle = "#43352a"; ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-6 + step * 15, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -34); ctx.lineTo(7 - step * 15, -4); ctx.stroke();
    ctx.fillStyle = "#2e2119";
    ctx.fillRect(-13 + step * 15, -9, 17, 8);
    ctx.fillRect(1 - step * 15, -9, 17, 8);
  }
  // Cloak: the big rust-red shape that carries the silhouette.
  const flutter = Math.sin(time * 6) * 4 - p.speed * 0.02;
  const cloak = ctx.createLinearGradient(0, -96, 0, -18);
  cloak.addColorStop(0, "#d8542e"); cloak.addColorStop(1, "#9c3319");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-4, -98);
  ctx.quadraticCurveTo(-30 - flutter, -70, -34 - flutter * 1.6, -22 + Math.abs(step) * 3);
  ctx.quadraticCurveTo(-14, -30, 0, -24);
  ctx.quadraticCurveTo(16, -30, 26, -24);
  ctx.quadraticCurveTo(28, -68, 12, -96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,190,120,0.35)";
  ctx.beginPath();
  ctx.moveTo(-4, -98); ctx.quadraticCurveTo(-20 - flutter, -70, -24 - flutter, -30);
  ctx.quadraticCurveTo(-10, -62, 2, -94); ctx.closePath(); ctx.fill();
  // Belt, pack, satchel.
  ctx.fillStyle = "#5d4030"; ctx.fillRect(-17, -52, 36, 9);
  ctx.fillStyle = "#ffd76e"; ctx.fillRect(2, -52, 10, 9);
  ctx.fillStyle = "#7a5a34";
  ctx.beginPath(); ctx.roundRect(-30, -88, 20, 30, 6); ctx.fill();
  ctx.fillStyle = "#a87f4a"; ctx.fillRect(-30, -88, 20, 9);
  // Arms: one hauling the rope behind, one holding the staff ahead.
  ctx.strokeStyle = "#b8451f"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-8, -84); ctx.lineTo(-26, -58 + step * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -84); ctx.lineTo(26, -62 - step * 5); ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath(); ctx.arc(-27, -56 + step * 5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(27, -60 - step * 5, 7, 0, Math.PI * 2); ctx.fill();
  // Staff with a little lantern.
  ctx.strokeStyle = "#6e5136"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(30, -104); ctx.lineTo(24, -6); ctx.stroke();
  const lg = ctx.createRadialGradient(32, -96, 2, 32, -96, 30);
  lg.addColorStop(0, "rgba(255,214,110,0.9)"); lg.addColorStop(1, "rgba(255,214,110,0)");
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(32, -96, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffcf6e"; ctx.fillRect(26, -104, 12, 15);
  ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 2; ctx.strokeRect(26, -104, 12, 15);
  // Head, hood, scarf.
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath(); ctx.arc(3, -108, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8c2f16";
  ctx.beginPath();
  ctx.arc(0, -112, 19, Math.PI * 0.85, Math.PI * 2.05);
  ctx.quadraticCurveTo(-20, -92, -10, -90);
  ctx.quadraticCurveTo(-4, -104, 8, -122);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2e2119";
  ctx.beginPath(); ctx.arc(11, -108, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1f7a72"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-12, -94); ctx.quadraticCurveTo(4, -86, 17, -93); ctx.stroke();
  ctx.strokeStyle = "#27a398"; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-12, -92);
  ctx.quadraticCurveTo(-30 - flutter * 2, -84, -38 - flutter * 2.4, -66 + Math.sin(time * 7) * 4);
  ctx.stroke();
  ctx.restore();
}

export function drawSled(ctx, x, y, face, time) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  shadow(ctx, 0, 8, 52, 11);
  ctx.strokeStyle = "#7a8a96"; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (const dy of [-4, 9]) {
    ctx.beginPath();
    ctx.moveTo(-52, dy); ctx.lineTo(38, dy);
    ctx.quadraticCurveTo(58, dy, 60, dy - 14);
    ctx.stroke();
  }
  ctx.fillStyle = "#9a6a3e";
  for (let i = 0; i < 5; i++) ctx.fillRect(-44 + i * 19, -14, 15, 17);
  ctx.fillStyle = "#b8451f"; ctx.fillRect(-46, -20, 92, 8);
  // Supplies strapped behind the seat.
  ctx.fillStyle = "#7a5a34"; ctx.fillRect(-48, -38, 24, 20);
  ctx.fillStyle = "#3e7a8a"; ctx.beginPath(); ctx.arc(-36, -42, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawBoat(ctx, x, y, face, time, wake = false, s = 1) {
  ctx.save(); ctx.translate(x, y + Math.sin(time * 2.4) * 3); ctx.scale(face * s, s);
  if (wake) {
    ctx.strokeStyle = "rgba(235,250,255,0.65)"; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-58 - i * 30, 12, 26 + i * 16, 7 + i * 3, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }
  shadow(ctx, 0, 16, 66, 13);
  // Hull.
  const hull = ctx.createLinearGradient(0, -26, 0, 18);
  hull.addColorStop(0, "#a8743f"); hull.addColorStop(1, "#6e4a26");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-70, -18); ctx.lineTo(52, -18);
  ctx.quadraticCurveTo(84, -14, 88, -34);
  ctx.quadraticCurveTo(60, 14, 18, 18);
  ctx.lineTo(-42, 18);
  ctx.quadraticCurveTo(-68, 8, -70, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(60,38,20,0.55)"; ctx.lineWidth = 3;
  for (const yy of [-6, 5]) { ctx.beginPath(); ctx.moveTo(-64, yy); ctx.lineTo(62, yy - 3); ctx.stroke(); }
  ctx.fillStyle = "#c99a5b"; ctx.fillRect(-72, -24, 128, 9);
  // Mast and the sun-marked sail.
  ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(2, -138); ctx.stroke();
  const billow = Math.sin(time * 2.8) * 7;
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath();
  ctx.moveTo(6, -134);
  ctx.quadraticCurveTo(58 + billow, -96, 52, -34);
  ctx.lineTo(6, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8dcc0";
  ctx.beginPath();
  ctx.moveTo(-2, -126);
  ctx.quadraticCurveTo(-44 - billow * 0.6, -92, -38, -36);
  ctx.lineTo(-2, -32);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8862e";
  ctx.beginPath(); ctx.arc(30, -82, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#e8862e"; ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(30 + Math.cos(a) * 19, -82 + Math.sin(a) * 19);
    ctx.lineTo(30 + Math.cos(a) * 27, -82 + Math.sin(a) * 27);
    ctx.stroke();
  }
  // Pennant.
  ctx.fillStyle = "#d8542e";
  ctx.beginPath();
  ctx.moveTo(2, -138); ctx.lineTo(34 + billow, -130); ctx.lineTo(2, -120);
  ctx.closePath(); ctx.fill();
  // Lantern at the stern, crates in the bow.
  ctx.fillStyle = "#ffcf6e"; ctx.fillRect(-76, -48, 11, 14);
  ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 2; ctx.strokeRect(-76, -48, 11, 14);
  ctx.fillStyle = "#b08a54"; ctx.fillRect(38, -38, 24, 22);
  ctx.restore();
}

export function drawWolf(ctx, wolf, time) {
  const run = Math.sin(time * 13 + wolf.seed * 20);
  ctx.save(); ctx.translate(wolf.x, wolf.y); ctx.scale(wolf.face, 1);
  shadow(ctx, 0, 6, 34, 9);
  ctx.strokeStyle = "#5a6672"; ctx.lineWidth = 8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(-22 + run * 12, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16, -18); ctx.lineTo(20 - run * 12, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-30, -34); ctx.quadraticCurveTo(-52, -44, -56, -26 + run * 4); ctx.stroke();
  const body = ctx.createLinearGradient(0, -52, 0, -14);
  body.addColorStop(0, "#7d8b98"); body.addColorStop(1, "#525f6c");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -32, 38, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8eef2";
  ctx.beginPath(); ctx.ellipse(4, -22, 26, 10, 0, 0, Math.PI); ctx.fill();
  // Head, ears, muzzle, amber eye.
  ctx.fillStyle = "#6b7a88";
  ctx.beginPath(); ctx.arc(38, -46, 17, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -58); ctx.lineTo(32, -76); ctx.lineTo(40, -60);
  ctx.moveTo(42, -60); ctx.lineTo(50, -74); ctx.lineTo(54, -56);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8d9dab";
  ctx.beginPath();
  ctx.moveTo(46, -40); ctx.lineTo(70, -34); ctx.lineTo(48, -28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#22282e";
  ctx.beginPath(); ctx.arc(68, -35, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb03a";
  ctx.beginPath(); ctx.arc(44, -50, 3.4, 0, Math.PI * 2); ctx.fill();
  if (wolf.angry) {
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(52 + i * 6, -30); ctx.lineTo(55 + i * 6, -21); ctx.lineTo(58 + i * 6, -30);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Villagers drift back to thawed villages; birds cross thawed sky. Small
// signs that the transformation is lived in, not just painted. At dusk they
// carry lanterns and head for the campfire — you can watch a village decide
// it is evening.
export function drawVillager(ctx, v, time, dark = 0) {
  const step = Math.sin(time * 7 + v.seed * 30);
  ctx.save(); ctx.translate(v.x, v.y); ctx.scale(v.face * 1.32, 1.32);
  shadow(ctx, 0, 4, 15, 5);
  ctx.strokeStyle = "#4a3a2c"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-3, -20); ctx.lineTo(-3 + step * 7, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -20); ctx.lineTo(4 - step * 7, 0); ctx.stroke();
  ctx.fillStyle = v.colour;
  ctx.beginPath();
  ctx.moveTo(-13, -18); ctx.quadraticCurveTo(-15, -46, 0, -50);
  ctx.quadraticCurveTo(15, -46, 13, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath(); ctx.arc(1, -58, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = v.hat;
  ctx.beginPath(); ctx.ellipse(1, -66, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-7, -78, 16, 12);
  // A basket of orchard fruit by day, a lit lantern once the light goes.
  ctx.strokeStyle = "#4a3a2c"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(9, -42); ctx.lineTo(20, -28 + step * 3); ctx.stroke();
  if (dark > 0.25) {
    const lx = 23, ly = -24 + step * 3;
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
    g.addColorStop(0, `rgba(255,205,100,${0.75 * dark + 0.2})`);
    g.addColorStop(1, "rgba(255,205,100,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf6e"; ctx.fillRect(lx - 5, ly - 7, 10, 13);
    ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 2; ctx.strokeRect(lx - 5, ly - 7, 10, 13);
  } else {
    ctx.fillStyle = "#a87f4a";
    ctx.beginPath();
    ctx.moveTo(13, -30 + step * 3); ctx.lineTo(29, -30 + step * 3);
    ctx.lineTo(26, -16 + step * 3); ctx.lineTo(16, -16 + step * 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e2543e";
    for (const dx of [17, 22, 26]) {
      ctx.beginPath(); ctx.arc(dx, -31 + step * 3, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Deer only graze where summer has actually returned. Head down, ears up,
// white spots and a proper rack on the stag — readable at thumbnail size,
// and their absence on the snow side is the point.
export function drawDeer(ctx, deer, time) {
  const graze = deer.grazing ? 0.75 + Math.sin(time * 0.9 + deer.seed * 20) * 0.25 : 0.15;
  const step = deer.moving ? Math.sin(time * 8 + deer.seed * 30) : 0;
  ctx.save(); ctx.translate(deer.x, deer.y); ctx.scale(deer.face * deer.s, deer.s);
  shadow(ctx, 0, 6, 40, 10);
  ctx.strokeStyle = "#7a5636"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (const [lx, ph] of [[-26, 0], [-16, 1], [20, 1], [30, 0]]) {
    ctx.beginPath();
    ctx.moveTo(lx, -34);
    ctx.lineTo(lx + (ph ? step : -step) * 9, -2);
    ctx.stroke();
  }
  const body = ctx.createLinearGradient(0, -72, 0, -30);
  body.addColorStop(0, "#b07c48"); body.addColorStop(1, "#8a5c30");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -52, 42, 23, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,244,220,0.85)";
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-28 + (i % 4) * 17, -62 + Math.floor(i / 4) * 16, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f4ead2"; // white tail flag
  ctx.beginPath(); ctx.ellipse(-43, -58, 7, 12, 0.5, 0, Math.PI * 2); ctx.fill();
  // Neck and head swing down to graze, up to check for wolves.
  const hx = 52 + graze * 16, hy = -84 + graze * 46;
  ctx.strokeStyle = "#9a6a3e"; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(32, -62); ctx.quadraticCurveTo(48, -78 + graze * 26, hx, hy + 8); ctx.stroke();
  ctx.fillStyle = "#a8743f";
  ctx.beginPath(); ctx.ellipse(hx + 8, hy, 17, 10, graze * 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5d4030";
  ctx.beginPath(); ctx.arc(hx + 23, hy + 4 + graze * 6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2e2119";
  ctx.beginPath(); ctx.arc(hx + 6, hy - 4, 3, 0, Math.PI * 2); ctx.fill();
  // Ears, and antlers on the stag.
  ctx.fillStyle = "#8a5c30";
  ctx.beginPath(); ctx.ellipse(hx - 4, hy - 12, 10, 4.5, -0.7, 0, Math.PI * 2); ctx.fill();
  if (deer.stag) {
    ctx.strokeStyle = "#6e5136"; ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      const bx = hx - 2 + side * 5, by = hy - 10;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - 8 + side * 6, by - 26, bx - 2 + side * 12, by - 42);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (const [tx, ty] of [[-6, -18], [-3, -30]]) {
        ctx.beginPath();
        ctx.moveTo(bx + tx + side * 4, by + ty);
        ctx.lineTo(bx + tx + side * 14, by + ty - 12);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
    }
  }
  ctx.restore();
}

// Rabbits work the village edges at dawn and dusk, all hop and ears.
export function drawRabbit(ctx, rabbit, time) {
  const hop = Math.abs(Math.sin(time * 6 + rabbit.seed * 40));
  ctx.save();
  ctx.translate(rabbit.x, rabbit.y - hop * 14);
  ctx.scale(rabbit.face, 1);
  shadow(ctx, 0, hop * 14 + 3, 15 - hop * 4, 4.5);
  ctx.fillStyle = rabbit.colour;
  ctx.beginPath(); ctx.ellipse(0, -11, 17, 11, -hop * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15, -19, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-16, -15, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rabbit.colour; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (const dx of [9, 15]) {
    ctx.beginPath();
    ctx.moveTo(dx, -26);
    ctx.quadraticCurveTo(dx - 3 - hop * 5, -42, dx - 6 - hop * 8, -50);
    ctx.stroke();
  }
  ctx.fillStyle = "#2e2119";
  ctx.beginPath(); ctx.arc(18, -21, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A village campfire: stones, logs, a kettle, and a pool of light that
// matters more every minute after dusk. Frozen villages keep theirs cold.
export function drawCampfire(ctx, fire, time, dark = 0) {
  const { x, y } = fire;
  if (dark > 0.15) {
    const g = ctx.createRadialGradient(x, y - 18, 6, x, y - 18, 150);
    g.addColorStop(0, `rgba(255,176,72,${0.34 * dark + 0.1})`);
    g.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 18, 150, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#8b8d94";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 30, y + Math.sin(a) * 11, 9, 6, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 8; ctx.lineCap = "round";
  for (const a of [0.4, 2.2, 4.0]) {
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 24, y + Math.sin(a) * 8);
    ctx.lineTo(x - Math.cos(a) * 10, y - 8 - Math.sin(a) * 4);
    ctx.stroke();
  }
  const flick = Math.sin(time * 11 + x * 0.05) * 5;
  ctx.fillStyle = "#ff8a2e";
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 6);
  ctx.quadraticCurveTo(x + flick, y - 62, x + 17, y - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd76e";
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 6);
  ctx.quadraticCurveTo(x - flick * 0.7, y - 44, x + 10, y - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3c8";
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 6);
  ctx.quadraticCurveTo(x + flick * 0.4, y - 28, x + 5, y - 6);
  ctx.closePath(); ctx.fill();
  // Sparks climb and die.
  ctx.fillStyle = "rgba(255,190,90,0.95)";
  for (let i = 0; i < 7; i++) {
    const t = (time * 0.55 + i / 7 + fire.seed) % 1;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(x + Math.sin(i * 2.7 + time * 2.4) * (8 + t * 22), y - 34 - t * 66, 2.8 - t * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Kettle tripod over the flames.
  ctx.strokeStyle = "#4c3a2a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 30, y + 2); ctx.lineTo(x, y - 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 30, y + 2); ctx.lineTo(x, y - 74); ctx.stroke();
  ctx.fillStyle = "#33424f";
  ctx.beginPath(); ctx.ellipse(x, y - 52, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
}

// Market stall with a striped awning and crates of whatever the thaw grew.
export function drawStall(ctx, stall, time) {
  const { x, y } = stall;
  shadow(ctx, x + 8, y + 6, 56, 13);
  ctx.fillStyle = "#8a6238";
  ctx.fillRect(x - 52, y - 34, 104, 36);
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(x - 52, y - 34, 104, 8);
  for (const dx of [-48, 44]) {
    ctx.fillStyle = "#5d4030";
    ctx.fillRect(x + dx, y - 96, 7, 64);
  }
  const cols = [stall.colour, "#f4ead2"];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = cols[i % 2];
    const sway = Math.sin(time * 3 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(x - 60 + i * 20, y - 96);
    ctx.lineTo(x - 40 + i * 20, y - 96);
    ctx.lineTo(x - 36 + i * 20, y - 68 + sway);
    ctx.lineTo(x - 56 + i * 20, y - 68 + sway);
    ctx.closePath(); ctx.fill();
  }
  // Crates of fruit and seed sacks on the counter.
  const goods = ["#e2543e", "#f2b33d", "#7ab45e", "#f28bb4"];
  for (let c = 0; c < 4; c++) {
    const cx = x - 42 + c * 26;
    ctx.fillStyle = "#b08a54";
    ctx.fillRect(cx, y - 48, 22, 15);
    ctx.fillStyle = goods[c];
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cx + 5 + (i % 2) * 11, y - 50 - Math.floor(i / 2) * 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBird(ctx, bird, time) {
  const flap = Math.sin(time * 9 + bird.seed * 40) * 9;
  ctx.strokeStyle = "rgba(38,58,72,0.85)"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(bird.x - 15, bird.y - flap);
  ctx.quadraticCurveTo(bird.x - 5, bird.y + 3, bird.x, bird.y);
  ctx.quadraticCurveTo(bird.x + 5, bird.y + 3, bird.x + 15, bird.y - flap);
  ctx.stroke();
}
