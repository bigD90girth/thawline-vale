// THAWLINE VALE vista, WebGL edition — a raymarched SDF scene, not flat
// shapes. Techniques per the shader-dev skill: terrain-rendering (FBM
// heightfield), atmospheric-scattering (height fog + sun glow), water-ocean
// (fresnel + glitter), lighting-model (sun diffuse + hemisphere ambient +
// specular), shadow-techniques (soft shadow march), post-processing (ACES
// tone mapping, vignette, grain). Composition per GTA/Witcher/RDR2 camera
// grammar: hero over-shoulder lower-left, dual-season lake mid-frame,
// Sunspire on the horizon. Falls back to the painted vista if WebGL2 is
// unavailable, so the game never breaks on old hardware.

const VERT = `#version 300 es
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uFrost; // 1 when the Frostheart is turned up

const vec3 SUN = vec3(0.46, 0.58, -0.67); // toward the sun, upper right

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){ v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}
float ridge(vec2 p){
  float v = 0.0, a = 0.55;
  for (int i = 0; i < 4; i++){ v += a * (1.0 - abs(2.0 * noise(p) - 1.0)); p = p * 2.11 + 7.3; a *= 0.5; }
  return v;
}

// Valley heightfield: floor, lake basin, side walls, back range.
float terrainH(vec2 p){
  float h = -1.72;
  float side = smoothstep(7.0, 25.0, abs(p.x - 0.8));
  float back = smoothstep(-13.0, -40.0, p.y);
  h += side * side * 7.0 + back * back * 9.5;
  h += ridge(p * 0.14) * (0.25 + side * 2.6 + back * 3.4);
  h += fbm(p * 0.55) * 0.35;
  // Foreground shoulder the hauler stands on, lower-left.
  vec2 d = p - vec2(-5.5, 6.5);
  h += 1.5 * exp(-dot(d, d) / 26.0);
  // Lake basin.
  float lake = length((p - vec2(0.8, -11.5)) / vec2(11.0, 8.0));
  h = mix(-2.45, h, smoothstep(0.72, 1.18, lake));
  return h;
}
// The thaw seam: summer west, winter east, wobbling like a real front.
float seam(vec2 p){ return p.x + p.y * 0.20 - 0.4 + (fbm(p * 0.32) - 0.5) * 2.4; }

float sdBox(vec3 p, vec3 b){
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdCone(vec3 p, float r, float h){ // base at y=0, tip at y=h
  float t = clamp(p.y / h, 0.0, 1.0);
  float rad = r * (1.0 - t);
  float d = length(p.xz) - rad;
  return max(d * 0.82, max(-p.y, p.y - h));
}
float sdTorus(vec3 p, vec2 t){
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Materials: 1 terrain, 2 water/ice, 3 pine, 4 house, 5 roof, 6 stone,
// 7 hero coat, 8 skin/hair, 9 orb, 10 boat/sled wood, 11 sail, 12 wolf,
// 13 deer, 14 blossom, 15 scarf
vec2 map(vec3 p){
  vec2 res = vec2((p.y - terrainH(p.xz)) * 0.52, 1.0);
  // Lake surface.
  float lake = length((p.xz - vec2(0.8, -11.5)) / vec2(11.0, 8.0));
  float water = max(p.y + 1.58, (lake - 0.98) * 5.0);
  if (water < res.x) res = vec2(water, 2.0);
  // Pines: repeated cones on both shores, hash-skipped. Snowy east reads
  // through the seam in shading, so one material serves both seasons.
  if (p.y < 4.5 && p.z < 3.0 && p.z > -30.0) {
    vec2 cell = vec2(1.65, 1.65);
    vec2 id = floor(p.xz / cell);
    vec2 c = (id + 0.5) * cell;
    float hsh = hash(id * 1.37);
    float shore = smoothstep(2.6, 5.2, abs(c.x - 0.8)) + smoothstep(-4.0, -9.0, c.y) * 0.4;
    if (hsh < 0.62 * clamp(shore, 0.0, 1.0) && lake > 0.92) {
      vec2 jitter = (vec2(hash(id + 4.1), hash(id + 9.3)) - 0.5) * 0.8;
      vec2 tc = c + jitter;
      float base = terrainH(tc) - 0.15;
      float th = 1.5 + hsh * 1.7;
      vec3 q = p - vec3(tc.x, base, tc.y);
      float d = sdCone(q, 0.52 + hsh * 0.3, th);
      d = min(d, sdCone(q - vec3(0.0, th * 0.42, 0.0), 0.38 + hsh * 0.2, th * 0.72));
      float mat = (seam(tc) < -1.5 && hsh > 0.45) ? 14.0 : 3.0;
      if (mat > 13.5) d = min(length(q - vec3(0.0, th * 0.82, 0.0)) - (0.5 + hsh * 0.26),
                            sdCapsule(q, vec3(0.0, 0.0, 0.0), vec3(0.0, th * 0.7, 0.0), 0.09));
      if (d < res.x) res = vec2(d, mat);
    }
  }
  // Village on the thawed west shore.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec3 hp = vec3(-6.4 + fi * 1.15 + hash(vec2(fi, 3.0)) * 0.5,
                   -1.72, -10.5 - fi * 0.85 + hash(vec2(fi, 7.0)) * 0.8);
    float s = 0.75 + hash(vec2(fi, 5.0)) * 0.45;
    float d = sdBox(p - hp - vec3(0.0, 0.42 * s, 0.0), vec3(0.52, 0.42, 0.46) * s);
    if (d < res.x) res = vec2(d, 4.0);
    vec3 rp = p - hp - vec3(0.0, 0.82 * s, 0.0);
    d = sdCone(rp, 0.72 * s, 0.62 * s);
    if (d < res.x) res = vec2(d, 5.0);
  }
  // Sunspire: tapered stone tower on the far shore, lit crown.
  {
    vec3 q = p - vec3(5.6, -1.7, -21.0);
    float r = mix(1.15, 0.62, clamp(q.y / 8.6, 0.0, 1.0));
    float d = max(length(q.xz) - r, max(-q.y, q.y - 8.6));
    d = min(d, sdCone(q - vec3(0.0, 8.6, 0.0), 0.95, 1.7));
    if (d < res.x) res = vec2(d, 6.0);
  }
  // Boat under sail on open water, west of the seam.
  {
    vec3 q = (p - vec3(-2.9, -1.58, -9.9)) / 1.45;
    q.xz = rot(0.5) * q.xz;
    float hull = sdBox(q - vec3(0.0, 0.16, 0.0), vec3(0.95, 0.2, 0.34));
    hull = max(hull, (abs(q.x) - 0.4) * 0.8 - q.y - 0.28);
    if (hull < res.x) res = vec2(hull, 10.0);
    float mast = sdCapsule(q, vec3(0.0, 0.2, 0.0), vec3(0.0, 1.85, 0.0), 0.045);
    if (mast < res.x) res = vec2(mast, 10.0);
    vec3 sp = q - vec3(0.34, 1.05, 0.0);
    sp.xy = rot(-0.32) * sp.xy;
    float sail = sdBox(sp, vec3(0.34, 0.72, 0.03));
    if (sail < res.x) res = vec2(sail, 11.0);
  }
  // Sled on the ice road east of the seam, Frostheart aboard.
  {
    vec3 q = (p - vec3(4.0, -1.58, -8.7)) / 1.35;
    q.xz = rot(-0.45) * q.xz;
    float bed = sdBox(q - vec3(0.0, 0.22, 0.0), vec3(0.95, 0.09, 0.4));
    float run1 = sdCapsule(q, vec3(-1.05, 0.05, 0.3), vec3(1.05, 0.05, 0.3), 0.045);
    float run2 = sdCapsule(q, vec3(-1.05, 0.05, -0.3), vec3(1.05, 0.05, -0.3), 0.045);
    float d = min(bed, min(run1, run2));
    if (d < res.x) res = vec2(d, 10.0);
    float orb = length(q - vec3(0.1, 0.72, 0.0)) - 0.34;
    if (orb < res.x) res = vec2(orb, 9.0);
  }
  // Wolves on the far snow.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec3 q = p - vec3(7.2 + fi * 1.7, -1.15 + fi * 0.1, -12.4 + fi * 1.6);
    q.xz = rot(0.7 - fi * 0.5) * q.xz;
    float d = sdCapsule(q, vec3(-0.42, 0.0, 0.0), vec3(0.38, 0.06, 0.0), 0.21);
    d = min(d, length(q - vec3(0.62, 0.22, 0.0)) - 0.19);
    d = min(d, sdCone(q - vec3(0.55, 0.36, 0.1), 0.07, 0.2));
    d = min(d, sdCone(q - vec3(0.55, 0.36, -0.1), 0.07, 0.2));
    d = min(d, sdCapsule(q, vec3(-0.42, 0.05, 0.0), vec3(-0.85, -0.18, 0.0), 0.09));
    if (d < res.x) res = vec2(d, 12.0);
  }
  // Deer on the green shore.
  {
    vec3 q = p - vec3(-4.6, -1.05, -7.4);
    q.xz = rot(-0.4) * q.xz;
    float d = sdCapsule(q, vec3(-0.4, 0.0, 0.0), vec3(0.36, 0.04, 0.0), 0.2);
    d = min(d, sdCapsule(q, vec3(0.36, 0.04, 0.0), vec3(0.62, 0.5, 0.0), 0.11));
    d = min(d, length(q - vec3(0.72, 0.58, 0.0)) - 0.15);
    if (d < res.x) res = vec2(d, 13.0);
  }
  // Hero, over-shoulder lower-left: red cloak, hair, teal scarf, arm to orb.
  {
    vec3 q = (p - vec3(-3.25, -1.92, 2.75)) / 1.12;
    float cloak = sdCone(q, 0.64, 2.1);
    // Shoulders: a squashed sphere where cloak meets scarf, so the
    // silhouette reads as a person from behind, not a traffic cone.
    cloak = min(cloak, length((q - vec3(0.0, 1.86, 0.0)) * vec3(1.0, 2.1, 1.0)) - 0.44);
    if (cloak < res.x) res = vec2(cloak, 7.0);
    float head = length(q - vec3(0.02, 2.32, -0.02)) - 0.23;
    if (head < res.x) res = vec2(head, 8.0);
    float hair = length((q - vec3(0.02, 2.38, 0.09)) * vec3(1.0, 1.05, 0.85)) - 0.25;
    if (hair < res.x) res = vec2(hair, 16.0);
    float braid = sdCapsule(q, vec3(0.24, 2.1, 0.24), vec3(0.4, 1.2, 0.36), 0.085);
    if (braid < res.x) res = vec2(braid, 16.0);
    vec3 sq = q - vec3(0.02, 2.08, 0.02);
    sq.yz = rot(1.35) * sq.yz;
    float scarf = sdTorus(sq, vec2(0.26, 0.1));
    if (scarf < res.x) res = vec2(scarf, 15.0);
    float arm = sdCapsule(q, vec3(0.42, 1.74, 0.05), vec3(1.12, 1.08, -0.18), 0.105);
    if (arm < res.x) res = vec2(arm, 7.0);
    float hand = length(q - vec3(1.18, 1.05, -0.2)) - 0.105;
    if (hand < res.x) res = vec2(hand, 8.0);
  }
  // The orb in her hand, caged, glowing with the season she carries.
  {
    vec3 c = vec3(-1.93, -0.74, 2.53);
    float orb = length(p - c) - 0.33;
    if (orb < res.x) res = vec2(orb, 9.0);
    vec3 q = p - c;
    q.xy = rot(uTime * 0.4) * q.xy;
    float ring1 = sdTorus(q, vec2(0.42, 0.03));
    vec3 q2 = p - c;
    q2.yz = rot(1.1 + uTime * 0.3) * q2.yz;
    float ring2 = sdTorus(q2, vec2(0.42, 0.03));
    float cage = min(ring1, ring2);
    if (cage < res.x) res = vec2(cage, 10.0);
  }
  return res;
}

vec3 calcNormal(vec3 p){
  const float e = 0.035;
  const vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x +
                   k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
}
float softShadow(vec3 ro, vec3 rd){
  float res = 1.0, t = 0.25;
  for (int i = 0; i < 12; i++){
    float h = map(ro + rd * t).x;
    res = min(res, 9.0 * h / t);
    t += clamp(h, 0.12, 1.4);
    if (res < 0.02 || t > 34.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

vec3 skyColour(vec3 rd){
  float t = clamp(rd.y, -0.08, 1.0);
  vec3 col = mix(vec3(0.98, 0.8, 0.58), vec3(0.14, 0.5, 0.92), smoothstep(-0.02, 0.38, t));
  col = mix(col, vec3(0.08, 0.3, 0.72), smoothstep(0.45, 1.0, t));
  float sunAmt = max(dot(rd, SUN), 0.0);
  col += vec3(1.0, 0.72, 0.38) * pow(sunAmt, 90.0) * 1.6;
  col += vec3(1.0, 0.8, 0.5) * pow(sunAmt, 6.0) * 0.28;
  // FBM cloud deck.
  if (rd.y > 0.02) {
    vec2 cuv = rd.xz / (rd.y + 0.18) * 0.9 + vec2(uTime * 0.008, 0.0);
    float cl = fbm(cuv * 1.4);
    float cover = smoothstep(0.6, 0.85, cl) * smoothstep(0.04, 0.3, rd.y);
    col = mix(col, vec3(1.02, 0.98, 0.94), cover * 0.75);
  }
  return col;
}

vec3 shade(vec3 p, vec3 rd, float mat, float dist){
  vec3 nor = calcNormal(p);
  float s = seam(p.xz);
  float frostSide = smoothstep(-0.7, 0.9, s);
  vec3 albedo = vec3(0.5);
  float spec = 0.0, emit = 0.0;
  vec3 emitCol = vec3(0.0);
  if (mat < 1.5) { // terrain
    float h = p.y;
    float slope = 1.0 - nor.y;
    vec3 grass = mix(vec3(0.1, 0.4, 0.12), vec3(0.34, 0.66, 0.16), fbm(p.xz * 0.8));
    grass = mix(grass, vec3(0.62, 0.72, 0.3), smoothstep(0.55, 0.85, noise(p.xz * 2.4)) * 0.5);
    vec3 snow = vec3(0.93, 0.96, 1.0);
    vec3 rock = mix(vec3(0.2, 0.27, 0.4), vec3(0.42, 0.5, 0.64), fbm(p.xz * 1.3 + p.y));
    albedo = mix(grass, snow, frostSide);
    albedo = mix(albedo, snow, smoothstep(2.6, 5.2, h));
    albedo = mix(albedo, rock, smoothstep(0.32, 0.62, slope));
    float speck = step(0.93, noise(p.xz * 14.0)) * (1.0 - frostSide) * smoothstep(2.5, -1.0, h);
    vec2 pa = p.xz - vec2(-3.2, 2.8), ba = vec2(1.4, -11.5);
    float pathD = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
    albedo = mix(albedo, vec3(0.62, 0.48, 0.3), smoothstep(0.85, 0.35, pathD) * (1.0 - frostSide) * 0.75);
    vec2 sa = p.xz - vec2(4.0, -8.7), sb = vec2(2.6, 12.5);
    float sledD = length(sa - sb * clamp(dot(sa, sb) / dot(sb, sb), 0.0, 1.0));
    albedo = mix(albedo, vec3(0.78, 0.88, 0.97), smoothstep(0.7, 0.25, sledD) * frostSide * 0.8);
    albedo = mix(albedo, vec3(0.98, 0.75, 0.3), speck * 0.8);
    albedo = mix(albedo, snow, smoothstep(0.5, 0.85, nor.y) * smoothstep(2.2, 5.0, h));
  } else if (mat < 2.5) { // lake: open water west, ice road east
    vec3 deep = vec3(0.02, 0.18, 0.42);
    vec3 shallow = vec3(0.1, 0.45, 0.58);
    vec3 water = mix(deep, shallow, fbm(p.xz * 0.7 + uTime * 0.05));
    vec3 ice = mix(vec3(0.45, 0.68, 0.88), vec3(0.78, 0.9, 0.98), fbm(p.xz * 1.1));
    float crack = smoothstep(0.035, 0.0, abs(noise(p.xz * 1.6) - 0.5));
    ice = mix(ice, vec3(0.45, 0.65, 0.85), crack * 0.55);
    albedo = mix(water, ice, frostSide);
    spec = mix(1.4, 0.55, frostSide);
    nor = normalize(nor + vec3(noise(p.xz * 3.0 + uTime * 0.35) - 0.5, 0.0,
                               noise(p.xz * 3.0 - uTime * 0.3) - 0.5) * mix(0.22, 0.03, frostSide));
  } else if (mat < 3.5) { // pine
    albedo = mix(vec3(0.06, 0.28, 0.14), vec3(0.2, 0.52, 0.24), fbm(p.xz * 3.0 + p.y * 2.0));
    albedo = mix(albedo, vec3(0.88, 0.93, 0.98), frostSide * smoothstep(0.4, 0.9, nor.y) * 0.8);
  } else if (mat < 4.5) { // house walls, warm windows by height band
    albedo = mix(vec3(0.72, 0.58, 0.42), vec3(0.85, 0.72, 0.55), noise(p.xz * 6.0));
    float win = step(0.75, fract(p.x * 3.1)) * step(0.3, fract(p.y * 2.2)) * step(fract(p.y * 2.2), 0.62);
    emit = win * 0.9; emitCol = vec3(1.0, 0.72, 0.35);
  } else if (mat < 5.5) { // roofs
    albedo = mix(vec3(0.55, 0.2, 0.14), vec3(0.72, 0.3, 0.18), noise(p.xz * 4.0));
    albedo = mix(albedo, vec3(0.92, 0.95, 1.0), frostSide * smoothstep(0.5, 0.9, nor.y) * 0.7);
  } else if (mat < 6.5) { // Sunspire stone, lit crown band
    albedo = mix(vec3(0.55, 0.47, 0.38), vec3(0.72, 0.63, 0.5), fbm(p.xz * 2.0 + p.y * 1.4));
    float band = smoothstep(5.6, 6.0, p.y) * smoothstep(7.6, 7.1, p.y);
    float win = step(0.55, fract(atan(p.z + 21.0, p.x - 5.6) * 2.2));
    emit = band * win * 1.6; emitCol = vec3(1.0, 0.76, 0.38);
  } else if (mat < 7.5) { // hero coat, fold shading
    float fold = 0.8 + 0.2 * sin(atan(p.z - 2.75, p.x + 3.25) * 9.0 + p.y * 2.0);
    albedo = vec3(0.62, 0.13, 0.1) * fold;
  } else if (mat < 8.5) { // skin + hair by height
    albedo = vec3(0.88, 0.62, 0.46);
  } else if (mat < 9.5) { // orb
    vec3 warm = vec3(1.0, 0.62, 0.2), cold = vec3(0.35, 0.85, 1.0);
    emitCol = mix(warm, cold, uFrost);
    emit = 2.4;
    albedo = emitCol * 0.4;
  } else if (mat < 10.5) { // wood
    albedo = mix(vec3(0.42, 0.28, 0.16), vec3(0.58, 0.4, 0.24), noise(vec2(p.x * 7.0, p.y * 2.0)));
  } else if (mat < 11.5) { // sail, red stripe
    albedo = mix(vec3(0.96, 0.93, 0.86), vec3(0.72, 0.18, 0.14),
                 smoothstep(0.06, 0.02, abs(fract(p.y * 1.4) - 0.5) - 0.18));
  } else if (mat < 12.5) { // wolf
    albedo = mix(vec3(0.3, 0.32, 0.38), vec3(0.55, 0.58, 0.64), fbm(p.xz * 4.0));
  } else if (mat < 13.5) { // deer
    albedo = vec3(0.52, 0.36, 0.22);
  } else if (mat < 14.5) { // blossom
    albedo = mix(vec3(0.94, 0.62, 0.72), vec3(0.98, 0.78, 0.84), fbm(p.xz * 4.0 + p.y * 3.0));
  } else if (mat < 15.5) { // scarf
    albedo = vec3(0.05, 0.42, 0.48);
  } else { // hair, always dark
    albedo = vec3(0.3, 0.16, 0.09);
  }
  float diff = max(dot(nor, SUN), 0.0);
  float shadow = diff > 0.001 ? softShadow(p + nor * 0.06, SUN) : 0.0;
  vec3 hemi = mix(vec3(0.32, 0.36, 0.3), vec3(0.55, 0.68, 0.85), nor.y * 0.5 + 0.5);
  vec3 col = albedo * (hemi * 0.52 + vec3(1.3, 1.08, 0.84) * diff * shadow * 1.9);
  vec3 hv = normalize(SUN - rd);
  col += vec3(1.0, 0.9, 0.75) * pow(max(dot(nor, hv), 0.0), 60.0) * spec * shadow;
  if (mat > 1.5 && mat < 2.5) { // water fresnel sky reflection
    float fres = pow(1.0 - max(dot(-rd, nor), 0.0), 3.0);
    col = mix(col, skyColour(reflect(rd, nor)), fres * mix(0.65, 0.25, frostSide));
  }
  col += emitCol * emit;
  // Atmospheric perspective: distance melts into warm horizon haze.
  float fogAmt = 1.0 - exp(-dist * 0.0105);
  vec3 fogCol = mix(vec3(0.78, 0.84, 0.9), vec3(0.98, 0.84, 0.62),
                    pow(max(dot(rd, SUN), 0.0), 3.0));
  col = mix(col, fogCol, fogAmt * 0.62);
  return col;
}

vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main(){
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / uRes.y;
  vec3 ro = vec3(0.0, 1.25, 7.0);
  vec3 ta = vec3(0.7, -0.95, -8.0);
  vec3 fw = normalize(ta - ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw * 1.28 + uv.x * rt + uv.y * up);
  vec3 col = skyColour(rd);
  float t = 0.1, mat = 0.0;
  bool hit = false;
  for (int i = 0; i < 84; i++){
    vec3 p = ro + rd * t;
    vec2 d = map(p);
    if (d.x < 0.0016 * t){ hit = true; mat = d.y; break; }
    t += d.x * 0.92;
    if (t > 85.0) break;
  }
  if (hit) col = shade(ro + rd * t, rd, mat, t);
  // Orb glow bloom, cheap and cheerful.
  vec3 orbC = vec3(-1.93, -0.74, 2.53);
  vec3 toOrb = orbC - ro;
  float along = dot(toOrb, rd);
  float miss = length(toOrb - rd * along);
  vec3 glowCol = mix(vec3(1.0, 0.6, 0.2), vec3(0.35, 0.85, 1.0), uFrost);
  col += glowCol * exp(-miss * miss * 7.0) * 0.55;
  col = aces(col * 1.02);
  col = mix(col, col * vec3(1.04, 1.0, 0.94), 0.6); // warm grade
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.14); // saturation
  col *= 1.0 - 0.32 * pow(length(uv * vec2(0.62, 0.85)), 2.4); // vignette
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.028; // grain
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

let gl = null, prog = null, glCanvas = null, failed = false;

function initGL(W, H) {
  glCanvas = document.createElement("canvas");
  glCanvas.width = Math.round(W * 0.66); glCanvas.height = Math.round(H * 0.66);
  gl = glCanvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return false;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("vista-gl shader:", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return false;
  prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  return true;
}

// Returns true when the GL vista painted; false means use the painted one.
export function drawVistaGL(ctx, W, H, state) {
  if (failed) return false;
  if (!gl && !initGL(W, H)) { failed = true; return false; }
  gl.useProgram(prog);
  gl.uniform2f(gl.getUniformLocation(prog, "uRes"), glCanvas.width, glCanvas.height);
  gl.uniform1f(gl.getUniformLocation(prog, "uTime"), state.time);
  gl.uniform1f(gl.getUniformLocation(prog, "uFrost"), state.polarity === "frost" ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  return true;
}
