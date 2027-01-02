// How the 3D course looks: afternoon light and shadows, the sky, grass, leaves and the land beyond the course.
// stage.js decides what stands where; this file decides what colour it comes out. One tile is ten metres here.
(() => {
  const G = globalThis.G, TAU = Math.PI * 2, clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((n, i) => lerp(n, b[i], t)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const m = Math.hypot(...a) || 1; return a.map((n) => n / m); };
  const lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const dice = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

  // ---- Colours, as light sees them: 0 is black and 1 is white paper in the sun
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'], seasonOf = (s) => SEASONS[Math.floor((s.month % 12) / 3)];
  const GRASS = { // rough in three shades, then fairway and green
    spring: { r1: [0.060, 0.205, 0.030], r2: [0.105, 0.300, 0.040], r3: [0.200, 0.345, 0.055], fair: [0.108, 0.345, 0.056], green: [0.180, 0.455, 0.092] },
    summer: { r1: [0.055, 0.185, 0.028], r2: [0.100, 0.275, 0.038], r3: [0.215, 0.325, 0.060], fair: [0.100, 0.325, 0.052], green: [0.170, 0.435, 0.088] },
    autumn: { r1: [0.150, 0.175, 0.035], r2: [0.230, 0.235, 0.050], r3: [0.360, 0.275, 0.070], fair: [0.165, 0.330, 0.058], green: [0.215, 0.440, 0.090] },
    winter: { r1: [0.520, 0.600, 0.680], r2: [0.640, 0.710, 0.780], r3: [0.720, 0.770, 0.820], fair: [0.200, 0.370, 0.190], green: [0.255, 0.500, 0.215] },
  }, PLACE = {
    dunes: { r1: [0.270, 0.240, 0.105], r2: [0.380, 0.320, 0.150], r3: [0.470, 0.380, 0.180] }, highland: { r1: [0.075, 0.180, 0.040], r2: [0.135, 0.250, 0.052], r3: [0.245, 0.270, 0.085] },
    pacific: { r1: lin('#647e39'), r2: lin('#81964c'), r3: lin('#a0ad62'), fair: lin('#68ac50'), green: lin('#99cb66') },
    links: { r1: lin('#947f41'), r2: lin('#ad9958'), r3: lin('#c4b367'), fair: lin('#8aac4b'), green: lin('#aac661') },
    heron: { r1: lin('#346f44'), r2: lin('#47853d'), r3: lin('#549447'), fair: lin('#70ae43'), green: lin('#97c961') },
    pines: { r1: lin('#897b42'), r2: lin('#a48d4d'), r3: lin('#b9a461'), fair: lin('#78a349'), green: lin('#9cbe65') },
  };
  const LEAVES = {
    spring: { pine: '#3c9450', maple: '#ff9dbd', birch: '#6cb548', ginkgo: '#7db545', hedge: '#43903a', heather: '#a566cc' }, summer: { pine: '#378a4a', maple: '#43923a', birch: '#63ab43', ginkgo: '#6fa93f', hedge: '#3f8a37', heather: '#a15fca' },
    autumn: { pine: '#3a7a42', maple: '#e25a26', birch: '#a8b040', ginkgo: '#f2b624', hedge: '#4f8a38', heather: '#a8588f' }, winter: { pine: '#3a7454', maple: '#b9b3a6', birch: '#9fae84', ginkgo: '#a8a98a', hedge: '#4a7d55', heather: '#8d6f92' },
  };
  const WOODS = { spring: ['#4f9440', '#6aa848', '#2c6b42'], summer: ['#438a3a', '#5a9c42', '#2a6740'], autumn: ['#c9772f', '#a99a3a', '#3a6b3c'], winter: ['#a9b4b6', '#8fa39c', '#5d7f72'] };
  /** Everything about the colours of a course in its season. */
  function coatOf(s) { const k = seasonOf(s), snow = k === 'winter' && s.site !== 'dunes' ? 1 : 0, w = WOODS[k].map(lin); return { ...GRASS[k], ...(snow ? {} : PLACE[s.site]), ...(k === 'winter' && !snow ? { fair: GRASS.autumn.fair, green: GRASS.autumn.green } : {}), leaf: LEAVES[k], snow, wood1: w[0], wood2: w[1], wood3: w[2], petals: k === 'spring' || k === 'summer' ? 1 : 0, tint: { reeds: { autumn: [1.5, 0.95, 0.6], winter: [1.75, 1.05, 1.1] }[k], rock: snow ? [1.3, 1.3, 1.36] : undefined }, season: k }; }

  // Four lights through the day, each for a clear sky. sun: how far to the right, up, and back behind you. It is mostly ahead, where it flatters a hole most. haze: how soon things fade with distance. grey: what becomes of an overcast sky at that hour
  const AFTERNOON = { sun: [0.74, 0.56, -0.40], haze: 0.0072, warmth: 0.55, bright: 0.80, grey: [1, 1, 1], sunCol: [2.15, 1.78, 1.24], skyAmb: [0.38, 0.56, 0.90], lowAmb: [0.26, 0.30, 0.20], zenith: [0.06, 0.24, 0.68], horizon: [0.34, 0.62, 0.98], glow: [1.25, 0.92, 0.55], cloudLit: [1.42, 1.32, 1.18], cloudDark: [0.60, 0.72, 0.94], fogCol: [0.33, 0.55, 0.88], fogSun: [0.86, 0.78, 0.62] },
    HOURS = [
      { sun: [-0.62, 0.36, -0.60], haze: 0.0112, warmth: 0.75, bright: 0.84, grey: [0.97, 0.95, 0.94], sunCol: [2.55, 1.88, 1.14], skyAmb: [0.50, 0.64, 0.94], lowAmb: [0.32, 0.33, 0.25], zenith: [0.16, 0.44, 0.92], horizon: [1.30, 0.95, 0.54], glow: [1.60, 1.08, 0.58], cloudLit: [1.72, 1.42, 1.08], cloudDark: [0.98, 0.80, 0.74], fogCol: [0.60, 0.74, 0.93], fogSun: [1.36, 1.06, 0.70] },
      { sun: [0.34, 0.86, 0.38], haze: 0.0078, warmth: 0.20, bright: 0.76, grey: [1.04, 1.04, 1.03], sunCol: [2.15, 2.00, 1.72], skyAmb: [0.40, 0.60, 0.96], lowAmb: [0.28, 0.33, 0.22], zenith: [0.035, 0.20, 0.72], horizon: [0.32, 0.61, 1.00], glow: [0.90, 0.90, 0.80], cloudLit: [1.50, 1.48, 1.44], cloudDark: [0.54, 0.66, 0.88], fogCol: [0.34, 0.58, 0.92], fogSun: [0.70, 0.80, 0.90] },
      AFTERNOON,
      { sun: [0.46, 0.30, -0.80], haze: 0.0098, warmth: 0.95, bright: 0.93, grey: [0.86, 0.79, 0.84], sunCol: [2.85, 1.60, 0.82], skyAmb: [0.66, 0.64, 0.96], lowAmb: [0.38, 0.33, 0.28], zenith: [0.15, 0.22, 0.60], horizon: [1.42, 0.64, 0.30], glow: [1.95, 0.90, 0.38], cloudLit: [1.75, 1.00, 0.72], cloudDark: [0.66, 0.42, 0.62], fogCol: [0.58, 0.46, 0.66], fogSun: [1.50, 0.80, 0.44] },
    ], TIMES = { morning: 0, midday: 1 / 3, afternoon: 2 / 3, evening: 1 },
    DULL = { sunCol: [0.42, 0.42, 0.42], skyAmb: [0.74, 0.82, 0.92], lowAmb: [0.36, 0.39, 0.38], zenith: [0.36, 0.44, 0.55], horizon: [0.62, 0.69, 0.77], glow: [0.10, 0.10, 0.10], cloudLit: [0.82, 0.86, 0.92], cloudDark: [0.40, 0.46, 0.55], fogCol: [0.56, 0.64, 0.72], fogSun: [0.60, 0.66, 0.72] };
  /** How petals and snow are carried in a second: only ever the way the wind blows, as people read the wind by them. */
  const adrift = (wind, fall) => [wind[0] * 0.012, -fall, wind[1] * 0.012];
  /** The time of day on a hole, from 0 in the morning to 1 in the evening. A round starts in the morning and ends in the evening, and so does a playoff. light: what you chose for a hole on its own. */
  const hourOf = (light, holes, n, late) => late ? 1 : holes < 2 ? TIMES[light] ?? TIMES.afternoon : holes < 3 ? (n ? 1 : TIMES.afternoon) : clamp(n / (holes - 1));
  /** Where the sun is at that time, seen from the tee. */
  const between = (hour, k) => { const q = clamp(hour) * 3, i = Math.min(2, Math.floor(q)), a = HOURS[i][k], b = HOURS[i + 1][k], t = q - i; return a.length ? mix(a, b, t) : lerp(a, b, t); }, sunOf = (hour = TIMES.afternoon) => unit(between(hour, 'sun'));
  /** The light for a sky covered by so much cloud, at that time of day. */
  const moodOf = (cover, hour = TIMES.afternoon) => { const t = smooth(0.35, 0.95, cover), o = {}, grey = between(hour, 'grey'); for (const k in DULL) o[k] = mix(between(hour, k), DULL[k].map((n, i) => n * grey[i]), t); return { ...o, fogK: lerp(between(hour, 'haze'), 0.026, t), warm: lerp(between(hour, 'warmth'), 0, t), expose: lerp(between(hour, 'bright'), 0.86, t), amount: lerp(-0.45, 0.98, smooth(0.05, 0.9, cover)), cloudy: 0.42 * (1 - t) }; };

  // ---- What the graphics card runs
  const head = (q) => `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
    #define TAPS ${q.taps}
    const vec2 SPOT[TAPS] = vec2[](${Array.from({ length: q.taps }, (_, k) => { const r = Math.sqrt((k + 0.5) / q.taps), g = k * 2.39996; return `vec2(${(Math.cos(g) * r).toFixed(6)}, ${(Math.sin(g) * r).toFixed(6)})`; }).join(', ')});
    uniform mat4 cam; uniform vec3 eye, sun, sunCol, skyAmb, lowAmb, fogCol, fogSun; uniform float time, fogK, expose, warm;`;
  const LIGHT = `
    uniform sampler2DShadow sh0, sh1; uniform mat4 sv0, sv1; uniform sampler2D grain; uniform float cloudy; uniform vec2 ways;
    float tap(sampler2DShadow s, vec3 q, mat2 turn){ float t = 0.; for (int i = 0; i < TAPS; i++) t += texture(s, vec3(q.xy + turn * SPOT[i], q.z)); return t / float(TAPS); }
    float shade(vec3 p, float lift){ float a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.28; vec3 q = (sv0 * vec4(p + sun * max(lift, .022), 1.)).xyz, e = abs(q - .5), w = (sv1 * vec4(p + sun * lift, 1.)).xyz, f = abs(w - .5); float s = 1., far = max(e.x, e.y), m = max(f.x, f.y), c = cos(a), n = sin(a); mat2 turn = mat2(c, n, -n, c); bool close = m < .495 && w.z < 1.;
      // Well inside the near map the far one has no say, so it isn't asked
      if (far < .495 && q.z < 1. && !(close && m <= .40)) s = mix(tap(sh0, q, turn * ways.x), 1., smoothstep(.42, .49, far)); if (close) s = mix(tap(sh1, w, turn * ways.y), s, smoothstep(.40, .49, m)); return s; }
    float cover(vec3 p){ return mix(1., smoothstep(.36, .56, texture(grain, p.xz * .011 + time * .0012).r), cloudy); }
    vec3 amb(vec3 n){ return mix(lowAmb, skyAmb, n.y * .5 + .5); }`;
  // Haze with distance, then the colours of film: bright things roll off softly instead of burning out
  const AIR = `
    vec3 air(vec3 c, vec3 p){ vec3 d = p - eye; float r = length(d); d /= r; float h = exp(-max(p.y, 0.) * .045), f = 1. - exp(-pow(r * fogK, 1.25) * mix(.5, 1., h)); return mix(c, mix(fogCol, fogSun, pow(max(dot(d, sun), 0.), 5.)), min(f, .94)); }
    vec3 film(vec3 c){ c *= expose; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10); c = mix(c, c * c * (3. - 2. * c), .16); c = mix(c, c * vec3(1.03, 1., .955) + vec3(.010, .004, 0.), warm); return pow(max(c, 0.), vec3(1. / 2.2)); }`;
  const SKYAT = `
    uniform sampler2D skyPic; uniform vec2 ahead;
    vec3 skyAt(vec3 d){ float a = atan(dot(d.xz, vec2(-ahead.y, ahead.x)), dot(d.xz, ahead)) / 6.28318 + .5, e = asin(clamp(d.y, 0., 1.)) / 1.5708; return textureLod(skyPic, vec2(a + time * .00035, sqrt(e)), 0.).rgb; }`;
  // Water. What it mirrors is the painted sky over a dark line of trees and banks; near the edge you see down to the bottom
  const POOL = `
    uniform vec3 wood1; uniform vec4 ring; uniform float rain, wind; uniform sampler2D mirror; uniform vec4 pane; uniform vec3 right; // pane: the height of the water that's mirrored, whether any is, and the size of the picture
    vec2 wave(vec2 p, float k){ float e = .012; vec2 q = p * k; float a = texture(grain, q).g; return vec2(texture(grain, q + vec2(e, 0.)).g - a, texture(grain, q + vec2(0., e)).g - a); }
    vec2 drops(vec2 p){ vec2 o = vec2(0.); for (int i = 0; i < 2; i++) { vec2 q = p * (i == 0 ? 11. : 7.3) + float(i) * 17.3, c = floor(q), f = fract(q) - .5; float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), t = fract(time * 1.3 + h * 7.), r = length(f - (vec2(h, fract(h * 57.)) - .5) * .4); o += normalize(f + 1e-4) * sin((r - t * .45) * 60.) * smoothstep(.07, 0., abs(r - t * .45)) * (1. - t); } return o; }
    vec3 pool(vec3 P, vec3 v, float depth, float s, float bank){ vec2 p = P.xz * 10.; float r = length(eye - P) * 10., t = time, blow = .55 + .45 * wind; vec2 k = (wave(p * vec2(.6, 1.) + vec2(t * .25, t * .12), .030) * .50 + wave(p.yx * vec2(1., .7) - vec2(t * .2, -t * .31), .085) * .30 + wave(p + vec2(-t * .3, t * .4), .23) * .16 * exp(-r * .03)) * blow * mix(.45, 1., smoothstep(0., .35, depth));
      if (rain > .5) k += drops(P.xz) * .22 * exp(-r * .03); if (ring.w > .5) { vec2 q = P.xz - ring.xy; float d = length(q), w = d - ring.z * .42; k += q / max(d, .001) * sin(w * 75.) * exp(-w * w * 160.) * .5 / (1. + ring.z * 1.6) * step(ring.z, 5.); }
      vec3 n = normalize(vec3(k.x * 1.25, 1., k.y * 1.25)); float calm = 1. / (1. + r * .03), fr = .03 + .97 * pow(1. - max(dot(v, normalize(mix(vec3(0., 1., 0.), n, .6))), 0.), 4.2); vec3 d = reflect(-v, normalize(vec3(n.x * (.10 + .75 * calm), 1., n.z * (.10 + .75 * calm)))); d.y = abs(d.y) + .01; d = normalize(d);
      vec3 m = pow(skyAt(d), vec3(2.2)) * 1.05; float az = atan(d.z, d.x), top = bank * (.55 + .9 * texture(grain, vec2(az * .7, .37)).r + .25 * texture(grain, vec2(az * 3.1, .61)).g); vec3 woods = mix(vec3(dot(wood1, vec3(.3,.5,.2))) * vec3(.7,1.05,.95), wood1, .35); m = mix((woods * .8 + vec3(.0,.018,.03)) * (skyAmb * .8 + sunCol * .16), m, smoothstep(top * .25, top * 1.9 + .03, d.y) * .9 + .1); if (pane.y > .5) { vec2 u = gl_FragCoord.xy / pane.zw + vec2(dot(n.xz, right.xz), abs(dot(n.xz, vec2(-right.z, right.x))) * -1.1) * (.007 + .075 * calm); vec3 seen = pow(texture(mirror, clamp(u, .003, .997)).rgb, vec3(2.2)) * 1.05; m = mix(m, seen, smoothstep(.05, .02, abs(P.y - pane.x)) * .94); fr = max(fr, .34 + .3 * smoothstep(3., 40., r)); }
      vec3 deep = mix(vec3(.070,.30,.27), vec3(.008,.085,.135), smoothstep(.03, .42, depth)) * (sunCol * .34 * s + skyAmb * .75), c = mix(deep, m, clamp(fr * .95, 0., .92)), h = normalize(v + sun);
      float tw = texture(grain, p * .55 + t * .05).b * texture(grain, p * .49 - t * .06).b; c += sunCol * s * (pow(max(dot(normalize(vec3(n.x * 1.5, 1., n.z * 1.5)), h), 0.), 420.) * 1.6 + smoothstep(.40, .60, tw) * pow(max(dot(normalize(vec3(k.x * .6, 1., k.y * .6)), h), 0.), 90.) * 3.); return c; }`;
  const ROUGH = `vec3 wild(vec2 q, float near, out vec4 g2){ g2 = texture(grain, q * .047); vec4 g1 = texture(grain, q * .31); vec3 c = mix(r1, r2, smoothstep(.3, .7, g2.r)); c = mix(c, r3, smoothstep(.55, .85, texture(grain, q * .0091).r) * .55); return c * (.72 + .56 * mix(.5, g1.b * .5 + g1.a * .5, .35 + .65 * near)); }`;

  const shaders = (q) => { const HEAD = head(q), S = {};
    const SOLID_V = `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=2) in vec4 col; layout(location=3) in vec4 put; layout(location=4) in vec4 dye; uniform mat4 own; uniform float sway; out vec3 vN; out vec3 vC; out vec3 vP;
      void main(){ float a = put.w, c = cos(a), s = sin(a), k = dye.a; vec4 o = own * vec4(pos, 1.); vec3 n = mat3(own) * dir; vec3 p = o.xyz * k; p = vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s); n = vec3(n.x*c + n.z*s, n.y, n.z*c - n.x*s);
        p += put.xyz; float b = sway * pos.y * pos.y * .02; p.x += sin(time*1.3 + put.x*2. + put.z) * b; p.z += cos(time*1.1 + put.z*2.) * b; vN = n; vC = mix(col.rgb * dye.rgb, col.rgb, col.a); vP = p; gl_Position = cam * vec4(p, 1.); }`;
    // Solids: buildings, rocks, trunks, the flag and the ball
    S.solid = { v: SOLID_V, f: `${HEAD}${LIGHT}${AIR} in vec3 vN; in vec3 vC; in vec3 vP; out vec4 o;
      void main(){ vec3 n = normalize(vN), v = normalize(eye - vP), c = pow(vC, vec3(2.2)), L; float d = dot(n, sun);
        L = c * (sunCol * max(d, 0.) * shade(vP, .01) * cover(vP) + amb(n)) * (.94 + .12 * texture(grain, vec2(vP.x + vP.z, vP.y) * 5.).a);
        o = vec4(film(air(L, vP)), 1.); }` };
    // The smooth golfers of figure.js. The body twists and leans here; hands, feet and club move as one piece each, and arms and legs arrive already placed
    const FIGURE_V = `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=2) in vec3 uv; layout(location=3) in vec3 how; uniform vec3 base, front; uniform vec4 twist, tilt, move; uniform float size, sad; uniform mat4 bones[8]; out vec3 N; out vec3 P; out vec3 U;
      vec3 tip(vec3 w, float a, float py){ float c = cos(a), s = sin(a), h = w.y - py; return vec3(w.x * c + h * s, py + h * c - w.x * s, w.z); }
      vec3 bend(vec3 p, float y, float at){ vec3 q = p; if (at > .5) q = vec3(p.x / sqrt(tilt.z), .34 + (p.y - .34) * tilt.z, p.z / sqrt(tilt.z)); float a = mix(mix(twist.x, twist.y, smoothstep(.5, 1.05, y)), twist.z, smoothstep(1.08, 1.34, y)), c = cos(a), s = sin(a); q = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s); q = tip(q, (twist.w - tilt.x * .5) * smoothstep(1.1, 1.36, y), 1.12 * at); q = tip(q, tilt.x * smoothstep(.34, 1., y), .5 * at); float b = tilt.y * smoothstep(.34, 1.1, y), h = q.y - .5 * at; c = cos(b); s = sin(b); return vec3(q.x, .5 * at + h * c - q.z * s, q.z * c + h * s); }
      void main(){ vec3 p = pos, d = dir; int k = int(how.x + .5); if (k == 0) { float y = how.y > 0. ? how.y : pos.y; if (how.z > .5 && how.z < 1.5) p.z += (p.x + .4) * move.z; else if (how.z > 1.5) { p.x -= .05 * (1. - tilt.w); p.y = (how.z - 2.) - (how.z - 2. - p.y) * max(.12, tilt.w) - sad * (abs(p.z) - .11) * .75; } p = bend(p, y, 1.) + vec3(-move.w, move.x, move.y); d = bend(d, y, 0.); } else if (k < 9) { p = (bones[k - 1] * vec4(p, 1.)).xyz; d = mat3(bones[k - 1]) * d; }
        vec3 l = vec3(front.z, 0., -front.x); P = base + (front * p.x + l * p.z + vec3(0., p.y, 0.)) * size; N = front * d.x + l * d.z + vec3(0., d.y, 0.); U = uv; gl_Position = cam * vec4(P, 1.); }`;
    S.figure = { v: FIGURE_V, f: `${HEAD}${LIGHT}${AIR} in vec3 N; in vec3 P; in vec3 U; out vec4 o; uniform sampler2D skin;
      void main(){ vec3 n = normalize(N), v = normalize(eye - P), c = pow(texture(skin, U.xy).rgb, vec3(2.2)); float s = shade(P, .006) * cover(P), d = dot(n, sun), hemi = n.y * .5 + .5; vec3 L = c * (sunCol * smoothstep(-.12, .9, d) * mix(.10, 1., s) * .50 + mix(lowAmb * 1.1, skyAmb * .78, hemi)); L += sunCol * pow(max(dot(n, normalize(v + sun)), 0.), mix(18., 160., U.z)) * mix(.06, 1.1, U.z) * s * .6; float rim = pow(1. - max(dot(n, v), 0.), 3.); L += (skyAmb * .55 + sunCol * .30 * max(dot(-v, sun) + .35, 0.)) * rim * (.25 + .75 * hemi) * (.2 + c * .6); o = vec4(film(air(L, P)), 1.); }` };
    S.figureDark = { v: FIGURE_V, f: `${HEAD} void main(){}` };
    S.solidDark = { v: SOLID_V, f: `${HEAD} void main(){}` };

    const TURF = `uniform sampler2D turf, more; uniform vec3 area; uniform vec3 r1, r2, r3; vec2 onTurf(vec2 p){ return vec2(p.x / area.x, (p.y + area.z) / area.y); }`;
    S.land = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; out vec3 vN; out vec3 vP; void main(){ vN = dir; vP = pos; gl_Position = cam * vec4(pos, 1.); }`,
      f: `${HEAD}${LIGHT}${AIR}${SKYAT}${POOL} in vec3 vN; in vec3 vP; out vec4 o; ${TURF} uniform sampler2D bed; uniform vec3 fair, green; uniform vec2 mow; uniform float snow; uniform float shore; ${ROUGH}
      float band(float x){ float k = clamp(fwidth(x) * 1.2, .05, 1.5); return smoothstep(-k, k, sin(x)); } float cut(float v, float w){ return smoothstep(.5 - w, .5 + w, v); }
      void main(){ vec2 p = vP.xz, q = p * 10., uv = onTurf(p), in2 = step(0., uv) * step(uv, vec2(1.)); float inside = in2.x * in2.y; vec2 px = vec2(.055) / area.xy, hollow = texture(bed, uv).rg * inside * 1.5; vec4 a = texture(turf, uv) * inside, b = texture(more, uv) * inside; vec3 N = normalize(vN), v = normalize(eye - vP);
        float far = length(eye - vP) * 10., near = exp(-far * .05), w = clamp(fwidth(a.r) * .7, .015, .5), we = clamp(fwidth(a.g) * .7, .015, .5); vec4 g2, g1 = texture(grain, q * .31), g4 = texture(grain, q * 1.7); float edge = (g1.g - .5) * .16 * near, gloss = .12, fine = mix(.5, g4.a, near);
        vec3 c = wild(q, near, g2) * mix(1.06, 1.42, smoothstep(8., 30., far)), first = mix(r2, fair, .55) * .86; c *= mix(1., .84, (1. - b.a) * inside);
        // fairway, mown up and down the hole
        c = mix(c, first * (.85 + .3 * g1.a), cut(a.r + .22 + edge, w) * .85); float s1 = band(dot(p, vec2(-mow.y, mow.x)) * 9.5), s2 = band(dot(p, mow) * 9.5), f1 = cut(a.r + edge, w); c = mix(c, fair * (1. + (s1 * 2. - 1.) * .12) * (.90 + .2 * fine) * (.94 + .12 * g2.r), f1); gloss = mix(gloss, .3, f1);
        float tw = cut(b.r + edge * .4, w); c = mix(c, first, cut(b.r + .2, w)); c = mix(c, fair * 1.10 * (.90 + .17 * s1) * (.9 + .2 * fine), tw);
        // green, with a collar and a fine diamond cut
        float gr = cut(a.g + edge * .3, we); c = mix(c, fair * .88 * (.9 + .2 * fine), cut(a.g + .2, we)); vec2 dg = mat2(.766, .643, -.643, .766) * q * 2.1; c = mix(c, green * (.91 + .09 * band(dg.x) + .08 * band(dg.y)) * (.90 + .2 * mix(.5, g4.a * .5 + texture(grain, q * 5.3).b * .5, near)), gr); gloss = mix(gloss, .42, gr);
        vec3 brick = mix(vec3(.60,.43,.25), vec3(.50,.35,.20), step(.5, fract(p.x * 7. + floor(p.y * 9.) * .5))) * (.85 + .3 * g1.b); c = mix(c, brick, cut(b.g, w));
        // sand: raked round the edge, and falling away under a lip of turf that throws a shadow on it
        float sa = cut(a.b + edge * .9, w), hid = 1., warmth = 0.; if (a.b > .04) { vec2 fall = vec2(texture(turf, uv + vec2(px.x, 0.)).b - texture(turf, uv - vec2(px.x, 0.)).b, texture(turf, uv + vec2(0., px.y)).b - texture(turf, uv - vec2(0., px.y)).b), toSun = normalize(sun.xz) * px; c = mix(c, first * (.78 + .25 * g1.a), cut(a.b + .24, w));
          float l = hollow.g * 205. + (g1.r - .5) * 5., thick = fwidth(l), rake = sin(l) * smoothstep(1.6, .5, thick) * smoothstep(.05, .13, hollow.g); vec2 along = normalize(vec2(dFdx(hollow.g), dFdy(hollow.g)) + 1e-6); vec3 grit = vec3(.80,.655,.42) * (.86 + .16 * g1.b + .10 * (g4.b - .5) * near + .13 * (g2.r - .5) + .05 * rake); grit *= mix(vec3(.80,.76,.70), vec3(1.), smoothstep(.0, .16, hollow.g)); grit = mix(grit, vec3(.80,.86,.94), snow * .55 * smoothstep(.35, .6, g2.g)); c = mix(c, grit, sa);
          N = normalize(N + vec3(fall.x, 0., fall.y) * (.55 - .25 * sa) + vec3(rake * .16 * along.x, 0., rake * .16 * along.y) * sa); hid = mix(1., smoothstep(.18, .62, min(texture(turf, uv + toSun * .9).b, texture(turf, uv + toSun * 1.9).b)) * .85 + .15, sa); warmth = sa; gloss = mix(gloss, .05, sa); }
        if (shore > .5) { float e = max(max(-p.x, p.x - area.x), max(-area.z - p.y, p.y - (area.y - area.z))) + (g2.g - .5) * .5; c = mix(c, vec3(.80,.68,.45) * (.9 + .2 * g1.b), smoothstep(-.15, .1, e)); c = mix(c, c * vec3(.50,.48,.44), smoothstep(1.05, 1.5, e)); }
        float wet = cut(a.a, clamp(fwidth(a.a) * .7, .015, .5)); if (a.a > .04) { vec2 fall = vec2(texture(turf, uv + vec2(px.x, 0.)).a - texture(turf, uv - vec2(px.x, 0.)).a, texture(turf, uv + vec2(0., px.y)).a - texture(turf, uv - vec2(0., px.y)).a); float bank = a.a + (g2.g - .5) * .16 + edge * .16; c = mix(c, mix(vec3(.62,.49,.29), vec3(.78,.64,.41), smoothstep(.40, .7, g1.b)) * (.84 + .3 * g1.g), cut(bank + .12, w) * (1. - snow * .4)); warmth = max(warmth, cut(bank + .12, w) * (1. - snow)); c *= mix(vec3(1.), vec3(.66,.60,.52), smoothstep(.38, .5, bank)); N = normalize(N + vec3(fall.x, 0., fall.y) * .6); }
        if (shore < -.5) {
          float cliff = (1. - smoothstep(.72, .96, N.y)) * smoothstep(.05, .42, a.a);
          c = mix(c, vec3(.27,.16,.08) * (.7 + g1.b * .5), cliff);
          wet *= 1. - smoothstep(-.74, -.66, vP.y);
        }
        float s = shade(vP, .005) * cover(vP) * hid; vec3 L = c * (sunCol * max(dot(N, sun), 0.) * s + amb(N) * mix(vec3(1.), vec3(1.30,1.02,.74), warmth) * (.82 + .18 * hid) * (1. - .30 * b.b)); L += (c * .9 + .02) * sunCol * s * pow(1. - max(dot(v, N), 0.), 4.) * gloss * (.35 + .9 * pow(max(dot(-v, sun), 0.), 3.));
        if (wet > 0.) {
          float in_ = hollow.r + (a.a - .5) * .16;
          vec3 m = pool(vP, v, clamp(in_ / 1.5, 0., 1.), s, shore < -.5 ? .055 : .17);
          vec3 foam = vec3(.85,.93,.92) * (sunCol * .35 * s + skyAmb * .7);
          if (shore < -.5) {
            float surf = a.a + (texture(grain, q * .12 + time * .01).g - .5) * .2;
            m = mix(m, foam, (1. - smoothstep(.54, .94, surf)) * (.35 + .25 * sin(surf * 40. - time * 1.6)));
          } else {
            float look_ = max(dot(v, vec3(0., 1., 0.)), .15), net = texture(grain, q * .33 + time * .03).g * texture(grain, q * .29 - time * .026).g, clear = exp(-in_ * 9. / (.35 + look_)) * (.35 + .65 * look_);
            vec3 floor_ = vec3(.30,.26,.15) * (.7 + .5 * g1.g) * (sunCol * s * (.45 + 1.5 * smoothstep(.26, .42, net)) * .6 + skyAmb * .6) * vec3(.75,1.,.92);
            m = mix(m, floor_, clear);
            float line = in_ + (texture(grain, q * .12 + time * .012).g - .5) * .05;
            m = mix(m, foam, smoothstep(.035, .012, abs(line - .03 - .012 * sin(time * 1.1 + g2.r * 20.))) * .42);
          }
          L = mix(L, m, wet);
        }
        o = vec4(film(air(L, vP)), 1.); }` };

    // Blades of grass in the rough, close to the camera. A few of them are flowers
    S.blades = { v: `${HEAD} layout(location=0) in vec3 part; layout(location=1) in vec4 seed; uniform sampler2D grain, hill; ${TURF} uniform vec4 lay; uniform vec3 ball; uniform vec2 centre; uniform float patch_, wind, snow, petals; out vec3 P; out vec3 C; out float T; ${ROUGH}
      float up(vec2 p){ vec2 q = clamp((p - lay.xy) * lay.z, vec2(0.), vec2(textureSize(hill, 0)) - 1.01); ivec2 i = ivec2(q); vec2 f = fract(q); float a = texelFetch(hill, i, 0).r, b = texelFetch(hill, i + ivec2(1, 0), 0).r, c = texelFetch(hill, i + ivec2(0, 1), 0).r, d = texelFetch(hill, i + ivec2(1, 1), 0).r; return f.x + f.y < 1. ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }
      void main(){ vec2 p = seed.xy * patch_; p += floor((centre - p) / patch_ + .5) * patch_; vec2 uv = onTurf(p), in2 = step(0., uv) * step(uv, vec2(1.)), t; vec4 a = textureLod(turf, uv, 0.), b = textureLod(more, uv, 0.); float busy = max(max(max(a.r, a.g), max(a.b, a.a)), max(b.r, b.g)), tall = (1. - smoothstep(.10, .34, busy)) * in2.x * in2.y; tall *= 1. - smoothstep(patch_ * .16, patch_ * .49, length(p - centre)); float out_ = smoothstep(patch_ * .2, patch_ * .45, length(p - centre));
        vec2 off = p - ball.xy; tall *= smoothstep(ball.z * .5, ball.z * 1.4, length(off)); float d = length(p - eye.xz); tall *= smoothstep(.10, .30, d); vec4 g = textureLod(grain, p * .47, 0.); float damp = smoothstep(.03, .22, a.a) * (1. - step(.30, max(max(a.r, a.g), max(a.b, max(b.r, b.g))))); tall = max(tall, damp * (1. - smoothstep(.36, .46, a.a)) * in2.x * in2.y * (1. - smoothstep(patch_ * .16, patch_ * .49, length(p - centre))) * smoothstep(ball.z * .5, ball.z * 1.4, length(p - ball.xy)) * smoothstep(.10, .30, length(p - eye.xz))); float drift = smoothstep(.56, .68, textureLod(grain, p * .23 + .37, 0.).r), bloom = petals * step(mix(.9985, .955, drift), seed.z) * step(abs(part.z), .5) * (1. - step(.3, damp)) * (1. - smoothstep(.5, 1., eye.y - .3)); float h = (.012 + .018 * fract(seed.z * 7.)) * (1. + 1.7 * damp) * (.55 + .9 * smoothstep(.3, .75, g.r)) * tall * mix(1., .55, snow); h *= 1. + bloom * .35;
        float an = seed.w * 6.283; vec2 s = vec2(cos(an), sin(an)); float w = (.0018 + d * .0013) * step(.001, tall); w *= 1. + bloom * (part.y < .3 ? -.4 : part.y < .8 ? 1.9 : 0.); vec3 q = vec3(p.x, up(p), p.y); q.xz += s * part.x * w + vec2(s.y, -s.x) * part.z * .007; q.y += part.y * h - .001;
        float gust = textureLod(grain, p * .12 - vec2(time * .035, time * .02), 0.).r - .42; q.xz += vec2(.75, -.5) * part.y * part.y * (gust * .55 * wind + sin(time * 3. + seed.z * 90.) * .02) * (h * 3.2); q.xz += s.yx * part.y * part.y * h * .28;
        vec3 c = mix(r1, r2, smoothstep(.3, .7, g.r)); c = mix(c, r3, smoothstep(.55, .85, textureLod(grain, p * .091, 0.).r) * .55); C = c * (.85 + fract(seed.z * 7.) * .4) * mix(1., .86, out_); float k = fract(seed.w * 5.); if (bloom > .5 && part.y > .5) C = k < .4 ? vec3(.80) : k < .7 ? vec3(.80,.52,.05) : k < .85 ? vec3(.75,.18,.38) : vec3(.36,.22,.75);
        P = q; T = mix(part.y, .62, bloom * step(.5, part.y)); gl_Position = tall > .01 ? cam * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
      f: `${HEAD}${LIGHT}${AIR} in vec3 P; in vec3 C; in float T; out vec4 o; void main(){ float s = shade(P, .012) * cover(P), back = pow(max(dot(normalize(P - eye), sun), 0.), 2.); vec3 L = C * mix(.55, 1.45, T) * (sunCol * s * (.62 + .25 * T + back * T * 1.1) + skyAmb * mix(.5, 1., T)); o = vec4(film(air(L, P)), 1.); }` };

    // Leaves: small pictures of a bunch of leaves, always turned to face you, lit as if the crown were round
    const LEAF_V = `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=2) in vec4 at; layout(location=5) in vec2 extra; layout(location=3) in vec4 put; layout(location=4) in vec4 dye; uniform vec3 right, top; uniform float wind; out vec2 U; out vec3 N; out vec3 P; out vec3 C; out float A;
      void main(){ float c = cos(put.w), s = sin(put.w), k = dye.w; vec3 q = vec3(pos.x*c + pos.z*s, pos.y, pos.z*c - pos.x*s) * k; N = vec3(dir.x*c + dir.z*s, dir.y, dir.z*c - dir.x*s); vec3 p = q + put.xyz; float gust = .6 + .4 * sin(time * .7 + put.x * .5 + put.z * .4); p.x += (sin(time * 1.1 + put.x * 3.) * .5 + .6) * q.y * .012 * wind * gust; p += vec3(sin(time * 2.3 + pos.x * 30. + put.z), sin(time * 2.9 + pos.z * 30.) * .6, cos(time * 2.1 + pos.y * 20.)) * .0035 * wind * gust;
        float tw = sin(time * 1.7 + extra.y * 20. + put.x) * .10 * wind; vec2 a = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * at.xy; p += (right * a.x + top * a.y) * k; U = at.zw; P = p; C = dye.rgb * (.9 + .2 * extra.y); A = extra.x; gl_Position = cam * vec4(p, 1.); }`;
    S.leaf = { v: LEAF_V, f: `${HEAD}${LIGHT}${AIR} in vec2 U; in vec3 N; in vec3 P; in vec3 C; in float A; out vec4 o; uniform sampler2D leafPic; uniform float snow;
      void main(){ vec4 t = texture(leafPic, U); float a = (t.a - .45) / max(fwidth(t.a), .08) + .5; if (a < .2) discard; vec3 n = normalize(N + (t.rgb - .5) * .5), v = normalize(P - eye); float s = shade(P, .055) * cover(P), w = smoothstep(-.35, .95, dot(n, sun)); vec3 c = mix(C, vec3(.80,.86,.94), snow * smoothstep(-.1, .7, N.y) * .85) * (.72 + .5 * t.r);
        vec3 L = c * (sunCol * w * mix(.25, 1., s) * (.42 + .5 * A) + amb(n) * A * 1.15); L += c * vec3(1., 1.05, .45) * sunCol * pow(max(dot(v, sun), 0.), 3.) * .55 * s * A * (1. - snow * .7); L += sunCol * s * .05 * pow(1. - max(dot(-v, n), 0.), 3.) * w; o = vec4(film(air(L, P)), clamp(a, 0., 1.)); }` };
    S.leafDark = { v: LEAF_V, f: `${HEAD} in vec2 U; in vec3 N; in vec3 P; in vec3 C; in float A; uniform sampler2D leafPic; void main(){ if (texture(leafPic, U).a < .5) discard; }` };

    // Beyond the course: the sea, then hills with woods on them, then mountains
    S.sea = { v: `${HEAD} layout(location=0) in vec2 at; uniform vec3 middle; out vec3 P; void main(){ P = vec3(middle.x + at.x * 420., middle.z, middle.y + at.y * 420.); gl_Position = cam * vec4(P, 1.); }`,
      f: `${HEAD}${LIGHT}${AIR}${SKYAT}${POOL} in vec3 P; out vec4 o; uniform vec3 area; uniform vec4 inside; void main(){ vec2 p = P.xz; if (p.x > inside.x && p.y > inside.y && p.x < inside.z && p.y < inside.w) discard; float e = max(max(-p.x, p.x - area.x), max(-area.z - p.y, p.y - (area.y - area.z))) - 1.5; vec3 v = normalize(eye - P); float s = cover(P), line = e + (texture(grain, p * 1.2 + time * .01).g - .5) * .5; vec3 c = pool(P, v, clamp(e * .16, 0., 1.), s, .055); float lap = (1. - smoothstep(.05, .5, line)) * (.55 + .45 * sin(line * 12. - time * 1.6)); c = mix(c, vec3(.85,.93,.92) * (sunCol * .35 * s + skyAmb * .7), clamp(lap * .7, 0., .8)); o = vec4(film(air(c, P)), 1.); }` };
    S.far = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; out vec3 P; out vec3 N; void main(){ P = pos; N = dir; gl_Position = cam * vec4(pos, 1.); }`,
      f: `${HEAD}${LIGHT}${AIR} in vec3 P; in vec3 N; out vec4 o; uniform vec3 wood1, wood3, r1, r2, r3; uniform float snow, bare, sandy, beach; ${ROUGH}
      void main(){ vec3 n = normalize(N); vec2 q = P.xz * 10.; vec4 g2; vec3 meadow = wild(q, 0., g2); vec4 g3 = texture(grain, q * .0091); float y = P.y * 10., tall = y + (g3.r - .5) * 60.; vec3 wood = mix(mix(wood3, wood1, g2.g * .6 + g3.g * .4) * .62, meadow, max(smoothstep(.52, .66, g3.g) * .6, bare * (.75 + .5 * g2.g) * (1. - smoothstep(20., 45., y)))); vec3 rock = mix(vec3(.10,.13,.20), vec3(.25,.25,.30), g3.g) * (.70 + .6 * texture(grain, vec2(q.x + y * .6, y * .5) * .0023).r);
        vec3 k = mix(wood, rock, smoothstep(62., 118., tall + (1. - n.y) * 60.)); k = mix(k, vec3(.84,.90,1.), smoothstep(128., 168., tall + (n.y - .70) * 150. + snow * 70.)); k = mix(vec3(.66,.56,.37) * (.88 + .24 * g2.r), k, smoothstep(-.3, .9 + sandy * 9., y - beach + (g2.g - .5) * (1.5 + sandy * 9.))); k = mix(k * vec3(.62,.60,.56), k, smoothstep(-.9, -.2, y - beach)); float s = cover(P); o = vec4(film(air(k * (sunCol * max(dot(n, sun), 0.) * s + amb(n)), P)), 1.); }` };
    // Small things on the wind, each a dot on the screen: petals, seed fluff, leaves or snow. drift: how far the wind has carried them
    S.motes = { v: `${HEAD} layout(location=0) in vec4 seed; uniform vec3 drift, box; uniform float scale, grow, kind; out float A; out float K; out float V;
      void main(){ vec3 p = seed.xyz * box + drift * (.7 + .6 * seed.w); float t = time * (.5 + seed.w * .6) + seed.w * 40.; p += vec3(sin(t), sin(t * 1.7) * .5, cos(t * .8)) * (kind > 2.5 ? .015 : .035); vec3 low = eye - vec3(box.x * .5, .26, box.z * .5); p = mod(p - low, box) + low; gl_Position = cam * vec4(p, 1.); float r = length(p - eye); K = seed.w; V = time; gl_PointSize = min(scale * grow * (.65 + .7 * fract(seed.w * 13.)) / max(gl_Position.w, .01), scale * .016); A = smoothstep(.12, .32, r) * smoothstep(box.x * .5, box.x * .3, r); }`,
      f: `${HEAD}${AIR} in float A; in float K; in float V; out vec4 o; uniform float kind; uniform vec3 hue1, hue2;
      void main(){ vec2 c = gl_PointCoord * 2. - 1.; float a = K * 40. + V * (kind > 2.5 ? .3 : 1.3) * (K > .5 ? 1. : -1.), s = sin(a), e = cos(a), m = 1., lit = 1.; c = mat2(e, s, -s, e) * c;
        if (kind > 2.5) m = smoothstep(.95, .25, length(c)); else if (kind > .5 && kind < 1.5) { float r = length(c); m = max(smoothstep(.42, .2, r), smoothstep(.95, .3, r) * (.25 + .35 * step(.55, abs(sin(atan(c.y, c.x) * 4.))))); } else { float turn = cos(V * (1.1 + K) + K * 30.); c.y /= max(.28, abs(turn)); float wide = kind < .5 ? .62 * sqrt(max(0., 1. - c.x * c.x)) * (.7 + .3 * c.x) : .5 * (1. - c.x * c.x); m = smoothstep(wide + .1, wide - .1, abs(c.y)) * step(abs(c.x), 1.); lit = .78 + .32 * turn * turn - (kind > 1.5 ? .25 * smoothstep(.09, .02, abs(c.y)) : 0.); }
        m *= A; if (m < .02) discard; vec3 k = mix(hue1, hue2, fract(K * 7.)) * lit; o = vec4(film(k * (sunCol * .5 + skyAmb * .55)) * m, m); }` };
    S.woods = { v: `${HEAD} layout(location=0) in vec2 at; layout(location=3) in vec4 put; layout(location=4) in float pick; out vec2 U; out vec3 P; out float K; void main(){ vec3 d = put.xyz - eye; vec2 r = normalize(vec2(-d.z, d.x)); vec3 p = put.xyz + vec3(r.x, 0., r.y) * at.x * put.w * .5 + vec3(0., (at.y * 1.02 - .06) * put.w, 0.); U = vec2(at.x, at.y * 2. - 1.); P = p; K = pick; gl_Position = cam * vec4(p, 1.); }`,
      f: `${HEAD}${LIGHT}${AIR} in vec2 U; in vec3 P; in float K; out vec4 o; uniform vec3 wood1, wood2, wood3; uniform float snow, petals; void main(){ float pine = step(.45, K) * step(K, 1.), wob = (texture(grain, U * .32 + K * 7.).g - .5) * .55, r = mix(length(U * vec2(1.15, 1.)) - .88, abs(U.x) * 1.55 - (.86 - U.y) * .5, pine) + wob; if (r > 0.) discard; vec3 n = normalize(vec3(U.x, U.y * .7 + .45, .6)), f = normalize(vec3(eye.x - P.x, 0., eye.z - P.z)); n = normalize(vec3(-f.z, 0., f.x) * -n.x + vec3(0., n.y, 0.) + f * n.z);
        vec3 c = mix(mix(wood1, wood2, fract(K * 13.)), wood3 * (.8 + .4 * fract(K * 17.)), pine) * .9; c = mix(c, mix(vec3(.86,.36,.50), vec3(.95,.66,.74), fract(K * 9.)), step(1., K) * petals); c = mix(c, vec3(.78,.84,.92), snow * smoothstep(-.2, .9, U.y) * .6); float ao = smoothstep(-1.2, .7, U.y); vec3 L = c * (sunCol * smoothstep(-.3, 1., dot(n, sun) + wob) * cover(P) * ao + amb(n) * ao); o = vec4(film(air(L, P)), 1.); }` };

    // The sky, worked out once by walking through the clouds, into a picture of the whole of it
    S.sky = { v: `${HEAD} layout(location=0) in vec2 at; out vec2 U; void main(){ U = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`,
      f: `${HEAD}${AIR} in vec2 U; out vec4 o; uniform vec3 zenith, horizon, glow, cloudLit, cloudDark; uniform float amount;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
      float body(vec3 p){ float h = (p.y - 1.) / .62; if (h < 0. || h > 1.) return 0.; float big = n3(vec3(p.x * 1.15 + 4., 0., p.z * 1.15 + 1.)) * .65 + n3(vec3(p.x * 2.6, 3., p.z * 2.6)) * .35; vec3 q = p * 5.2; float s = n3(q) * .5 + n3(q * 2.13 + 5.) * .25 + n3(q * 4.54 + 15.) * .125 + n3(q * 9.66 + 37.) * .0625, shape = big - mix(.62, .40, amount) - h * h * .34 - (1. - smoothstep(0., .12, h)) * .12; return clamp((shape + (s - .5) * .46) * 5., 0., 1.); }
      void main(){ float a = (U.x - .5) * 6.28318, el = U.y * U.y * 1.5708; vec3 d = vec3(sin(a) * cos(el), sin(el), -cos(a) * cos(el)); float mu = max(dot(d, sun), 0.); vec3 c = mix(horizon, zenith, pow(smoothstep(0., .75, d.y), .62)); c = mix(c, glow, pow(mu, 6.) * .32 * (1. - d.y * .6)); c += glow * (pow(mu, 48.) * .35 + pow(mu, 900.) * 6.);
        vec2 hi = d.xz / (d.y + .18); float ci = n3(vec3(hi * vec2(1.1, 3.4) + 3., 1.)) * .6 + n3(vec3(hi * vec2(2.7, 8.), 4.)) * .4; c = mix(c, cloudLit, smoothstep(.52, .95, ci) * .34 * smoothstep(.03, .3, d.y));
        if (d.y > .012) { float t0 = 1. / (d.y + .015), t1 = 1.62 / (d.y + .015); const int N = ${q.steps}; float dt = (t1 - t0) / float(N), T = 1., j = h3(vec3(U * 913., 1.)); vec3 L = vec3(0.); for (int i = 0; i < N; i++) { float t = t0 + (float(i) + j) * dt; vec3 p = d * t; p.y = t * (d.y + .015); vec3 w = vec3(p.x * .55, p.y, p.z * .55); float b = body(w); if (b > .01) { float e = body(w + sun * vec3(.10, .13, .10)) * 2.1, li = exp(-e * 1.15), h = (p.y - 1.) / .62; vec3 k = mix(cloudDark, cloudLit, clamp(li * .85 + h * .42, 0., 1.)) + glow * pow(mu, 5.) * li * .5; float z = 1. - exp(-b * dt * 7.5 / max(t * .12, .35) * 1.6); L += T * z * k; T *= 1. - z; if (T < .02) break; } } c = mix(c, c * T + L, smoothstep(.012, .11, d.y)); }
        o = vec4(film(c) + (h3(vec3(gl_FragCoord.xy, 2.)) - .5) / 255., 1.); }` };
    S.dome = { v: `${HEAD} layout(location=0) in vec2 at; uniform vec3 fwd, right, top; out vec3 D; void main(){ D = fwd + right * at.x + top * at.y; gl_Position = vec4(at, 1., 1.); }`,
      f: `${HEAD}${AIR}${SKYAT} in vec3 D; out vec4 o; void main(){ vec3 d = normalize(D), c = skyAt(d); c = mix(c, film(mix(fogCol, fogSun, pow(max(dot(d, sun), 0.), 5.))), (1. - smoothstep(0., .13, d.y)) * .75); o = vec4(c, 1.); }` };
    return S; };

  // ---- Crowns: a few hundred bunches of leaves set round clumps. [x, y, z, how big, how flat]. other: a second shape of the same tree
  const CROWNS = {
    pine: { size: 0.088, n: 560, clumps: [[0, 1.27, 0, 0.27, 0.6], [0.18, 1.06, 0.07, 0.26, 0.5], [-0.18, 0.99, -0.05, 0.27, 0.5], [0.03, 0.85, 0.19, 0.24, 0.5], [-0.03, 0.81, -0.2, 0.23, 0.5], [0.22, 0.75, -0.08, 0.17, 0.5], [0.07, 0.6, 0.1, 0.19, 0.5], [-0.1, 0.56, -0.07, 0.18, 0.5], [0.08, 0.05, 0.09, 0.13, 0.75], [-0.1, 0.04, -0.03, 0.12, 0.7]],
      other: [[0, 0.4, 0, 0.35, 0.42], [0, 0.6, 0, 0.31, 0.5], [0, 0.8, 0, 0.255, 0.55], [0, 0.98, 0, 0.2, 0.62], [0, 1.16, 0, 0.14, 0.8], [0, 1.32, 0, 0.075, 1.4]] },
    maple: { size: 0.115, n: 620, clumps: [[0, 0.98, 0, 0.32], [0.23, 0.76, 0.07, 0.25], [-0.23, 0.78, 0.04, 0.26], [0, 0.73, -0.23, 0.25], [0.03, 0.71, 0.23, 0.24], [0.13, 1.1, -0.1, 0.2], [-0.14, 1.06, 0.1, 0.21], [0.14, 0.54, 0.1, 0.18], [-0.14, 0.55, -0.1, 0.18]],
      other: [[0, 1.12, 0, 0.25, 1.1], [0.17, 0.9, -0.09, 0.26], [-0.17, 0.93, 0.07, 0.25], [0.05, 0.68, 0.18, 0.25], [-0.07, 0.66, -0.18, 0.25], [0.22, 0.6, 0.02, 0.19], [-0.22, 0.58, 0.05, 0.19]] },
    birch: { size: 0.092, n: 520, clumps: [[0.03, 1.16, 0, 0.2, 1.15], [0.12, 0.96, 0.05, 0.19, 1.1], [-0.1, 0.98, -0.04, 0.19, 1.1], [0.02, 0.78, 0.07, 0.16, 1.1], [0.03, 1.34, 0, 0.12, 1.2]],
      other: [[0.03, 0.72, 0, 0.19, 1.15], [0.03, 0.96, 0, 0.2, 1.1], [0.04, 1.17, 0.02, 0.17, 1.15], [0.03, 1.36, 0, 0.11, 1.35], [0.12, 0.84, -0.06, 0.13], [-0.08, 0.86, 0.06, 0.13]] },
    ginkgo: { size: 0.092, n: 580, clumps: [[0, 0.6, 0, 0.3, 0.7], [0, 0.84, 0, 0.26, 0.75], [0, 1.06, 0, 0.2, 0.85], [0, 1.25, 0, 0.13, 1.1], [0, 1.38, 0, 0.06, 1.6]],
      other: [[0, 0.56, 0, 0.29, 0.85], [0.07, 0.82, 0.04, 0.24, 0.9], [-0.07, 0.86, -0.05, 0.23, 0.9], [0.01, 1.08, 0, 0.2, 1], [0, 1.27, 0, 0.11, 1.3]] },
    heather: { size: 0.05, n: 420, clumps: Array.from({ length: 9 }, (_, i) => [-0.32 + (i % 3) * 0.32 + (i * 37 % 11) / 110 - 0.05, 0.03, -0.32 + Math.floor(i / 3) * 0.32 + (i * 53 % 13) / 130 - 0.05, 0.19, 0.5]) },
    bloom: { size: 0.034, n: 84, clumps: [[0, 0.025, 0, 0.125, 0.55]] },
    hedge: { size: 0.07, n: 300, clumps: [[-0.24, 0.13, 0, 0.23, 0.85], [0.24, 0.14, 0, 0.23, 0.85], [0, 0.17, 0.11, 0.22, 0.85], [0, 0.16, -0.11, 0.22, 0.85]] },
  };
  const BLOOMS = ['#ff5f97', '#fff4f2', '#ffc928', '#f2453c', '#ff8fb8'].map(lin);
  function crown({ clumps, size, n: count }, share, bigger, rnd) {
    const out = [], total = clumps.reduce((s, c) => s + c[3] ** 2, 0), low = Math.min(...clumps.map((c) => c[1] - c[3] * (c[4] || 1))), top = Math.max(...clumps.map((c) => c[1] + c[3] * (c[4] || 1))), mid = clumps.reduce((s, c) => s + c[1], 0) / clumps.length;
    for (const [cx, cy, cz, r, flat = 1] of clumps) { const n = Math.ceil((count * share * r * r) / total); for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996 + cx * 90, s = Math.sqrt(1 - y * y), d = [Math.cos(a) * s, y, Math.sin(a) * s], k = r * (0.8 + rnd() * 0.24), p = [cx + d[0] * k, cy + d[1] * k * flat, cz + d[2] * k];
      if (clumps.some((c) => (c[0] !== cx || c[1] !== cy) && Math.hypot(p[0] - c[0], (p[1] - c[1]) / (c[4] || 1), p[2] - c[2]) < c[3] * 0.62)) continue;
      const o = unit([p[0], (p[1] - mid) * 0.9 + 0.03, p[2]]), nn = unit(d.map((v, q) => v * 0.8 + o[q] * 0.2)), ao = 0.42 + 0.58 * smooth(low - 0.02, lerp(low, top, 0.75), p[1]) * (0.5 + 0.5 * smooth(-0.75, 0.55, d[1])), turn = rnd() * TAU, big = size * bigger * (0.75 + rnd() * 0.55);
      for (const q of [0, 1, 2, 0, 2, 3]) { const t = turn + q * 1.5708; out.push(...p, ...nn, Math.cos(t) * big, Math.sin(t) * big, [0, 1, 1, 0][q], [0, 0, 1, 1][q], ao, (i % 7) / 7); } } }
    return new Float32Array(out);
  }

  /** Four kinds of repeating noise in one picture: soft, medium, fine grain and streaks like grass. */
  function grain() {
    const rnd = dice(7), N = 256, d = new Uint8Array(N * N * 4), lay = (cells, n = cells) => { const g = new Float32Array(cells * n).map(() => rnd()); return (x, y) => { const u = (x / N) * cells, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = s * s * (3 - 2 * s), b = t * t * (3 - 2 * t), at = (p, q) => g[(q % n) * cells + (p % cells)]; return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b); }; }, a = lay(8), b = lay(16), c = lay(32), e = lay(64), f = lay(128), g = lay(128, 24);
    for (let y = 0, n = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = c(x, y), h = f(x, y); d[n++] = 255 * (a(x, y) * 0.55 + b(x, y) * 0.3 + k * 0.15); d[n++] = 255 * (k * 0.5 + e(x, y) * 0.5); d[n++] = 255 * (h * 0.55 + rnd() * 0.45); d[n++] = 255 * (g(x, y) * 0.75 + h * 0.25); } return { d, N };
  }

  /**
   * Could any of this box be in the picture? cam: the camera, box: [x0, y0, z0, x1, y1, z1]. It's only ever wrong by saying yes.
   */
  function sees(cam, [x0, y0, z0, x1, y1, z1]) {
    const most = (a, b, c, d) => a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d; if (most(cam[3], cam[7], cam[11], cam[15]) <= 0) return false;
    for (const i of [0, 1]) for (const s of [1, -1]) if (most(cam[3] + s * cam[i], cam[7] + s * cam[4 + i], cam[11] + s * cam[8 + i], cam[15] + s * cam[12 + i]) <= 0) return false; return true;
  }
  /** Which pieces of a list are in the picture, as [where it starts, how many], with neighbours taken together. pieces: [{ at, n, box }], in order. */
  function inView(cam, pieces) { const out = []; for (const q of pieces) { if (!q.n || !sees(cam, q.box)) continue; const last = out.at(-1); if (last && last[0] + last[1] === q.at) last[1] += q.n; else out.push([q.at, q.n]); } return out; }
  /** Puts the triangles of a net of w by h squares in order of patches, so that only the ones in view need drawing. corner: where a point of it is, in v, six numbers each. */
  function patches(v, w, h, du, dv, six) {
    const idx = new Uint32Array(w * h * 6), pieces = []; let p = 0;
    for (let a = 0; a < w; a += du) for (let b = 0; b < h; b += dv) { const at = p, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let j = b; j < Math.min(h, b + dv); j++) for (let i = a; i < Math.min(w, a + du); i++) { const s = six(i, j); idx.set(s, p); p += 6; for (const k of s) for (let m = 0; m < 3; m++) { const q = v[k * 6 + m]; if (q < box[m]) box[m] = q; if (q > box[m + 3]) box[m + 3] = q; } } pieces.push({ at, n: p - at, box }); }
    return { idx, pieces };
  }

  /** Gets a graphics card ready. Returns what stage.js needs to draw with this look. */
  function look(gl) {
    // Phones get fewer blades, smaller shadows and a smaller sky. If the picture still stutters, `slower` takes it down a step
    const small = Math.min(innerWidth, innerHeight) < 600, Q = small ? { taps: 4, steps: 40, blades: 20000, near: 1024, wide: 1536, sky: [1536, 768], leaves: 0.62, woods: 0.5, patch: 2.8 } : { taps: 8, steps: 56, blades: 80000, near: 2048, wide: 2048, sky: [2048, 1024], leaves: 1, woods: 1, patch: 4.4 };
    const PR = {}, compile = (t, src) => { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); return q; };
    for (const [k, { v, f }] of Object.entries({ ...shaders(Q), ...G.finishShaders?.(small) })) { const p = gl.createProgram(), a = compile(gl.VERTEX_SHADER, v), b = compile(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); PR[k] = { p, a, b }; }
    for (const [k, o] of Object.entries(PR)) { if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw Error(`${k}: ${gl.getProgramInfoLog(o.p) || ''}${gl.getShaderInfoLog(o.a) || ''}${gl.getShaderInfoLog(o.b) || ''}`); o.at = {}; o.u = []; let slot = 0; for (let i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(o.p, i), at = gl.getUniformLocation(o.p, a.name); o.at[a.name] = at; o.u.push([a.name.replace('[0]', ''), at, a.type, a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW ? slot++ : -1]); } }
    const SET = { [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v) };
    /** Turns to a program and hands it everything it asks for, from the last set that has it. */
    const use = (name, ...sets) => { const o = PR[name]; gl.useProgram(o.p); for (const [k, at, type, slot] of o.u) { let v; for (const s of sets) if (s[k] !== undefined) v = s[k]; if (v === undefined) continue; if (slot < 0) SET[type](at, v); else { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, slot); } } return o; };
    const buf = (data, how = gl.STATIC_DRAW, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(kind, b); gl.bufferData(kind, data, how); return b; }; // with nothing else in hand, or it would take the place of that thing's own corners
    const vao = (lists, idx) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); for (const [b, stride, at] of lists) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [slot, size, off, each] of at) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(slot, each ? 1 : 0); } } if (idx) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bindVertexArray(null); return a; };
    const tex = (w, h, inner, fmt, type, data, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); const f = o.near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrap === true ? gl.REPEAT : gl.CLAMP_TO_EDGE); if (o.compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } if (o.mips) gl.generateMipmap(gl.TEXTURE_2D); return t; };
    const into = (t, where) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, where, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; };
    const shadow = (n) => { const t = tex(n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { compare: true }), f = into(t, gl.DEPTH_ATTACHMENT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { n, t, f }; };
    const gr = grain(), grainT = tex(gr.N, gr.N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gr.d, { wrap: true, mips: true }); { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8); }
    const leafPic = (() => { const rnd = dice(3), c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(1 - i / 46) * 92, k = 105 + (i / 46) * 110 + rnd() * 34; q.fillStyle = `rgb(${k},${128 + Math.sin(a) * 90},${128 + Math.cos(a) * 90})`; q.save(); q.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); q.rotate(a + (rnd() - 0.5) * 1.6); q.beginPath(); q.moveTo(-26, 0); q.quadraticCurveTo(-4, -19, 27, 0); q.quadraticCurveTo(-4, 19, -26, 0); q.fill(); q.restore(); } return tex(256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, q.getImageData(0, 0, 256, 256).data, { mips: true }); })();
    const quad = vao([[buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), 2, [[0, 2, 0]]]]), full = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const wide = shadow(Q.wide), near = shadow(Q.near), rnd = dice(11), crowns = {};
    for (const [k, c] of Object.entries(CROWNS)) crowns[k] = [c, c.other && { ...c, clumps: c.other }].filter(Boolean).map((c) => [[1, 1], [0.3, 1.75], [0.085, 3.1]].map(([share, bigger]) => { const v = crown(c, share * (share === 1 ? Q.leaves : 1), bigger * (share === 1 && small ? 1.25 : 1), rnd), copies = gl.createBuffer(); return { copies, n: v.length / 12, vao: vao([[buf(v), 12, [[0, 3, 0], [1, 3, 3], [2, 4, 6], [5, 2, 10]]], [copies, 8, [[3, 4, 0, 1], [4, 4, 4, 1]]]]) }; }));
    const CELL = 10, bladeV = (() => { const o = []; for (const z of [-1, 0, 1]) { const q = (x, y) => o.push(x, y, z); q(-1, 0); q(1, 0); q(-0.75, 0.55); q(0.75, 0.55); q(0, 1); }
      // Kept in order of squares of the patch, CELL by CELL of them
      const seed = new Float32Array(Q.blades * 4).map(() => rnd()), cell = (i) => Math.floor(seed[i * 4] * CELL) * CELL + Math.floor(seed[i * 4 + 1] * CELL), lots = Array.from({ length: CELL * CELL }, () => []); for (let i = 0; i < Q.blades; i++) lots[cell(i)].push(i); const sorted = new Float32Array(seed.length), cells = []; let at = 0; for (const lot of lots) { cells.push([at, lot.length]); for (const i of lot) sorted.set(seed.subarray(i * 4, i * 4 + 4), at++ * 4); }
      const seeds = buf(sorted), three = new Uint8Array([0, 1, 2].flatMap((n) => [0, 1, 2, 2, 1, 3, 2, 3, 4].map((k) => k + n * 5))); return { cells, seeds, vao: vao([[buf(new Float32Array(o)), 3, [[0, 3, 0]]], [seeds, 4, [[1, 4, 0, 1]]]], buf(three, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)) }; })();

    // ---- The sky: a rough one at once, then a fine one in strips, a strip to a frame, so that nothing stops to wait for it
    const rough = { w: 512, h: 256 }, fine = { w: Q.sky[0], h: Q.sky[1] }; for (const q of [rough, fine]) { q.t = tex(q.w, q.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { wrap: 'across' }); q.f = into(q.t, gl.COLOR_ATTACHMENT0); } let skyKey = null, strip = 99; const STRIPS = 24;
    function paintSky(cover, hour) {
      const key = `${Math.round(cover * 20)}|${hour}`, paint = (q, a, b) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a, q.w, b - a); gl.disable(gl.DEPTH_TEST); use('sky', moodOf(cover, hour), { sun: sunOf(hour), time: 0, eye: [0, 0, 0] }); full(); gl.enable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
      if (key !== skyKey) { skyKey = key; strip = 0; paint(rough, 0, rough.h); } else if (strip < STRIPS) { paint(fine, Math.floor((strip / STRIPS) * fine.h), Math.floor(((strip + 1) / STRIPS) * fine.h)); strip++; } return strip < STRIPS ? rough.t : fine.t;
    }

    /** Looks at a round patch from the sun: cam for drawing it, and the same for finding a place in the picture afterwards. */
    function fromSun(sun, at, r, deep, n) {
      const f = sun.map((k) => -k), x = unit(cross(f, [0, 1, 0])), y = cross(x, f), step = (2 * r) / n, a = Math.round(dot(x, at) / step) * step, b = Math.round(dot(y, at) / step) * step, c = dot(f, at); // in whole steps, or the edges of shadows would crawl
      const m = (k, o) => new Float32Array([x[0] / r * k, y[0] / r * k, f[0] / deep * k, 0, x[1] / r * k, y[1] / r * k, f[1] / deep * k, 0, x[2] / r * k, y[2] / r * k, f[2] / deep * k, 0, -a / r * k + o, -b / r * k + o, -c / deep * k + o, 1]); return { cam: m(1, 0), tex: m(0.5, 0.5), right: x, top: y, r };
    }
    /** Runs fn with the picture going into a shadow map. */
    function shading(map, fn) { gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.viewport(0, 0, map.n, map.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); fn(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }

    // ---- Things to draw
    /** Leaves for a list of trees, with fewer and bigger bunches further off. flat: always so few. */
    function leaves(name, k, list, eye, sets, flat) {
      if (!crowns[k] || !list.length) return; const forms = crowns[k], by = forms.flatMap(() => [[], [], []]); for (const q of list) { const d = Math.hypot(q.x - eye[0], q.z - eye[2]); by[((q.form || 0) % forms.length) * 3 + (flat ?? (d < (small ? 3.2 : 5) ? 0 : d < (small ? 9 : 15) ? 1 : 2))].push(q); }
      if (flat === undefined) for (const l of by) l.sort((a, b) => Math.hypot(a.x - eye[0], a.z - eye[2]) - Math.hypot(b.x - eye[0], b.z - eye[2]));
      use(name, ...sets); by.forEach((l, i) => { if (!l.length) return; const m = forms[Math.floor(i / 3)][i % 3], v = new Float32Array(l.length * 8); l.forEach((q, j) => v.set([q.x, q.y, q.z, q.turn, ...q.leaf, q.size], j * 8)); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.copies); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, l.length); });
    }
    const rings = new Map(), ringOf = (site, box, sea) => { const key = `${site}|${box}`; if (!rings.has(key)) { const { v, idx, trees, marks } = G.beyond(site, box, Q.woods, sea); const W = 288, net = patches(v, W, idx.length / 6 / W, 12, 28, (i, j) => idx.subarray((j * W + i) * 6, (j * W + i) * 6 + 6));
      const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2, WAYS = 24, lots = Array.from({ length: WAYS }, () => []); for (let i = 0; i < trees.length; i += 5) lots[Math.min(WAYS - 1, Math.floor((Math.atan2(trees[i + 2] - cz, trees[i] - cx) / TAU + 0.5) * WAYS))].push(i); const sorted = new Float32Array(trees.length), groves = []; let at = 0;
      for (const lot of lots) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], from = at; for (const i of lot) { const r = trees[i + 3]; sorted.set(trees.subarray(i, i + 5), at++ * 5); for (let m = 0; m < 3; m++) { b[m] = Math.min(b[m], trees[i + m] - r); b[m + 3] = Math.max(b[m + 3], trees[i + m] + r * 1.1); } } groves.push({ at: from, n: lot.length, box: b }); }
      const where = buf(sorted); rings.set(key, { land: vao([[buf(v), 6, [[0, 3, 0], [1, 3, 3]]]], buf(net.idx, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)), pieces: net.pieces, groves, where, trees: vao([[buf(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])), 2, [[0, 2, 0]]], [where, 5, [[3, 4, 0, 1], [4, 1, 4, 1]]]]), marks }); } return rings.get(key); };
    /** The sea and the far shore, or just the hills where there is no sea. Returns the landmarks out there, for stage.js to draw. dry: without the sea. */
    function distance(site, box, middle, sets, dry) { const place = G.PLACES[site] || G.PLACES.harbour, q = ringOf(site, box, middle[2]), cam = sets.findLast((o) => o.cam).cam; use('woods', ...sets); gl.bindVertexArray(q.trees); gl.bindBuffer(gl.ARRAY_BUFFER, q.where); for (const [at, n] of inView(cam, q.groves)) { gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 20, at * 20); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 20, at * 20 + 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } use('far', ...sets, { bare: place.bare || 0, sandy: place.sandy || 0, beach: middle[2] * 10 + (place.gap ? 1.1 : 0.1) }); gl.bindVertexArray(q.land); for (const [at, n] of inView(cam, q.pieces)) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); if (!dry && (place.gap || place.open)) { use('sea', ...sets, { middle, inside: place.gap ? [0, 0, 0, 0] : box }); full(); } return q.marks; }
    let share = 1; const blades = (sets, eye, f) => { const a = unit([f[0], 0, f[2]]), p = Q.patch, centre = [eye[0] + a[0] * p * 0.4, eye[2] + a[2] * p * 0.4], cam = sets[0].cam, low = eye[1] - 4, high = eye[1] + 2, step = p / CELL, runs = [];
      // The patch moves with the eye, a square at a time from one side to the other, so each square can be in one of two places across and two along
      const spots = (i, c) => { const q = i * step, k = (v) => Math.floor((c - v) / p + 0.5) * p, one = k(q), two = k(q + step * 0.99999); return one === two ? [q + one] : [q + one, q + two]; };
      for (let i = 0; i < CELL; i++) for (let j = 0; j < CELL; j++) { const [at, n] = bladeV.cells[i * CELL + j]; if (!n || !spots(i, centre[0]).some((x) => spots(j, centre[1]).some((z) => Math.hypot(Math.max(x - centre[0], 0, centre[0] - x - step), Math.max(z - centre[1], 0, centre[1] - z - step)) < p * 0.49 && sees(cam, [x - 0.03, low, z - 0.03, x + step + 0.03, high, z + step + 0.03])))) continue; const last = runs.at(-1); if (share === 1 && last && last[0] + last[1] === at) last[1] += n; else runs.push([at, Math.ceil(n * share)]); }
      use('blades', ...sets, { patch_: p, centre }); gl.bindVertexArray(bladeV.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bladeV.seeds); for (const [at, n] of runs) { gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, at * 16); gl.drawElementsInstanced(gl.TRIANGLES, 27, gl.UNSIGNED_BYTE, 0, n); } };
    // Golfers. Each kind has a net of points and each golfer a picture to wrap round it, made when first seen. Shoes, gloves and clubs are shared, and arms and legs are sent afresh
    const wires = (b) => [b, G.figure.FLOATS, [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9]]], solidOf = (m) => { const points = buf(m.v), order = buf(m.idx, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); return { ...m, v: 0, idx: 0, n: m.idx.length, points, order, vao: vao([wires(points)], order) }; }, shapes = new Map(), skins = new Map(), gear = {}, hoses = {}; let made = 0;
    /** Finds something, or makes it. Only the last few players are kept in full detail; the crowd arrives one piece at a time, so that nothing stutters. */
    function kept(map, id, far, make, drop) { const key = `${id}|${far}`; if (map.has(key)) return map.get(key); if (far && performance.now() - made < 9) return null; const near = [...map.keys()].filter((k) => k.endsWith('false')); if (!far && near.length > 3) { drop(map.get(near[0])); map.delete(near[0]); } const out = make(); map.set(key, out); made = performance.now(); return out; }
    /** pose: from figure.js. at: the feet, front: which way the body points, size: of one unit. far: the lighter one for the crowd. Returns whether there was anything to draw yet. */
    function figure(name, far, sets, pose, club, at, front, size) {
      const F = G.figure, limbs = F.HOSE[pose.limbs], g = (gear[far] ||= solidOf(F.gear(far))), shape = kept(shapes, F.kind(name), far, () => solidOf(F.body(name, far)), (q) => { gl.deleteBuffer(q.points); gl.deleteBuffer(q.order); gl.deleteVertexArray(q.vao); }); if (!shape) return;
      const skin = kept(skins, name, far, () => { const c = F.skin(name, far ? 256 : 1024); return tex(c.width, c.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c.getContext('2d').getImageData(0, 0, c.width, c.height).data, { mips: true }); }, (q) => gl.deleteTexture(q)); if (!skin) return;
      const h = (hoses[pose.limbs] ||= (() => { const points = gl.createBuffer(); return { points, vao: vao([wires(points)], buf(limbs.idx, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)) }; })());
      use(sets[0], ...sets.slice(1), pose, { base: at, front, size, skin }); gl.bindVertexArray(shape.vao); gl.drawElements(gl.TRIANGLES, shape.n, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.worn, gl.UNSIGNED_INT, 0); gl.drawElements(gl.TRIANGLES, g.heads[club + 1] - g.heads[club], gl.UNSIGNED_INT, g.heads[club] * 4);
      gl.bindVertexArray(h.vao); gl.bindBuffer(gl.ARRAY_BUFFER, h.points); gl.bufferData(gl.ARRAY_BUFFER, pose.hoses, gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, limbs.idx.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); return true;
    }
    // What's in the air in each season. how many, how big, how fast it falls
    const AIRBORNE = { spring: { kind: 0, many: 300, grow: 0.0078, fall: 0.03, hue1: lin('#ff9cc0'), hue2: lin('#ffdbe8') }, summer: { kind: 1, many: 190, grow: 0.0058, fall: -0.006, hue1: lin('#fffdf2'), hue2: lin('#fff3c9') }, autumn: { kind: 2, many: 190, grow: 0.0105, fall: 0.05, hue1: lin('#e8662a'), hue2: lin('#f2b530') }, winter: { kind: 3, many: 420, grow: 0.0042, fall: 0.07, hue1: lin('#ffffff'), hue2: lin('#eef5ff') } }, BOX = [2.4, 0.95, 2.4];
    let moteV = null; const carried = [0, 0, 0];
    /** Petals, leaves or snow on the wind round the eye. Returns how many. wind: in miles an hour, scale: the height of the picture over its field of view. */
    function motes(sets, { season, snow, wind, dt, scale }) {
      const q = AIRBORNE[season === 'winter' && !snow ? 'summer' : season] || AIRBORNE.summer; moteV ||= vao([[buf(new Float32Array(420 * 4).map(() => rnd())), 4, [[0, 4, 0]]]]);
      adrift(wind, q.fall).forEach((v, i) => { carried[i] = (carried[i] + v * Math.min(dt, 0.1)) % (BOX[i] * 1000); });
      use('motes', ...sets, { drift: carried, box: BOX, scale, grow: q.grow, kind: q.kind, hue1: q.hue1, hue2: q.hue2 }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(moteV); const n = Math.round(q.many * (small ? 0.75 : 1)); gl.drawArrays(gl.POINTS, 0, n); gl.depthMask(true); gl.disable(gl.BLEND); return n;
    }
    /** The sky, wherever nothing stands yet. */
    const dome = (sets, v) => { gl.depthMask(false); gl.depthFunc(gl.LEQUAL); use('dome', ...sets, v); full(); gl.depthFunc(gl.LESS); gl.depthMask(true); };
    /** Heights of the land as a picture, for the grass to stand on. */
    const hills = (z, w, h, old) => { if (old) gl.deleteTexture(old); return tex(w, h, gl.R32F, gl.RED, gl.FLOAT, z, { near: true }); };
    return { use, tex, full, leaves, distance, blades, motes, dome, figure, paintSky, fromSun, shading, hills, wide, near, grainT, leafPic, small, ways: [1.7 / Q.wide, 2.6 / Q.near], slower: (n) => { share = n; } };
  }
  Object.assign(G, { look, sees, inView, patches, BLOOMS, LEAFY: new Set(Object.keys(CROWNS)), coatOf, moodOf, sunOf, hourOf, adrift, lin });
})();
