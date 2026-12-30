// GLSL for the archetype planet uber-shader plus clouds, atmosphere, rings,
// and the liveliness-pass effect shaders (auroras, sparks, mist, lightning,
// Death Star greeble). Surfaces are procedural (seeded fbm per archetype)
// until Gemini textures land; uUseAlbedo blends a texture in when provided.

import { NOISE_GLSL } from './noise-glsl'

// Archetype ids — keep in sync with ARCHETYPE_IDS below and types/lore.ts.
export const ARCHETYPE_IDS: Record<string, number> = {
  desert: 0,
  ecumenopolis: 1,
  lava: 2,
  ice: 3,
  'ocean-storm': 4,
  'gas-giant': 5,
  verdant: 6,
  'swamp-fog': 7,
  'crystal-red': 8,
  'dark-storm': 9,
  barren: 10,
  station: 11,
}

export const PLANET_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosObj;
// east (+u) and north (+v) on the sphere, in world space: the relief gradient
// is measured in object space but must tilt the world-space normal
varying vec3 vTanW;
varying vec3 vBitW;
void main() {
  vUv = uv;
  vPosObj = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  mat3 m = mat3(modelMatrix);
  vNormalW = normalize(m * normal);
  vec3 tObj = normalize(cross(vec3(0.0, 1.0, 0.0), vPosObj) + vec3(1e-4));
  vTanW = normalize(m * tObj);
  vBitW = normalize(m * cross(vPosObj, tObj));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

// Ring opacity as a function of radial position 0..1. Shared by the ring
// surface and by the planet shader, which looks it up to cast the ring's shadow.
const RING_DENSITY_GLSL = /* glsl */ `
float ringDensity(float r, float seed, float bone) {
  float bands = fbm3(vec3(r * 26.0 + seed, seed, 0.0)) * 0.5 + 0.5;
  float fine = snoise(vec3(r * 140.0, seed * 2.0, 0.0)) * 0.5 + 0.5;
  float density = smoothstep(0.12, 0.5, bands) * (0.55 + fine * 0.45);
  density *= smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.86, r); // soft edges
  if (bone > 0.5) {
    // Peridea's purrgil bone graveyard ring: dusty skeletal halo with rocky bands and real gaps
    float dust = fbm3(vec3(r * 18.0 + seed, seed * 1.3, 1.7)) * 0.5 + 0.5;
    float chunks = smoothstep(0.28, 0.72, fbm3(vec3(r * 42.0, seed, 2.9)) * 0.5 + 0.5);
    float gaps = smoothstep(0.22, 0.55, fbm3(vec3(r * 11.0, seed * 3.0, 5.1)) * 0.5 + 0.5);
    density = (dust * 0.42 + chunks * 0.58) * gaps * smoothstep(0.0, 0.1, r) * smoothstep(1.0, 0.84, r) * 0.92;
  }
  return density;
}
`

// Shared domain-warped swirling cloud density used by both CLOUD_FRAG and
// PLANET_FRAG's cloud shadow projection so shadows match the real weather bands.
const CLOUD_PATTERN_GLSL = /* glsl */ `
float cloudPattern(vec3 q, float seed, float time, float speed, float density, out float detailOut) {
  // gentle zonal wind stretch + curl-like domain warp for realistic cyclone swirls
  vec3 p = vec3(q.x * 2.5, q.y * 3.4, q.z * 2.5) + vec3(seed);
  p.xz += vec2(time * speed, time * speed * 0.35);
  vec3 warp = vec3(
    fbm3(p * 1.15 + vec3(3.1, 0.0, 1.7)),
    fbm3(p * 1.15 + vec3(0.0, 5.4, 2.3)) * 0.65,
    fbm3(p * 1.15 + vec3(7.2, 1.9, 0.0))
  );
  vec3 wp = p + warp * 0.82;
  float macro = fbm(wp * 0.95) * 0.5 + 0.5;
  float wisps = fbm3(wp * 2.8 + warp * 0.45) * 0.5 + 0.5;
  detailOut = wisps;
  float field = macro * 0.62 + wisps * 0.38;
  float edge = 1.0 - density * 0.88;
  float a = smoothstep(edge - 0.1, edge + 0.24, field);
  // break up uniform blobs into crisp filamentous cloud streets
  a *= smoothstep(0.24, 0.72, wisps * 0.65 + macro * 0.35);
  return a;
}
`

export const PLANET_FRAG = /* glsl */ `
uniform int uArchetype;
uniform float uSeed;
uniform float uTime;
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform vec3 uAtmoColor;
uniform vec3 uSun1Dir;
uniform vec3 uSun1Color;
uniform vec3 uSun2Dir;
uniform vec3 uSun2Color;
uniform float uHasSun2;
uniform float uVariant; // ice: 1 = Starkiller trench-and-weapon state
uniform float uRelief;  // 0 disables normal perturbation (distant thumbnails)
uniform sampler2D uAlbedo;
uniform float uUseAlbedo;
uniform sampler2D uNight;
uniform float uUseNight;
uniform float uAtmoAmount;  // 0 airless .. 1 thick: how much grazing light reddens
uniform float uCityLights;  // procedural settlement lights where no night map ships
uniform float uCloudCover;  // 0 = no cloud deck; else the deck's density (shadows)
uniform float uCloudSpeed;
uniform float uCloudSeed;
uniform vec2 uRingRadii;    // inner, outer; outer 0 = no rings
uniform vec3 uRingNormal;
uniform float uRingBone;
uniform vec4 uMoons[4];     // xyz world centre, w radius — eclipse casters
uniform int uMoonCount;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosObj;
varying vec3 vTanW;
varying vec3 vBitW;

${NOISE_GLSL}
${RING_DENSITY_GLSL}
${CLOUD_PATTERN_GLSL}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

/** fraction of direct sunlight blocked on its way to this point: the ring
 *  plane, eclipsing moons and the drifting cloud deck */
float sunOcclusion(vec3 sunDir) {
  float block = 0.0;
  if (uRingRadii.y > 0.0) {
    float denom = dot(sunDir, uRingNormal);
    if (abs(denom) > 1e-3) {
      float t = -dot(vPosW, uRingNormal) / denom;
      if (t > 0.0) {
        float r = length(vPosW + sunDir * t);
        float rr = (r - uRingRadii.x) / (uRingRadii.y - uRingRadii.x);
        if (rr > 0.0 && rr < 1.0) block = max(block, ringDensity(rr, uSeed, uRingBone) * 0.85);
      }
    }
  }
  for (int i = 0; i < 4; i++) {
    if (i >= uMoonCount) break;
    vec3 toC = uMoons[i].xyz - vPosW;
    float t = dot(toC, sunDir);
    if (t > 0.0) {
      float d = length(toC - sunDir * t);
      float r = uMoons[i].w;
      block = max(block, 1.0 - smoothstep(r * 0.8, r * 1.3, d)); // umbra + soft penumbra
    }
  }
  if (uCloudCover > 0.0) {
    // same swirling field CLOUD_FRAG draws, offset slightly toward the sun
    vec3 tObj = normalize(cross(vec3(0.0, 1.0, 0.0), vPosObj) + vec3(1e-4));
    vec3 q = normalize(vPosObj + (dot(sunDir, vTanW) * tObj + dot(sunDir, vBitW) * cross(vPosObj, tObj)) * 0.016);
    float cd;
    float a = cloudPattern(q, uCloudSeed, uTime, uCloudSpeed, uCloudCover, cd);
    block = max(block, a * 0.45);
  }
  return block;
}

// --- procedural surface per archetype; p = seeded unit-sphere position ---
vec3 surfaceColor(vec3 p, float rim, out float emissiveMask, out vec3 emissiveColor, out float specMask) {
  emissiveMask = 0.0;
  emissiveColor = uSecondary;
  specMask = 0.0;
  // true latitude from the unshifted object normal: p carries a per-planet
  // seed offset, so p.y would put bands and trenches off the actual equator
  float lat = vPosObj.y; // -1..1
  vec3 col;

  if (uArchetype == 0) { // desert: dune bands + badlands + drifting sandstorm
    // heat shimmer: high-frequency wobble of the sample point near the limb
    vec3 ps = p + vec3(
      snoise(p * 40.0 + uTime * 0.9),
      snoise(p * 40.0 + 31.0 + uTime * 0.9),
      0.0) * 0.006 * rim;
    float dunes = fbm(ps * 5.0) * 0.5 + fbm3(ps * 18.0) * 0.18;
    float basins = smoothstep(0.15, 0.55, fbm(ps * 2.2 + 7.0));
    col = mix(uPrimary, uSecondary, dunes * 0.9 + 0.15);
    col = mix(col, uSecondary * 0.72, basins * 0.5);
    // sparse slow-roaming sandstorm blotch
    float storm = smoothstep(0.42, 0.72, fbm(p * 1.4 + vec3(uTime * 0.006, 0.0, uTime * 0.004) + uSeed));
    col = mix(col, col * vec3(0.86, 0.74, 0.58), storm * 0.4);
  } else if (uArchetype == 1) { // ecumenopolis: continental districts, calm day side
    float districts = fbm(p * 2.2);
    float blocks = snoise(p * 26.0) * 0.5 + snoise(p * 90.0) * 0.25;
    // canyons between the megablocks: without them the day face is a grey ball
    float canyons = smoothstep(0.55, 0.95, ridged(p * 16.0));
    float plazas = smoothstep(0.72, 0.95, fbm3(p * 6.0) * 0.5 + 0.5);
    col = mix(uPrimary, uSecondary, 0.5 + districts * 0.32);
    col *= 0.74 + blocks * 0.34;
    col = mix(col, col * vec3(0.46, 0.5, 0.58), canyons * 0.55);
    col = mix(col, vec3(0.78, 0.76, 0.7), plazas * 0.3);
    specMask = 0.2;
  } else if (uArchetype == 2) { // lava: black rock + flowing glowing channels
    float rock = fbm(p * 4.0);
    float channels = ridged(p * 3.2 + vec3(uTime * 0.022, 0.0, uTime * 0.014));
    float glow = smoothstep(0.78, 0.98, channels);
    col = uPrimary * (0.7 + rock * 0.5);
    col = mix(col, uSecondary, glow);
    float pulse = 0.85 + 0.3 * sin(uTime * 1.7 + fbm3(p * 3.0) * 6.0);
    emissiveMask = (glow * 1.6 + smoothstep(0.9, 1.0, channels) * 1.4) * pulse;
  } else if (uArchetype == 3) { // ice: sastrugi streaks + crevasses (+ Starkiller variant)
    float sheets = fbm(p * 3.5) * 0.5 + 0.5;
    float cracks = smoothstep(0.72, 0.93, ridged(p * 6.0));
    col = mix(uSecondary, uPrimary, sheets);
    col = mix(col, uSecondary * 0.75, cracks * 0.5);
    specMask = 0.85;
    if (uVariant > 0.5) { // Starkiller Base: equatorial weapon trench + red glow
      float trench = smoothstep(0.06, 0.035, abs(lat - 0.02));
      col = mix(col, vec3(0.16, 0.17, 0.2), trench * 0.9);
      float glowline = smoothstep(0.016, 0.0, abs(lat - 0.02));
      emissiveMask += glowline * 1.5;
      emissiveColor = vec3(1.0, 0.14, 0.1);
      specMask *= 1.0 - trench;
    }
  } else if (uArchetype == 4) { // ocean-storm: rotating storm cells + lightning
    vec3 pr = rotY(p, uTime * 0.010);
    vec3 warp = vec3(fbm3(pr * 2.0 + uTime * 0.006), fbm3(pr * 2.0 + 11.0), 0.0);
    float sea = fbm(pr * 3.0 + warp * 1.4);
    float caps = smoothstep(0.55, 0.9, fbm3(pr * 9.0 + warp * 2.2 + uTime * 0.012));
    col = mix(uSecondary, uPrimary, sea * 0.5 + 0.5);
    col = mix(col, vec3(0.88, 0.93, 0.96), caps * 0.35);
    specMask = 1.0;
    // lightning: a random storm cell flashes for a couple frames (Kamino signature)
    float cell = smoothstep(0.5, 0.85, fbm3(pr * 5.0 + 3.3));
    float tick = floor(uTime * 2.4);
    float cellId = hash31(floor(pr * 3.0) + tick);
    float flash = step(0.965, cellId) * step(0.4, cell);
    emissiveMask = flash * 1.1;
    emissiveColor = vec3(0.82, 0.9, 1.0);
  } else if (uArchetype == 5) { // gas giant: differential band rotation + drifting storm ovals
    // differential rotation: each latitude belt drifts at its own rate
    float bandSpeed = mix(0.006, 0.017, 0.5 + 0.5 * cos(lat * 7.0 + uSeed));
    vec3 pr = rotY(p, uTime * bandSpeed);
    // turbulence rides along the belts instead of swamping them
    float warpAmt = fbm3(pr * 2.4 + uSeed) * 0.06;
    float bands = sin((lat + warpAmt) * 13.0 + uSeed) * 0.5 + 0.5;
    bands = smoothstep(0.18, 0.82, bands);
    float fine = sin((lat + warpAmt * 0.6) * 38.0 + uSeed * 2.0) * 0.5 + 0.5;
    float storms = smoothstep(0.68, 0.95, fbm(pr * 3.4 + vec3(uTime * 0.006, 0.0, 0.0)));
    col = mix(uPrimary, uSecondary, bands);
    col = mix(col, col * 0.86, fine * 0.3);
    col = mix(col, uPrimary * 1.22, storms * 0.5);
  } else if (uArchetype == 6) { // verdant: continents + seas + polar caps + cloud shadows
    float land = fbm(p * 2.6 + uSeed);
    float landMask = smoothstep(0.02, 0.12, land);
    float forest = fbm3(p * 8.0) * 0.5 + 0.5;
    vec3 sea = uSecondary * (0.75 + fbm3(p * 5.0) * 0.15);
    vec3 ground = uPrimary * (0.72 + forest * 0.5);
    col = mix(sea, ground, landMask);
    float caps = smoothstep(0.78, 0.9, abs(lat) + fbm3(p * 4.0) * 0.05);
    col = mix(col, vec3(0.92, 0.95, 0.97), caps);
    specMask = (1.0 - landMask) * 0.7;
  } else if (uArchetype == 7) { // swamp-fog: murky lowlands, slow churn
    float murk = fbm(p * 3.4 + vec3(uTime * 0.003, 0.0, 0.0)) * 0.5 + 0.5;
    float channels = smoothstep(0.6, 0.85, ridged(p * 5.0));
    col = mix(uSecondary, uPrimary, murk);
    col = mix(col, uSecondary * 0.6, channels * 0.6);
  } else if (uArchetype == 8) { // crystal-red: veined mineral world
    float veins = ridged(p * 4.2);
    float crust = fbm(p * 3.0) * 0.5 + 0.5;
    col = mix(uPrimary, uSecondary, smoothstep(0.62, 0.95, veins));
    col *= 0.75 + crust * 0.4;
    specMask = 0.35;
  } else if (uArchetype == 9) { // dark-storm: cracked gloom + scudding cloud cap + lightning
    float plain = fbm(p * 3.6) * 0.5 + 0.5;
    float cracks = smoothstep(0.68, 0.95, ridged(p * 7.0));
    col = mix(uPrimary * 1.35, uPrimary * 2.25, plain);
    col = mix(col, uSecondary * 2.0 + vec3(0.05, 0.04, 0.09), cracks * 0.8);
    float scud = fbm(p * 2.5 + vec3(uTime * 0.012, 0.0, uTime * 0.007)) * 0.5 + 0.5;
    vec3 cloudTone = vec3(0.14, 0.14, 0.21);
    col = mix(col, cloudTone, smoothstep(0.42, 0.86, scud) * 0.65);
    // rare forked electrical veins pulsing beneath the storm deck
    float flash = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float t = uTime * (1.2 + fi * 0.41) + uSeed + fi * 13.0;
      float tick = floor(t * 2.4);
      float cellOn = step(0.86, hash11(tick + fi * 5.0));
      float cellMask = smoothstep(0.62, 0.92, fbm3(p * 2.2 + tick * 0.7 + fi * 9.0));
      float vein = smoothstep(0.84, 0.98, ridged2(p * 11.0 + vec3(tick * 0.37, fi * 3.1, 0.0)));
      flash += cellOn * cellMask * (0.28 + vein * 1.35);
    }
    emissiveMask = min(flash, 1.1) * 0.95;
    emissiveColor = vec3(0.48, 0.68, 1.0);
  } else { // barren (10): craters + dust
    float dust = fbm(p * 4.0) * 0.5 + 0.5;
    float craters = smoothstep(0.55, 0.8, fbm3(p * 10.0 + uSeed));
    col = mix(uPrimary, uSecondary, dust * 0.6);
    col *= 1.0 - craters * 0.25;
  }
  return col;
}

// --- relief ---
// Height field mirroring each archetype's dominant landform. Shading the
// gradient of this is what turns a painted sphere into terrain: dunes, ridges
// and crater rims pick up the terminator instead of reading as flat colour.
float surfaceHeight(vec3 q) {
  if (uArchetype == 0) return fbm3(q * 5.0) * 0.7 + ridged2(q * 15.0) * 0.3;      // dunes
  if (uArchetype == 1) return fbm3(q * 2.2) * 0.35 + snoise(q * 26.0) * 0.12;     // city blocks
  if (uArchetype == 2) return fbm3(q * 4.0) * 0.8 + ridged2(q * 9.0) * 0.35;      // lava rock
  if (uArchetype == 3) return fbm3(q * 3.5) * 0.6 + ridged2(q * 12.0) * 0.45;     // sastrugi
  if (uArchetype == 4) return fbm3(q * 9.0) * 0.25;                               // swell
  if (uArchetype == 6) return fbm3(q * 3.2) * 0.9 + ridged2(q * 11.0) * 0.4;      // mountains
  if (uArchetype == 7) return fbm3(q * 4.5) * 0.4;                                // wetland
  if (uArchetype == 8) return ridged2(q * 7.0) * 0.9 + ridged2(q * 22.0) * 0.35;  // crystal
  if (uArchetype == 9) return fbm3(q * 3.0) * 0.5;                                // dark rock
  if (uArchetype == 10) return fbm3(q * 3.6) * 0.75 + ridged2(q * 13.0) * 0.5;    // craters
  return 0.0; // gas giants and stations have no solid relief
}

/** how hard the relief bites, per archetype */
float reliefStrength() {
  if (uArchetype == 5 || uArchetype == 11) return 0.0;
  if (uArchetype == 1) return 0.5;
  if (uArchetype == 4) return 0.35;
  if (uArchetype == 7 || uArchetype == 9) return 0.6;
  return 1.0;
}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  vec3 p = vPosObj + vec3(uSeed * 0.37);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);

  // perturb the normal along the surface gradient (east, north)
  float relief = reliefStrength() * uRelief;
  if (relief > 0.0) {
    vec2 g;
    if (uUseAlbedo > 0.5) {
      // Wide 2.5-texel Sobel kernel smooths out 4x4 ETC1S KTX2 compression
      // blocks while preserving crisp mountain chains, canyons and craters.
      vec2 stepUv = (2.5 / vec2(textureSize(uAlbedo, 0)));
      float tl = luma(texture2D(uAlbedo, vUv + vec2(-stepUv.x,  stepUv.y)).rgb);
      float tc = luma(texture2D(uAlbedo, vUv + vec2(0.0,        stepUv.y)).rgb);
      float tr = luma(texture2D(uAlbedo, vUv + vec2( stepUv.x,  stepUv.y)).rgb);
      float ml = luma(texture2D(uAlbedo, vUv + vec2(-stepUv.x,  0.0     )).rgb);
      float mr = luma(texture2D(uAlbedo, vUv + vec2( stepUv.x,  0.0     )).rgb);
      float bl = luma(texture2D(uAlbedo, vUv + vec2(-stepUv.x, -stepUv.y)).rgb);
      float bc = luma(texture2D(uAlbedo, vUv + vec2(0.0,       -stepUv.y)).rgb);
      float br = luma(texture2D(uAlbedo, vUv + vec2( stepUv.x, -stepUv.y)).rgb);
      float dx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      float dy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
      float cosLat = max(sqrt(max(1.0 - vPosObj.y * vPosObj.y, 0.0)), 0.32);
      float poleFade = smoothstep(0.992, 0.9, abs(vPosObj.y));
      g = vec2(dx / (stepUv.x * 28.0 * cosLat), dy / (stepUv.y * 14.0)) * 0.24 * poleFade;
    } else {
      vec3 tangent = normalize(cross(vec3(0.0, 1.0, 0.0), vPosObj) + vec3(1e-4));
      vec3 bitangent = cross(vPosObj, tangent);
      float eps = 0.014;
      float h0 = surfaceHeight(p);
      g = vec2(surfaceHeight(p + tangent * eps) - h0, surfaceHeight(p + bitangent * eps) - h0) / eps;
    }
    g = clamp(g, vec2(-6.0), vec2(6.0));
    n = normalize(n - (g.x * vTanW + g.y * vBitW) * relief * 0.011);
  }

  float em;
  vec3 emColor;
  float spec;
  vec3 base = surfaceColor(p, rim, em, emColor, spec);
  if (uUseAlbedo > 0.5) {
    vec2 sampleUv = vUv;
    // Gas giants subtly shear along latitude belts so painted bands drift alive
    if (uArchetype == 5) {
      float bandShear = sin(vPosObj.y * 11.0 + uSeed) * 0.0022 * uTime;
      sampleUv.x = fract(vUv.x + bandShear);
    }
    vec3 tex = texture2D(uAlbedo, sampleUv).rgb;
    base = mix(base, tex, uUseAlbedo);

    // Derive physical masks from the painted KTX2 texture instead of unrelated
    // procedural noise so lava glows ONLY in real lava channels and ocean
    // specular shines ONLY on real painted oceans.
    if (uArchetype == 2) {
      // KTX2 albedo is decoded into linear space; only true incandescent
      // orange/yellow lava rivers sit above 0.32 linear red with strong R-B chroma.
      float heat = max(tex.r - tex.b * 1.35, 0.0);
      float magma = smoothstep(0.28, 0.74, heat) * smoothstep(0.32, 0.78, tex.r);
      float core = smoothstep(0.56, 0.94, tex.r) * smoothstep(0.18, 0.56, tex.g);
      float pulse = 0.92 + 0.12 * sin(uTime * 1.5 + fbm3(p * 4.5) * 6.0);
      em = (magma * 0.68 + core * 0.58) * pulse;
      emColor = mix(vec3(0.95, 0.22, 0.03), vec3(1.0, 0.68, 0.22), core);
      // darken cooled basalt crust so volcanic rivers contrast crisply
      base = mix(base * 0.72, base, magma);
    } else if (uArchetype == 6) {
      // Verdant worlds: real blue/teal painted oceans carry specular glint
      float water = smoothstep(-0.01, 0.09, tex.b - tex.r * 0.86) * smoothstep(0.05, 0.35, tex.b + tex.g * 0.4);
      spec = water * 0.85;
    } else if (uArchetype == 4) {
      // Ocean-storm worlds: deep water shines, white wave caps & islands stay matte
      float water = smoothstep(-0.02, 0.08, tex.b - tex.r * 0.9) * (1.0 - smoothstep(0.55, 0.85, luma(tex)));
      spec = 0.25 + water * 0.75;
    } else if (uArchetype == 3) {
      // Ice worlds: smooth bright ice glints; dark rock outcrops & Starkiller trench stay matte
      spec = smoothstep(0.25, 0.72, luma(tex)) * 0.72;
      if (uVariant > 0.5) {
        float lat = vPosObj.y;
        float trench = smoothstep(0.055, 0.032, abs(lat - 0.02));
        base = mix(base, vec3(0.11, 0.12, 0.15), trench * 0.92);
        float glowline = smoothstep(0.014, 0.0, abs(lat - 0.02));
        em = glowline * 1.9;
        emColor = vec3(1.0, 0.15, 0.08);
        spec *= 1.0 - trench;
      }
    } else if (uArchetype == 9) {
      // Dark-storm worlds (Exegol, Umbara, Eadu): keep under-cloud sheet lightning
      // from procedural cells, lift subtle surface relief contrast
      base *= 1.12;
      em *= 0.85;
    }
  }

  float d1 = dot(n, uSun1Dir);
  float d2 = dot(n, uSun2Dir);
  // Subtle Lommel-Seeliger / planetary regolith wrap softens harsh plastic shading
  float ndl1 = max(d1, 0.0);
  float ndl2 = max(d2, 0.0);
  float occ1 = 1.0 - sunOcclusion(uSun1Dir);
  float occ2 = uHasSun2 > 0.5 ? (1.0 - sunOcclusion(uSun2Dir)) : 1.0;
  float lit1 = pow(ndl1, 0.84) * occ1;
  float lit2 = pow(ndl2, 0.84) * uHasSun2 * occ2;
  float dayMix = smoothstep(-0.09, 0.16, max(d1, mix(-1.0, d2, uHasSun2)));

  // sunlight grazing through an atmosphere reddens toward the terminator
  vec3 graze = vec3(1.0, 0.56, 0.32);
  vec3 tint1 = mix(vec3(1.0), mix(graze, vec3(1.0), smoothstep(0.0, 0.34, d1)), uAtmoAmount);
  vec3 tint2 = mix(vec3(1.0), mix(graze, vec3(1.0), smoothstep(0.0, 0.34, d2)), uAtmoAmount);
  vec3 col = base * (uSun1Color * tint1 * lit1 * 0.92 + uSun2Color * tint2 * lit2 * 0.52);
  // deep-space ambient floor + faint cool starlight on the night side
  col += base * 0.018;
  col += base * vec3(0.36, 0.48, 0.75) * 0.048 * (1.0 - dayMix);

  // Fresnel-modulated specular glint (oceans, ice sheets, glass)
  if (spec > 0.01) {
    vec3 h = normalize(uSun1Dir + v);
    float fresnel = 0.25 + 0.75 * pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float shininess = uArchetype == 4 || uArchetype == 6 ? 68.0 : 42.0;
    col += uSun1Color * pow(max(dot(n, h), 0.0), shininess) * spec * fresnel * lit1 * 0.65;
    if (uArchetype == 3) {
      // snow-crystal glitter: sparse facets catching the sun as you orbit
      float facet = step(0.9978, hash31(floor(p * 420.0) + floor(dot(v, n) * 40.0)));
      col += uSun1Color * facet * pow(max(dot(n, h), 0.0), 6.0) * lit1 * 0.7;
    }
  }

  // night lights on every other world: the painted night map where one ships
  // (only the ecumenopolis branch below used to read it), else procedural
  // settlement clusters on populous worlds
  if (uArchetype != 1 && (uUseNight > 0.5 || uCityLights > 0.0)) {
    vec3 lights;
    if (uUseNight > 0.5) {
      lights = texture2D(uNight, vUv).rgb * 1.2;
    } else {
      float clusters = smoothstep(0.46, 0.86, fbm(p * 3.2 + 17.0) * 0.5 + 0.5);
      float towns = smoothstep(0.72, 0.97, fbm3(p * 44.0) * 0.5 + 0.5);
      float sparks = step(0.988, hash31(floor(p * 360.0)));
      lights = vec3(1.0, 0.78, 0.48) * clusters * (towns * 0.85 + sparks * 0.5) * uCityLights * 0.65;
      // painted seas are blue-dominant: keep the oceans dark
      if (uUseAlbedo > 0.5) lights *= 1.0 - smoothstep(-0.02, 0.06, base.b - max(base.r, base.g));
    }
    col += lights * (1.0 - dayMix) * 1.05;
  }

  // night side: city lights + flowing traffic lanes for ecumenopolis
  if (uArchetype == 1) {
    float grid = smoothstep(0.42, 0.92, fbm3(p * 24.0) * 0.5 + 0.5);
    float fine = smoothstep(0.55, 0.95, fbm3(p * 70.0) * 0.5 + 0.5);
    float districts = smoothstep(0.2, 0.8, fbm(p * 2.2) * 0.5 + 0.5);
    // block-by-block flicker: whole districts breathe slightly
    float flick = 0.92 + 0.12 * hash31(floor(p * 24.0) + floor(uTime * 1.4));
    vec3 lights = vec3(1.0, 0.82, 0.5) * (grid * 0.7 + fine * 0.5) * (0.35 + districts * 0.9) * flick;
    if (uUseNight > 0.5) {
      lights = texture2D(uNight, vUv).rgb * 1.18 * flick;
    } else {
      // procedural skylane streams only when no authored 4K night map exists
      float lon = atan(vPosObj.z, vPosObj.x) / 6.28318 + 0.5;
      float lanes = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float laneLat = -0.32 + fi * 0.32 + hash11(uSeed + fi) * 0.06;
        float band = exp(-pow((vPosObj.y - laneLat) * 260.0, 2.0));
        float dir = mix(-1.0, 1.0, step(0.5, hash11(fi + uSeed * 3.0)));
        float stream = 0.4 + 0.6 * sin((lon * dir + uTime * (0.008 + fi * 0.002)) * 90.0);
        lanes += band * stream;
      }
      lights += vec3(1.0, 0.84, 0.58) * lanes * 0.25;
    }
    col += lights * (1.0 - dayMix) * 1.12;
    col += lights * 0.012; // barely-there glow bleeding into day side
    // day side: fleeting micro-glints (ship hulls catching the sun)
    float glint = step(0.9978, hash31(floor(p * 140.0) + floor(uTime * 2.5)));
    col += vec3(1.0) * glint * dayMix * 0.2;
  }

  // self-emission (lava / lightning / Starkiller): incandescent cores shift
  // warm-white at peak intensity so ACES tone mapping rolls them off cleanly
  vec3 hotCore = uArchetype == 2 ? mix(emColor, vec3(1.0, 0.93, 0.72), smoothstep(1.1, 2.5, em)) : emColor;
  col += hotCore * em * 1.55;

  // iridescence: crystal worlds shift hue with view angle (Mandalore glass)
  if (uArchetype == 8) {
    vec3 shift = 0.5 + 0.5 * cos(6.28318 * dot(n, v) * 1.6 + vec3(0.0, 2.1, 4.2) + uSeed);
    col = mix(col, col * (0.6 + shift * 1.1), 0.24);
  }

  // aerial perspective + Rayleigh horizon limb haze across the lit atmosphere
  float limbHaze = pow(1.0 - max(dot(n, v), 0.0), 2.8) * uAtmoAmount;
  vec3 horizonCol = mix(uAtmoColor, vec3(1.0, 0.62, 0.38), smoothstep(0.28, -0.05, d1) * 0.45);
  col = mix(col, horizonCol * (0.18 + 0.82 * dayMix), limbHaze * 0.42);
  col += uAtmoColor * rim * (0.08 + 0.58 * dayMix) * (0.28 + uAtmoAmount * 0.42);

  gl_FragColor = vec4(col, 1.0);
}
`

export const CLOUD_VERT = PLANET_VERT

export const CLOUD_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uDensity;
uniform float uSpeed;
uniform vec3 uTint;
uniform vec3 uSun1Dir;
uniform vec3 uSun1Color;
uniform vec3 uSun2Dir;
uniform vec3 uSun2Color;
uniform float uHasSun2;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosObj;

${NOISE_GLSL}
${CLOUD_PATTERN_GLSL}

void main() {
  float detail;
  float alpha = cloudPattern(normalize(vPosObj), uSeed, uTime, uSpeed, uDensity, detail);
  if (alpha < 0.01) discard;

  vec3 n = normalize(vNormalW);
  float d1 = dot(n, uSun1Dir);
  float d2 = dot(n, uSun2Dir);
  float lit1 = pow(max(d1, 0.0), 0.82);
  float lit2 = pow(max(d2, 0.0), 0.82) * uHasSun2 * 0.55;
  // clouds pick up the same grazing sunset scatter along the terminator and a
  // subtle cloud-top self-shade so cyclone bands read with real depth
  vec3 graze = vec3(1.0, 0.55, 0.34);
  vec3 tint1 = mix(graze, vec3(1.0), smoothstep(-0.04, 0.34, d1));
  vec3 tint2 = mix(graze, vec3(1.0), smoothstep(-0.04, 0.34, d2));
  float selfShade = 0.78 + detail * 0.28;
  vec3 lightCol = uSun1Color * tint1 * lit1 + uSun2Color * tint2 * lit2;
  vec3 col = uTint * selfShade * (vec3(0.045) + lightCol * 0.98);
  gl_FragColor = vec4(col, alpha * 0.76);
}
`

export const ATMO_VERT = /* glsl */ `
varying vec3 vNW;
varying vec3 vPosW;
void main() {
  vNW = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const ATMO_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uDensity;
uniform float uTime;
uniform vec3 uSun1Dir;
uniform vec3 uSun1Color;
uniform vec3 uSun2Dir;
uniform float uHasSun2;
uniform vec3 uGlow; // night-side self-glow (lava worlds light their own sky)
varying vec3 vNW;
varying vec3 vPosW;
void main() {
  // On a BackSide outer shell (r = 1.065), dot(-nw, v) is 0.0 right at the
  // silhouette edge and rises smoothly inward to ~0.35 at the planet limb,
  // guaranteeing a physically seamless fade to zero with zero hard shell edge.
  vec3 nw = normalize(vNW);
  vec3 v = normalize(cameraPosition - vPosW);
  float rimDepth = clamp(dot(-nw, v), 0.0, 1.0);
  float intensity = pow(smoothstep(0.0, 0.44, rimDepth), 3.1);

  float s = max(dot(nw, uSun1Dir), mix(-1.0, dot(nw, uSun2Dir), uHasSun2));
  float day = smoothstep(-0.22, 0.38, s);
  // subtle warm scatter near the terminator blended with the world's own atmosphere hue
  float dusk = smoothstep(-0.26, 0.02, s) * (1.0 - smoothstep(0.02, 0.30, s));
  // Mie forward scattering when the sun passes behind the limb
  float forward = pow(max(dot(normalize(vPosW - cameraPosition), uSun1Dir), 0.0), 7.0);
  vec3 duskHue = mix(uColor, vec3(1.0, 0.58, 0.32), 0.38);
  vec3 col = uColor * (0.08 + day * 0.92) + duskHue * dusk * 0.22 + uSun1Color * forward * 0.75;
  col += uGlow * (1.0 - day);
  float breath = 1.0 + 0.03 * sin(uTime * 0.55);
  gl_FragColor = vec4(col, 1.0) * intensity * (0.75 + uDensity * 1.15) * breath;
}
`

export const RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vPosW;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uSeed;
uniform float uBone;
uniform vec3 uSun1Dir;
varying vec2 vUv;
varying vec3 vPosW;

${NOISE_GLSL}
${RING_DENSITY_GLSL}

void main() {
  // vUv.x: 0 inner edge -> 1 outer edge (RingGeometry radial axis after remap)
  float r = vUv.x;
  float density = ringDensity(r, uSeed, uBone);
  float bands = fbm3(vec3(r * 26.0 + uSeed, uSeed, 0.0)) * 0.5 + 0.5;
  vec3 col = uColor * (0.5 + bands * 0.6);
  // the globe (unit sphere at the origin) shadows the ring behind it
  float b = dot(vPosW, uSun1Dir);
  float disc = b * b - (dot(vPosW, vPosW) - 1.0);
  float shadow = smoothstep(-0.03, 0.06, disc) * step(b, 0.0);
  col *= 1.0 - shadow * 0.88;
  gl_FragColor = vec4(col, density * 0.85);
}
`

export const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
varying vec3 vColor;
varying float vPhase;
uniform float uPixelRatio;
void main() {
  vColor = aColor;
  vPhase = aPhase;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // the sprite carries a soft halo, so it needs a few pixels of room to fall
  // off in; brightness rather than size is what separates faint from bright
  gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / -mv.z), 1.0, 7.0);
}
`

export const STAR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec3 vColor;
varying float vPhase;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  // gaussian core plus a wide faint skirt: a hard-edged disc reads as a
  // painted dot, this reads as a point source seen through an atmosphere
  float core = exp(-d * d * 42.0);
  float halo = exp(-d * d * 7.0) * 0.22;
  float a = (core + halo) * uOpacity;
  // gentle twinkle — a subset of stars breathes, never strobing
  float tw = 0.82 + 0.18 * sin(uTime * (0.6 + vPhase * 2.4) + vPhase * 40.0);
  gl_FragColor = vec4(vColor, a * tw);
}
`

// --- liveliness-pass effect shaders -----------------------------------------

/** Aurora curtain over a pole: an open cylinder strip, additive, waving. */
// Nebula haze and dust lanes: one draw call each. Every point is a wide soft
// gaussian puff; hundreds of overlapping puffs at mixed scales merge into
// continuous unresolved light, which is what separates a photographed galaxy
// from a field of dots.
export const HAZE_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aAlpha;
varying vec3 vColor;
varying float vAlpha;
uniform float uPixelRatio;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / -mv.z), 2.0, 620.0);
}
`

export const HAZE_FRAG = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = exp(-d * d * 11.0) - 0.063; // subtract the value at the cut edge
  gl_FragColor = vec4(vColor, max(a, 0.0) * vAlpha * uOpacity);
}
`

export const AURORA_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
uniform float uTime;
void main() {
  vUv = uv;
  vec3 pos = position;
  // curtain sway: integer harmonics of 2*pi keep the cylinder wrap seamless
  float ang = uv.x * 6.2831853;
  float sway = sin(ang * 3.0 + uTime * 0.65) * 0.018 + sin(ang * 7.0 - uTime * 0.4) * 0.012;
  pos.xz *= 1.0 + sway * smoothstep(0.0, 0.4, uv.y);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const AURORA_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  float ang = vUv.x * 6.2831853;
  float wave = sin(ang * 4.0 + uTime * 0.85) * 0.5 + 0.5;
  float wave2 = sin(ang * 9.0 - uTime * 0.5 + 1.7) * 0.5 + 0.5;
  float rays = 0.62 + 0.38 * sin(ang * 22.0 + uTime * 1.3 + wave * 2.0);
  float curtain = 0.48 + wave * 0.28 + wave2 * 0.24;
  // soft fade to zero well before both geometry edges so no sharp rim shows
  float vert = smoothstep(0.0, 0.26, vUv.y) * (1.0 - smoothstep(0.28, 0.94, vUv.y / max(curtain, 0.35)));
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  // soften hard silhouette crease where the open cylinder turns edge-on
  float edgeFade = smoothstep(0.04, 0.38, abs(dot(n, v)));
  vec3 col = mix(uColorA, uColorB, smoothstep(0.08, 0.72, vUv.y) + wave2 * 0.15);
  gl_FragColor = vec4(col * 1.15, vert * rays * edgeFade * 0.42);
}
`

/** Rising ember sparks over lava worlds (Points). */
export const SPARK_VERT = /* glsl */ `
attribute vec3 aDir;
attribute float aPhase;
attribute float aSpeed;
uniform float uTime;
uniform float uPixelRatio;
varying float vLife;
void main() {
  float life = fract(uTime * aSpeed + aPhase);
  vLife = life;
  vec3 pos = aDir * (1.003 + life * 0.055);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.5 - life * 1.1) * uPixelRatio * (52.0 / -mv.z), 0.5, 2.8);
}
`

export const SPARK_FRAG = /* glsl */ `
varying float vLife;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = exp(-d * d * 14.0);
  float fade = (1.0 - vLife) * (1.0 - vLife);
  vec3 col = mix(vec3(1.0, 0.65, 0.2), vec3(0.85, 0.18, 0.04), vLife);
  gl_FragColor = vec4(col, soft * fade * 0.72);
}
`

/** Translucent seeping-mist shell (Dathomir's red haze). */
export const MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform vec3 uColor;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosObj;

${NOISE_GLSL}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float rim = pow(1.0 - abs(dot(n, v)), 1.6);
  float wisps = fbm(vPosObj * 3.0 + vec3(uSeed) + vec3(uTime * 0.014, uTime * 0.006, 0.0)) * 0.5 + 0.5;
  float alpha = smoothstep(0.35, 0.85, wisps) * rim * 0.55;
  gl_FragColor = vec4(uColor, alpha);
}
`

/** Atmospheric sheet-lightning arc hugging dark storm worlds (Exegol). */
export const BOLT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const BOLT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uId;
varying vec2 vUv;

${NOISE_GLSL}

void main() {
  float tick = floor(uTime * 2.2 + uId * 7.31);
  float on = step(0.84, hash11(tick + uId));
  if (on < 0.5) discard;
  float strobe = 0.55 + 0.45 * hash11(floor(uTime * 24.0) + uId);
  vec2 c = vUv - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  // subtle deep-blue under-cloud flash + razor-thin forked electric arc
  float cloudFlash = exp(-r * r * 12.0) * 0.24;
  float jag = snoise(vec3(vUv.y * 16.0, tick + uId, 0.0)) * 0.16;
  float branch = snoise(vec3(vUv.y * 28.0, tick + uId + 5.1, 0.0)) * 0.12;
  float d1 = abs(vUv.x - 0.5 + jag);
  float d2 = abs((vUv.x - 0.5 + jag) - (vUv.y - 0.45) * 0.55 + branch);
  float env = smoothstep(0.48, 0.12, r);
  float vein = max(smoothstep(0.012, 0.0, d1), smoothstep(0.008, 0.0, d2) * step(0.45, vUv.y)) * env;
  vec3 col = mix(vec3(0.32, 0.52, 1.0), vec3(0.86, 0.94, 1.0), vein);
  gl_FragColor = vec4(col * 1.25, (cloudFlash + vein * 1.05) * strobe);
}
`

/** Death Star: multi-scale gunmetal hull plating, recessed equator trench,
 *  concave superlaser dish, and DS-2 unfinished deck superstructure + core. */
export const DEATHSTAR_FRAG = /* glsl */ `
uniform float uSeed;
uniform float uTime;
uniform float uBuild; // 1 = complete (DS-1), < 1 = DS-2 scaffold state
uniform vec3 uSun1Dir;
uniform vec3 uSun1Color;
uniform vec3 uDishDir;
uniform vec3 uCapDir; // center of DS-2's unbuilt cap
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosObj;
varying vec3 vTanW;
varying vec3 vBitW;

${NOISE_GLSL}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  vec3 p = normalize(vPosObj);
  float lat = p.y;
  float lon = atan(p.z, p.x);
  float cosLat = max(sqrt(max(1.0 - lat * lat, 0.0)), 0.18);

  // Equal-area spherical panel grids at two scales so poles never pinch
  vec2 macroGrid = vec2(lon * 14.0 * cosLat, lat * 26.0);
  vec2 microGrid = vec2(lon * 46.0 * cosLat, lat * 82.0);
  vec2 mId = floor(macroGrid);
  vec2 mUv = fract(macroGrid);
  vec2 sId = floor(microGrid);
  vec2 sUv = fract(microGrid);

  float mShade = 0.78 + hash31(vec3(mId, uSeed)) * 0.34;
  float sShade = 0.86 + hash31(vec3(sId, uSeed + 4.0)) * 0.28;
  float greeble = fbm3(p * 34.0 + uSeed) * 0.12 + fbm3(p * 92.0) * 0.06;
  float seamM = max(
    smoothstep(0.055, 0.0, min(mUv.x, 1.0 - mUv.x)),
    smoothstep(0.055, 0.0, min(mUv.y, 1.0 - mUv.y)));
  float seamS = max(
    smoothstep(0.08, 0.0, min(sUv.x, 1.0 - sUv.x)),
    smoothstep(0.08, 0.0, min(sUv.y, 1.0 - sUv.y)));

  // DS-2's unfinished cavity: ragged armored hull edge revealing multi-deck
  // structural trusses and a deep amber-blue reactor glow
  if (uBuild < 0.999) {
    float capAng = acos(clamp(dot(p, normalize(uCapDir)), -1.0, 1.0));
    float ragged = fbm(p * 3.4 + uSeed) * 0.24 + fbm3(p * 11.0) * 0.08;
    float open = smoothstep(1.16 + ragged, 1.06 + ragged, capAng);
    if (open > 0.5) {
      vec2 trussUv = fract(vec2(lon * 28.0 * cosLat, lat * 52.0));
      float deck = smoothstep(0.11, 0.0, min(trussUv.y, 1.0 - trussUv.y));
      float strut = smoothstep(0.09, 0.0, min(trussUv.x, 1.0 - trussUv.x)) * step(0.32, hash31(vec3(floor(vec2(lon * 28.0 * cosLat, lat * 52.0)), uSeed)));
      float rib = max(deck, strut);
      if (rib < 0.45) discard;
      float lit = clamp(dot(n, uSun1Dir), 0.0, 1.0);
      float coreProx = smoothstep(1.05, 0.15, capAng);
      vec3 girder = vec3(0.28, 0.32, 0.38) * (0.28 + 0.85 * lit);
      girder += vec3(0.95, 0.58, 0.22) * coreProx * 0.45;
      gl_FragColor = vec4(girder, 1.0);
      return;
    }
  }

  // Subtle normal perturbation from greeble plating
  vec3 dishAxis = normalize(uDishDir);
  float ang = acos(clamp(dot(p, dishAxis), -1.0, 1.0));
  float dish = smoothstep(0.36, 0.33, ang);
  float dishRim = smoothstep(0.025, 0.0, abs(ang - 0.345));

  // Tilt normal inward across the concave superlaser dish so sunlight creates real concavity
  if (dish > 0.01) {
    vec3 radial = normalize(p - dishAxis * dot(p, dishAxis) + vec3(1e-4));
    n = normalize(mix(n, normalize(n - radial * 0.72), dish));
  }

  // Dark gunmetal Imperial hull palette (cold durasteel, not beige)
  vec3 base = vec3(0.22, 0.25, 0.30) * mShade * sShade + vec3(greeble * 0.42);

  // Equatorial trench with dark interior shadow
  float trench = smoothstep(0.042, 0.022, abs(lat));
  base = mix(base, vec3(0.06, 0.07, 0.09), trench * 0.9);

  // Superlaser dish concentric ribs & emitter spokes
  float dishPhi = atan(dot(p, normalize(cross(vec3(0.0, 1.0, 0.0), dishAxis))), dot(p, normalize(cross(dishAxis, cross(vec3(0.0, 1.0, 0.0), dishAxis)))));
  float rings = smoothstep(0.86, 0.96, 0.5 + 0.5 * sin(ang * 95.0));
  float spokes = smoothstep(0.9, 0.98, 0.5 + 0.5 * cos(dishPhi * 8.0));
  base = mix(base, vec3(0.16, 0.19, 0.24) * (0.78 + rings * 0.28 + spokes * 0.2), dish);
  base += vec3(0.36, 0.40, 0.46) * dishRim * 0.42;

  vec3 coolSun = mix(uSun1Color, vec3(0.92, 0.96, 1.0), 0.45);
  float lit = pow(max(dot(n, uSun1Dir), 0.0), 0.9);
  vec3 h = normalize(uSun1Dir + v);
  float spec = pow(max(dot(n, h), 0.0), 42.0) * (0.32 - trench * 0.22);
  vec3 col = base * (coolSun * (0.06 + lit * 0.96)) + coolSun * spec * 0.36;

  // Sinister emerald focusing emitter at dish center
  col += vec3(0.18, 0.92, 0.42) * smoothstep(0.055, 0.0, ang) * 1.45;

  // Thin horizontal viewport light strips (not full square tiles)
  float strip = smoothstep(0.38, 0.46, sUv.y) * smoothstep(0.62, 0.54, sUv.y) *
                smoothstep(0.16, 0.28, sUv.x) * smoothstep(0.84, 0.72, sUv.x);
  float win = step(0.955, hash31(vec3(sId, uSeed + 9.0))) * strip;
  float trenchLights = step(0.9, hash31(vec3(sId * 2.0, uSeed + 3.0))) * trench * strip;
  float wFlick = 0.75 + 0.25 * hash31(vec3(sId, floor(uTime * 1.1)));
  col += vec3(0.88, 0.94, 1.0) * win * wFlick * 0.75 * (1.0 - dish);
  col += vec3(1.0, 0.82, 0.52) * trenchLights * 1.15;

  col *= 1.0 - seamM * 0.34 - seamS * 0.16;
  gl_FragColor = vec4(col, 1.0);
}
`

/** Instanced asteroids: craggy shaded basalt/slate fragments with subtle molten core cracks. */
export const ASTEROID_VERT = /* glsl */ `
attribute float aShade;
varying vec3 vNormalW;
varying vec3 vPosObj;
varying float vShade;
void main() {
  vShade = aShade;
  vPosObj = position;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const ASTEROID_FRAG = /* glsl */ `
uniform vec3 uSun1Dir;
uniform vec3 uSun1Color;
varying vec3 vNormalW;
varying vec3 vPosObj;
varying float vShade;

${NOISE_GLSL}

void main() {
  vec3 micro = vec3(
    fbm3(vPosObj * 6.5 + vec3(vShade * 9.0)),
    fbm3(vPosObj * 6.5 + vec3(vShade * 9.0 + 3.1)),
    fbm3(vPosObj * 6.5 + vec3(vShade * 9.0 + 7.3))
  ) * 0.32;
  vec3 n = normalize(vNormalW + micro);
  float grain = fbm3(vPosObj * 5.0 + vec3(vShade * 12.0)) * 0.5 + 0.5;
  float lit = pow(max(dot(n, uSun1Dir), 0.0), 0.92);
  vec3 darkRock = vec3(0.08, 0.09, 0.12);
  vec3 lightRock = vec3(0.21, 0.20, 0.22);
  vec3 base = mix(darkRock, lightRock, vShade * 0.55 + grain * 0.45);
  vec3 col = base * (0.04 + lit * 0.92) * mix(uSun1Color, vec3(0.9, 0.94, 1.0), 0.35);
  // Subtle cooling magma fractures on core fragments of a shattered world
  if (vShade > 0.78) {
    float crack = smoothstep(0.74, 0.94, ridged2(vPosObj * 4.2 + vec3(vShade * 7.0)));
    col += vec3(1.0, 0.34, 0.06) * crack * 1.15;
  }
  gl_FragColor = vec4(col, 1.0);
}
`

/** Live procedural star photosphere (SystemView): animated 3D convection
 *  granulation + sunspot veins + physical limb darkening into HDR ACES. */
export const SOLAR_VERT = /* glsl */ `
varying vec3 vPosObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vPosObj = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const SOLAR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform vec3 uColor;
varying vec3 vPosObj;
varying vec3 vNormalW;
varying vec3 vPosW;

${NOISE_GLSL}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float mu = max(dot(n, v), 0.0);

  vec3 p = rotY(vPosObj, uTime * 0.025) * 3.4 + vec3(uSeed);
  vec3 drift = vec3(uTime * 0.04, -uTime * 0.025, uTime * 0.03);
  float granules = fbm(p + drift) * 0.5 + 0.5;
  float plasma = fbm3(p * 2.6 - drift * 1.4) * 0.5 + 0.5;
  float faculae = smoothstep(0.62, 0.94, granules * 0.65 + plasma * 0.35);
  float spots = smoothstep(0.28, 0.14, granules);

  // physical limb darkening: blazing hot core rolling off to richer chromosphere
  float limb = pow(mu, 0.55);
  vec3 deepCol = uColor * vec3(0.95, 0.52, 0.28);
  vec3 hotCol = mix(uColor, vec3(1.0, 0.98, 0.92), 0.65) * 1.85;
  vec3 col = mix(deepCol, hotCol, limb * (0.72 + granules * 0.28));
  col += vec3(1.0, 0.96, 0.86) * faculae * 0.45 * limb;
  col *= 1.0 - spots * 0.32;
  // bright thin chromosphere rim right at the edge
  col += uColor * pow(1.0 - mu, 3.2) * 0.75;

  gl_FragColor = vec4(col, 1.0);
}
`

/** Volumetric animated stellar corona shell (BackSide, additive). */
export const CORONA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform vec3 uColor;
varying vec3 vPosObj;
varying vec3 vNormalW;
varying vec3 vPosW;

${NOISE_GLSL}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  // BackSide normal faces away from the camera on the outer shell
  float rim = pow(clamp(0.74 - abs(dot(n, v)), 0.0, 1.0), 3.6);
  vec3 p = rotY(vPosObj, -uTime * 0.04) * 2.8 + vec3(uSeed * 1.7);
  float streamers = 0.55 + 0.45 * (fbm3(p + vec3(0.0, uTime * 0.06, 0.0)) * 0.5 + 0.5);
  float pulse = 0.94 + 0.06 * sin(uTime * 0.9 + uSeed);
  vec3 col = mix(uColor, vec3(1.0, 0.94, 0.82), 0.25) * rim * streamers * pulse * 1.35;
  gl_FragColor = vec4(col, 1.0);
}
`
