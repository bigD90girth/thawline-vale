// The second season: the orb turns over. Thawheart melts the vale eastward;
// flip it with Q and the Frostheart refreezes what summer took — open water
// becomes an ice road you can sled, a melted river crossing becomes a bridge
// again, and the way home exists only because you brought winter back.
// Pure rules, no DOM, so the tests can hold the flip to account.

export const THAW = "thaw";
export const FROST = "frost";

export function flipPolarity(polarity) {
  return polarity === FROST ? THAW : FROST;
}

export function orbName(polarity) {
  return polarity === FROST ? "Frostheart" : "Thawheart";
}

export function seasonLabel(polarity) {
  return polarity === FROST ? "❄ FROSTHEART" : "☀ THAWHEART";
}

// Frost reaches a little less far than thaw: refreezing a crossing is a
// deliberate road you lay, not a second summer in reverse.
export function orbRadiusFor(polarity, thawRadius) {
  return polarity === FROST ? Math.round(thawRadius * 0.88) : thawRadius;
}

// Standing by a little sun repays warmth. Standing by a caged winter does
// not — but carrying winter makes the cold itself tax you less, because
// the Frostheart is already the coldest thing for miles.
export function orbWarmthBonus(polarity, orbDist, radius) {
  if (polarity === FROST) return 0;
  return orbDist < radius * 0.95 ? 5.2 : 0;
}
export function coldDrainFactor(polarity) {
  return polarity === FROST ? 0.55 : 1;
}

// Wolves scatter from summer. They do not scatter from winter — a frost
// hauler is just another cold thing on their road.
export function wolvesScatterFrom(polarity) {
  return polarity !== FROST;
}

// A return task is ready only when its ground is frozen again AND the orb
// that froze it is still turned to winter: proof you laid the road, not
// ground the thaw simply never reached.
export function frozenTaskReady(groundThawed, polarity) {
  return !groundThawed && polarity === FROST;
}

export function flipBanner(polarity) {
  return polarity === FROST
    ? { title: "❄ TURN THE ORB OVER — FROSTHEART",
        sub: "refreeze the water: ice roads, sled crossings, the way back" }
    : { title: "☀ TURN THE ORB OVER — THAWHEART",
        sub: "melt it again: open water, green road, summer east" };
}
