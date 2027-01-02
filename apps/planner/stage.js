// The course in 3D, for playing on. It draws the same land, holes and shots as the map does, and decides nothing itself.
// One tile is one unit. x runs east, z runs south (the map's y) and y is up.
(() => {
  const G = globalThis.G, { KINDS, TREES, mid } = G;
  const STEP = 0.14, CELLS = 12, GRID = 4, STRIP = 10, BEACH = 2, WILD = 14, TILT = 0.6; // STEP: height of one step of land. CELLS: samples of turf to a tile. GRID: corners to a tile
  const TAU = Math.PI * 2, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hash = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const m = Math.hypot(...a) || 1; return a.map((n) => n / m); };
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

  // ---- Colours. Brighter and smoother than the map's
  const TURF = {
    spring: { rough: '#46a945', deep: '#35933f', fair: '#6fcb50', green: '#98e070', leaf: '#35a24a', blossom: '#ffa6c9', sky: '#3f9df0', low: '#cfeeff' }, summer: { rough: '#3f9f41', deep: '#2f8a3b', fair: '#66c34a', green: '#8fdb66', leaf: '#2b9644', blossom: '#4db457', sky: '#2f90ee', low: '#c4e9ff' },
    autumn: { rough: '#9aa53f', deep: '#838f37', fair: '#b4cc50', green: '#c9e06a', leaf: '#4c8a3a', blossom: '#ee6b35', sky: '#4f9fe0', low: '#ffe9cf' }, winter: { rough: '#dcebee', deep: '#c6dbe2', fair: '#b9dfae', green: '#c9eebc', leaf: '#3f7f5a', blossom: '#e9eef2', sky: '#8fc0e6', low: '#f2f8fc' },
  }, PLACE = {
    links: { rough: '#c4b367', deep: '#aa944e', fair: '#97b858', green: '#b7d872', sky: '#759bc3', low: '#dbe6eb' },
    heron: { rough: '#549447', deep: '#346f44', fair: '#79c147', green: '#a4dd68', leaf: '#24724a', sky: '#36a0d6', low: '#cefbf0' },
    pines: { rough: '#b9a461', deep: '#94854e', fair: '#81b152', green: '#a8cf69', leaf: '#246340', sky: '#569dcc', low: '#ffefd3' },
    pacific: { rough: '#94aa59', deep: '#738d47', fair: '#72b957', green: '#a7d873', leaf: '#28684e', sky: '#428fd2', low: '#d6edf2' }, dunes: { rough: '#cdbf78', deep: '#b9aa68' }, highland: { rough: '#6a9f50', deep: '#568744' }, azalea: { rough: '#379a42', deep: '#2b8339', fair: '#62c34b', green: '#93df69' } };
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
      if (shore < -.5) {
        float cliff = (1. - smoothstep(.72, .96, N.y)) * smoothstep(.05, .42, a.a);
        c = mix(c, vec3(.55,.42,.31) * (.7 + noise(p * 8.) * .5), cliff);
        wet *= 1. - smoothstep(-.74, -.66, vP.y);
      }
      vec3 L = lit(c, N);
      if (wet > 0.) { vec2 q = p * 5.; float r = noise(q + time * .35) + noise(q * 1.9 - time * .5) * .5; vec3 v = normalize(eye - vP); vec3 s = mix(shore < -.5 ? vec3(.10,.50,.64) : vec3(.16,.56,.86), low, pow(1. - max(v.y, 0.), 3.) * .7); s += smoothstep(1.08, 1.18, r) * .35;
        float surf = shore < -.5 ? .9 + .08 * sin(time * 2. + n * 6.) : .66 + .05 * sin(time + n * 8.);
        s = mix(s, vec3(.93,.98,1.), (1. - smoothstep(.56, surf, a.a)) * .75); L = mix(L, s, wet); }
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

  const WIPE_F = `#version 300 es
    precision lowp float; in vec2 v; out vec4 o; void main(){ o = vec4(v, 0., 1.); }`;

  // ---- The hole. At putting scale the opening matches the capture radius, about 2.53 ball widths.
  const PUTT_SCALE = 0.3, CUP = { wide: G.CUP / PUTT_SCALE, deep: 0.2, ball: 0.042 }, sunk = new WeakMap();
  /** How a holed ball goes in: over the edge, down, off the far wall and to rest on the bottom. One place for each thirtieth of a second. */
  function sink(shot, cup, K) {
    if (sunk.has(shot)) return sunk.get(shot); const R = K * CUP.wide, r = K * CUP.ball, D = K * CUP.deep, p = shot.path, a = p.at(-2) || p.at(-1), b = p.at(-3) || a, out = []; let x = a[0] - cup[0], y = a[1] - cup[1], z = 0, vx = a[0] - b[0], vy = a[1] - b[1], vz = 0, over = false; const pace = clamp(Math.hypot(vx, vy), K * 0.035, R - r);
    for (let i = 0; i < 46; i++) {
      const d = Math.hypot(x, y);
      if (!over && d > R - r) {
        const m = Math.hypot(vx, vy) || 1;
        vx = (vx / m) * 0.35 - (x / d) * 0.65; vy = (vy / m) * 0.35 - (y / d) * 0.65;
        const n = Math.hypot(vx, vy); vx *= pace / n; vy *= pace / n;
      } else {
        over = true; vz -= K * 0.013; z += vz;
        if (z < -D) { z = -D; vz = vz < -K * 0.03 ? -vz * 0.32 : 0; vx *= 0.6; vy *= 0.6; }
      }
      x += vx; y += vy;
      const wall = Math.hypot(x, y);
      if (over && wall > R - r) {
        const nx = x / wall, ny = y / wall, speed = vx * nx + vy * ny;
        x = nx * (R - r); y = ny * (R - r);
        vx = (vx - 1.6 * speed * nx) * 0.6; vy = (vy - 1.6 * speed * ny) * 0.6;
      }
      out.push([cup[0] + x, cup[1] + y, z]);
    } sunk.set(shot, out); return out;
  }
  /** How far a ball has turned by each moment of a shot, so that you can see it spin: backwards in the air, forwards as it rolls. */
  const turned = new WeakMap(); function turning(shot, size) {
    if (turned.has(shot)) return turned.get(shot); const c = G.CLUBS[shot.club], down = G.landing(shot), back = c.putt ? 0 : (0.16 + Math.min(1, c.spin / 1.6) * 0.3) * (1 + (shot.spin || 0) * 0.75), o = new Float32Array(shot.path.length); for (let i = 1; i < o.length; i++) { const p = shot.path[i], q = shot.path[i - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]), roll = Math.min(0.6, (d / size) * 0.22), t = i < down ? 0 : Math.min(1, (i - down) / 14); o[i] = o[i - 1] + lerp(-back, roll, c.putt ? 1 : t); } turned.set(shot, o); return o;
  }
  /** Heights on a green as colours: blue is low, red is high. t runs from -1 to 1, and 0 is level with the hole. */
  const HEAT = [[0.1, 0.3, 0.95], [0.1, 0.72, 0.98], [0.72, 0.95, 0.42], [1, 0.68, 0.12], [0.93, 0.16, 0.12]], heatOf = (t) => { const v = clamp(t, -1, 1) * 2 + 2, i = Math.min(3, Math.floor(v)); return [0, 1, 2].map((n) => lerp(HEAT[i][n], HEAT[i + 1][n], v - i)); };

  /** Sets the stage on a canvas. Returns null where the browser can't draw in 3D. */
  function stage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' }); if (!gl) return null;
    const SLOTS = ['pos', 'dir', 'col', 'put', 'dye'];
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } SLOTS.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); } return { p, at }; };
    const solid = program(SOLID_V, SOLID_F), landed = program(LAND_V, LAND_F), heaven = program(SKY_V, SKY_F), flat = program(FLAT_V, FLAT_F), wipe = program(SKY_V, WIPE_F);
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
      const swell = blur(blur(raw[1], 5), 4), tilted = (x, y) => { const m = sample(swell, x, y); if (m < 0.03) return 0; let best = null, near = 5; for (const h of s.holes) { const c = mid(h.cup), d = Math.hypot(c[0] - x, c[1] - y); if (d < near) { near = d; best = h; } } return best ? clamp(G.elev(s, best, x, y, best.contour?.shared ? best.contour.at : undefined), -0.3, 0.3) * TILT * m * m * (3 - 2 * m) : 0; }; // greens lean the way putts roll, only more so, to be seen
      const sample = (v, x, y) => { const i = clamp(Math.floor(x * CELLS), 0, W - 1), j = clamp(Math.floor((y + STRIP) * CELLS), 0, H - 1); return x < 0 || x >= N || y < -STRIP || y >= N ? 0 : v[j * W + i]; };
      const low = s.away ? 0 : 1, lift = (x, y) => (y < 0 && !s.away ? 0 : G.lift(s, clamp(x, 0, N - 0.01), clamp(y, 0, N - 0.01))) * STEP, height = (x, y) => { const e = Math.max(-x, x - N, y - N, -STRIP - y); return lift(x, y) + tilted(x, y) - clamp(sample(soft[2], x, y) * 1.3 - 0.3, 0, 1) * 0.045 - clamp(sample(soft[3], x, y) * 1.3 - 0.3, 0, 1) * 0.05 - (low && e > 0 ? Math.min(0.5, e * 0.3) : 0); };
      const stand = (id, x, y, turn, size, dye = [1, 1, 1]) => (put[id] ||= []).push({ x, z: y, y: height(x, y), turn, size, dye }), C = paletteOf(s), warm = rgb(C.leaf), bloom = rgb(C.blossom), gold = Math.floor((s.month % 12) / 3) === 2 ? rgb('#ffc933') : rgb('#8fd062'), pale = rgb('#86cf6e');
      const plant = (k, x, y, px, py) => { const v = 0.92 + hash(px, py) * 0.18, dye = (k === 'maple' ? bloom : k === 'ginkgo' ? gold : k === 'birch' ? pale : warm).map((c) => Math.min(1, c * (0.92 + hash(py, px) * 0.16))); stand(k, x, y, hash(px, py, 2) * TAU, TREES.has(k) ? v * (KINDS[k].tall / 1.4) : 1, dye); drop(x + 0.1, y + 0.08, TREES.has(k) ? 0.6 : 0.5, TREES.has(k) ? 1 : 0.55); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = s.grid[G.at(x, y)], id = OF_TILE(k); if (!id) continue; if (TREES.has(k) || k === 'hedge') plant(k, x + 0.5, y + 0.5, x, y); else { const side = k === 'bridge' && s.grid[G.at(x, Math.max(0, y - 1))] === 'bridge' ? Math.PI / 2 : 0; stand(id, x + 0.5, y + 0.5, k === 'bridge' ? side : KINDS[k].group === 'Shops' ? 0 : Math.floor(hash(x, y) * 4) * Math.PI / 2, 1); if (KINDS[k].tall) drop(x + 0.58, y + 0.56, 0.5, 0.8); } }
      if (s.away && !s.coast && s.site !== 'links') for (let y = -WILD; y < N + WILD; y++) for (let x = -WILD; x < N + WILD; x++) if ((x < 0 || y < (s.away ? -1 : 0) || x >= N || y >= N) && hash(x, y, 5) < 0.62) plant('pine', x + 0.3 + hash(x, y, 6) * 0.4, y + 0.3 + hash(x, y, 7) * 0.4, x, y);
      const [hw, hd] = G.hallSize(s); stand('club', hw / 2, -Math.min(hd, 6) / 2 - 0.6, 0, clamp(hw / 3.4, 1, 2.2)); for (const h of s.holes) for (const i of [-1, 1]) { const [x, y] = mid(h.tee), p = G.pointOn(h, 0.06), a = Math.atan2(p[1] - y, p[0] - x); stand('peg', x + Math.cos(a) * 0.06 - Math.sin(a) * 0.17 * i, y + Math.sin(a) * 0.06 + Math.cos(a) * 0.17 * i, 0, 1); }
      const dark = blur(shade, 1); for (let i = 0; i < W * H; i++) { const p = i * 4; A[p] = soft[0][i] * 255; A[p + 1] = soft[1][i] * 255; A[p + 2] = soft[2][i] * 255; A[p + 3] = soft[3][i] * 255; B[p] = soft[4][i] * 255; B[p + 1] = soft[5][i] * 255; B[p + 2] = Math.min(1, dark[i]) * 255; B[p + 3] = soft[6][i] * 255; }
      const sheet = (data, old) => { const t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
      const edge = s.coast ? 0 : s.away ? WILD : BEACH, x0 = -edge, y0 = -STRIP - edge, w = (N + edge * 2) * GRID + 1, h = (N + STRIP + edge * 2) * GRID + 1, v = new Float32Array(w * h * 6), z = new Float32Array(w * h), ix = new Uint32Array((w - 1) * (h - 1) * 6);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) z[j * w + i] = height(x0 + i / GRID, y0 + j / GRID); for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p += 6) { const q = j * w + i, n = unit([(z[j * w + Math.max(0, i - 1)] - z[j * w + Math.min(w - 1, i + 1)]) * GRID / 2, 1, (z[Math.max(0, j - 1) * w + i] - z[Math.min(h - 1, j + 1) * w + i]) * GRID / 2]); v.set([x0 + i / GRID, z[q], y0 + j / GRID, ...n], p); }
      for (let j = 0, p = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; ix.set([q, q + w, q + 1, q + 1, q + w, q + w + 1], p); p += 6; }
      const old = built, vao = old?.vao || gl.createVertexArray(); gl.bindVertexArray(vao); if (old) { gl.deleteBuffer(old.vb); gl.deleteBuffer(old.ib); } const vb = buffer(v); wire(0, 3, 6, 0); wire(1, 3, 6, 3); const ib = buffer(ix, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      const ground = (x, y) => { const a = clamp((x - x0) * GRID, 0, w - 1.001), b = clamp((y - y0) * GRID, 0, h - 1.001), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = j * w + i; return f + g < 1 ? z[q] + (z[q + 1] - z[q]) * f + (z[q + w] - z[q]) * g : z[q + w + 1] + (z[q + w] - z[q + w + 1]) * (1 - f) + (z[q + 1] - z[q + w + 1]) * (1 - g); };
      if (old?.sheet) { gl.deleteBuffer(old.sheet.vb); gl.deleteVertexArray(old.sheet.vao); } built = { s, rev: s.rev, sheet: null, cups: String(s.holes.map((h) => h.cup)), month: s.month, N, W, H, turf: sheet(A, old?.turf), more: sheet(B, old?.more), A, B, vao, vb, ib, n: ix.length, put, ground, C, plan: null };
    }
    const fresh = (s) => { if (!built || built.s !== s || built.rev !== s.rev || Math.floor(built.month / 3) !== Math.floor(s.month / 3) || built.N !== G.N || built.cups !== String(s.holes.map((h) => h.cup))) build(s); return built; };
    /** The green you're on, coloured by height with a grid laid over it. Kept until the course changes. */
    function sheetOf(b, e) {
      if (b.sheet?.id === e.hole) return b.sheet; if (b.sheet) { gl.deleteBuffer(b.sheet.vb); gl.deleteVertexArray(b.sheet.vao); } const C2 = 0.1, M = 90, x0 = Math.round(e.cup[0] / 0.3) * 0.3 - (M * C2) / 2, y0 = Math.round(e.cup[1] / 0.3) * 0.3 - (M * C2) / 2, on = (x, y) => { const a = x * CELLS - 0.5, c = (y + STRIP) * CELLS - 0.5, i = Math.floor(a), j = Math.floor(c), f = a - i, g = c - j, A = (p, q) => (p < 0 || q < 0 || p >= b.W || q >= b.H ? 0 : b.A[(q * b.W + p) * 4 + 1]); const v = (lerp(lerp(A(i, j), A(i + 1, j), f), lerp(A(i, j + 1), A(i + 1, j + 1), f), g) / 255 - 0.42) / 0.2; return clamp(v, 0, 1); };
      const grid = [], v = []; let most = 0.03; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = x0 + i * C2, y = y0 + j * C2, a = on(x, y), z = a > 0 ? e.elev(x, y) : 0; if (a > 0.5) most = Math.max(most, Math.abs(z)); grid.push([x, y, a, z]); } { const mine = new Uint8Array(grid.length), mid2 = (M / 2) * (M + 2), todo = [mid2]; mine[mid2] = 1; while (todo.length) { const i = todo.pop(), x = i % (M + 1); for (const [n, ok] of [[i - 1, x > 0], [i + 1, x < M], [i - M - 1, i > M], [i + M + 1, i < grid.length - M - 1]]) if (ok && !mine[n] && grid[n][2] > 0) { mine[n] = 1; todo.push(n); } } most = 0.03; grid.forEach((q, i) => { if (!mine[i]) q[2] = 0; else if (q[2] > 0.5) most = Math.max(most, Math.abs(q[3])); }); } // only the green round this hole, not the one next door
      const im = document.createElement('canvas'); im.width = im.height = M + 1; const q = im.getContext('2d'), d = q.createImageData(M + 1, M + 1);
      const points = grid.map(([x, y, a, z], i) => { const c = heatOf(z / most); d.data.set([c[0] * 255, c[1] * 255, c[2] * 255, a * 205], i * 4); return [x, b.ground(x, y) + 0.003, y, ...c, a * 0.66]; }); q.putImageData(d, 0, 0);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const p = [0, 1, M + 1, M + 2].map((n) => points[j * (M + 1) + i + n]); if (!p.some((n) => n[6] > 0)) continue; v.push(...p[0], ...p[1], ...p[2], ...p[1], ...p[3], ...p[2]); }
      const thin = 0.007; for (let j = 0; j <= M; j += 3) for (let i = 0; i < M; i++) for (const k of [0, 1]) { const at = (n) => (k ? points[n * (M + 1) + j] : points[j * (M + 1) + n]), a = at(i), c = at(i + 1); if (a[6] + c[6] < 0.2) continue; const w = (p, o) => [p[0] + (k ? o : 0), p[1] + 0.002, p[2] + (k ? 0 : o), 1, 1, 1, p[6] * 0.75]; v.push(...w(a, thin), ...w(a, -thin), ...w(c, -thin), ...w(a, thin), ...w(c, -thin), ...w(c, thin)); }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(new Float32Array(v)); wire(0, 3, 7, 0); wire(2, 4, 7, 3); gl.bindVertexArray(null); return (b.sheet = { id: e.hole, vao, vb, n: v.length / 7, im, x0: x0 - C2 / 2, y0: y0 - C2 / 2, wide: (M + 1) * C2 });
    }

    // ---- The camera
    const view = { eye: [0, 1, 0], at: [1, 0, 0], set: false, held: 0 }; let proj, sight = EYE4, size = [1, 1], flatList = [];
    const look = (eye, at) => { const f = unit(sub(at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f); view.f = f; view.r = r; view.u = u; return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]); };
    /** Where a point in the world falls on the screen, or null when it's behind us. */
    const spot = (x, y, z) => { const c = [0, 1, 3].map((r) => sight[r] * x + sight[4 + r] * y + sight[8 + r] * z + sight[12 + r]); return c[2] > 0 ? [(c[0] / c[2] * 0.5 + 0.5) * size[0], (0.5 - c[1] / c[2] * 0.5) * size[1], c[2]] : null; };
    function film(e, dt, ground) {
      const cup0 = e.cup, F = [Math.cos(e.angle), 0, Math.sin(e.angle)], R = [-F[2], 0, F[0]], K = e.scale, near = Math.pow(0.8, e.closer || 0), [bx, by] = e.from, wide = size[0] / size[1], tall = wide < 0.8 ? 1.5 : 1; let eye, at, pace = 5;
      const behind = () => {
        if (e.putt) {
          // Sight straight down the putter face. Keep the framing steady when only power changes.
          const zoom = clamp(near, 0.7, 1.5), back = K * (wide < 0.8 ? 3.6 : 2.9) * zoom;
          const eye = add([bx, 0, by], F, -back), at = add([bx, 0, by], F, Math.min(G.span(e.from, cup0), K * 3));
          eye[1] = Math.max(ground(bx, by), ground(eye[0], eye[2])) + back * 0.42;
          at[1] = ground(at[0], at[2]) + K * 0.09;
          return [eye, at];
        }
        const back = K * 4.5 * near * tall, side = K * 0.55, p = [bx - F[0] * back + R[0] * side, 0, by - F[2] * back + R[2] * side];
        p[1] = Math.max(ground(bx, by), ground(p[0], p[2])) + K * 2.15 * near * tall; const on = Math.min(e.far, K * 9), t = [bx + F[0] * on, 0, by + F[2] * on]; t[1] = lerp(ground(bx, by), ground(t[0], t[2]), 0.75) - K * 0.35; return [p, t]; };
      if (e.fixedPutt) {
        // Keep the entire address view, including its HUD offset, unless the viewport changes.
        if (view.set && view.wide === wide) return;
        view.set = false;
        [eye, at] = behind();
      } else if (e.eyes) { // looking about: from where you stand, or round the flag
        const { yaw, pitch, far } = e.eyes, D = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)]; pace = 9;
        if (e.eyes.at === 'green') { const d = 2.1 * far * (wide < 0.8 ? 1.4 : 1); eye = [cup0[0] - D[0] * d, ground(...cup0) + D[1] * d, cup0[1] - D[2] * d]; at = [cup0[0], ground(...cup0), cup0[1]]; } else { eye = [bx, ground(bx, by) + K * 1.9, by]; at = add(eye, D, 2); }
      } else if (e.ball && e.putt) {
        // Hold through impact, then track along the stroke axis so a break or lip-out never spins the camera.
        [eye, at] = behind();
        const [x, y] = e.ball, follow = ease((e.strokeAt - 4) / 20);
        const ahead = (cup0[0] - x) * F[0] + (cup0[1] - y) * F[2];
        const close = ease(1 - Math.max(0, ahead) / (K * 3.5)), zoom = clamp(near, 0.8, 1.35);
        const back = K * lerp(2.55 * zoom, 1.8, close);
        const chase = add([x, 0, y], F, -back);
        chase[1] = Math.max(ground(x, y), ground(chase[0], chase[2])) + K * lerp(0.95 * zoom, 1.05, close);
        const target = add([x, 0, y], F, K * lerp(1.65, 0.1, close));
        target[1] = ground(target[0], target[2]) + K * lerp(0.08, 0, close);
        eye = eye.map((v, i) => lerp(v, chase[i], follow));
        at = at.map((v, i) => lerp(v, target[i], follow));
        pace = 7;
      } else if (e.ball && e.shot) { // the ball is away: hold for a moment, then go after it
        const [x, y, z] = e.ball, g = ground(x, y) + z, p = e.shot.path, a = p[0], b = p.at(-1), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, U = [(b[0] - a[0]) / d, 0, (b[1] - a[1]) / d];
        if (e.at < 16) { [eye] = behind(); at = [x + U[0] * 0.8, lerp(g, ground(x, y), 0.2), y + U[2] * 0.8]; pace = 7; }
        else { const back = 1.15 * near * tall, end = clamp((e.at - p.length * 0.55) / (p.length * 0.45), 0, 1), q = back * (1 - end * 0.35); eye = [x - U[0] * q + U[2] * 0.12, 0, y - U[2] * q - U[0] * 0.12]; eye[1] = Math.max(ground(eye[0], eye[2]) + 0.16, lerp(g + 0.3, ground(x, y) + 0.55, end)); at = [x + U[0] * 0.5, lerp(g, ground(x, y), 0.4), y + U[2] * 0.5]; pace = 3.2; }
      } else [eye, at] = behind();
      if (!view.set || Math.hypot(...sub(view.eye, eye)) > (e.ball ? 99 : 14)) { view.eye = eye; view.at = at; view.set = true; } const k = 1 - Math.exp(-dt * pace); view.eye = view.eye.map((n, i) => n + (eye[i] - n) * k); view.at = view.at.map((n, i) => n + (at[i] - n) * Math.min(1, k * 1.25)); view.eye[1] = Math.max(view.eye[1], ground(view.eye[0], view.eye[2]) + 0.06);
      view.lens = lerp(view.lens || 1, e.eyes?.at === 'ball' ? e.eyes.far * 1.15 : 1, k); const t = Math.tan(0.44 * (wide < 0.8 ? 1.15 : 1)) * view.lens, n = 0.02, f = 140; proj = new Float32Array([1 / (t * wide), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); const place = look(view.eye, view.at); sight = times(proj, place);
      // Slide the picture up when the panel at the bottom would cover the ball, and hold it there until the ball is away
      const gone = e.ball && e.shot && !e.putt && e.at >= 16, [hx, hy] = e.ball && e.putt ? e.ball : e.from, here = gone ? null : spot(hx, ground(hx, hy), hy), want = here && e.floor && !e.eyes ? clamp((here[1] - e.floor) / size[1] * 2, 0, 0.9) : 0; view.up = (view.up || 0) + (want - (view.up || 0)) * (view.up === undefined ? 1 : 1 - Math.exp(-dt * 4)); proj[9] = -view.up; sight = times(proj, place); view.t = t; view.wide = wide;
    }

    // ---- Flat things lying on the grass or hanging in the air
    const tri = (a, b, c, k) => { for (const p of [a, b, c]) flatList.push(...p, ...k); };
    function ribbon(points, width, colour) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], t = i / points.length;
        const side = unit(cross(sub(b, a), sub(view.eye, a))), w = width * (0.25 + 0.75 * t) / 2;
        const k = [colour[0], colour[1], colour[2], colour[3] * t];
        tri(add(a, side, w), add(a, side, -w), add(b, side, -w), k);
        tri(add(a, side, w), add(b, side, -w), add(b, side, w), k);
      }
    }
    const ring = (x, y, r, ground, up, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, p = x + Math.cos(a) * r, q = y + Math.sin(a) * r; return [p, ground(p, q) + up, q]; });
    function disc(x, y, r, k, ground, up, n = 20, soft = false) { const e = ring(x, y, r, ground, up, n), c = [x, ground(x, y) + up, y]; e.forEach((p, i) => { const q = e[(i + 1) % n]; if (!soft) return tri(c, q, p, k); flatList.push(...c, ...k, ...q, k[0], k[1], k[2], 0, ...p, k[0], k[1], k[2], 0); }); }
    function flush(p) { if (!flatList.length) return; const v = new Float32Array(flatList); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.at.cam, false, sight); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7); gl.depthMask(true); gl.disable(gl.BLEND); flatList = []; }

    /** Cuts the hole into the green: a way through the grass, then the walls and the floor below it. */
    function pit([x, y], R, D, ground, up) {
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); disc(x, y, R, [0, 0, 0, 1], ground, up, 36); flush();
      gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.ALWAYS); gl.useProgram(wipe.p); gl.bindVertexArray(skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); gl.colorMask(true, true, true, true);
      const n = 36, g = ground(x, y), floor2 = g - D, lip = 0.2, P = (i, h) => { const a = (i / n) * TAU, u = x + Math.cos(a) * R, v = y + Math.sin(a) * R; return [u, h > 0 ? ground(u, v) + up : lerp(g, floor2, -h), v]; }, paint = (a, b, c, d, k, m) => { for (const [p, q] of [[a, k], [b, k], [c, m], [b, k], [d, m], [c, m]]) flatList.push(...p, ...q); };
      for (let i = 0; i < n; i++) flatList.push(x, floor2, y, 0.16, 0.19, 0.2, 1, ...P(i, -1), 0.07, 0.09, 0.1, 1, ...P(i + 1, -1), 0.07, 0.09, 0.1, 1);
      for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, cos = Math.cos(a), sin = Math.sin(a); if ((view.eye[0] - x - cos * R) * cos + (view.eye[2] - y - sin * R) * sin > 0) continue; const s = 0.62 + 0.38 * clamp(cos * 0.7 + sin * 0.7, -0.6, 1), E = [0.36 * s, 0.25 * s, 0.14 * s, 1], W = [0.97 * s, 0.97 * s, 0.94 * s, 1], B = [0.34 * s, 0.37 * s, 0.38 * s, 1]; paint(P(i, 1), P(i + 1, 1), P(i, -lip), P(i + 1, -lip), E, E); paint(P(i, -lip), P(i + 1, -lip), P(i, -1), P(i + 1, -1), W, B); }
      flush(); gl.disable(gl.STENCIL_TEST);
      const rim = ring(x, y, R * 1.08, ground, up, n), white = [1, 1, 1, 0.95];
      for (let i = 0; i < n; i++) paint(P(i, 1), P(i + 1, 1), rim[i], rim[(i + 1) % n], white, white);
      flush();
    }

    // ---- Drawing solids
    function copies(m, list, own = EYE4, sway = 0) { if (!list.length) return; const v = new Float32Array(list.length * 8); list.forEach((q, i) => v.set([q.x, q.y, q.z, q.turn || 0, q.dye[0], q.dye[1], q.dye[2], q.size], i * 8)); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.copies); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(solid.at.own, false, own); gl.uniform1f(solid.at.sway, sway); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, list.length); }
    const ROD = model('rod', () => new Shape().tube([0, 0, 0], [0, 1, 0], 1, 1, LEAF, 9)), BALL = model('ball', () => new Shape().ball([0, 0, 0], [1, 1, 1], LEAF, 14)), MARKED = model('marked', () => { const q = new Shape().ball([0, 0, 0], [1, 1, 1], LEAF, 20); for (let i = 0; i < q.v.length; i += 10) { const [a, b, c] = q.v.slice(i + 3, i + 6); if (Math.abs(b) < 0.17) q.v.splice(i + 6, 4, 0.93, 0.22, 0.18, 1); else if (b > 0.9 || Math.hypot(a - 0.7, c) < 0.35) q.v.splice(i + 6, 4, 0.13, 0.42, 0.85, 1); } return q; }), CLOTH = model('cloth', () => { const q = new Shape(); for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i / 8, b = (i + 1) / 8, P = (t, v) => [t, v ? 1 - t * 0.28 : t * 0.28, 0]; const v = s > 0 ? [P(a, 0), P(b, 0), P(b, 1), P(a, 0), P(b, 1), P(a, 1)] : [P(a, 0), P(b, 1), P(b, 0), P(a, 0), P(a, 1), P(b, 1)]; for (const p of v) q.corner(p, [0, 0.2, s], LEAF); } return q; });
    const HERE = [{ x: 0, y: 0, z: 0, turn: 0, size: 1, dye: [1, 1, 1] }];
    /** A rod between two points, and a ball at one. */
    function rod(a, b, r, dye, r2 = r) { const d = sub(b, a), len = Math.hypot(...d) || 1e-5, u = d.map((n) => n / len), s = unit(cross(u, Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), t = cross(s, u); copies(ROD, [{ ...HERE[0], dye }], new Float32Array([s[0] * r, s[1] * r, s[2] * r, 0, ...d, 0, t[0] * r2, t[1] * r2, t[2] * r2, 0, ...a, 1])); }
    const blob = (p, [rx, ry, rz], dye, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); copies(BALL, [{ ...HERE[0], dye }], new Float32Array([rx * c, 0, -rx * s, 0, 0, ry, 0, 0, rz * s, 0, rz * c, 0, ...p, 1])); };
    /** The ball, turned by an angle about the way it's going, with a stripe round it that shows the spin. */
    const ballAt = (p, r, way, a) => { const X = [-Math.sin(way), 0, Math.cos(way)], c = Math.cos(a), s = Math.sin(a), Y = [Math.cos(way) * s, c, Math.sin(way) * s], Z = cross(X, Y), o = (q) => q.map((n) => n * r); copies(MARKED, HERE, new Float32Array([...o(Y), 0, ...o(X), 0, ...o(Z), 0, ...p, 1])); };
    // What's on the end of each club: how big, as long, high and deep, and what colour
    const HEADS = [[[0.088, 0.052, 0.072], rgb('#27333c')], [[0.07, 0.042, 0.056], rgb('#7c3a2a')], [[0.056, 0.046, 0.015], rgb('#c3ced5')], [[0.052, 0.06, 0.018], rgb('#e4cf9a')], [[0.07, 0.024, 0.032], rgb('#3a4a54')]], GRIP = rgb('#222c33'), SHAFT = [1.06, 1.03, 1, 0.97, 1];
    const SHOE = rgb('#fffaf0'), LEGS = rgb('#2f4a58'), STEEL = rgb('#cfd8dd');
    function translucentGolfer(draw) {
      // Blend only the nearest surface so overlapping limbs and the back of the cap don't darken the figure.
      gl.colorMask(false, false, false, false); draw();
      gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL);
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.45); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      draw();
      gl.disable(gl.BLEND); gl.depthFunc(gl.LESS);
    }
    /**
     * A golfer. p: feet. face: the way the body points, in radians. swing: 0 at the ball, above it going back and below it following through.
     */
    function golfer(name, p, K, face, aimed, swing, putt, mood, time, club = 0) {
      const f = figure(name), up = mood === 'cheer' ? Math.abs(Math.sin(time * 9 + p[0] * 5)) * 0.16 : 0, sag = mood === 'sad' ? 0.04 : 0, T = aimed || [Math.cos(face + Math.PI / 2), 0, Math.sin(face + Math.PI / 2)], D = [T[2] * -1, 0, T[0]], base = add(p, [0, 1, 0], up * K), breathe = 1 + Math.sin(time * 2.2 + p[0] * 9) * 0.008, twist = aimed ? clamp(swing, -2.2, 2.2) * (putt ? 0.16 : 0.3) : 0;
      const c = Math.cos(Math.PI / 2 - face + twist), s = Math.sin(Math.PI / 2 - face + twist), lean = aimed ? (putt ? 0.3 : 0.16) : 0; // the figure is drawn facing z
      const own = new Float32Array([K * c, 0, -K * s, 0, K * s * lean, K * breathe * (1 - sag), K * c * lean, 0, K * s, 0, K * c, 0, ...base, 1]);
      const side = T, front = aimed ? D : [Math.cos(face), 0, Math.sin(face)], chest = add(base, [0, 1, 0], 0.46 * K);
      let hands;
      if (aimed) { // both hands on the club, swung in a tilted circle about the shoulders
        const V0 = unit(add(D.map((n) => n * 0.95), [0, -1, 0])), arc = (a) => [0, 1, 2].map((i) => V0[i] * Math.cos(a) - T[i] * Math.sin(a)), a = putt ? swing : clamp(swing, -2.5, 2.2), hinge = putt ? 0 : clamp(a * 0.55, -1.1, 1.15);
        const hub = putt ? add(add(chest, D, 0.25 * K), T, -0.074 * K) : add(chest, D, 0.12 * K);
        hands = add(hub, arc(a * (putt ? 1 : 0.9)), 0.3 * K);
        const u = arc(a + hinge), long = SHAFT[club] || 1, reach = long * Math.max(0.2, (hub[1] - p[1] - (putt ? 0.03 * K : 0)) / K / 0.725 - 0.3), head = add(hands, u, reach * K);
        rod(hands, head, 0.011 * K, STEEL); rod(add(hands, u, -0.07 * K), add(hands, u, 0.13 * K), 0.019 * K, GRIP); const [big, ink] = HEADS[club] || HEADS[0]; blob(head, [big[club > 1 ? 2 : 0] * K, big[1] * K, big[club > 1 ? 0 : 2] * K], ink, -Math.atan2(T[2], T[0]));
      }
      function body() {
        copies(model(f.id, () => f.shape), HERE, own);
        for (const i of [-1, 1]) {
          const foot = add(add(base, side, i * 0.12 * K), [0, 1, 0], 0.03 * K);
          rod(add(foot, [0, 1, 0], 0.2 * K), foot, 0.035 * K, LEGS);
          blob(add(foot, front, 0.03 * K), [0.075 * K, 0.04 * K, 0.055 * K], SHOE, -Math.atan2(front[2], front[0]));
          if (hands) rod(add(add(chest, T, i * 0.2 * K), D, 0.05 * K), hands, 0.042 * K, f.sleeve);
        }
        if (hands) blob(hands, [0.055 * K, 0.055 * K, 0.055 * K], SHOE);
      }
      if (aimed && club === G.PUTTER) translucentGolfer(body); else body();
      if (aimed) return;
      const lift = mood === 'cheer' ? 0.34 : mood === 'sad' ? -0.2 : -0.14 + Math.sin(time * 2 + p[2] * 7) * 0.02; for (const i of [-1, 1]) { const sh = add(chest, side, i * 0.24 * K), h = add(add(add(chest, side, i * (mood === 'cheer' ? 0.36 : 0.32) * K), [0, 1, 0], lift * K), front, 0.08 * K); rod(sh, h, 0.04 * K, f.sleeve); blob(h, [0.05 * K, 0.05 * K, 0.05 * K], SHOE); }
    }

    // ---- One frame
    /** e: everything about this moment of play. See `solidScene` in app.js. */
    function draw(s, e, dt) {
      const b = fresh(s), dpr = Math.min(devicePixelRatio || 1, 2); size = [innerWidth, innerHeight]; const w = Math.round(size[0] * dpr), h = Math.round(size[1] * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const { ground, C } = b, time = e.time, K = e.scale; film(e, dt, ground); const sun = unit([-0.45, 0.78, -0.42]), low = rgb(C.low).map((n) => lerp(n, 0.72, e.cover * 0.6)), mist = e.cover > 0.7 ? 0.0016 : 0.0005;
      gl.viewport(0, 0, w, h); gl.clearColor(...low, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); const common = (p) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.at.cam, false, sight); gl.uniform3fv(p.at.sun, sun); gl.uniform3fv(p.at.low, low); gl.uniform3fv(p.at.eye, view.eye); gl.uniform1f(p.at.mist, mist); if (p.at.time) gl.uniform1f(p.at.time, time); };
      gl.useProgram(heaven.p); { const q = heaven.at; gl.uniform3fv(q.fwd, add(view.f, view.u, -view.t * view.up)); gl.uniform3fv(q.right, view.r.map((n) => n * view.t * view.wide)); gl.uniform3fv(q.top, view.u.map((n) => n * view.t)); gl.uniform3fv(q.sky, rgb(C.sky)); gl.uniform3fv(q.low, low); gl.uniform3fv(q.sea, s.coast ? rgb('#197fa3') : s.away ? rgb(C.deep) : rgb('#2f9be0')); gl.uniform3fv(q.sun, sun); gl.uniform3fv(q.eye, view.eye); gl.uniform1f(q.time, time); gl.uniform1f(q.cover, e.cover); gl.uniform1f(q.hide, s.away && !s.coast ? 1 : 0); gl.uniform1f(q.height, s.coast ? 5 * STEP + 0.05 : 0.11); } gl.depthMask(false); gl.bindVertexArray(skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      common(landed); { const q = landed.at; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.turf); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.more); gl.uniform1i(q.turf, 0); gl.uniform1i(q.more, 1); gl.uniform2f(q.size, b.N, b.N + STRIP); for (const k of ['rough', 'deep', 'fair', 'green']) gl.uniform3fv(q[k], rgb(C[k])); gl.uniform2f(q.mow, ...e.mow); gl.uniform1f(q.shore, s.coast ? -1 : s.away ? 0 : 1); } gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, 0);

      // Marks on the grass
      const [fx, fy] = e.from, up = K * 0.012 + 0.0015, cup = e.cup;
      if (e.heat) { const q = sheetOf(b, e); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.at.cam, false, sight); gl.bindVertexArray(q.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, q.n); gl.depthMask(true); gl.disable(gl.BLEND); }
      if (e.slope) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const g = 0.36, x = (Math.floor(cup[0] / g) + i + 0.5) * g, y = (Math.floor(cup[1] / g) + j + 0.5) * g; if (![[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].every(([p, q]) => G.lieAt(s, x + p, y + q) === 'green')) continue; const t = e.slope(x, y), m = Math.hypot(...t); if (m < 0.015 || Math.hypot(x - view.eye[0], y - view.eye[2]) < 0.75) continue; const u = [t[0] / m, t[1] / m], f = (time * (0.4 + m * 3) + hash(i, j)) % 1, px = x + u[0] * (f - 0.5) * 0.2, py = y + u[1] * (f - 0.5) * 0.2, r = Math.max(0.045, K * 0.2) * (e.heat ? 0.62 : 1), a = Math.min(1, Math.sin(f * Math.PI) * 1.6) * 0.95, k = e.heat ? [1, 1, 1, a * 0.9] : m < 0.07 ? [1, 1, 1, a * 0.85] : m < 0.14 ? [1, 0.82, 0.2, a] : [1, 0.38, 0.16, a], P = (q, o) => { const X = px + u[0] * q * r - u[1] * o * r, Y = py + u[1] * q * r + u[0] * o * r; return [X, ground(X, Y) + up, Y]; }; tri(P(1, 0), P(-0.7, 0.62), P(-0.25, 0), k); tri(P(1, 0), P(-0.25, 0), P(-0.7, -0.62), k.map((n, z) => (z < 3 ? n * 0.86 : n))); }
      if (e.puttAim) {
        const dx = Math.cos(e.angle), dy = Math.sin(e.angle), dash = K * 0.16, half = K * 0.035, colour = [1, 1, 1, 0.9];
        const point = (d, side) => {
          const x = fx + dx * d - dy * side, y = fy + dy * d + dx * side;
          return [x, ground(x, y) + up * 1.4, y];
        };
        for (let d = 0; d < e.puttAim; d += 2 * dash) {
          const end = Math.min(d + dash, e.puttAim), a = point(d, -half), b = point(d, half), c = point(end, -half), f = point(end, half);
          tri(a, b, c, colour); tri(b, c, f, colour);
        }
      }
      const ball = e.ball || [fx, fy, 0], bg = ground(ball[0], ball[1]), far = Math.hypot(ball[0] - view.eye[0], bg + ball[2] - view.eye[1], ball[1] - view.eye[2]), R0 = K * CUP.wide, br = Math.min(Math.max(K * CUP.ball, far * 0.0052), e.sunk ? R0 * 0.6 : 9), by = bg + ball[2] + br; if (!e.sunk) disc(ball[0], ball[1], br * 1.5, [0, 0.08, 0.04, clamp(0.55 - ball[2] * 0.3, 0.22, 0.55)], ground, up * 1.2, 16, true);
      for (const q of e.people) disc(q.x, q.y, K * 0.42, [0, 0.08, 0.04, 0.42], ground, up * 1.1, 18, true); const stance = add([fx, ground(fx, fy), fy], [Math.sin(e.angle), 0, -Math.cos(e.angle)], K * 0.66); if (e.player && e.eyes?.at !== 'ball') disc(stance[0], stance[2], K * 0.44, [0, 0.08, 0.04, 0.42], ground, up * 1.1, 18, true); flush(); pit(cup, R0, K * CUP.deep, ground, up * 2);

      // Everything standing
      common(solid); const ex = view.eye[0], ez = view.eye[2], bx = ball[0] - ex, bz = ball[1] - ez, bl = bx * bx + bz * bz || 1, F = view.f, flatF = Math.hypot(F[0], F[2]) || 1, hides = (q) => { const x = q.x - ex, z = q.z - ez, t = clamp((x * bx + z * bz) / bl, 0, 1); return Math.hypot(x - bx * t, z - bz * t) < 0.42; };
      for (const [id, list] of Object.entries(b.put)) { const tree = TREES.has(id), seen = list.filter((q) => { const x = q.x - ex, z = q.z - ez, d = (x * F[0] + z * F[2]) / flatF; if (d < -1.5 || x * x + z * z > (tree ? 900 : id === 'club' ? 9999 : 300)) return false; const o = Math.abs(x * F[2] - z * F[0]) / flatF; return o < (d + 1.5) * view.t * view.wide * 1.25 + 1.5 && !(KINDS[id]?.tall > 0.4 && hides(q)); }); if (seen.length) copies(model(id, MODELS[id] || ANY), seen, EYE4, tree ? 1 : 0); }
      const pinDistance = Math.hypot(cup[0] - ex, cup[1] - ez);
      view.pinHeight = Math.max(e.putt ? Math.min(K * 1.45, pinDistance * 0.18) : K * 1.45, pinDistance * 0.062);
      for (const h2 of s.holes) { const [x, y] = mid(h2.cup), mine = h2.id === e.hole; if (mine && e.noFlag) continue; const d = Math.hypot(x - ex, y - ez); if (!mine && d > 26) continue; const k = mine ? view.pinHeight : Math.max(K * 1.45, d * 0.03), g = ground(x, y), blow = Math.atan2(-e.wind[1], e.wind[0]) + Math.sin(time * 4 + x) * 0.16; rod([x, mine ? g - K * CUP.deep * 0.9 : g, y], [x, g + k, y], k * 0.011, WHITE); const c = Math.cos(blow) * k * 0.36, n = Math.sin(blow) * k * 0.36; copies(CLOTH, [{ ...HERE[0], dye: mine ? rgb('#f0402c') : rgb('#ffb3a6') }], new Float32Array([c, 0, -n, 0, 0, k * 0.27, 0, 0, n, 0, c, 0, x, g + k * 0.72, y, 1])); }
      for (const q of e.people) golfer(q.art, [q.x, ground(q.x, q.y), q.y], K, Math.atan2(fy - q.y, fx - q.x), null, 0, false, q.mood, time);
      { let a = 0, way = e.angle; if (e.shot && e.ball) { const q = turning(e.shot, Math.max(K * CUP.ball, 0.008)), k = clamp(e.at, 0, q.length - 1), i = Math.floor(k), p = e.shot.path, v = p[Math.min(p.length - 1, i + 1)], u = p[Math.max(0, i - 1)]; a = lerp(q[i], q[i + 1] ?? q[i], k - i); way = Math.hypot(v[0] - u[0], v[1] - u[1]) > 1e-4 ? Math.atan2(v[1] - u[1], v[0] - u[0]) : e.angle; } ballAt([ball[0], by, ball[1]], br, way, a); }
      // Turf, sand and water thrown up where the ball comes down
      if (e.shot) for (const [f, what] of e.shot.events) { const t = (e.at - f) / 30; if (t < 0 || t > 0.6 || !['land', 'hop', 'sand', 'check', 'water'].includes(what)) continue; const p = e.shot.path[Math.min(f, e.shot.path.length - 1)], g = ground(p[0], p[1]), d = Math.hypot(p[0] - view.eye[0], g - view.eye[1], p[1] - view.eye[2]), big = Math.max(K * 0.03, d * 0.0045) * (what === 'hop' ? 0.6 : 1), dye = what === 'sand' ? [0.97, 0.88, 0.66] : what === 'water' ? [0.85, 0.96, 1] : rgb(C.fair).map((n) => n * 0.72); for (let i = 0; i < (what === 'water' || what === 'sand' ? 14 : 8); i++) { const a = hash(i, f) * TAU, v = (0.5 + hash(f, i) * 0.8) * (what === 'check' ? 1.5 : 1), y = v * big * 26 * t - big * 75 * t * t; if (y > -big) blob([p[0] + Math.cos(a) * v * big * 9 * t, g + y, p[1] + Math.sin(a) * v * big * 9 * t], [big * 0.6, big * 0.6, big * 0.6], dye); } }

      if (e.trail) {
        const trail = e.trail.map(([x, y, z]) => [x, ground(x, y) + z + br, y]);
        const spin = e.shot.spin || 0, hue = e.over ? [1, 0.45, 0.2, 0.85] : spin > 0.2 ? [0.55, 0.88, 1, 0.9] : spin < -0.2 ? [1, 0.8, 0.35, 0.85] : [1, 1, 0.75, 0.85];
        ribbon(trail, br * 1.15, hue);
        if (spin > 0.3 && ball[2] > 0.02 && trail.length > 4) for (const offset of [0, Math.PI]) {
          ribbon(trail.map(([x, y, z], i) => {
            const a = i * 0.75 + offset - time * 9, w = br * 2.1;
            return [x - Math.sin(e.angle) * Math.cos(a) * w, y + Math.sin(a) * w, z + Math.cos(e.angle) * Math.cos(a) * w];
          }), br * 0.5, [1, 1, 1, 0.8]);
        }
        flush();
      }
      if (e.player && e.eyes?.at !== 'ball') {
        gl.useProgram(solid.p);
        const T = [Math.cos(e.angle), 0, Math.sin(e.angle)];
        golfer(e.player, stance, K, e.angle + Math.PI / 2 + (e.mood ? 1.2 : 0.85), e.mood ? null : T, e.swing, e.putt, e.mood, time, e.club);
      }
      gl.bindVertexArray(null);
    }

    /** The hole from above, turned so that play runs up the picture. Returns how to read a point on it. */
    function plan(c, s, e) {
      const b = fresh(s), q = c.getContext('2d'), M = 12; if (!b.plan) { const im = document.createElement('canvas'), W = b.N * M, n = CELLS / M; im.width = im.height = W; const x = im.getContext('2d'), d = x.createImageData(W, W), K2 = { r: rgb(b.C.deep), f: rgb(b.C.fair), g: rgb(b.C.green), s: [0.98, 0.9, 0.7], w: [0.2, 0.6, 0.9], t: rgb(b.C.leaf).map((v) => v * 0.8) }; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const p = ((j * n + STRIP * CELLS) * b.W + i * n) * 4, A = b.A, k = A[p + 3] > 127 ? K2.w : A[p + 2] > 127 ? K2.s : A[p + 1] > 127 ? K2.g : A[p] > 127 || b.B[p] > 127 ? K2.f : b.B[p + 2] > 110 ? K2.t : K2.r; d.data.set([k[0] * 255, k[1] * 255, k[2] * 255, 255], (j * W + i) * 4); } x.putImageData(d, 0, 0); b.plan = im; }
      const [tx, ty] = e.near ? e.from : e.tee, [cx, cy] = e.cup, W = c.width, H = c.height, dx = cx - tx, dy = cy - ty, L = Math.hypot(dx, dy) || 1, turn = -Math.PI / 2 - Math.atan2(dy, dx), cos = Math.cos(turn), sin = Math.sin(turn), mx = (tx + cx) / 2, my = (ty + cy) / 2;
      let z = e.near ? Math.min((H - 96) / Math.max(L, 0.8), 105) : Math.min((H - 46) / Math.max(L, 2), e.wide ? (W / 2 - 16) / Math.max(e.wide, 0.8) : 99, 60);
      // Fit the current stroke, not the last five practice shots or the part still to come.
      const fit = ([x, y]) => {
        const across = Math.abs((x - mx) * cos - (y - my) * sin), along = Math.abs((x - mx) * sin + (y - my) * cos);
        z = Math.min(z, (W / 2 - 16) / across, (H / 2 - 22) / along);
      };
      e.lines[0]?.points.forEach(fit); if (e.ball) fit(e.ball);
      const to = (x, y) => [W / 2 + ((x - mx) * cos - (y - my) * sin) * z, H / 2 + 6 + ((x - mx) * sin + (y - my) * cos) * z];
      q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = b.s.coast ? '#197fa3' : b.s.away ? b.C.deep : '#2f9be0'; q.fillRect(0, 0, W, H); q.translate(W / 2, H / 2 + 6); q.rotate(turn); q.scale(z, z); q.translate(-mx, -my); q.imageSmoothingEnabled = true; q.drawImage(b.plan, 0, 0, b.N, b.N); if (e.heat && b.sheet) q.drawImage(b.sheet.im, b.sheet.x0, b.sheet.y0, b.sheet.wide, b.sheet.wide); q.setTransform(1, 0, 0, 1, 0, 0);
      q.lineCap = 'round';
      // Paint older practice shots underneath the current preview or the ball's actual path.
      for (let i = e.lines.length - 1; i >= 0; i--) {
        const line = e.lines[i], live = e.ball && i === 0;
        q.beginPath(); line.points.forEach(([x, y], j) => q[j ? 'lineTo' : 'moveTo'](...to(x, y)));
        if (live) q.lineTo(...to(...e.ball));
        q.lineWidth = live ? 4 : 3; q.strokeStyle = line.colour; q.setLineDash(live ? [] : [2, 6]); q.stroke();
      }
      q.setLineDash([]);
      for (const p of e.dots || []) { q.beginPath(); q.arc(...to(...p), 3.5, 0, TAU); q.fillStyle = '#ffffff'; q.strokeStyle = '#26343a'; q.lineWidth = 1.5; q.fill(); q.stroke(); } for (const r of e.rings) { q.beginPath(); q.arc(...to(r.x, r.y), Math.max(5, r.r * z), 0, TAU); q.lineWidth = 2.5; q.strokeStyle = '#ff5a33'; q.fillStyle = '#ffe36a66'; q.fill(); q.stroke(); }
      const [a, d] = to(cx, cy); q.fillStyle = '#ffffff'; q.fillRect(a - 1, d - 17, 2.5, 17); q.fillStyle = '#f0402c'; q.beginPath(); q.moveTo(a + 1, d - 18); q.lineTo(a + 13, d - 13); q.lineTo(a + 1, d - 8); q.fill(); const [u, v] = to(...(e.ball || e.from)); q.beginPath(); q.arc(u, v, 5, 0, TAU); q.fillStyle = '#ffffff'; q.strokeStyle = '#26343a'; q.lineWidth = 2; q.fill(); q.stroke();
      return (x, y) => { const X = (x - W / 2) / z, Y = (y - H / 2 - 6) / z; return [mx + X * cos + Y * sin, my - X * sin + Y * cos]; };
    }
    return { draw, plan, spot, ground: (x, y) => (built ? built.ground(x, y) : 0), cut: () => { view.set = false; }, view, get size() { return { models: ready.size, land: built?.n || 0 }; } };
  }
  Object.assign(G, { stage, sink, PUTT_SCALE });
})();
