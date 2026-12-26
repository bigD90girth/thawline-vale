// The thaw front: a coarse grid over the vale. Wherever the Thawheart's
// warmth passes, cells flip frozen -> thawed and stay that way. That one
// persistent flip is the whole game: ice becomes water you can sail, a snow
// road becomes a green road, the falls run, the orchard blooms, and the ice
// bridge you crossed an hour ago is open water behind you.

import { WORLD } from "./data.js";

export const CELL = 60;

export class ThawGrid {
  constructor() {
    this.cols = Math.ceil(WORLD.w / CELL);
    this.rows = Math.ceil(WORLD.h / CELL);
    this.cells = new Uint8Array(this.cols * this.rows);
    this.thawedCount = 0;
  }
  idx(cx, cy) { return cy * this.cols + cx; }
  isThawed(x, y) {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(x / CELL)));
    const cy = Math.max(0, Math.min(this.rows - 1, Math.floor(y / CELL)));
    return this.cells[this.idx(cx, cy)] === 1;
  }
  // Soft edge: 0 deep frozen, 1 deep thawed, blended near the front so the
  // painted line melts instead of stepping cell to cell.
  warmthAt(x, y) {
    let sum = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const w = dx === 0 && dy === 0 ? 2 : 1;
        sum += w * (this.isThawed(x + dx * CELL, y + dy * CELL) ? 1 : 0);
        n += w;
      }
    return sum / n;
  }
  thawCircle(x, y, radius) {
    let flipped = 0;
    const c0 = Math.max(0, Math.floor((x - radius) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x + radius) / CELL));
    const r0 = Math.max(0, Math.floor((y - radius) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((y + radius) / CELL));
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) {
        const px = cx * CELL + CELL / 2, py = cy * CELL + CELL / 2;
        if (Math.hypot(px - x, py - y) > radius) continue;
        const i = this.idx(cx, cy);
        if (!this.cells[i]) { this.cells[i] = 1; this.thawedCount++; flipped++; }
      }
    return flipped;
  }
  // The reverse front: the Frostheart flips thawed cells back to frozen.
  // An ice road laid over open water is the same grid, read backwards —
  // sled, wolves and warmth all follow without a second world model.
  freezeCircle(x, y, radius) {
    let flipped = 0;
    const c0 = Math.max(0, Math.floor((x - radius) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x + radius) / CELL));
    const r0 = Math.max(0, Math.floor((y - radius) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((y + radius) / CELL));
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) {
        const px = cx * CELL + CELL / 2, py = cy * CELL + CELL / 2;
        if (Math.hypot(px - x, py - y) > radius) continue;
        const i = this.idx(cx, cy);
        if (this.cells[i]) { this.cells[i] = 0; this.thawedCount--; flipped++; }
      }
    return flipped;
  }
  // Starting state: the south-west corner already remembers summer, and the
  // front runs diagonally so the first screen shows both worlds at once.
  thawDiagonal(frontX, slope = 0.55) {
    for (let cy = 0; cy < this.rows; cy++)
      for (let cx = 0; cx < this.cols; cx++) {
        const px = cx * CELL, py = cy * CELL;
        if (px + (WORLD.h - py) * slope < frontX) {
          const i = this.idx(cx, cy);
          if (!this.cells[i]) { this.cells[i] = 1; this.thawedCount++; }
        }
      }
  }
  percent() {
    return Math.round((100 * this.thawedCount) / this.cells.length);
  }
  serialize() {
    let bits = "";
    for (let i = 0; i < this.cells.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) if (this.cells[i + k]) b |= 1 << k;
      bits += String.fromCharCode(b);
    }
    return btoa(bits);
  }
  static deserialize(text) {
    const grid = new ThawGrid();
    try {
      const bits = atob(text);
      for (let i = 0; i < grid.cells.length; i++) {
        const byte = bits.charCodeAt(Math.floor(i / 8)) || 0;
        if (byte & (1 << (i % 8))) { grid.cells[i] = 1; grid.thawedCount++; }
      }
    } catch { /* a corrupt save just starts frozen again */ }
    return grid;
  }
}

// How fast each way of crossing moves on each terrain, thawed or frozen.
// This table is where the transformation bites: the sled flies on ice and
// crawls on grass, the boat only floats once the lake has melted.
export function speedFactor(mode, terrain, thawed) {
  if (mode === "boat") return terrain === "lake" || terrain === "river" ? (thawed ? 1.55 : 0) : 0;
  if (mode === "sled") {
    if (terrain === "lake" || terrain === "river") return thawed ? 0.12 : 1.7;
    if (terrain === "road") return thawed ? 0.55 : 1.35;
    return thawed ? 0.45 : 1.05;
  }
  // On foot.
  if (terrain === "lake" || terrain === "river") return thawed ? 0.32 : 0.85; // wading vs walking the ice
  if (terrain === "road") return 1.18;
  if (terrain === "mountain") return 0.55;
  if (terrain === "forest") return 0.82;
  return 1.0;
}

export function canEnter(mode, terrain, thawed) {
  if (terrain === "mountain" && mode !== "foot") return false;
  return speedFactor(mode, terrain, thawed) > 0;
}
