// The course in 3D, for playing on. It draws the same land, holes and shots as the map does, and decides nothing itself.
// One tile is one unit. x runs east, z runs south (the map's y) and y is up.
(() => {
  const G = globalThis.G, { KINDS, TREES, mid } = G;
  const STEP = 0.14, CELLS = 12, GRID = 4, STRIP = 10, BEACH = 2, WILD = 14; // STEP: height of one step of land. CELLS: samples of turf to a tile. GRID: corners to a tile
  const TAU = Math.PI * 2, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hash = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const m = Math.hypot(...a) || 1; return a.map((n) => n / m); };
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

  // ---- Colours. Brighter and smoother than the map's
  const TURF = {
    spring: { rough: '#46a945', deep: '#35933f', fair: '#6fcb50', green: '#98e070', leaf: '#35a24a', blossom: '#ffa6c9', sky: '#3f9df0', low: '#cfeeff' }, summer: { rough: '#3f9f41', deep: '#2f8a3b', fair: '#66c34a', green: '#8fdb66', leaf: '#2b9644', blossom: '#4db457', sky: '#2f90ee', low: '#c4e9ff' },
    autumn: { rough: '#9aa53f', deep: '#838f37', fair: '#b4cc50', green: '#c9e06a', leaf: '#4c8a3a', blossom: '#ee6b35', sky: '#4f9fe0', low: '#ffe9cf' }, winter: { rough: '#dcebee', deep: '#c6dbe2', fair: '#b9dfae', green: '#c9eebc', leaf: '#3f7f5a', blossom: '#e9eef2', sky: '#8fc0e6', low: '#f2f8fc' },
  }, PLACE = { dunes: { rough: '#cdbf78', deep: '#b9aa68' }, highland: { rough: '#6a9f50', deep: '#568744' }, azalea: { rough: '#379a42', deep: '#2b8339', fair: '#62c34b', green: '#93df69' } };
  const paletteOf = (s) => ({ ...TURF[['spring', 'summer', 'autumn', 'winter'][Math.floor((s.month % 12) / 3)]], ...(PLACE[s.site] || {}) });

  // ---- Shapes, built from a few solids. Each corner has a place, a direction and a colour; alpha 0 takes the colour of its copy
  class Shape {
    constructor() { this.v = []; }
    corner(p, n, c) { this.v.push(...p, ...n, c[0], c[1], c[2], c[3] ?? 1); }
    face(a, b, c, k) { const n = unit(cross(sub(b, a), sub(c, a))); for (const p of [a, b, c]) this.corner(p, n, k); }
    ball([x, y, z], [rx, ry, rz], k, seg = 9, rough = 0) {
      const at = (i, j) => { const u = (i % seg) / seg * TAU, v = j / (seg - 3) * Math.PI, n = [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)], r = 1 + (hash(i % seg, j, rx * 9) - 0.5) * rough; return [[x + n[0] * rx * r, y + n[1] * ry * r, z + n[2] * rz * r], unit([n[0] / rx, n[1] / ry, n[2] / rz])]; };
      for (let j = 0; j < seg - 3; j++) for (let i = 0; i < seg; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) this.corner(...q[m], k); } return this;
    }
    tube([x, y, z], [u, v, w], r0, r1, k, seg = 7) {
      const d = unit([u - x, v - y, w - z]), a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), at = (i, end) => { const t = (i % seg) / seg * TAU, n = [0, 1, 2].map((m) => a[m] * Math.cos(t) + b[m] * Math.sin(t)); return [add(end ? [u, v, w] : [x, y, z], n, end ? r1 : r0), n]; };
      for (let i = 0; i < seg; i++) { const q = [at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)]; for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) this.corner(...q[m], k); for (const [end, r] of [[0, r0], [1, r1]]) if (r > 0) for (const p of [end ? [u, v, w] : [x, y, z], at(i, end)[0], at(i + 1, end)[0]]) this.corner(p, d.map((n) => (end ? n : -n)), k); } return this;
    }
    box([x, y, z], [w, h, d], k) { const P = (i) => [x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : 0), z + (i & 4 ? d : -d) / 2]; for (const [a, b, c, e] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]]) { this.face(P(a), P(b), P(c), k); this.face(P(a), P(c), P(e), k); } return this; }
    roof([x, y, z], [w, h, d], k) { const a = [x - w / 2, y, z - d / 2], b = [x + w / 2, y, z - d / 2], c = [x + w / 2, y, z + d / 2], e = [x - w / 2, y, z + d / 2], p = [x - w / 2 + d * 0.15, y + h, z], q = [x + w / 2 - d * 0.15, y + h, z]; for (const t of [[a, p, q], [a, q, b], [c, q, p], [c, p, e], [e, p, a], [b, q, c]]) this.face(...t, k); return this; }
  }
  const LEAF = [1, 1, 1, 0], leaf = (n) => [n, n, n, 0], BARK = rgb('#8a5a35'), WHITE = rgb('#fffaf0'), INK = rgb('#26343a');
  const house = (wall, top, [w, h, d], extra) => () => { const q = new Shape().box([0, 0, 0], [w, h, d], rgb(wall)).roof([0, h, 0], [w * 1.22, h * 0.62, d * 1.26], rgb(top)).box([0, 0, d / 2], [w * 0.22, h * 0.68, 0.012], rgb('#7a4b2c')); for (const i of [-1, 1]) q.box([i * w * 0.31, h * 0.34, d / 2], [w * 0.2, h * 0.34, 0.012], rgb('#bfe8ff')); extra?.(q); return q; };
  const MODELS = {
    pine: () => { const q = new Shape().tube([0, 0, 0], [0.01, 1.12, 0], 0.036, 0.018, BARK); [[0, 1.26, 0, 0.27], [0.15, 1.06, 0.06, 0.26], [-0.15, 0.98, -0.05, 0.27], [0.03, 0.84, 0.16, 0.24], [-0.02, 0.8, -0.17, 0.23]].forEach(([x, y, z, r], i) => q.ball([x, y, z], [r, r * 0.58, r], leaf(0.88 + i % 2 * 0.09 + (i ? 0 : 0.14)), 12, 0.07)); return q; },
    maple: () => { const q = new Shape().tube([0, 0, 0], [0, 0.56, 0], 0.045, 0.028, BARK); [[0, 0.98, 0, 0.32], [0.2, 0.74, 0.07, 0.25], [-0.2, 0.76, 0.04, 0.26], [0, 0.7, -0.2, 0.25], [0.03, 0.68, 0.2, 0.23]].forEach(([x, y, z, r], i) => q.ball([x, y, z], [r, r * 0.9, r], leaf(i ? 0.92 + (i % 3) * 0.05 : 1.07), 12, 0.06)); return q; },
    birch: () => { const q = new Shape().tube([0, 0, 0], [0.03, 0.85, 0], 0.026, 0.016, WHITE); for (let i = 1; i < 6; i++) q.box([0.02, i * 0.12, 0.0], [0.056 - i * 0.003, 0.012, 0.056 - i * 0.003], INK); [[0.03, 1.16, 0, 0.22], [0.13, 0.94, 0.05, 0.2], [-0.1, 0.96, -0.04, 0.2], [0.02, 0.78, 0.07, 0.17]].forEach(([x, y, z, r], i) => q.ball([x, y, z], [r, r * 1.15, r], leaf(0.95 + i % 2 * 0.09), 11, 0.06)); return q; },
    ginkgo: () => { const q = new Shape().tube([0, 0, 0], [0, 0.6, 0], 0.04, 0.02, BARK); [[0, 0.62, 0, 0.3], [0, 0.88, 0, 0.25], [0, 1.12, 0, 0.18], [0, 1.3, 0, 0.1]].forEach(([x, y, z, r], i) => q.ball([x, y, z], [r, r * 0.72, r], leaf(0.9 + i * 0.06), 12, 0.05)); return q; },
    hedge: () => new Shape().ball([-0.22, 0.13, 0], [0.3, 0.2, 0.26], leaf(0.85), 8, 0.1).ball([0.22, 0.14, 0], [0.3, 0.21, 0.26], leaf(0.93), 8, 0.1),
    rock: () => new Shape().ball([0.02, 0.08, 0], [0.25, 0.24, 0.21], rgb('#a9b4ba'), 7, 0.25).ball([-0.24, 0.04, 0.12], [0.15, 0.13, 0.14], rgb('#96a2a9'), 6, 0.25).ball([0.24, 0.03, 0.15], [0.12, 0.1, 0.12], rgb('#bcc6cb'), 6, 0.25),
    flowers: () => { const q = new Shape(), C = ['#ff6fa3', '#ffffff', '#ffd23f', '#ff4f4f'].map(rgb); q.ball([0, 0, 0], [0.5, 0.035, 0.46], rgb('#2f9443'), 14, 0.06); for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { const x = -0.41 + i * 0.117 + hash(i, j) * 0.05, z = -0.36 + j * 0.118 + hash(j, i) * 0.05, r = Math.hypot(x, z * 1.08); if (r > 0.47) continue; q.ball([x, 0.036 * Math.sqrt(1 - Math.min(0.95, r * r * 4)) + 0.008 + hash(i, j, 3) * 0.008, z], [0.026, 0.02, 0.026], C[(j + (hash(i, j, 4) > 0.8 ? 1 : 0)) % 4], 7); } return q; },
    heather: () => { const q = new Shape(); for (let i = 0; i < 9; i++) q.ball([-0.34 + (i % 3) * 0.33 + hash(i, 1) * 0.1, 0.035, -0.34 + Math.floor(i / 3) * 0.33 + hash(i, 2) * 0.1], [0.19, 0.06, 0.18], rgb(['#b072d0', '#9a5cc2', '#c78be0'][i % 3]), 9, 0.12); return q; },
    reeds: () => { const q = new Shape(); for (let i = 0; i < 44; i++) { const x = hash(i, 1) * 0.84 - 0.42, z = hash(i, 2) * 0.84 - 0.42, h = 0.09 + hash(i, 3) * 0.1, X = x + (hash(i, 4) - 0.5) * 0.07; q.tube([x, 0, z], [X, h, z], 0.011, 0.002, rgb(i % 2 ? '#7cb84c' : '#5fa043'), 4); if (i % 6 === 0) q.ball([X, h, z], [0.009, 0.024, 0.009], rgb('#9a6a3c'), 6); } return q; },
    lantern: () => new Shape().box([0, 0, 0], [0.16, 0.05, 0.16], rgb('#9aa5aa')).box([0, 0.05, 0], [0.07, 0.15, 0.07], rgb('#aab4b9')).box([0, 0.2, 0], [0.13, 0.09, 0.13], rgb('#ffe28a')).roof([0, 0.29, 0], [0.22, 0.08, 0.22], rgb('#8f9ba1')),
    bell: () => new Shape().box([-0.16, 0, 0], [0.04, 0.42, 0.04], rgb('#c0452e')).box([0.16, 0, 0], [0.04, 0.42, 0.04], rgb('#c0452e')).roof([0, 0.42, 0], [0.5, 0.11, 0.24], rgb('#2f6f4f')).ball([0, 0.27, 0], [0.09, 0.12, 0.09], rgb('#e3ab35')),
    bench: () => new Shape().box([0, 0.045, 0], [0.24, 0.018, 0.08], rgb('#c98b4a')).box([0, 0.08, -0.04], [0.24, 0.045, 0.014], rgb('#c98b4a')).box([-0.09, 0, 0], [0.02, 0.05, 0.07], INK).box([0.09, 0, 0], [0.02, 0.05, 0.07], INK),
    bridge: () => new Shape().box([0, 0.03, 0], [1, 0.035, 0.42], rgb('#b9824a')).box([0, 0.06, 0.2], [1, 0.05, 0.03], rgb('#8f5d32')).box([0, 0.06, -0.2], [1, 0.05, 0.03], rgb('#8f5d32')),
    vending: () => new Shape().box([0, 0, 0], [0.3, 0.3, 0.24], rgb('#fff3d6')).roof([0, 0.3, 0], [0.46, 0.13, 0.42], rgb('#e2452e')).box([0, 0.1, 0.13], [0.34, 0.03, 0.05], rgb('#8f5d32')),
    monument: () => new Shape().box([0, 0, 0], [0.3, 0.14, 0.3], rgb('#c3ccd0')).tube([0, 0.14, 0], [0, 0.4, 0], 0.07, 0.05, rgb('#b98335')).ball([0, 0.46, 0], [0.08, 0.09, 0.08], rgb('#c9933f')),
    restroom: house('#eef4f6', '#3f7fc4', [0.44, 0.24, 0.36]), cafe: house('#fff0d2', '#e2603a', [0.5, 0.26, 0.42]), proshop: house('#f6f0e2', '#1f7a4d', [0.54, 0.28, 0.44]), restaurant: house('#ffe9c9', '#b23a2a', [0.6, 0.32, 0.5]), lodge: house('#e9c795', '#6b4326', [0.66, 0.44, 0.52], (q) => q.box([0.2, 0.55, -0.08], [0.07, 0.24, 0.07], rgb('#b0836a'))),
    club: house('#fffaf0', '#1f8a55', [2.6, 0.5, 1.4], (q) => q.box([0, 0, 0.82], [0.9, 0.34, 0.3], rgb('#fff3d6')).roof([0, 0.34, 0.84], [1.05, 0.2, 0.46], rgb('#1f8a55'))),
    peg: () => new Shape().ball([0, 0.012, 0], [0.011, 0.01, 0.011], rgb('#e2452e'), 9),
  };
  const ANY = house('#fff3d6', '#c5552f', [0.5, 0.28, 0.42]), OF_TILE = (k) => (MODELS[k] ? k : KINDS[k]?.group === 'Shops' ? 'any' : KINDS[k]?.tall ? 'lantern' : null);

  // ---- Golfers: the same drawings as on the map, puffed up into round figures
  const figures = new Map();
  function figure(name) {
    if (figures.has(name)) return figures.get(name); const coat = name.endsWith('*'), b = G.BODIES[coat ? name.slice(0, -1) : name] || G.BODIES.Caddie, rows = b.art.trim().split('\n').map((r) => r.trim()), H = rows.length, W = Math.max(...rows.map((r) => r.length)), px = (x, y) => (y < 0 || y >= H ? '.' : rows[y][x] || '.');
    // How deep inside the drawing each pixel is. The ink round the outside takes the colour next to it
    const deep = (x, y) => { let d = 9; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (px(Math.floor(x + i), Math.floor(y + j)) === '.') d = Math.min(d, Math.hypot(i, j)); return d; }, edge = (x, y) => px(x, y) === 'k' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => px(x + a, y + c) === '.');
    const near = (x, y) => { for (let r = 1; r < 5; r++) for (const [a, c] of [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) { const k = px(x + a, y + c); if (k !== '.' && k !== 'k') return k; } return 'w'; }, main = rows.map((r) => { const n = {}; for (const k of r) if (k !== '.' && k !== 'k') n[k] = (n[k] || 0) + 1; return Object.keys(n).sort((p, q) => n[q] - n[p])[0]; });
    const P = 1 / 27, legs = b.legs, top = 5 + H, R = 5.2, bulge = []; for (let y = 0; y <= H; y++) { bulge.push([]); for (let x = 0; x <= W; x++) { const on = [[0, 0], [-1, 0], [0, -1], [-1, -1]].filter(([a, c]) => px(x + a, y + c) !== '.').length, d = on < 4 ? 0 : Math.min(R, deep(x, y)); bulge[y].push(Math.sqrt(1 - (1 - d / R) ** 2) * 6.4); } }
    const rim = new Map(), key = (x, y) => y * 99 + x; for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) if (!bulge[y][x] && [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, c]) => px(x + a, y + c) !== '.')) rim.set(key(x, y), [x, y]); // smooth the steps round the outside
    for (let t = 0; t < 3; t++) { const next = new Map(); for (const [k, p] of rim) { const [x, y] = [k % 99, Math.floor(k / 99)], by = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => rim.get(key(x + a, y + c))).filter(Boolean); next.set(k, by.length === 2 ? [0, 1].map((i) => p[i] * 0.4 + (by[0][i] + by[1][i]) * 0.3) : p); } for (const [k, p] of next) rim.set(k, p); }
    const q = new Shape(), at = (x, y, side) => { const [a, c] = rim.get(key(x, y)) || [x, y]; return [(a - legs) * P, (top - c) * P, bulge[y][x] * P * side]; }, turn = (x, y, side) => { const g = (a, c) => bulge[clamp(c, 0, H)][clamp(a, 0, W)]; return unit([(g(x - 1, y) - g(x + 1, y)) / 2, (g(x, y + 1) - g(x, y - 1)) / 2, side * 1.1]); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = px(x, y); if (k === '.') continue; for (const side of [1, -1]) {
      let ink = side > 0 ? (edge(x, y) ? near(x, y) : k) : main[y] || 'w', c = rgb(G.INKS[ink] || '#fffaf0'); if (coat && y > H * 0.58 && ink !== 'k') c = rgb(side > 0 && Math.abs(x - legs) < 1.5 ? '#fffaf0' : '#e0569a');
      const s4 = [[x, y], [x, y + 1], [x + 1, y + 1], [x + 1, y]], t = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const m of t) q.corner(at(...s4[m], side), turn(...s4[m], side), c); } }
    const out = { shape: q, sleeve: coat ? rgb('#e0569a') : rgb(G.INKS[b.sleeve || 'r'] || '#e2452e'), id: `figure:${name}` }; figures.set(name, out); return out;
  }

  // ---- Shaders
  const LIGHT = `uniform vec3 sun; uniform vec3 low; uniform vec3 eye; uniform float mist;
    vec3 lit(vec3 c, vec3 n){ float d = dot(n, sun); return c * (mix(vec3(.66,.76,.90), vec3(.94,.98,1.), n.y*.5+.5) * .74 + vec3(1.,.94,.80) * smoothstep(-.45, .95, d) * .36); }
    vec3 haze(vec3 c, vec3 p){ float d = length(p - eye); return mix(c, low, (1. - exp(-d*d*mist)) * .8); }`;
  const SOLID_V = `#version 300 es
    in vec3 pos; in vec3 dir; in vec4 col; in vec4 put; in vec4 dye; uniform mat4 cam; uniform mat4 own; uniform float time; uniform float sway; out vec3 vN; out vec3 vC; out vec3 vP;
    void main(){ float a = put.w, c = cos(a), s = sin(a), k = dye.a; vec4 o = own * vec4(pos, 1.); vec3 n = mat3(own) * dir; vec3 p = o.xyz * k; p = vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s); n = vec3(n.x*c + n.z*s, n.y, n.z*c - n.x*s);
      p += put.xyz; float b = sway * pos.y * pos.y * .02; p.x += sin(time*1.3 + put.x*2. + put.z) * b; p.z += cos(time*1.1 + put.z*2.) * b; vN = n; vC = mix(col.rgb * dye.rgb, col.rgb, col.a); vP = p; gl_Position = cam * vec4(p, 1.); }`;
  const SOLID_F = `#version 300 es
    precision highp float; in vec3 vN; in vec3 vC; in vec3 vP; out vec4 o; ${LIGHT}
    void main(){ o = vec4(haze(lit(vC, normalize(vN)), vP), 1.); }`;
  const LAND_V = `#version 300 es
    in vec3 pos; in vec3 dir; uniform mat4 cam; out vec3 vN; out vec3 vP; void main(){ vN = dir; vP = pos; gl_Position = cam * vec4(pos, 1.); }`;
  const LAND_F = `#version 300 es
    precision highp float; in vec3 vN; in vec3 vP; out vec4 o; uniform sampler2D turf; uniform sampler2D more; uniform vec2 size; uniform vec3 rough, deep, fair, green; uniform float time; uniform vec2 mow; uniform float shore; ${LIGHT}
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float cut(float v, float w){ return smoothstep(.5 - w, .5 + w, v); }
    void main(){ vec2 p = vP.xz, uv = vec2(p.x / size.x, (p.y + ${STRIP}.) / size.y); float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); vec4 a = texture(turf, uv) * inside, b = texture(more, uv) * inside;
      float w = clamp(max(fwidth(a.r), .02) * 1., .02, .5), far = length(vP - eye), fine = exp(-far * .55), n = noise(p * 2.3), blade = noise(p * vec2(90., 60.)) * .6 + noise(p * 34.) * .4;
      vec3 c = mix(rough, deep, smoothstep(.35, .75, n) * .55); c *= 1. + (blade - .5) * .34 * fine + (noise(p * 9.) - .5) * .08;
      vec2 m = mow; float band = smoothstep(-.12, .12, sin(dot(p, vec2(-m.y, m.x)) * 9.5)), cross2 = smoothstep(-.12, .12, sin(dot(p, m) * 9.5));
      c = mix(c, fair * (.93 + band * .12) * (1. + (blade - .5) * .12 * fine), cut(a.r, w)); float g = cut(a.g, w); c = mix(c, mix(fair, green, .5), cut(a.g + .18, w) * cut(a.r + a.g + .2, w));
      c = mix(c, green * (.955 + .05 * (band + cross2)) * (1. + (blade - .5) * .05 * fine), g); c = mix(c, fair * 1.06 * (.97 + band * .06), cut(b.r, w)); c = mix(c, mix(vec3(.86,.70,.50), vec3(.80,.64,.45), step(.5, fract(p.x*7.+floor(p.y*9.)*.5))) * (.95 + noise(p*12.)*.1), cut(b.g, w));
      float sand = cut(a.b, w); c = mix(c, c * .72, cut(a.b + .16, w) * (1. - sand)); c = mix(c, vec3(.985,.91,.72) * (.95 + noise(p * 40.) * .09 * fine + .03 * sin(dot(p, vec2(30., 22.)))*fine), sand);
      c *= 1. - .34 * b.b; c = mix(c, c * .82 + vec3(.02,.03,.05), (1. - b.a) * inside * .7); vec3 N = normalize(vN); float wet = cut(a.a, w);
      if (shore > .5) { float e = max(max(-p.x, p.x - size.x), p.y - (size.y - ${STRIP}.)); c = mix(c, vec3(.96,.88,.68), smoothstep(-.1, .05, e)); }
      vec3 L = lit(c, N);
      if (wet > 0.) { vec2 q = p * 5.; float r = noise(q + time * .35) + noise(q * 1.9 - time * .5) * .5; vec3 v = normalize(eye - vP); vec3 s = mix(vec3(.16,.56,.86), low, pow(1. - max(v.y, 0.), 3.) * .7); s += smoothstep(1.08, 1.18, r) * .35; s = mix(s, vec3(.93,.98,1.), (1. - smoothstep(.56, .66 + .05 * sin(time + n * 8.), a.a)) * .75); L = mix(L, s, wet); }
      o = vec4(haze(L, vP), 1.); }`;
  const SKY_V = `#version 300 es
    in vec2 pos; out vec2 v; void main(){ v = pos; gl_Position = vec4(pos, .9999, 1.); }`;
  const SKY_F = `#version 300 es
    precision highp float; in vec2 v; out vec4 o; uniform vec3 fwd, right, top, sky, low, sea, sun; uniform float time, cover, hide, height; uniform vec3 eye;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 d = normalize(fwd + right * v.x + top * v.y); vec3 c = mix(low, sky, pow(clamp(d.y * 1.9, 0., 1.), .6));
      if (d.y > .015) { vec2 p = d.xz / (d.y + .12) * 1.3 + time * .008; float n = noise(p) * .55 + noise(p * 2.1) * .28 + noise(p * 4.3) * .17; c = mix(c, vec3(1.), smoothstep(.56 - cover * .3, .72 - cover * .2, n) * .88 * smoothstep(.015, .16, d.y)); c += vec3(1.,.9,.6) * pow(max(dot(d, sun), 0.), 350.) * (1. - cover); }
      else if (d.y < 0.) { float t = (eye.y + height) / -d.y; vec2 p = eye.xz + d.xz * t; float r = noise(p * 2.5 + time * .3) + noise(p * 5.1 - time * .4) * .5; vec3 s = sea * (1. + .08 * r * (1. - hide)) + smoothstep(1.1, 1.2, r) * .25 * (1. - hide) * exp(-t * .06); c = mix(s, low, 1. - exp(-t * .022)); }
      c = mix(c, vec3(.62,.68,.73), cover * .45); o = vec4(c, 1.); }`;
  const FLAT_V = `#version 300 es
    in vec3 pos; in vec4 col; uniform mat4 cam; out vec4 vC; void main(){ vC = col; gl_Position = cam * vec4(pos, 1.); }`;
  const FLAT_F = `#version 300 es
    precision mediump float; in vec4 vC; out vec4 o; void main(){ o = vec4(vC.rgb * vC.a, vC.a); }`;

  /** Sets the stage on a canvas. Returns null where the browser can't draw in 3D. */
  function stage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const SLOTS = ['pos', 'dir', 'col', 'put', 'dye'];
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } SLOTS.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); } return { p, at }; };
    const solid = program(SOLID_V, SOLID_F), landed = program(LAND_V, LAND_F), heaven = program(SKY_V, SKY_F), flat = program(FLAT_V, FLAT_F);
    const buffer = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; }, wire = (slot, n, stride, off, each = 0) => { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(slot, each); };
    const ready = new Map(); // shapes already sent to the graphics card, with room for their copies
    function model(id, make) { if (ready.has(id)) return ready.get(id); const v = new Float32Array(make().v), vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(v); wire(0, 3, 10, 0); wire(1, 3, 10, 3); wire(2, 4, 10, 6); const copies = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, copies); wire(3, 4, 8, 0, 1); wire(4, 4, 8, 4, 1); gl.bindVertexArray(null); const m = { vao, copies, n: v.length / 10 }; ready.set(id, m); return m; }
    const skyVao = gl.createVertexArray(); gl.bindVertexArray(skyVao); buffer(new Float32Array([-1, -1, 3, -1, -1, 3])); wire(0, 2, 2, 0); const flatVao = gl.createVertexArray(); gl.bindVertexArray(flatVao); const flatBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); wire(0, 3, 7, 0); wire(2, 4, 7, 3); gl.bindVertexArray(null);
    const EYE4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    // ---- The course, built when it changes
    let built = null;
    function build(s) {
      const N = G.N, W = N * CELLS, H = (N + STRIP) * CELLS, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), raw = Array.from({ length: 7 }, () => new Float32Array(W * H)), slot = { fairway: 0, green: 1, bunker: 2, pond: 3, tee: 4, path: 5, bridge: 3 };
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) / CELLS, y = (j + 0.5) / CELLS - STRIP, k = y < 0 ? (x >= G.hallSize(s)[0] && y > -4.2 && y < -2.8 && !s.away ? 'path' : 'rough') : G.lieAt(s, x, y), n = slot[k]; if (n !== undefined) raw[n][j * W + i] = 1; if (y < 0 || G.owned(s, Math.floor(x), Math.floor(y))) raw[6][j * W + i] = 1; }
      // Under a tree or a flower bed the grass is whatever is round it. Then soften, so edges come out as curves
      const blur = (v, r) => { const t = new Float32Array(W * H), o = new Float32Array(W * H), k = 1 / (2 * r + 1); for (let j = 0; j < H; j++) { let n = 0; for (let i = -r; i < W; i++) { n += i + r < W ? v[j * W + i + r] : 0; if (i - r - 1 >= 0) n -= v[j * W + i - r - 1]; if (i >= 0) t[j * W + i] = n * k; } } for (let i = 0; i < W; i++) { let n = 0; for (let j = -r; j < H; j++) { n += j + r < H ? t[(j + r) * W + i] : 0; if (j - r - 1 >= 0) n -= t[(j - r - 1) * W + i]; if (j >= 0) o[j * W + i] = n * k; } } return o; };
      const soft = raw.map((v, n) => blur(blur(v, n === 4 || n === 5 ? 2 : 1), 1)), shade = new Float32Array(W * H), put = {}, drop = (x, y, r, k) => { const cx = x * CELLS, cy = (y + STRIP) * CELLS, R = Math.ceil(r * CELLS); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.floor(cx + i), b = Math.floor(cy + j), d = Math.hypot(i, j) / (r * CELLS); if (a < 0 || b < 0 || a >= W || b >= H || d >= 1) continue; const q = b * W + a; shade[q] = Math.max(shade[q], k * (1 - d * d)); } };
      const sample = (v, x, y) => { const i = clamp(Math.floor(x * CELLS), 0, W - 1), j = clamp(Math.floor((y + STRIP) * CELLS), 0, H - 1); return x < 0 || x >= N || y < -STRIP || y >= N ? 0 : v[j * W + i]; };
      const low = s.away ? 0 : 1, lift = (x, y) => (y < 0 && !s.away ? 0 : G.lift(s, clamp(x, 0, N - 0.01), clamp(y, 0, N - 0.01))) * STEP, height = (x, y) => { const e = Math.max(-x, x - N, y - N, -STRIP - y); return lift(x, y) - clamp(sample(soft[2], x, y) * 1.3 - 0.3, 0, 1) * 0.045 - clamp(sample(soft[3], x, y) * 1.3 - 0.3, 0, 1) * 0.05 - (low && e > 0 ? Math.min(0.5, e * 0.3) : 0); };
      const stand = (id, x, y, turn, size, dye = [1, 1, 1]) => (put[id] ||= []).push({ x, z: y, y: height(x, y), turn, size, dye }), C = paletteOf(s), warm = rgb(C.leaf), bloom = rgb(C.blossom), gold = Math.floor((s.month % 12) / 3) === 2 ? rgb('#ffc933') : rgb('#8fd062'), pale = rgb('#86cf6e');
      const plant = (k, x, y, px, py) => { const v = 0.92 + hash(px, py) * 0.18, dye = (k === 'maple' ? bloom : k === 'ginkgo' ? gold : k === 'birch' ? pale : warm).map((c) => Math.min(1, c * (0.92 + hash(py, px) * 0.16))); stand(k, x, y, hash(px, py, 2) * TAU, TREES.has(k) ? v * (KINDS[k].tall / 1.4) : 1, dye); drop(x + 0.1, y + 0.08, TREES.has(k) ? 0.6 : 0.5, TREES.has(k) ? 1 : 0.55); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = s.grid[G.at(x, y)], id = OF_TILE(k); if (!id) continue; if (TREES.has(k) || k === 'hedge') plant(k, x + 0.5, y + 0.5, x, y); else { const side = k === 'bridge' && s.grid[G.at(x, Math.max(0, y - 1))] === 'bridge' ? Math.PI / 2 : 0; stand(id, x + 0.5, y + 0.5, k === 'bridge' ? side : KINDS[k].group === 'Shops' ? 0 : Math.floor(hash(x, y) * 4) * Math.PI / 2, 1); if (KINDS[k].tall) drop(x + 0.58, y + 0.56, 0.5, 0.8); } }
      if (s.away) for (let y = -WILD; y < N + WILD; y++) for (let x = -WILD; x < N + WILD; x++) if ((x < 0 || y < (s.away ? -1 : 0) || x >= N || y >= N) && hash(x, y, 5) < 0.62) plant('pine', x + 0.3 + hash(x, y, 6) * 0.4, y + 0.3 + hash(x, y, 7) * 0.4, x, y);
      const [hw, hd] = G.hallSize(s); stand('club', hw / 2, -Math.min(hd, 6) / 2 - 0.6, 0, clamp(hw / 3.4, 1, 2.2)); for (const h of s.holes) for (const i of [-1, 1]) { const [x, y] = mid(h.tee), p = G.pointOn(h, 0.06), a = Math.atan2(p[1] - y, p[0] - x); stand('peg', x + Math.cos(a) * 0.06 - Math.sin(a) * 0.17 * i, y + Math.sin(a) * 0.06 + Math.cos(a) * 0.17 * i, 0, 1); }
      const dark = blur(shade, 1); for (let i = 0; i < W * H; i++) { const p = i * 4; A[p] = soft[0][i] * 255; A[p + 1] = soft[1][i] * 255; A[p + 2] = soft[2][i] * 255; A[p + 3] = soft[3][i] * 255; B[p] = soft[4][i] * 255; B[p + 1] = soft[5][i] * 255; B[p + 2] = Math.min(1, dark[i]) * 255; B[p + 3] = soft[6][i] * 255; }
      const sheet = (data, old) => { const t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
      const edge = s.away ? WILD : BEACH, x0 = -edge, y0 = -STRIP - edge, w = (N + edge * 2) * GRID + 1, h = (N + STRIP + edge * 2) * GRID + 1, v = new Float32Array(w * h * 6), z = new Float32Array(w * h), ix = new Uint32Array((w - 1) * (h - 1) * 6);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) z[j * w + i] = height(x0 + i / GRID, y0 + j / GRID); for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p += 6) { const q = j * w + i, n = unit([(z[j * w + Math.max(0, i - 1)] - z[j * w + Math.min(w - 1, i + 1)]) * GRID / 2, 1, (z[Math.max(0, j - 1) * w + i] - z[Math.min(h - 1, j + 1) * w + i]) * GRID / 2]); v.set([x0 + i / GRID, z[q], y0 + j / GRID, ...n], p); }
      for (let j = 0, p = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; ix.set([q, q + w, q + 1, q + 1, q + w, q + w + 1], p); p += 6; }
      const old = built, vao = old?.vao || gl.createVertexArray(); gl.bindVertexArray(vao); if (old) { gl.deleteBuffer(old.vb); gl.deleteBuffer(old.ib); } const vb = buffer(v); wire(0, 3, 6, 0); wire(1, 3, 6, 3); const ib = buffer(ix, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      const ground = (x, y) => { const a = clamp((x - x0) * GRID, 0, w - 1.001), b = clamp((y - y0) * GRID, 0, h - 1.001), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = j * w + i; return f + g < 1 ? z[q] + (z[q + 1] - z[q]) * f + (z[q + w] - z[q]) * g : z[q + w + 1] + (z[q + w] - z[q + w + 1]) * (1 - f) + (z[q + 1] - z[q + w + 1]) * (1 - g); };
      built = { s, rev: s.rev, month: s.month, N, W, H, turf: sheet(A, old?.turf), more: sheet(B, old?.more), A, B, vao, vb, ib, n: ix.length, put, ground, C, plan: null };
    }
    const fresh = (s) => { if (!built || built.s !== s || built.rev !== s.rev || Math.floor(built.month / 3) !== Math.floor(s.month / 3) || built.N !== G.N) build(s); return built; };

    // ---- The camera
    const view = { eye: [0, 1, 0], at: [1, 0, 0], set: false, held: 0 }; let proj, sight = EYE4, size = [1, 1], flatList = [];
    const look = (eye, at) => { const f = unit(sub(at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f); view.f = f; view.r = r; view.u = u; return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]); };
    /** Where a point in the world falls on the screen, or null when it's behind us. */
    const spot = (x, y, z) => { const c = [0, 1, 3].map((r) => sight[r] * x + sight[4 + r] * y + sight[8 + r] * z + sight[12 + r]); return c[2] > 0 ? [(c[0] / c[2] * 0.5 + 0.5) * size[0], (0.5 - c[1] / c[2] * 0.5) * size[1], c[2]] : null; };
    function film(e, dt, ground) {
      const F = [Math.cos(e.angle), 0, Math.sin(e.angle)], R = [-F[2], 0, F[0]], K = e.scale, near = Math.pow(0.8, e.closer || 0), [bx, by] = e.from, wide = size[0] / size[1], tall = wide < 0.8 ? 1.5 : 1; let eye, at, pace = 5;
      const behind = () => { const back = K * 4.5 * near * tall, side = K * (e.putt && wide < 0.8 ? 0.15 : 0.55), p = [bx - F[0] * back + R[0] * side, 0, by - F[2] * back + R[2] * side]; // an upright phone has no room to stand aside on the green
        p[1] = Math.max(ground(bx, by), ground(p[0], p[2])) + K * 2.15 * near * tall; const on = Math.min(e.far, K * 9), t = [bx + F[0] * on, 0, by + F[2] * on]; t[1] = lerp(ground(bx, by), ground(t[0], t[2]), 0.75) - K * 0.35; return [p, t]; };
      if (e.ball && e.shot) { // the ball is away: hold for a moment, then go after it
        const [x, y, z] = e.ball, g = ground(x, y) + z * 1, p = e.shot.path, a = p[0], b = p.at(-1), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, U = [(b[0] - a[0]) / d, 0, (b[1] - a[1]) / d];
        if (e.putt) { [eye, at] = behind(); const k = clamp(Math.hypot(x - a[0], y - a[1]) / d, 0, 1) * Math.max(0, d - K * 3.5); eye = [eye[0] + U[0] * k, 0, eye[2] + U[2] * k]; eye[1] = ground(eye[0], eye[2]) + K * 1.9 * near * tall; at = [x + U[0] * K, g + K * 0.2, y + U[2] * K]; pace = 3.5; }
        else if (e.at < 16) { [eye] = behind(); at = [x + U[0] * 0.8, lerp(g, ground(x, y), 0.2), y + U[2] * 0.8]; pace = 7; }
        else { const back = 1.15 * near * tall, end = clamp((e.at - p.length * 0.55) / (p.length * 0.45), 0, 1), q = back * (1 - end * 0.35); eye = [x - U[0] * q + U[2] * 0.12, 0, y - U[2] * q - U[0] * 0.12]; eye[1] = Math.max(ground(eye[0], eye[2]) + 0.16, lerp(g + 0.3, ground(x, y) + 0.55, end)); at = [x + U[0] * 0.5, lerp(g, ground(x, y), 0.4), y + U[2] * 0.5]; pace = 3.2; }
      } else [eye, at] = behind();
      if (!view.set || Math.hypot(...sub(view.eye, eye)) > (e.ball ? 99 : 14)) { view.eye = eye; view.at = at; view.set = true; } const k = 1 - Math.exp(-dt * pace); view.eye = view.eye.map((n, i) => n + (eye[i] - n) * k); view.at = view.at.map((n, i) => n + (at[i] - n) * Math.min(1, k * 1.25)); view.eye[1] = Math.max(view.eye[1], ground(view.eye[0], view.eye[2]) + 0.06);
      const t = Math.tan(0.44 * (wide < 0.8 ? 1.15 : 1)), n = 0.02, f = 140; proj = new Float32Array([1 / (t * wide), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); const place = look(view.eye, view.at); sight = times(proj, place);
      // Slide the picture up when the panel at the bottom would cover the ball, and hold it there until the ball is away
      const gone = e.ball && e.shot && !e.putt && e.at >= 16, [hx, hy] = e.ball && e.putt ? e.ball : e.from, here = gone ? null : spot(hx, ground(hx, hy), hy), want = here && e.floor ? clamp((here[1] - e.floor) / size[1] * 2, 0, 0.9) : 0; view.up = (view.up || 0) + (want - (view.up || 0)) * (view.up === undefined ? 1 : 1 - Math.exp(-dt * 4)); proj[9] = -view.up; sight = times(proj, place); view.t = t; view.wide = wide;
    }

    // ---- Flat things lying on the grass or hanging in the air
    const tri = (a, b, c, k) => { for (const p of [a, b, c]) flatList.push(...p, ...k); };
    function band(pts, width, k, { dash = 0, close = false, fade = 0 } = {}) { let run = 0; const n = pts.length; for (let i = 0; i < n - (close ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(...sub(b, a)); run += len; if (dash && Math.floor(run / dash) % 2) continue; const mid2 = add(a, sub(b, a), 0.5), out = unit(cross(sub(b, a), close || !fade ? [0, 1, 0] : sub(view.eye, mid2))), w = (fade ? width * (0.25 + 0.75 * (i / n)) : width) / 2, c = fade ? [k[0], k[1], k[2], k[3] * (i / n)] : k; tri(add(a, out, w), add(a, out, -w), add(b, out, -w), c); tri(add(a, out, w), add(b, out, -w), add(b, out, w), c); } }
    const laid = (pts, ground, up) => { const o = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const x = lerp(a[0], b[0], j / n), y = lerp(a[1], b[1], j / n); o.push([x, ground(x, y) + up, y]); } } return o; };
    const ring = (x, y, r, ground, up, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, p = x + Math.cos(a) * r, q = y + Math.sin(a) * r; return [p, ground(p, q) + up, q]; });
    function disc(x, y, r, k, ground, up, n = 20, soft = false) { const e = ring(x, y, r, ground, up, n), c = [x, ground(x, y) + up, y]; e.forEach((p, i) => { const q = e[(i + 1) % n]; if (!soft) return tri(c, q, p, k); flatList.push(...c, ...k, ...q, k[0], k[1], k[2], 0, ...p, k[0], k[1], k[2], 0); }); }
    function flush(p) { if (!flatList.length) return; const v = new Float32Array(flatList); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.at.cam, false, sight); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7); gl.depthMask(true); gl.disable(gl.BLEND); flatList = []; }

    // ---- Drawing solids
    function copies(m, list, own = EYE4, sway = 0) { if (!list.length) return; const v = new Float32Array(list.length * 8); list.forEach((q, i) => v.set([q.x, q.y, q.z, q.turn || 0, q.dye[0], q.dye[1], q.dye[2], q.size], i * 8)); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.copies); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(solid.at.own, false, own); gl.uniform1f(solid.at.sway, sway); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, list.length); }
    const ROD = model('rod', () => new Shape().tube([0, 0, 0], [0, 1, 0], 1, 1, LEAF, 9)), BALL = model('ball', () => new Shape().ball([0, 0, 0], [1, 1, 1], LEAF, 14)), CLOTH = model('cloth', () => { const q = new Shape(); for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i / 8, b = (i + 1) / 8, P = (t, v) => [t, v ? 1 - t * 0.28 : t * 0.28, 0]; const v = s > 0 ? [P(a, 0), P(b, 0), P(b, 1), P(a, 0), P(b, 1), P(a, 1)] : [P(a, 0), P(b, 1), P(b, 0), P(a, 0), P(a, 1), P(b, 1)]; for (const p of v) q.corner(p, [0, 0.2, s], LEAF); } return q; });
    const HERE = [{ x: 0, y: 0, z: 0, turn: 0, size: 1, dye: [1, 1, 1] }];
    /** A rod between two points, and a ball at one. */
    function rod(a, b, r, dye, r2 = r) { const d = sub(b, a), len = Math.hypot(...d) || 1e-5, u = d.map((n) => n / len), s = unit(cross(u, Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), t = cross(s, u); copies(ROD, [{ ...HERE[0], dye }], new Float32Array([s[0] * r, s[1] * r, s[2] * r, 0, ...d, 0, t[0] * r2, t[1] * r2, t[2] * r2, 0, ...a, 1])); }
    const blob = (p, [rx, ry, rz], dye, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); copies(BALL, [{ ...HERE[0], dye }], new Float32Array([rx * c, 0, -rx * s, 0, 0, ry, 0, 0, rz * s, 0, rz * c, 0, ...p, 1])); };
    const SHOE = rgb('#fffaf0'), LEGS = rgb('#2f4a58'), STEEL = rgb('#cfd8dd'), HEAD = rgb('#59666e');
    /**
     * A golfer. p: feet. face: the way the body points, in radians. swing: 0 at the ball, above it going back and below it following through.
     */
    function golfer(name, p, K, face, aimed, swing, putt, mood, time) {
      const f = figure(name), up = mood === 'cheer' ? Math.abs(Math.sin(time * 9 + p[0] * 5)) * 0.16 : 0, sag = mood === 'sad' ? 0.04 : 0, T = aimed || [Math.cos(face + Math.PI / 2), 0, Math.sin(face + Math.PI / 2)], D = [T[2] * -1, 0, T[0]], base = add(p, [0, 1, 0], up * K), breathe = 1 + Math.sin(time * 2.2 + p[0] * 9) * 0.008, twist = aimed ? clamp(swing, -2.2, 2.2) * (putt ? 0.06 : 0.3) : 0;
      const c = Math.cos(Math.PI / 2 - face + twist), s = Math.sin(Math.PI / 2 - face + twist), lean = aimed ? 0.16 : 0; // the figure is drawn facing z
      const own = new Float32Array([K * c, 0, -K * s, 0, K * s * lean, K * breathe * (1 - sag), K * c * lean, 0, K * s, 0, K * c, 0, ...base, 1]); copies(model(f.id, () => f.shape), HERE, own);
      const side = aimed ? T : [Math.cos(face + Math.PI / 2), 0, Math.sin(face + Math.PI / 2)], front = aimed ? D : [Math.cos(face), 0, Math.sin(face)]; for (const i of [-1, 1]) { const foot = add(add(base, side, i * 0.12 * K), [0, 1, 0], 0.03 * K); rod(add(foot, [0, 1, 0], 0.2 * K), foot, 0.035 * K, LEGS); blob(add(foot, front, 0.03 * K), [0.075 * K, 0.04 * K, 0.055 * K], SHOE, -Math.atan2(front[2], front[0])); }
      const chest = add(base, [0, 1, 0], 0.46 * K);
      if (aimed) { // both hands on the club, swung in a tilted circle about the shoulders
        const V0 = unit(add(D.map((n) => n * 0.95), [0, -1, 0])), arc = (a) => [0, 1, 2].map((i) => V0[i] * Math.cos(a) - T[i] * Math.sin(a)), a = putt ? swing : clamp(swing, -2.5, 2.2), hinge = putt ? 0 : clamp(a * 0.55, -1.1, 1.15), hub = add(chest, D, 0.12 * K), hands = add(hub, arc(a * (putt ? 1 : 0.9)), 0.3 * K), u = arc(a + hinge), reach = Math.max(0.2, (hub[1] - p[1]) / K / 0.725 - 0.3), head = add(hands, u, reach * K);
        for (const i of [-1, 1]) rod(add(add(chest, T, i * 0.2 * K), D, 0.05 * K), hands, 0.042 * K, f.sleeve); blob(hands, [0.055 * K, 0.055 * K, 0.055 * K], SHOE); rod(hands, head, 0.011 * K, STEEL); blob(head, putt ? [0.055 * K, 0.022 * K, 0.025 * K] : [0.05 * K, 0.035 * K, 0.04 * K], HEAD, -Math.atan2(T[2], T[0])); return head;
      }
      const lift = mood === 'cheer' ? 0.34 : mood === 'sad' ? -0.2 : -0.14 + Math.sin(time * 2 + p[2] * 7) * 0.02; for (const i of [-1, 1]) { const sh = add(chest, side, i * 0.24 * K), h = add(add(add(chest, side, i * (mood === 'cheer' ? 0.36 : 0.32) * K), [0, 1, 0], lift * K), front, 0.08 * K); rod(sh, h, 0.04 * K, f.sleeve); blob(h, [0.05 * K, 0.05 * K, 0.05 * K], SHOE); }
    }

    // ---- One frame
    let trail = [], was = null;
    /** e: everything about this moment of play. See `solidScene` in app.js. */
    function draw(s, e, dt) {
      const b = fresh(s), dpr = Math.min(devicePixelRatio || 1, 2); size = [innerWidth, innerHeight]; const w = Math.round(size[0] * dpr), h = Math.round(size[1] * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const { ground, C } = b, time = e.time, K = e.scale; film(e, dt, ground); const sun = unit([-0.45, 0.78, -0.42]), low = rgb(C.low).map((n) => lerp(n, 0.72, e.cover * 0.6)), mist = e.cover > 0.7 ? 0.0016 : 0.0005;
      gl.viewport(0, 0, w, h); gl.clearColor(...low, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); const common = (p) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.at.cam, false, sight); gl.uniform3fv(p.at.sun, sun); gl.uniform3fv(p.at.low, low); gl.uniform3fv(p.at.eye, view.eye); gl.uniform1f(p.at.mist, mist); if (p.at.time) gl.uniform1f(p.at.time, time); };
      gl.useProgram(heaven.p); { const q = heaven.at; gl.uniform3fv(q.fwd, add(view.f, view.u, -view.t * view.up)); gl.uniform3fv(q.right, view.r.map((n) => n * view.t * view.wide)); gl.uniform3fv(q.top, view.u.map((n) => n * view.t)); gl.uniform3fv(q.sky, rgb(C.sky)); gl.uniform3fv(q.low, low); gl.uniform3fv(q.sea, s.away ? rgb(C.deep) : rgb('#2f9be0')); gl.uniform3fv(q.sun, sun); gl.uniform3fv(q.eye, view.eye); gl.uniform1f(q.time, time); gl.uniform1f(q.cover, e.cover); gl.uniform1f(q.hide, s.away ? 1 : 0); gl.uniform1f(q.height, 0.11); } gl.depthMask(false); gl.bindVertexArray(skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      common(landed); { const q = landed.at; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.turf); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.more); gl.uniform1i(q.turf, 0); gl.uniform1i(q.more, 1); gl.uniform2f(q.size, b.N, b.N + STRIP); for (const k of ['rough', 'deep', 'fair', 'green']) gl.uniform3fv(q[k], rgb(C[k])); gl.uniform2f(q.mow, ...e.mow); gl.uniform1f(q.shore, s.away ? 0 : 1); } gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, 0);

      // Marks on the grass
      const [fx, fy] = e.from, up = K * 0.012 + 0.0015, cup = e.cup; disc(...cup, K * 0.16, [0.09, 0.13, 0.13, 1], ground, up, 18); band(ring(...cup, K * 0.165, ground, up, 24), K * 0.03, [1, 1, 1, 0.9], { close: true });
      if (e.slope) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const g = 0.36, x = (Math.floor(cup[0] / g) + i + 0.5) * g, y = (Math.floor(cup[1] / g) + j + 0.5) * g; if (![[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].every(([p, q]) => G.lieAt(s, x + p, y + q) === 'green')) continue; const t = e.slope(x, y), m = Math.hypot(...t); if (m < 0.015) continue; const u = [t[0] / m, t[1] / m], f = (time * (0.4 + m * 3) + hash(i, j)) % 1, px = x + u[0] * (f - 0.5) * 0.2, py = y + u[1] * (f - 0.5) * 0.2, r = Math.max(0.045, K * 0.2), a = Math.min(1, Math.sin(f * Math.PI) * 1.6) * 0.95, k = m < 0.07 ? [1, 1, 1, a * 0.85] : m < 0.14 ? [1, 0.82, 0.2, a] : [1, 0.38, 0.16, a], P = (q, o) => { const X = px + u[0] * q * r - u[1] * o * r, Y = py + u[1] * q * r + u[0] * o * r; return [X, ground(X, Y) + up, Y]; }; tri(P(1, 0), P(-0.7, 0.62), P(-0.25, 0), k); tri(P(1, 0), P(-0.25, 0), P(-0.7, -0.62), k.map((n, z) => (z < 3 ? n * 0.86 : n))); }
      for (const l of e.lines) band(laid(l.points, ground, up * 1.4), l.wide * K, l.colour, { dash: l.dash * K }); for (const r of e.rings) { disc(r.x, r.y, r.r, [1, 0.9, 0.3, 0.28], ground, up, 36); band(ring(r.x, r.y, r.r, ground, up * 1.5), K * 0.06, [1, 0.35, 0.2, 1], { close: true }); }
      const ball = e.ball || [fx, fy, 0], bg = ground(ball[0], ball[1]), far = Math.hypot(ball[0] - view.eye[0], bg + ball[2] - view.eye[1], ball[1] - view.eye[2]), br = Math.max(K * 0.042, far * 0.0052), by = bg + ball[2] + br; disc(ball[0], ball[1], br * 1.5, [0, 0.08, 0.04, clamp(0.55 - ball[2] * 0.3, 0.22, 0.55)], ground, up * 1.2, 16, true);
      for (const q of e.people) disc(q.x, q.y, K * 0.42, [0, 0.08, 0.04, 0.42], ground, up * 1.1, 18, true); const stance = add([fx, ground(fx, fy), fy], [Math.sin(e.angle), 0, -Math.cos(e.angle)], K * 0.66); if (e.player) disc(stance[0], stance[2], K * 0.44, [0, 0.08, 0.04, 0.42], ground, up * 1.1, 18, true); flush();

      // Everything standing
      common(solid); const ex = view.eye[0], ez = view.eye[2], bx = ball[0] - ex, bz = ball[1] - ez, bl = bx * bx + bz * bz || 1, F = view.f, flatF = Math.hypot(F[0], F[2]) || 1, hides = (q) => { const x = q.x - ex, z = q.z - ez, t = clamp((x * bx + z * bz) / bl, 0, 1); return Math.hypot(x - bx * t, z - bz * t) < 0.42; };
      for (const [id, list] of Object.entries(b.put)) { const tree = TREES.has(id), seen = list.filter((q) => { const x = q.x - ex, z = q.z - ez, d = (x * F[0] + z * F[2]) / flatF; if (d < -1.5 || x * x + z * z > (tree ? 900 : id === 'club' ? 9999 : 300)) return false; const o = Math.abs(x * F[2] - z * F[0]) / flatF; return o < (d + 1.5) * view.t * view.wide * 1.25 + 1.5 && !(KINDS[id]?.tall > 0.4 && hides(q)); }); if (seen.length) copies(model(id, MODELS[id] || ANY), seen, EYE4, tree ? 1 : 0); }
      for (const h2 of s.holes) { const [x, y] = mid(h2.cup), mine = h2.id === e.hole; if (mine && e.noFlag) continue; const d = Math.hypot(x - ex, y - ez); if (!mine && d > 26) continue; const k = Math.max(K * 1.45, d * (mine ? 0.062 : 0.03)), g = ground(x, y), blow = Math.atan2(-e.wind[1], e.wind[0]) + Math.sin(time * 4 + x) * 0.16; rod([x, g, y], [x, g + k, y], k * 0.011, WHITE); const c = Math.cos(blow) * k * 0.36, n = Math.sin(blow) * k * 0.36; copies(CLOTH, [{ ...HERE[0], dye: mine ? rgb('#f0402c') : rgb('#ffb3a6') }], new Float32Array([c, 0, -n, 0, 0, k * 0.27, 0, 0, n, 0, c, 0, x, g + k * 0.72, y, 1])); }
      for (const q of e.people) golfer(q.art, [q.x, ground(q.x, q.y), q.y], K, Math.atan2(fy - q.y, fx - q.x), null, 0, false, q.mood, time);
      if (e.player) { const T = [Math.cos(e.angle), 0, Math.sin(e.angle)]; golfer(e.player, stance, K, e.angle + Math.PI / 2 + (e.mood ? 1.2 : 0.85), e.mood ? null : T, e.swing, e.putt, e.mood, time); }
      blob([ball[0], e.sunk ? bg - br * 0.4 : by, ball[1]], [br, br, br], [1, 1, 1]);

      // The line the ball leaves in the air
      if (e.shot !== was) { was = e.shot; trail = []; } if (e.ball && !e.sunk) { trail = e.shot.path.slice(0, Math.floor(e.at) + 1).slice(-70).filter((_, i) => i % 2 === 0).map((p) => [p[0], ground(p[0], p[1]) + p[2] + br, p[1]]); trail.push([ball[0], by, ball[1]]); if (trail.length > 2) band(trail, br * 1.15, e.over ? [1, 0.45, 0.2, 0.85] : [1, 1, 0.75, 0.85], { fade: 1 }); } flush(); gl.bindVertexArray(null);
    }

    /** The hole from above, turned so that play runs up the picture. Returns how to read a point on it. */
    function plan(c, s, e) {
      const b = fresh(s), q = c.getContext('2d'), M = 12; if (!b.plan) { const im = document.createElement('canvas'), W = b.N * M, n = CELLS / M; im.width = im.height = W; const x = im.getContext('2d'), d = x.createImageData(W, W), K2 = { r: rgb(b.C.deep), f: rgb(b.C.fair), g: rgb(b.C.green), s: [0.98, 0.9, 0.7], w: [0.2, 0.6, 0.9], t: rgb(b.C.leaf).map((v) => v * 0.8) }; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const p = ((j * n + STRIP * CELLS) * b.W + i * n) * 4, A = b.A, k = A[p + 3] > 127 ? K2.w : A[p + 2] > 127 ? K2.s : A[p + 1] > 127 ? K2.g : A[p] > 127 || b.B[p] > 127 ? K2.f : b.B[p + 2] > 110 ? K2.t : K2.r; d.data.set([k[0] * 255, k[1] * 255, k[2] * 255, 255], (j * W + i) * 4); } x.putImageData(d, 0, 0); b.plan = im; }
      const [tx, ty] = e.tee, [cx, cy] = e.cup, W = c.width, H = c.height, dx = cx - tx, dy = cy - ty, L = Math.hypot(dx, dy) || 1, turn = -Math.PI / 2 - Math.atan2(dy, dx), z = Math.min((H - 46) / Math.max(L, 2), e.wide ? (W / 2 - 16) / Math.max(e.wide, 0.8) : 99, 60), mx = (tx + cx) / 2, my = (ty + cy) / 2;
      q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = b.s.away ? '#2c6e32' : '#2f9be0'; q.fillRect(0, 0, W, H); q.translate(W / 2, H / 2 + 6); q.rotate(turn); q.scale(z, z); q.translate(-mx, -my); q.imageSmoothingEnabled = true; q.drawImage(b.plan, 0, 0, b.N, b.N); const cos = Math.cos(turn), sin = Math.sin(turn), to = (x, y) => [W / 2 + ((x - mx) * cos - (y - my) * sin) * z, H / 2 + 6 + ((x - mx) * sin + (y - my) * cos) * z]; q.setTransform(1, 0, 0, 1, 0, 0);
      const path = (pts) => { q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...to(...p))); }; q.lineCap = 'round'; if (e.line) { path(e.line); q.lineWidth = 3; q.strokeStyle = '#ffffff'; q.setLineDash([2, 6]); q.stroke(); q.setLineDash([]); } for (const r of e.rings) { q.beginPath(); q.arc(...to(r.x, r.y), Math.max(5, r.r * z), 0, TAU); q.lineWidth = 2.5; q.strokeStyle = '#ff5a33'; q.fillStyle = '#ffe36a66'; q.fill(); q.stroke(); }
      const [a, d] = to(cx, cy); q.fillStyle = '#ffffff'; q.fillRect(a - 1, d - 17, 2.5, 17); q.fillStyle = '#f0402c'; q.beginPath(); q.moveTo(a + 1, d - 18); q.lineTo(a + 13, d - 13); q.lineTo(a + 1, d - 8); q.fill(); const [u, v] = to(...(e.ball || e.from)); q.beginPath(); q.arc(u, v, 5, 0, TAU); q.fillStyle = '#ffffff'; q.strokeStyle = '#26343a'; q.lineWidth = 2; q.fill(); q.stroke();
      return (x, y) => { const X = (x - W / 2) / z, Y = (y - H / 2 - 6) / z; return [mx + X * cos + Y * sin, my - X * sin + Y * cos]; };
    }
    return { draw, plan, spot, ground: (x, y) => (built ? built.ground(x, y) : 0), cut: () => { view.set = false; }, view, get size() { return { models: ready.size, land: built?.n || 0 }; } };
  }
  Object.assign(G, { stage });
})();
