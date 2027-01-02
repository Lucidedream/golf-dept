// What the graphics card runs: light, grass, leaves, water, clouds and the finish on the picture.
(() => {
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform mat4 cam; uniform vec3 eye, sun, sunCol, skyAmb, lowAmb, fogCol, fogSun; uniform float time, fogK, flip;`;
  const LIGHT = `
uniform sampler2DShadow sh0, sh1; uniform mat4 sv0, sv1; uniform sampler2D grain; uniform float cloudy;
float tap(sampler2DShadow s, vec3 q, float r, float a){ float t = 0.; for (int i = 0; i < 8; i++) { float k = float(i), g = k * 2.39996 + a; t += texture(s, vec3(q.xy + vec2(cos(g), sin(g)) * sqrt((k + .5) / 8.) * r, q.z)); } return t / 8.; }
float shade(vec3 p, float lift){ float a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.28; p += sun * lift;
  vec3 q = (sv0 * vec4(p, 1.)).xyz; vec3 e = abs(q - .5); float s = 1.; vec3 w = (sv1 * vec4(p, 1.)).xyz, f = abs(w - .5);
  if (max(e.x, e.y) < .495 && q.z < 1.) s = mix(tap(sh0, q - vec3(0., 0., .0007), .0013, a), 1., smoothstep(.4, .49, max(e.x, e.y)));
  if (max(f.x, f.y) < .495 && w.z < 1.) s = mix(tap(sh1, w - vec3(0., 0., .0006), .0030, a), s, smoothstep(.40, .49, max(f.x, f.y))); return s; }
float cover(vec3 p){ vec2 q = p.xz + sun.xz / max(sun.y, .2) * -p.y; return mix(1., smoothstep(.36, .56, texture(grain, q * .0011 + time * .0012).r), cloudy); }
vec3 air(vec3 c, vec3 p){ vec3 d = p - eye; float r = length(d); d /= r; float h = exp(-max(p.y, 0.) * .0045), f = 1. - exp(-pow(r * fogK, 1.25) * mix(.5, 1., h)); return mix(c, mix(fogCol, fogSun, pow(max(dot(d, sun), 0.), 5.)), min(f, .94)); }
vec3 amb(vec3 n){ return mix(lowAmb, skyAmb, n.y * .5 + .5); }`;

  const S = (globalThis.SHADERS = {});
  S.ground = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; out vec3 P; out vec3 N; void main(){ P = pos; N = dir; gl_Position = cam * vec4(pos, 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 P; in vec3 N; out vec4 o; uniform sampler2D mask; uniform vec3 area; uniform vec4 feet[3]; uniform vec3 cup;
float band(float x, float w){ float s = sin(x), k = clamp(fwidth(x) * 1.2, .05, 1.5); return smoothstep(-k, k, s); }
void main(){ if (P.y * flip < -.03 && flip > 0.) discard; vec2 p = P.xz; vec3 n = normalize(N), v = normalize(eye - P); float far = length(eye - P), near = exp(-far * .05);
  vec2 uv = (p - area.xy) / area.z; vec2 in2 = step(vec2(.002), uv) * step(uv, vec2(.998)); float in1 = in2.x * in2.y; vec4 m = mix(vec4(60., 60., 60., 9.), texture(mask, uv), in1);
  vec4 g1 = texture(grain, p * .31), g2 = texture(grain, p * .047), g3 = texture(grain, p * .0091), g4 = texture(grain, p * 1.7); float aa = clamp(fwidth(m.x) * .7, .03, 2.);
  float edge = (g1.g - .5) * .5 * near; vec2 t2 = abs(p) - vec2(3.2, 4.2); float tee = length(max(t2, 0.)) + min(max(t2.x, t2.y), 0.) - 1.6 + edge * .3;
  // rough
  vec3 c = mix(vec3(.060,.205,.030), vec3(.105,.300,.040), smoothstep(.3, .7, g2.r)); c = mix(c, vec3(.200,.345,.055), smoothstep(.55, .85, g3.r) * .55); c *= .72 + .56 * mix(.5, g1.b * .5 + g1.a * .5, .35 + .65 * near); float wet = 0., gloss = .12;
  // fairway, mown up and down
  float fa = m.x + edge, cutIn = 1. - smoothstep(-aa, aa, fa - 1.5), fw = 1. - smoothstep(-aa, aa, fa); vec3 firstCut = vec3(.080,.265,.040); c = mix(c, firstCut * (.85 + .3 * g1.a), cutIn * .8);
  float bend = p.x + sin(p.y * .03) * 3.; float b1 = band(bend * .9, .1); vec2 vh = normalize(v.xz + 1e-4); float nap = (b1 * 2. - 1.);
  vec3 fair = vec3(.108,.345,.056) * (1. + nap * (.13 + .07 * vh.y)) * (.90 + .2 * mix(.5, g4.a, near)) * (.94 + .12 * g2.r); c = mix(c, fair, fw); gloss = mix(gloss, .3, fw);
  float tw = 1. - smoothstep(-aa, aa, tee); float tb = band(p.x * 2.2, .1); c = mix(c, firstCut, 1. - smoothstep(-aa, aa, tee - .7)); c = mix(c, vec3(.122,.370,.060) * (.90 + .17 * tb) * (.9 + .2 * mix(.5, g4.a, near)), tw);
  // green, with a collar and a fine diamond cut
  float ga = m.y + edge * .3, col = 1. - smoothstep(-aa, aa, ga - 1.3), gr = 1. - smoothstep(-aa, aa, ga); c = mix(c, vec3(.096,.300,.050) * (.9 + .2 * mix(.5, g4.a, near)), col);
  vec2 dg = mat2(.766, .643, -.643, .766) * p * 2.1; float d1 = band(dg.x, .1), d2 = band(dg.y, .1); c = mix(c, vec3(.180,.455,.092) * (.90 + .10 * d1 + .09 * d2) * (.90 + .2 * mix(.5, g4.a * .5 + texture(grain, p * 5.3).b * .5, near)), gr); gloss = mix(gloss, .42, gr);
  // sand
  float sa = m.z + edge * .2, lip = (1. - smoothstep(-aa, aa, sa - .5)), sd = 1. - smoothstep(-aa, aa, sa); c = mix(c, vec3(.120,.330,.045) * .9, lip); float rake = sin(length(p - vec2(18., -131.)) * 11. + g2.r * 9.) * near;
  c = mix(c, vec3(.87,.74,.50) * (.93 + .10 * g1.b + .035 * rake) * (1. - .28 * smoothstep(-.9, -.05, sa)), sd); n = normalize(mix(n, normalize(n + vec3(rake * .12, 0., rake * .1)), sd)); gloss = mix(gloss, .05, sd);
  // shore: a strip of pale sand and damp earth
  float w = m.w; float sh = (1. - smoothstep(.25, 1.1 + g2.g * .8, w)) * in1; c = mix(c, vec3(.56,.47,.30) * (.8 + .4 * g1.g), sh); c = mix(c, vec3(.17,.17,.10), (1. - smoothstep(-.1, .35, w)) * in1); c = mix(c, vec3(.02,.13,.12), smoothstep(0., -2.2, P.y));
  // hills and mountains
  float d = length(p - vec2(0., -90.)); if (d > 120.) { float hi = smoothstep(125., 210., d); vec3 wood = mix(vec3(.035,.130,.035), vec3(.085,.225,.050), g2.g * .6 + g3.g * .4); float slope = n.y; float tall = P.y + (g3.r - .5) * 60.;
    vec3 rock = mix(vec3(.10,.13,.20), vec3(.25,.25,.30), g3.g) * (.70 + .6 * texture(grain, vec2(p.x + p.y * .6, P.y * .5) * .0023).r); vec3 k = mix(wood, rock, smoothstep(62., 118., tall + (1. - slope) * 60.)); float snow = smoothstep(128., 168., tall + (slope - .70) * 150.); k = mix(k, vec3(.84,.90,1.), snow); c = mix(c, k, hi); gloss *= 1. - hi; }
  float s = shade(P, .05) * cover(P), nl = max(dot(n, sun), 0.); float ao = 1.; for (int i = 0; i < 3; i++) { vec2 q = (p - feet[i].xy) / feet[i].z; ao *= 1. - feet[i].w * exp(-dot(q, q) * 2.2); }
  float cupd = length(p - cup.xy); ao *= smoothstep(-.02, .02, cupd - cup.z);
  vec3 L = c * (sunCol * nl * s + amb(n) * ao); float fr = pow(1. - max(dot(v, n), 0.), 4.); L += (c * .9 + .02) * sunCol * s * fr * gloss * (.35 + .9 * pow(max(dot(-v, sun), 0.), 3.)) * (1. - sh);
  o = vec4(air(L, P), 1.); }` };

  S.blades = { v: `${HEAD} layout(location=0) in vec3 part; layout(location=1) in vec4 seed; uniform sampler2D mask, hill, grain; uniform vec3 area; uniform float patch_, wind; uniform vec2 centre; out vec3 P; out vec3 C; out float T;
float up(vec2 p){ vec2 q = (p - area.xy) / area.z * 512. - .5; ivec2 i = ivec2(floor(q)); vec2 f = fract(q); return mix(mix(texelFetch(hill, i, 0).r, texelFetch(hill, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(hill, i + ivec2(0,1), 0).r, texelFetch(hill, i + ivec2(1,1), 0).r, f.x), f.y); }
void main(){ vec2 p = seed.xy * patch_; p += floor((centre - p) / patch_ + .5) * patch_; vec2 uv = (p - area.xy) / area.z; vec4 m = textureLod(mask, uv, 0.); vec2 t2 = abs(p) - vec2(3.2, 4.2); float tee = length(max(t2, 0.)) + min(max(t2.x, t2.y), 0.) - 1.6;
  float d = length(p - eye.xz), near = 1. - smoothstep(patch_ * .30, patch_ * .49, length(p - centre)); float tall = smoothstep(.1, 1.8, min(min(m.x - 1.3, m.y - 1.5), min(m.z - .55, tee - .75))) * smoothstep(.7, 2., m.w); tall *= near; vec4 g = textureLod(grain, p * .047, 0.);
  float h = (.10 + .17 * seed.z) * (.55 + .9 * smoothstep(.3, .75, g.r)) * tall, a = seed.w * 6.283; vec2 s = vec2(cos(a), sin(a)); float w = (.018 + d * .0011) * step(.001, tall); vec3 q = vec3(p.x, up(p), p.y); q.xz += s * part.x * w + vec2(s.y, -s.x) * part.z * .07; q.y += part.y * h - .01;
  float b = textureLod(grain, p * .012 - vec2(time * .035, time * .02), 0.).r - .42; q.xz += vec2(.75, -.5) * part.y * part.y * (b * .55 * wind + sin(time * 3. + seed.z * 9.) * .02) * (h * 3.2); q.xz += s.yx * part.y * part.y * h * .28;
  P = q; T = part.y; vec4 g3 = textureLod(grain, p * .0091, 0.); C = mix(vec3(.060,.205,.030), vec3(.105,.300,.040), smoothstep(.3, .7, g.r)); C = mix(C, vec3(.200,.345,.055), smoothstep(.55, .85, g3.r) * .55); C *= .85 + seed.z * .4; gl_Position = tall > .01 ? cam * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 P; in vec3 C; in float T; out vec4 o; void main(){ float s = shade(P, .12) * cover(P); vec3 v = normalize(P - eye); float back = pow(max(dot(v, sun), 0.), 2.); vec3 c = C * mix(.55, 1.45, T); vec3 L = c * (sunCol * s * (.62 + .25 * T + back * T * 1.1) + skyAmb * mix(.5, 1., T)); o = vec4(air(L, P), 1.); }` };

  const LEAF_V = (light) => `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=2) in vec2 at; layout(location=3) in vec2 uv; layout(location=4) in vec2 more; layout(location=5) in vec4 put; layout(location=6) in vec4 dye; uniform vec3 right, top; uniform float wind; out vec2 U; out vec3 N; out vec3 P; out vec3 C; out float A;
void main(){ float c = cos(dye.w), s = sin(dye.w); mat3 r = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = r * pos * put.w; N = r * dir; vec3 p = q + put.xyz; float gust = .6 + .4 * sin(time * .7 + put.x * .05 + put.z * .04), sway = q.y * .012 * wind; p.x += (sin(time * 1.1 + put.x) * .5 + .6) * sway * gust; p += vec3(sin(time * 2.3 + pos.x * 3. + put.z), sin(time * 2.9 + pos.z * 3.) * .6, cos(time * 2.1 + pos.y * 2.)) * .035 * wind * gust;
  float tw = sin(time * 1.7 + more.y * 20. + put.x) * .10 * wind; vec2 a = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * at; p += (right * a.x + top * a.y) * put.w; U = uv; P = p; C = dye.rgb * (.9 + .2 * more.y); A = more.x; gl_Position = cam * vec4(p, 1.); }`;
  S.leaf = { v: LEAF_V(), f: `${HEAD}${LIGHT} in vec2 U; in vec3 N; in vec3 P; in vec3 C; in float A; out vec4 o; uniform sampler2D leafPic;
void main(){ if (P.y * flip < -.02 && flip > 0.) discard; vec4 t = texture(leafPic, U); float a = (t.a - .45) / max(fwidth(t.a), .08) + .5; if (a < .2) discard; vec3 n = normalize(N + (vec3(t.r, t.g, t.b) - .5) * .5), v = normalize(P - eye); float s = shade(P, .55) * cover(P); float d = dot(n, sun), w = smoothstep(-.35, .95, d);
  vec3 c = C * (.72 + .5 * t.r); vec3 L = c * (sunCol * w * mix(.25, 1., s) * (.42 + .5 * A) + amb(n) * A * 1.15); L += c * vec3(1., 1.05, .45) * sunCol * pow(max(dot(v, sun), 0.), 3.) * .55 * s * A; L += sunCol * s * .05 * pow(1. - max(dot(-v, n), 0.), 3.) * w; o = vec4(air(L, P), clamp(a, 0., 1.)); }` };
  S.leafDark = { v: LEAF_V(), f: `${HEAD} in vec2 U; in vec3 N; in vec3 P; in vec3 C; in float A; uniform sampler2D leafPic; void main(){ if (texture(leafPic, U).a < .5) discard; }` };

  // Plain solids, one at a time or in copies
  const SOLID_V = `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=5) in vec4 put; layout(location=6) in vec4 dye; out vec3 N; out vec3 P; out vec3 C; void main(){ float c = cos(dye.w), s = sin(dye.w); mat3 r = mat3(c, 0., -s, 0., 1., 0., s, 0., c); P = r * pos * put.w + put.xyz; N = r * dir; C = dye.rgb; gl_Position = cam * vec4(P, 1.); }`;
  S.solid = { v: SOLID_V, f: `${HEAD}${LIGHT} in vec3 N; in vec3 P; in vec3 C; out vec4 o; void main(){ if (P.y * flip < -.02 && flip > 0.) discard; vec3 n = normalize(N); float s = shade(P, .08) * cover(P); vec3 c = C * (.94 + .12 * texture(grain, vec2(P.x + P.z, P.y) * .5).a); o = vec4(air(c * (sunCol * max(dot(n, sun), 0.) * s + amb(n)), P), 1.); }` };
  S.solidDark = { v: SOLID_V, f: `${HEAD} void main(){}` };

  S.bloom_ = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 col; layout(location=5) in vec4 put; layout(location=6) in vec3 dye; out vec3 C; out vec3 P; uniform float wind; void main(){ float a = put.x * 7. + put.z * 3., c = cos(a), s = sin(a); vec3 q = vec3(pos.x * c - pos.z * s, pos.y, pos.x * s + pos.z * c) * put.w; q.x += sin(time * 2. + put.x * 2.) * .03 * wind * pos.y * 4.; P = q + put.xyz; C = col.r < 0. ? dye * (1. + pos.y * .2) : col; gl_Position = cam * vec4(P, 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 C; in vec3 P; out vec4 o; void main(){ float s = shade(P, .1) * cover(P); o = vec4(air(C * (sunCol * s * .8 + skyAmb), P), 1.); }` };

  S.woods = { v: `${HEAD} layout(location=0) in vec2 at; layout(location=5) in vec4 put; layout(location=6) in float pick; out vec2 U; out vec3 P; out float K; void main(){ vec3 d = put.xyz - eye; vec2 r = normalize(vec2(-d.z, d.x)); vec3 p = put.xyz + vec3(r.x, 0., r.y) * at.x * put.w * .5 + vec3(0., (at.y * 1.02 - .06) * put.w, 0.); U = vec2(at.x, at.y * 2. - 1.); P = p; K = pick; gl_Position = cam * vec4(p, 1.); }`,
    f: `${HEAD}${LIGHT} in vec2 U; in vec3 P; in float K; out vec4 o; void main(){ if (P.y * flip < -.02 && flip > 0.) discard; float pine = step(.45, K); float wob = (texture(grain, U * .32 + K * 7.).g - .5) * .55; float r = mix(length(U * vec2(1.15, 1.)) - .88, abs(U.x) * 1.55 - (.86 - U.y) * .5, pine) + wob; if (r > 0.) discard; vec3 n = normalize(vec3(U.x, U.y * .7 + .45, .6)); vec3 f = normalize(vec3(eye.x - P.x, 0., eye.z - P.z)); n = normalize(vec3(-f.z, 0., f.x) * -n.x + vec3(0., n.y, 0.) + f * n.z);
  vec3 c = mix(mix(vec3(.085,.235,.045), vec3(.15,.33,.06), fract(K * 13.)), mix(vec3(.030,.120,.048), vec3(.045,.165,.06), fract(K * 17.)), pine); float ao = smoothstep(-1.2, .7, U.y); vec3 L = c * (sunCol * smoothstep(-.3, 1., dot(n, sun) + wob) * cover(P) * ao + amb(n) * ao); o = vec4(air(L, P), 1.); }` };

  // The golfer: a painted skin, soft light and a bright rim
  S.toon = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec3 dir; layout(location=2) in vec3 uv; out vec3 N; out vec3 P; out vec3 U; void main(){ P = pos; N = dir; U = uv; gl_Position = cam * vec4(pos, 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 N; in vec3 P; in vec3 U; out vec4 o; uniform sampler2D skin; void main(){ vec3 n = normalize(N), v = normalize(eye - P); vec3 c = pow(texture(skin, U.xy).rgb, vec3(2.2)); float s = shade(P, .035) * cover(P), d = dot(n, sun), w = smoothstep(-.12, .9, d); float hemi = n.y * .5 + .5;
  vec3 L = c * (sunCol * w * mix(.10, 1., s) * .50 + mix(lowAmb * 1.1, skyAmb * .78, hemi)); vec3 h = normalize(v + sun); float sp = pow(max(dot(n, h), 0.), mix(18., 160., U.z)) * mix(.06, 1.1, U.z); L += sunCol * sp * s * .6; float rim = pow(1. - max(dot(n, v), 0.), 3.); L += (skyAmb * .55 + sunCol * .30 * max(dot(-v, sun) + .35, 0.)) * rim * (.25 + .75 * hemi) * (.2 + c * .6); o = vec4(air(L, P), 1.); }` };
  S.toonDark = { v: `${HEAD} layout(location=0) in vec3 pos; void main(){ gl_Position = cam * vec4(pos, 1.); }`, f: `${HEAD} void main(){}` };

  // The flag, rippling
  S.cloth = { v: `${HEAD} layout(location=0) in vec2 at; uniform vec3 pole; uniform float wind; out vec3 P; out vec3 N; out vec2 U; void main(){ float a = at.x * 5. - time * 5., k = at.x * .13 * wind; vec3 d = normalize(vec3(.92, 0., .38)), s = vec3(-d.z, 0., d.x); P = pole + d * at.x * 1.05 + s * sin(a + at.y * .8) * k + vec3(0., -at.y * .68 - at.x * at.x * .10 + sin(a) * k * .2, 0.); N = normalize(s - d * cos(a + at.y * .8) * k * 5. / 1.05); U = at; gl_Position = cam * vec4(P, 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 P; in vec3 N; in vec2 U; out vec4 o; void main(){ vec3 n = normalize(N); if (dot(n, eye - P) < 0.) n = -n; vec3 c = vec3(.78,.055,.03); float d = dot(n, sun); o = vec4(air(c * (sunCol * (max(d, 0.) * .9 + max(-d, 0.) * .5) + amb(n)) , P), 1.); }` };

  // Water: a mirror of the scene, broken up by two sizes of ripple, with the sun glittering on it
  S.water = { v: `${HEAD} layout(location=0) in vec2 at; out vec3 P; void main(){ P = vec3(at.x * 150. - 20., 0., at.y * 110. - 75.); gl_Position = cam * vec4(P, 1.); }`,
    f: `${HEAD}${LIGHT} in vec3 P; out vec4 o; uniform sampler2D mirror, mask; uniform vec3 area; uniform vec2 screen; uniform float wind;
vec2 wave(vec2 p, float k){ float e = .012; vec2 q = p * k; float a = texture(grain, q).g; return vec2(texture(grain, q + vec2(e, 0.)).g - a, texture(grain, q + vec2(0., e)).g - a); }
void main(){ float w = texture(mask, (P.xz - area.xy) / area.z).a; if (w > .35) discard; vec2 p = P.xz; vec3 v = eye - P; float r = length(v); v /= r; float t = time;
  vec2 k = wave(p * vec2(.6, 1.) + vec2(t * .25, t * .12), .030) * .55 + wave(p.yx * vec2(1., .7) - vec2(t * .2, -t * .31), .075) * .34 + wave(p + vec2(-t * .3, t * .4), .19) * .15 * exp(-r * .02); float calm = 1. / (1. + r * .022); vec3 n = normalize(vec3(k.x * 1.25 * wind, 1., k.y * 1.25 * wind));
  vec2 uv = gl_FragCoord.xy / screen; vec3 m = texture(mirror, clamp(uv + n.xz * vec2(.16, .30) * calm, .002, .998)).rgb; float fr = .03 + .97 * pow(1. - max(dot(v, normalize(mix(vec3(0., 1., 0.), n, .6))), 0.), 4.2);
  float depth = clamp(-w * .26, 0., 3.); float s = shade(P, .05) * cover(P); vec3 deep = mix(vec3(.13,.50,.44), vec3(.012,.135,.20), smoothstep(0., 1.9, depth)) * (sunCol * .34 * s + skyAmb * .75); vec3 c = mix(deep, m * vec3(.93,.98,1.), clamp(fr * .95, 0., .92));
  vec3 h = normalize(v + sun); vec3 f = normalize(vec3(n.x * 1.5, 1., n.z * 1.5)); float gl = pow(max(dot(f, h), 0.), 420.); float tw = texture(grain, p * .55 + t * .05).b * texture(grain, p * .49 - t * .06).b; c += sunCol * s * (gl * 1.6 + smoothstep(.40, .60, tw) * pow(max(dot(normalize(vec3(k.x * .6, 1., k.y * .6)), h), 0.), 90.) * 5.);
  float line = w + (texture(grain, p * .12 + t * .01).g - .5) * .6; float lap = smoothstep(-.55, -.05, line) * (.55 + .45 * sin(line * 9. - t * 1.6)); c = mix(c, vec3(.85,.93,.92) * (sunCol * .35 * s + skyAmb * .7), clamp(lap * .6, 0., .7)); c = air(c, P); o = vec4(c, smoothstep(.3, -.15, w)); }` };

  // Clouds: worked out once, by walking through them, into a picture of the whole sky
  S.sky = { v: `${HEAD} layout(location=0) in vec2 at; out vec2 U; void main(){ U = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`,
    f: `${HEAD} in vec2 U; out vec4 o; uniform vec3 zenith, horizon, glow, cloudLit, cloudDark; uniform float amount;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float body(vec3 p){ float h = (p.y - 1.) / .62; if (h < 0. || h > 1.) return 0.; float big = n3(vec3(p.x * 1.15 + 4., 0., p.z * 1.15 + 1.)) * .65 + n3(vec3(p.x * 2.6, 3., p.z * 2.6)) * .35; vec3 q = p * 5.2; float s = n3(q) * .5 + n3(q * 2.13 + 5.) * .25 + n3(q * 4.54 + 15.) * .125 + n3(q * 9.66 + 37.) * .0625; float shape = big - mix(.62, .40, amount) - h * h * .34 - (1. - smoothstep(0., .12, h)) * .12; return clamp((shape + (s - .5) * .46) * 5., 0., 1.); }
void main(){ float a = (U.x - .5) * 6.28318, y = U.y * U.y; float el = y * 1.5708; vec3 d = vec3(sin(a) * cos(el), sin(el), -cos(a) * cos(el)); float mu = max(dot(d, sun), 0.);
  vec3 c = mix(horizon, zenith, pow(smoothstep(0., .75, d.y), .62)); c = mix(c, glow, pow(mu, 6.) * .5 * (1. - d.y * .6)); c += glow * (pow(mu, 48.) * .35 + pow(mu, 900.) * 6.);
  // thin high cloud
  vec2 hi = d.xz / (d.y + .18); float ci = n3(vec3(hi * vec2(1.1, 3.4) + 3., 1.)) * .6 + n3(vec3(hi * vec2(2.7, 8.), 4.)) * .4; c = mix(c, cloudLit, smoothstep(.52, .95, ci) * .34 * smoothstep(.03, .3, d.y));
  if (d.y > .012) { float t0 = 1. / (d.y + .015), t1 = 1.62 / (d.y + .015); const int N = 56; float dt = (t1 - t0) / float(N), T = 1.; vec3 L = vec3(0.); float j = h3(vec3(U * 913., 1.)); float scale = .55; for (int i = 0; i < N; i++) { float t = t0 + (float(i) + j) * dt; vec3 p = d * t; p.y = 1. + (t * (d.y + .015) - 1.); vec3 q = vec3(p.x * scale, p.y, p.z * scale); float b = body(q); if (b > .01) { float e = body(q + sun * vec3(.10, .13, .10)) * 2.1; float li = exp(-e * 1.15), h = (p.y - 1.) / .62; vec3 k = mix(cloudDark, cloudLit, clamp(li * .85 + h * .42, 0., 1.)) + glow * pow(mu, 5.) * li * .5; float q2 = 1. - exp(-b * dt * 7.5 / max(t * .12, .35) * 1.6); L += T * q2 * k; T *= 1. - q2; if (T < .02) break; } } float fade = smoothstep(.012, .11, d.y); c = mix(c, c * T + L, fade); }
  o = vec4(c, 1.); }` };
  S.dome = { v: `${HEAD} layout(location=0) in vec2 at; uniform vec3 fwd, right, top; out vec3 D; void main(){ D = fwd + right * at.x + top * at.y; gl_Position = vec4(at, .99999, 1.); }`,
    f: `${HEAD} in vec3 D; out vec4 o; uniform sampler2D skyPic; void main(){ vec3 d = normalize(D); d.y *= flip > 0. ? 1. : 1.; float a = atan(d.x, -d.z) / 6.28318 + .5; float e = asin(clamp(d.y, 0., 1.)) / 1.5708; vec3 c = textureLod(skyPic, vec2(a + time * .00035, sqrt(max(e, 0.))), 0.).rgb; c = mix(c, mix(fogCol, fogSun, pow(max(dot(d, sun), 0.), 5.)), (1. - smoothstep(0., .13, d.y)) * .75); o = vec4(c, 1.); }` };

  // Ribbons of light: the ball's trail, the path of the club, marks on the ground
  S.glow = { v: `${HEAD} layout(location=0) in vec3 pos; layout(location=1) in vec4 col; out vec4 C; void main(){ C = col; gl_Position = cam * vec4(pos, 1.); }`, f: `${HEAD} in vec4 C; out vec4 o; void main(){ o = vec4(C.rgb * C.a, C.a); }` };
  // Petals and pollen in the air
  S.motes = { v: `${HEAD} layout(location=0) in vec4 seed; uniform float scale; out float A; out float K; void main(){ vec3 p = seed.xyz * vec3(24., 9., 24.); p += vec3(time * .9, sin(time * .4 + seed.w * 20.) * .5 - time * .22, time * -.4); p = mod(p - eye + vec3(12., 4.5, 12.), vec3(24., 9., 24.)) + eye - vec3(12., 4.5, 12.); gl_Position = cam * vec4(p, 1.); float r = length(p - eye); K = seed.w; gl_PointSize = min(scale * mix(.018, .05, step(.8, seed.w)) / gl_Position.w, 26.); A = smoothstep(1.2, 3.5, r) * smoothstep(12., 7., r); }`,
    f: `${HEAD} in float A; in float K; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float pet = step(.8, K); q = mat2(.8,.6,-.6,.8) * q; float r = length(q * mix(vec2(1.), vec2(1., 1.9), pet)); float a = smoothstep(1., mix(.0, .75, pet), r) * A * mix(.30, .9, pet); vec3 c = mix(sunCol * .7, vec3(1., .62, .76) * (sunCol * .4 + skyAmb), pet); o = vec4(c * a, a); }` };

  // The finish
  const FULL = `#version 300 es
precision highp float; layout(location=0) in vec2 at; out vec2 U; void main(){ U = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`, F = `#version 300 es
precision highp float; in vec2 U; out vec4 o;`;
  S.down = { v: FULL, f: `${F} uniform sampler2D pic; uniform vec2 px; uniform float cut; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += min(texture(pic, U + d * px).rgb, 8.); } c *= .25; float l = max(c.r, max(c.g, c.b)); o = vec4(c * (cut > 0. ? smoothstep(cut, cut * 2.2, l) : 1.), 1.); }` };
  S.up = { v: FULL, f: `${F} uniform sampler2D pic; uniform vec2 px; uniform float gain; void main(){ vec3 c = texture(pic, U).rgb * 2.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; c += texture(pic, U + vec2(cos(a), sin(a)) * px * 1.6).rgb; } o = vec4(c * .1 * gain, 1.); }` };
  S.finish = { v: FULL, f: `${F} uniform sampler2D pic, deep, glow; uniform vec2 px; uniform float focus, blur, nearP, farP, expose, warm, fade, time; uniform vec2 sunAt; uniform vec3 sunCol;
float dist(vec2 u){ float z = texture(deep, u).r * 2. - 1.; return 2. * nearP * farP / (farP + nearP - z * (farP - nearP)); } float coc(float d){ return clamp(abs(1. / focus - 1. / d) * focus * (d < focus ? 1.25 : 1.), 0., 1.) * blur; }
vec3 film(vec3 x){ x *= expose; vec3 y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return clamp(y, 0., 1.); }
void main(){ vec3 c = texture(pic, U).rgb; if (blur > 0.) { float d = min(dist(U), min(min(dist(U + vec2(px.x, 0.) * 1.3), dist(U - vec2(px.x, 0.) * 1.3)), min(dist(U + vec2(0., px.y) * 1.3), dist(U - vec2(0., px.y) * 1.3)))), r = coc(d); vec3 s = c; float w = 1.; float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.28; for (int i = 0; i < 28; i++) { float k = float(i), q = sqrt((k + .5) / 28.), a = k * 2.39996 + j; vec2 u = U + vec2(cos(a), sin(a)) * q * blur * px; float e = dist(u), f = coc(e); float ok = smoothstep(q * blur - 1.2, q * blur + .2, e > d ? min(f, r) : f); vec3 t = min(texture(pic, u).rgb, 6.); ok *= 1. + dot(t, vec3(.25)); s += t * ok; w += ok; } c = s / w; }
  c += texture(glow, U).rgb * .42; float ss = length((U - sunAt) * vec2(px.y / px.x, 1.)); c += sunCol * warm * .09 * exp(-ss * 1.6);
  c = film(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10); c = mix(c, c * c * (3. - 2. * c), .16); c = mix(c, c * vec3(1.03, 1.0, .955) + vec3(.010, .004, .0), warm); c = pow(c, vec3(1. / 2.2)); vec2 q = U - .5; c *= 1. - dot(q, q) * .30; c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.; o = vec4(c * (1. - fade), 1.); }` };
})();
