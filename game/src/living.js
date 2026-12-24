// The living vale: a day that actually turns, weather that depends on which
// side of the thaw line you are standing on, and the animals who only come
// back once the ground does. Pure maths, no DOM, so the tests can pin the
// rules down: night is darker and colder than noon, snow falls on frozen
// ground while petals and fireflies own the thawed side, and a deer herd
// grazes where summer has returned and nowhere else.

export const DAY_LENGTH = 170; // seconds of hauling per vale day

// Darkness keyframes across one day: [fraction of day, darkness 0..1].
// Dawn lifts it, noon is clear, dusk pours it back in, night holds it.
const DARK_KEYS = [
  [0.0, 0.38], [0.1, 0.0], [0.5, 0.0], [0.62, 0.48],
  [0.72, 0.82], [0.9, 0.82], [1.0, 0.38],
];

export function dayPhase(elapsed) {
  const t = ((elapsed % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH / DAY_LENGTH;
  let darkness = 0;
  for (let i = 0; i < DARK_KEYS.length - 1; i++) {
    const [t0, d0] = DARK_KEYS[i], [t1, d1] = DARK_KEYS[i + 1];
    if (t >= t0 && t <= t1) {
      const f = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
      darkness = d0 + (d1 - d0) * (f * f * (3 - 2 * f)); // smoothstep
      break;
    }
  }
  const label =
    t < 0.1 ? "dawn" : t < 0.5 ? "day" : t < 0.62 ? "golden hour" :
    t < 0.72 ? "dusk" : t < 0.9 ? "night" : "small hours";
  const icon =
    label === "dawn" ? "🌅" : label === "day" ? "☀" :
    label === "golden hour" ? "🌇" : label === "dusk" ? "🌆" : "☾";
  return { t, darkness, label, icon, isNight: darkness > 0.55 };
}

// Night cold is not flavour text: it taxes warmth on top of the region
// drain, so a Sunspire night haul is a genuinely worse idea than a noon one.
export function nightDrain(darkness) {
  return 1 + darkness * 0.9;
}

function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

// Weather fronts roll through every ~45 seconds and read the ground: the
// same front is a snow squall on frozen ground and a petal drift or a warm
// shower where the thaw has passed. High regions storm harder.
export function weatherAt(regionIndex, elapsed, warmth) {
  const front = Math.floor(elapsed / 45);
  const roll = hash2(regionIndex * 7 + 1, front);
  const thawed = warmth > 0.5;
  if (thawed) {
    if (roll < 0.45) return { kind: "petals", label: "petal drift", intensity: 0.7 };
    if (roll < 0.75) return { kind: "shower", label: "warm shower", intensity: 0.8 };
    return { kind: "clear", label: "clear summer air", intensity: 0.3 };
  }
  if (regionIndex >= 3 && roll < 0.4)
    return { kind: "storm", label: "snow storm", intensity: 1.3 };
  if (roll < 0.65) return { kind: "snowfall", label: "snowfall", intensity: 0.85 };
  return { kind: "calm-cold", label: "still, bitter cold", intensity: 0.4 };
}

// Where life returns. Deer herds graze the thawed meadows and orchard
// terraces, rabbits work the village edges, and every village keeps a
// campfire and a market stall that only light up once their ground thaws —
// the transformation is somewhere people live again, not just a palette swap.
export const HERDS = [
  { x: 700, y: 1620 }, { x: 1420, y: 760 }, { x: 2160, y: 900 },
  { x: 2480, y: 880 }, { x: 2720, y: 1620 },
];
export const WARRENS = [
  { x: 770, y: 1510 }, { x: 1240, y: 980 }, { x: 2380, y: 1120 }, { x: 2820, y: 1560 },
];
export const VILLAGES = [
  { x: 560, y: 1560 }, { x: 1180, y: 880 }, { x: 2050, y: 880 },
  { x: 2660, y: 1580 }, { x: 3300, y: 1420 },
];
