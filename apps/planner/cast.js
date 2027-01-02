// Who looks how in 3D. Every golfer is the body of figure.js with their own shape, colours, face and hat, matched to their pixel drawing in golfers.js.
// shape: how wide the body is at each height. arms: where the right and left arm join it, [l, y], when that isn't the usual place. ink: colours, by name or as a letter from G.INKS. paint: what is painted on the body. draw: what sticks out of it.
// f is forwards, y is up, l is to the golfer's left. Angles in paint are in degrees, 0 in front.
(() => {
  const G = globalThis.G, { sin, cos, abs, PI } = Math;
  const EGG = [[0.34, 0], [0.352, 0.13], [0.38, 0.235], [0.44, 0.345], [0.54, 0.43], [0.7, 0.475], [0.86, 0.465], [1.02, 0.425], [1.18, 0.385], [1.32, 0.36], [1.44, 0.325], [1.54, 0.25], [1.6, 0.15], [1.63, 0]];
  const PEAR = [[0.34, 0], [0.352, 0.13], [0.38, 0.235], [0.44, 0.34], [0.54, 0.41], [0.7, 0.44], [0.84, 0.42], [0.97, 0.36], [1.06, 0.325], [1.13, 0.325], [1.24, 0.37], [1.36, 0.39], [1.47, 0.355], [1.57, 0.25], [1.62, 0.14], [1.645, 0]];
  const SLIM = [[0.34, 0], [0.352, 0.12], [0.38, 0.21], [0.44, 0.3], [0.56, 0.36], [0.72, 0.37], [0.88, 0.34], [1.0, 0.285], [1.09, 0.25], [1.17, 0.265], [1.28, 0.32], [1.4, 0.335], [1.51, 0.285], [1.59, 0.18], [1.63, 0]];
  const ROUND = [[0.34, 0], [0.352, 0.14], [0.38, 0.25], [0.44, 0.37], [0.54, 0.46], [0.7, 0.495], [0.86, 0.48], [1.0, 0.435], [1.1, 0.41], [1.2, 0.415], [1.32, 0.42], [1.44, 0.375], [1.54, 0.285], [1.6, 0.17], [1.63, 0]];
  const TALL = [[0.34, 0], [0.352, 0.13], [0.38, 0.235], [0.44, 0.345], [0.54, 0.42], [0.7, 0.44], [0.84, 0.405], [0.96, 0.33], [1.06, 0.285], [1.2, 0.272], [1.45, 0.272], [1.6, 0.265], [1.68, 0.235], [1.73, 0.15], [1.745, 0]];
  const LETTER = [[0.34, 0], [0.38, 0.25], [0.5, 0.34], [0.84, 0.38], [1.06, 0.3], [1.3, 0.36], [1.5, 0.3], [1.66, 0]];
  const NAVY = '#2f4a58';

  // ---- Things several of them have
  const nose = (t, f, y, r = 0.045, paint = 'nose') => t.face(t.ball([f, y, 0], [r * 0.8, r * 0.8, r * 1.15], paint, 0.8));
  const muzzle = (t, { y = 1.15, long = 0.13, tall = 0.1, wide = 0.15, out = -0.04, paint = 'light', tip = 0.045 } = {}) => { const f = t.fat(y) + out; t.face(t.ball([f, y, 0], [long, tall, wide], paint, 0.2)); if (tip) nose(t, f + long * 0.93, y + tall * 0.42, tip); };
  const ears = (t, make) => { for (const s of [-1, 1]) make(s); };
  const pricked = (t, { l = 0.24, y = 1.5, tall = 0.24, wide = 0.1, out = 0.06, paint = 'main', inside = 'pink' } = {}) => ears(t, (s) => { t.face(t.cone([-0.02, y, s * l], [-0.04, y + tall, s * (l + out)], wide, paint, [1, 0, 0], 0.55)); if (inside) t.face(t.cone([0.012, y + 0.01, s * l], [-0.005, y + tall * 0.8, s * (l + out * 0.8)], wide * 0.68, inside, [1, 0, 0], 0.5)); });
  const plume = (t, list) => { for (const [z, y, len, paint, a] of list) t.tail(t.ball([-0.4 - sin(a) * len * 0.75, y + cos(a) * len * 0.85, z * 1.6], [0.045, len, 0.085], paint, 0.2, null, [a, z * 1.6])); };
  const brows = (t, y, tilt, { a = 0.36, paint = 'dark' } = {}) => ears(t, (s) => { const [x, , z] = t.at(s * a, y, 0.02); t.face(t.tube([[x + 0.035, y - tilt, z - s * 0.09], [x + 0.03, y + tilt, z + s * 0.09]], 0.02, paint, 0.2, { side: [1, 0, 0], nu: 8, nv: 10 })); });
  const cheeks = (t, y, paint = 'pink', a = 0.72) => ears(t, (s) => t.face(t.ball(t.at(s * a, y, -0.012), [0.03, 0.04, 0.05], paint, 0.1, null, [0, 0], 12, 8)));
  const collar = (t, y, paint, r = 0.04) => t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2, R = t.fat(y) + cos(b) * r * 0.7; return [cos(a) * R, y + sin(b) * r, sin(a) * R]; }, 36, 10, paint, 0.2);

  // ---- The ones shaped like a letter or a number: fat tubes, cream in front and green behind
  function letter(t, lines, { r = 0.185, eyes, mouth, cap }) {
    for (const pts of lines) for (const [f, k, paint] of [[-0.075, 0.985, 'deep'], [0.03, 1, 'main']]) t.tube(pts.map(([l, y]) => [f, y, l]), r * k, paint, 0.3, { nu: 22, nv: 44 });
    t.ball([-0.015, 0.53, 0], [0.225, 0.19, 0.3], 'leg', 0.15, null, [0, 0], 26, 14);
    t.eyes({ kind: 'dot', k: 1.12, pos: [0.03 + r * 0.9, eyes[0], 0.098], y: eyes[1], lid: 'main' });
    if (mouth) { const [l, y, k = 1] = mouth; t.face(t.ball([0.03 + r * 0.93, y, l], [0.02, 0.036 * k, 0.062 * k], 'black', 0.3)); t.face(t.ball([0.043 + r * 0.93, y - 0.014 * k, l], [0.014, 0.018 * k, 0.036 * k], 'red', 0.3)); }
    t.cap(cap);
  }
  const LETTERS = { shape: LETTER, depth: 0.6, ink: { main: 'w', deep: 'g', hat: 'r', brim: 'R', trim: 'w', leg: NAVY, arm: 'r' } };

  const CAST = {
    // ---- The fourteen club golfers
    ParLetter: { ...LETTERS, arms: [[-0.27, 1.06], [0.28, 1.14]], draw: (t) => { t.tube([[0.03, 1.14, 0.02], [0.03, 1.28, 0.06]], 0.2, 'main', 0.3); letter(t, [[[-0.17, 0.56], [-0.2, 0.9], [-0.2, 1.42]], [[-0.18, 1.43], [0.1, 1.43], [0.25, 1.22], [0.1, 1.0], [-0.18, 1.0]]], { eyes: [0.06, 1.3], mouth: [0.07, 1.1], cap: { y: 1.46, r: 0.385, tall: 0.3, l: 0.02 } }); } },
    Par: { ...LETTERS, arms: [[-0.13, 1.06], [0.25, 1.12]], draw: (t) => letter(t, [[[-0.22, 1.38], [-0.02, 1.48], [0.2, 1.36], [0.17, 1.14], [-0.03, 1.05], [0.2, 0.95], [0.24, 0.72], [0.02, 0.56], [-0.24, 0.66]]], { r: 0.17, eyes: [0.03, 1.37], cap: { y: 1.49, r: 0.36, tall: 0.29, l: 0.01 } }) },
    Par4: { ...LETTERS, arms: [[-0.18, 1.1], [0.22, 1.12]], draw: (t) => letter(t, [[[0.14, 1.46], [0.14, 1.0], [0.12, 0.56]], [[0.1, 1.46], [-0.1, 1.2], [-0.28, 0.93]], [[-0.28, 0.9], [0.02, 0.89], [0.33, 0.9]]], { r: 0.165, eyes: [0.09, 1.34], cap: { y: 1.49, r: 0.35, tall: 0.29, l: 0.07 } }) },
    Par5: { ...LETTERS, arms: [[-0.28, 1.1], [0.27, 1.02]], draw: (t) => letter(t, [[[0.25, 1.42], [0.02, 1.43], [-0.18, 1.42]], [[-0.19, 1.42], [-0.2, 1.24], [-0.19, 1.06]], [[-0.18, 1.05], [0.08, 1.1], [0.26, 0.92], [0.22, 0.66], [0, 0.56], [-0.24, 0.66]]], { r: 0.17, eyes: [0.03, 1.38], cap: { y: 1.5, r: 0.37, tall: 0.29, l: 0.02 } }) },
    Birdie: {
      shape: EGG, ink: { hat: '#fff7e8', arm: '#e0452b', leg: '#e0452b' },
      paint: (p) => { p.shorts(); p.patch(0.47, 1.13, 64, 'light'); p.waves('main'); },
      draw: (t) => {
        t.body(); t.eyes(); t.bill({ top: 'light', f: 0.32 }); t.cap({ r: 0.378 });
        for (const [z, len, paint, a] of [[0, 0.2, 'main', 0.5], [0.075, 0.16, 'light', 0.72], [-0.07, 0.15, 'dark', 0.8]]) t.face(t.ball([-0.3 - len * 0.45, 1.55 + len * 0.75, z], [0.045, len, 0.05], paint, 0.2, null, [a, z * 2]));
        plume(t, [[0, 0.76, 0.3, 'main', 1.0], [0.11, 0.7, 0.27, 'light', 1.15], [-0.11, 0.7, 0.27, 'light', 1.15], [0.05, 0.62, 0.25, 'dark', 1.35], [-0.07, 0.61, 0.24, 'main', 1.4]]);
      },
    },
    Caddie: {
      shape: PEAR, ink: { main: 'w', deep: 'g', wear: 'r', hat: 'r', brim: 'R', trim: 'w', leg: 'w', arm: 'r', shoe: 'g' },
      paint: (p) => { p.patch(1.12, 1.62, 30, 'wear', 27); p.line([[-62, 1.02], [0, 0.82], [62, 0.56]], 'wear', 46); p.line([[120, 0.56], [180, 0.8]], 'wear', 46); p.line([[-180, 0.8], [-118, 1.02]], 'wear', 46); p.shorts('deep', -0.06); },
      draw: (t) => { t.body(); t.eyes({ kind: 'dot', y: 1.33, k: 1.1, a: 0.42, lid: 'main' }); muzzle(t, { y: 1.19, long: 0.16, tip: 0.055 }); t.face(t.ball([t.fat(1.1) + 0.04, 1.1, 0], [0.05, 0.03, 0.05], 'red', 0.4));
        ears(t, (s) => t.face(t.tube([[-0.02, 1.43, s * 0.35], [-0.02, 1.32, s * 0.44], [0.0, 1.13, s * 0.46]], (v) => 0.07 + v * 0.055, 'deep', 0.2, { flat: 1.1, nu: 16, nv: 18 }))); t.cap({ y: 1.43 }); t.tail(t.tube([[-0.38, 0.7, 0], [-0.55, 0.82, 0], [-0.6, 1.0, 0]], (v) => 0.055 - v * 0.02, 'main', 0.2, { side: [0, 0, 1], nu: 12, nv: 16 })); },
    },
    Bogey: {
      shape: EGG, ink: { main: 'r', deep: 'R', light: 'w', hat: 'w', brim: 'c', trim: 'r', arm: 'r', leg: 'r', shoe: NAVY },
      paint: (p) => { p.shorts(); p.patch(0.46, 1.0, 58, 'light'); p.patch(1.06, 1.36, 34, 'light'); },
      draw: (t) => { t.body(); t.eyes({ y: 1.31, k: 0.92 }); muzzle(t, { y: 1.15, long: 0.13, wide: 0.17, tip: 0.05 }); for (const s of [-1, 1]) t.face(t.ball([t.fat(1.08) + 0.065, 1.055, s * 0.024], [0.016, 0.046, 0.023], 'sole', 0.6)); ears(t, (s) => t.face(t.ball([-0.04, 1.43, s * 0.36], [0.05, 0.1, 0.09], 'main', 0.2))); t.cap({ r: 0.378, y: 1.41 });
        t.tail(t.ball([-0.56, 0.64, 0], [0.24, 0.07, 0.17], 'deep', 0.3, null, [-0.5, 0], 20, 12)); },
    },
    Whippet: {
      shape: SLIM, ink: { main: '#e9ecec', light: 'w', deep: 's', shade: 'S', wear: 'r', hat: 'r', brim: 'R', trim: 'w', arm: 'r', leg: '#dfe4e5', shoe: NAVY },
      paint: (p) => { p.band(0.3, 2, 'main'); p.patch(1.1, 1.7, 22, 'light'); p.patch(0.5, 1.02, 48, 'light'); p.line([[-62, 1.0], [0, 0.8], [62, 0.55]], 'wear', 40); p.line([[118, 0.55], [180, 0.78]], 'wear', 40); p.line([[-180, 0.78], [-118, 1.0]], 'wear', 40); p.shorts('deep', -0.13); },
      draw: (t) => { t.body(0.03); t.eyes({ kind: 'dot', y: 1.33, k: 1.05, a: 0.45, lid: 'deep' }); t.face(t.tube([[0.2, 1.24, 0], [0.38, 1.19, 0], [0.54, 1.15, 0]], (v) => 0.125 - v * 0.065, 'main', 0.25, { side: [0, 0, 1], nu: 18, nv: 20 })); nose(t, 0.59, 1.175, 0.046);
        ears(t, (s) => { t.face(t.tube([[-0.06, 1.44, s * 0.27], [-0.1, 1.47, s * 0.4], [-0.06, 1.33, s * 0.48]], (v) => 0.066 - v * 0.03, 'shade', 0.2, { flat: 0.6, nu: 12, nv: 18 })); }); t.cap({ y: 1.42, r: 0.35 }); t.tail(t.tube([[-0.3, 0.62, 0], [-0.55, 0.6, 0], [-0.72, 0.76, 0], [-0.7, 0.94, 0]], (v) => 0.04 - v * 0.02, 'shade', 0.2, { side: [0, 0, 1], nu: 10, nv: 22 })); },
    },
    Eagle: {
      shape: PEAR, ink: { main: 'w', wear: 'g', wear2: 'G', deep: 'g', hat: 'r', brim: 'R', trim: 'w', nose: 'r', shade: 'R', arm: 'r', leg: 'y', shoe: NAVY },
      paint: (p) => { p.band(0.3, 1.02, 'wear'); for (let i = 0; i < 24; i++) p.patch(0.95, 1.12, 7, i % 2 ? 'main' : 'wear', -172 + i * 15); for (const [a, y] of [[-26, 0.84], [0, 0.84], [26, 0.84], [-13, 0.72], [13, 0.72], [39, 0.72], [-39, 0.72]]) p.line([[a - 6, y + 0.02], [a, y - 0.02], [a + 6, y + 0.02]], 'wear2', 13); p.shorts('dark', -0.12); },
      draw: (t) => { t.body(); t.eyes({ y: 1.32, k: 0.95, lid: 'main' }); brows(t, 1.415, 0.035); t.bill({ y: 1.19, long: 0.27, wide: 0.12, tall: 0.12, droop: 0.15, sharp: 0.6 }); t.cap({ y: 1.43 });
        for (const [y, z, a, len] of [[1.34, 0, 1.15, 0.19], [1.24, 0.1, 1.3, 0.17], [1.25, -0.1, 1.3, 0.17], [1.13, 0, 1.5, 0.17]]) t.face(t.ball([-0.33 - sin(a) * len * 0.5, y + cos(a) * len * 0.6, z], [0.055, len, 0.075], 'main', 0.2, null, [a, z * 2])); plume(t, [[0, 0.68, 0.28, 'light', 1.2], [0.1, 0.64, 0.25, 'wear', 1.3], [-0.1, 0.64, 0.25, 'wear', 1.3]]); },
    },
    DoubleBogey: {
      shape: EGG, ink: { main: 'G', light: 'w', shade: 'c', deep: 'g', hat: 'r', brim: 'R', trim: 'w', arm: 'r', leg: 'G', shoe: 'r' },
      paint: (p) => { p.patch(0.44, 1.06, 50, 'light'); for (const y of [0.9, 0.78, 0.66]) p.line([[-34, y], [0, y - 0.03], [34, y]], 'shade', 15); p.patch(0.34, 1.5, 34, 'deep', 180); p.patch(0.34, 1.5, 34, 'deep', -180); },
      draw: (t) => { t.body(); t.eyes({ y: 1.36, k: 0.86, a: 0.34 });
        t.face(t.tube([[0.18, 1.2, 0], [0.42, 1.17, 0], [0.63, 1.17, 0]], (v) => 0.15 - v * 0.055, 'main', 0.3, { side: [0, 0, 1], flat: 1.05, nu: 22, nv: 24 })); t.face(t.tube([[0.18, 1.1, 0], [0.42, 1.08, 0], [0.6, 1.085, 0]], (v) => 0.12 - v * 0.045, 'light', 0.25, { side: [0, 0, 1], flat: 1.05, nu: 20, nv: 20 }));
        for (const s of [-1, 1]) { t.face(t.ball([0.63, 1.245, s * 0.045], [0.03, 0.026, 0.026], 'deep', 0.3)); for (let i = 0; i < 4; i++) { const x = 0.4 + i * 0.075; t.face(t.cone([x, 1.14, s * (0.135 - i * 0.014)], [x, 1.065, s * (0.14 - i * 0.014)], 0.024, 'sole')); } }
        for (let i = 0; i < 5; i++) { const y = 1.36 - i * 0.18; t.cone([-t.fat(y) * 0.93, y, 0], [-t.fat(y) - 0.13, y + 0.06, 0], 0.075, 'hat', [0, 0, 1], 0.5); } t.cap({ y: 1.45, r: 0.34, tall: 0.28 });
        t.tail(t.tube([[-0.3, 0.6, 0], [-0.6, 0.5, 0], [-0.85, 0.56, 0], [-0.98, 0.74, 0]], (v) => 0.15 - v * 0.115, 'main', 0.25, { side: [0, 0, 1], nu: 16, nv: 24 })); },
    },
    TripleBogey: {
      shape: PEAR, ink: { main: 'w', deep: 'S', wear: 'r', wear2: 'w', shade: 'g', hat: 'r', brim: 'w', trim: 'w', arm: 'r', leg: NAVY, shoe: 'g' },
      paint: (p) => { p.band(0.3, 1.05, 'wear'); p.patch(0.5, 1.02, 46, 'wear2'); for (const [a, y] of [[-14, 0.9], [14, 0.9], [0, 0.78], [-14, 0.66], [14, 0.66]]) p.dot(a, y, 19, 'wear'); p.patch(1.24, 1.46, 34, 'deep', 27); p.patch(1.24, 1.46, 34, 'deep', -27); p.shorts('leg', -0.1); },
      draw: (t) => { t.body(); t.eyes({ y: 1.34, k: 0.85, a: 0.4, lid: 'deep' }); muzzle(t, { y: 1.19, long: 0.13, tip: 0.05 }); pricked(t, { l: 0.28, y: 1.58, tall: 0.33, wide: 0.13, paint: 'deep', inside: 'main' }); t.cap({ y: 1.43 });
        const at = [[-0.34, 0.62, 0], [-0.58, 0.66, 0], [-0.76, 0.84, 0], [-0.8, 1.08, 0]], along = (v) => { const k = Math.min(2, Math.floor(v * 3)), q = v * 3 - k; return at[k].map((n, i) => n + (at[k + 1][i] - n) * q); }; for (let i = 0; i < 6; i++) t.tail(t.ball(along(i / 5), [0.1, 0.1, 0.1 - i * 0.004], i % 2 ? 'deep' : 'main', 0.15, null, [0, 0], 14, 9)); },
    },
    Albatross: {
      shape: SLIM, ink: { main: 'w', deep: 'g', shade: 'c', wear: 'r', hat: 'w', brim: 'r', trim: 'r', nose: 'y', arm: 'g', leg: 'y', shoe: NAVY },
      paint: (p) => { p.patch(0.34, 0.8, 120, 'shade', 180); p.patch(0.34, 0.8, 120, 'shade', -180); },
      draw: (t) => { t.body(0.07); t.eyes({ kind: 'dot', y: 1.34, k: 1.15, a: 0.4, lid: 'main' }); t.bill({ y: 1.19, long: 0.42, wide: 0.09, tall: 0.085, droop: 0.09, low: 'gold', sharp: 0.5 }); collar(t, 1.07, 'wear', 0.06); t.ball([t.fat(1.0) + 0.05, 0.96, 0.03], [0.035, 0.1, 0.06], 'wear', 0.2, null, [0.2, 0.15]);
        t.cap({ y: 1.43, r: 0.37, tall: 0.24, button: false }); t.face(t.ball([0.385, 1.53, 0], [0.02, 0.045, 0.045], 'gold', 0.9)); t.face(t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2; return [cos(a) * (0.377 + cos(b) * 0.012), 1.455 + sin(b) * 0.03, sin(a) * (0.37 + cos(b) * 0.012)]; }, 36, 8, 'wear', 0.3));
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) t.ball([-0.3 - i * 0.05, 0.96 - i * 0.1, s * (0.27 - i * 0.035)], [0.055, 0.24 - i * 0.02, 0.1], i % 2 ? 'main' : 'deep', 0.2, null, [-0.55 - i * 0.12, s * 0.25]); plume(t, [[0, 0.58, 0.2, 'deep', 1.45], [0.08, 0.57, 0.18, 'main', 1.5], [-0.08, 0.57, 0.18, 'main', 1.5]]); },
    },
    DoublePar: {
      shape: ROUND, ink: { main: 'w', wear: 'r', wear2: 'w', deep: 'g', hat: 'r', brim: 'w', trim: 'w', arm: 'r', leg: NAVY, shoe: 'g' },
      paint: (p) => { p.band(0.3, 1.08, 'wear'); p.patch(0.5, 1.02, 40, 'wear2'); for (const [a, y] of [[0, 0.9], [-14, 0.8], [14, 0.8], [0, 0.7], [-22, 0.66], [22, 0.66]]) p.dot(a, y, 17, 'black'); p.shorts('leg', -0.1); },
      draw: (t) => { t.body(0.07); t.eyes({ kind: 'shut', y: 1.285, k: 1.35, a: 0.4 }); cheeks(t, 1.2, 'pink', 0.62); t.face(t.ball([t.fat(1.17) + 0.01, 1.17, 0], [0.02, 0.022, 0.04], 'black', 0.3)); ears(t, (s) => t.face(t.ball([-0.02, 1.4, s * 0.4], [0.05, 0.085, 0.08], 'main', 0.2)));
        t.face(t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2; return [cos(a) * (0.405 + cos(b) * 0.05), 1.43 + sin(b) * 0.055, sin(a) * (0.405 + cos(b) * 0.05)]; }, 36, 10, 'brim', 0.1)); t.face(t.tube([[0, 1.5, 0], [-0.02, 1.7, 0.04], [-0.08, 1.82, 0.2], [-0.12, 1.72, 0.42], [-0.12, 1.52, 0.52]], (v) => 0.345 * Math.pow(1 - v, 0.75) + 0.045, 'hat', 0.15, { nu: 26, nv: 34 })); t.face(t.ball([-0.12, 1.43, 0.54], [0.09, 0.09, 0.09], 'brim', 0.1)); t.tail(t.ball([-0.5, 0.62, 0], [0.09, 0.09, 0.09], 'main', 0.1)); },
    },
    QuadrupleBogey: {
      shape: TALL, arms: [[-0.31, 0.95], [0.31, 0.95]], ink: { main: 'w', shade: 'c', wear: 'g', wear2: 'r', deep: 'g', hat: 'r', nose: 'r', arm: 'r', leg: 'y', shoe: NAVY },
      paint: (p) => { p.band(0.3, 0.92, 'wear'); p.band(1.56, 1.63, 'wear2'); p.patch(0.58, 0.8, 11, 'wear2', -24); p.line([[-36, 0.69], [-12, 0.69]], 'wear2', 26); for (const [a, y] of [[18, 0.76], [30, 0.7], [18, 0.64]]) p.dot(a, y, 13, 'main'); for (const s of [-1, 0, 1]) p.dot(s * 15, s ? 1.02 : 0.98, 12, 'wear2'); },
      draw: (t) => { t.body(0.06); t.eyes({ kind: 'dot', y: 1.43, k: 1.2, a: 0.46, lid: 'main' }); t.bill({ y: 1.25, long: 0.3, wide: 0.11, tall: 0.1, droop: 0.03 }); t.face(t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2, R = 0.278 + cos(b) * 0.018; return [cos(a) * R, 1.595 + sin(b) * 0.04, sin(a) * R]; }, 34, 8, 'wear2', 0.2)); for (const s of [-0.5, 0.5]) t.face(t.ball([-0.34, 1.5, s * 0.1], [0.03, 0.12, 0.045], 'wear2', 0.2, null, [-0.35, s * 0.7]));
        plume(t, [[0, 0.74, 0.27, 'wear2', 1.0], [0.1, 0.68, 0.24, 'main', 1.2], [-0.1, 0.68, 0.24, 'main', 1.2]]); },
    },

    // ---- The staff. Each wears a colour of their own
    green: {
      shape: ROUND, size: 0.95, ink: { main: 'n', light: 't', hat: 'wear2', brim: 'wear', trim: 'y', nose: '#e86a5e', arm: 'n', leg: 'N', shoe: NAVY, glove: 't' },
      paint: (p) => { p.band(0.3, 0.9, 'wear'); p.patch(0.62, 1.14, 42, 'wear'); p.line([[-36, 1.08], [-52, 0.86]], 'wear', 30); p.line([[36, 1.08], [52, 0.86]], 'wear', 30); p.patch(0.6, 0.8, 20, 'wear2'); p.dot(-34, 1.05, 11, 'y'); p.dot(34, 1.05, 11, 'y'); },
      draw: (t) => { t.body(0.07); t.eyes({ kind: 'dot', y: 1.33, k: 0.85, a: 0.44 }); t.face(t.tube([[0.28, 1.2, 0], [0.45, 1.19, 0], [0.56, 1.21, 0]], (v) => 0.13 - v * 0.06, 'main', 0.2, { side: [0, 0, 1], nu: 16, nv: 16 })); nose(t, 0.6, 1.225, 0.066); ears(t, (s) => t.face(t.ball([0, 1.38, s * 0.41], [0.03, 0.055, 0.05], 'pink', 0.1))); t.cap({ y: 1.42, r: 0.44, tall: 0.27 }); },
    },
    hand: {
      shape: ROUND, size: 0.92, ink: { main: 'w', nose: 'y', shade: 'o', hat: 'r', arm: 'c', leg: 'y', shoe: 'O', light: 'c' },
      paint: (p) => { p.patch(0.42, 1.04, 54, 'wear'); p.band(0.84, 0.9, 'wear'); p.patch(0.54, 0.76, 22, 'wear2'); },
      draw: (t) => { t.body(0.08); t.eyes({ kind: 'dot', y: 1.34, k: 0.85, a: 0.42 }); t.bill({ y: 1.2, long: 0.2, wide: 0.1, tall: 0.085, droop: 0.05 }); ears(t, (s) => t.face(t.ball([t.fat(1.1) + 0.03, 1.07, s * 0.035], [0.035, 0.07, 0.035], 'hat', 0.3))); for (const [f, h, r] of [[0.15, 1.62, 0.085], [0.0, 1.68, 0.105], [-0.15, 1.63, 0.09]]) t.face(t.ball([f, h, 0], [r, r * 1.2, 0.045], 'hat', 0.3)); plume(t, [[0, 0.82, 0.28, 'main', 0.7], [0.09, 0.78, 0.25, 'light', 0.85], [-0.09, 0.78, 0.25, 'light', 0.85]]); },
    },
    coach: {
      shape: ROUND, ink: { main: 'n', light: 'w', deep: 'N', nose: 'y', shade: 'O', hat: 'wear', arm: 'n', leg: 'y', shoe: NAVY },
      paint: (p) => { p.patch(0.44, 1.02, 50, 'light'); for (const [a, y] of [[-18, 0.88], [18, 0.88], [0, 0.78], [-22, 0.68], [22, 0.68], [0, 0.58]]) p.dot(a, y, 12, 'deep'); p.patch(1.12, 1.52, 38, 'light', 26); p.patch(1.12, 1.52, 38, 'light', -26); },
      draw: (t) => { t.body(); t.eyes({ y: 1.32, k: 1.08, a: 0.42, ring: 'deep' }); t.bill({ y: 1.2, long: 0.13, wide: 0.06, tall: 0.07, droop: 0.1 }); brows(t, 1.475, 0.008, { paint: 'main' }); ears(t, (s) => t.face(t.cone([0.06, 1.5, s * 0.25], [0.04, 1.78, s * 0.37], 0.1, 'main', [1, 0, 0], 0.7))); collar(t, 1.07, 'wear', 0.05); t.ball([t.fat(1.0) + 0.06, 1.0, 0], [0.03, 0.04, 0.085], 'wear2', 0.3); plume(t, [[0, 0.56, 0.2, 'deep', 1.5], [0.09, 0.56, 0.18, 'main', 1.55], [-0.09, 0.56, 0.18, 'main', 1.55]]); },
    },

    // ---- The townsfolk: six kinds of animal, each in five colours
    fisher: {
      shape: ROUND, ink: { main: 'n', light: 'c', deep: 'N', hat: 'wear', brim: 'wear', trim: 'wear2', arm: 'n', leg: 'N', shoe: NAVY, glove: 'n' },
      paint: (p) => { p.band(0.3, 1.02, 'wear'); p.patch(0.6, 1.1, 24, 'main'); p.line([[0, 0.84], [0, 0.4]], 'wear2', 12); for (const s of [-1, 1]) { p.patch(0.58, 0.74, 15, 'wear2', s * 42); p.dot(s * 42, 0.7, 6, 'wear'); } },
      draw: (t) => { t.body(0.07); t.eyes({ kind: 'dot', y: 1.33, k: 0.95, a: 0.42 }); muzzle(t, { y: 1.18, long: 0.12, wide: 0.2, tall: 0.095, tip: 0.06 }); t.face(t.ball([t.fat(1.18) + 0.075, 1.125, 0], [0.02, 0.012, 0.085], 'black', 0.2)); ears(t, (s) => t.face(t.ball([-0.03, 1.4, s * 0.42], [0.05, 0.085, 0.08], 'deep', 0.2))); t.cap({ y: 1.44, r: 0.42, tall: 0.26, round: true, button: false }); t.tail(t.ball([-0.5, 0.58, 0], [0.09, 0.08, 0.1], 'deep', 0.1)); },
    },
    walker: {
      shape: PEAR, ink: { main: 'w', deep: 'k', shade: 'S', hat: 'wear', arm: 'wear', leg: 'S', shoe: 'O' },
      paint: (p) => { p.band(0.3, 1.06, 'wear'); p.patch(0.34, 0.5, 200, 'shade'); p.line([[0, 1.04], [0, 0.48]], 'wear2', 12); for (const s of [-1, 1]) { p.patch(1.1, 1.72, 15, 'deep', s * 27); p.line([[s * 30, 1.04], [s * 34, 0.56]], 'O', 26); } p.patch(1.06, 1.7, 75, 'shade', 180); p.patch(1.06, 1.7, 75, 'shade', -180); },
      draw: (t) => { t.body(); t.eyes({ kind: 'dot', y: 1.33, k: 0.85, a: 0.45, lid: 'deep' }); t.face(t.tube([[0.24, 1.2, 0], [0.4, 1.18, 0], [0.5, 1.17, 0]], (v) => 0.14 - v * 0.05, 'main', 0.2, { side: [0, 0, 1], nu: 16, nv: 16 })); nose(t, 0.55, 1.2, 0.056); ears(t, (s) => t.face(t.ball([-0.03, 1.56, s * 0.28], [0.045, 0.095, 0.085], 'shade', 0.2))); collar(t, 1.08, 'red', 0.045);
        t.ball([-0.5, 0.82, 0], [0.19, 0.27, 0.3], 'gold', 0.2, null, [0, 0], 22, 14); t.ball([-0.63, 0.74, 0], [0.11, 0.13, 0.2], 'wear2', 0.2); t.tube([[-0.5, 1.13, -0.27], [-0.5, 1.15, 0], [-0.5, 1.13, 0.27]], 0.075, 'light', 0.15, { nu: 14, nv: 14 }); },
    },
    gardener: {
      shape: PEAR, size: 0.96, ink: { main: 'w', light: 'w', hat: 'wear', arm: 'w', leg: 'w', shoe: 'G' },
      paint: (p) => { p.band(0.3, 0.84, 'wear'); p.patch(0.6, 1.07, 36, 'wear'); for (const s of [-1, 1]) { p.line([[s * 27, 1.04], [s * 52, 1.0], [s * 120, 0.84]], 'wear', 24); p.dot(s * 26, 0.99, 10, 'y'); } p.patch(0.6, 0.82, 24, 'y'); },
      draw: (t) => { t.body(); t.eyes({ kind: 'dot', y: 1.34, k: 1.05, a: 0.44 }); muzzle(t, { y: 1.19, long: 0.08, tall: 0.075, wide: 0.12, tip: 0.036 }); cheeks(t, 1.22, 'pink', 0.72); for (const s of [-1, 1]) t.face(t.ball([t.fat(1.12) + 0.035, 1.105, s * 0.019], [0.012, 0.034, 0.018], 'sole', 0.5));
        ears(t, (s) => { const k = s > 0 ? 0.06 : 0; t.face(t.tube([[-0.04, 1.54, s * 0.15], [-0.05, 1.78, s * (0.19 + k)], [-0.07, 2.0, s * (0.2 + k * 2.4)]], (v) => 0.062 + sin(v * PI) * 0.045, 'main', 0.15, { flat: 0.55, nu: 14, nv: 20 })); t.face(t.tube([[-0.005, 1.62, s * 0.16], [-0.012, 1.78, s * (0.19 + k)], [-0.032, 1.93, s * (0.195 + k * 2.1)]], (v) => 0.03 + sin(v * PI) * 0.028, 'pink', 0.1, { flat: 0.7, nu: 10, nv: 14 })); }); t.tail(t.ball([-0.48, 0.62, 0], [0.11, 0.11, 0.11], 'light', 0.05)); },
    },
    elder: {
      shape: PEAR, ink: { main: 'm', light: 'c', deep: 'M', shade: 'O', gold: 'o', hat: 'wear', brim: 'wear', trim: 'wear2', arm: 'm', leg: 'm', shoe: NAVY },
      paint: (p) => { p.patch(0.42, 1.06, 62, 'light'); for (const y of [0.94, 0.8, 0.66]) p.line([[-46, y], [0, y - 0.025], [46, y]], 'T', 8); p.line([[0, 1.02], [0, 0.46]], 'T', 8); },
      draw: (t) => { t.body(0.06); t.eyes({ kind: 'dot', y: 1.3, k: 0.72, a: 0.4 }); ears(t, (s) => { const [x, y, z] = t.at(s * 0.4, 1.3, 0.05); t.face(t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2, R = 0.098 + cos(b) * 0.014; return [x + sin(b) * 0.014 - abs(sin(a)) * 0.01, y + cos(a) * R, z + sin(a) * R * 0.98]; }, 22, 7, 'black', 0.8)); }); t.face(t.ball([t.fat(1.3) + 0.075, 1.31, 0], [0.012, 0.012, 0.055], 'black', 0.8)); t.face(t.ball([t.fat(1.17) + 0.0, 1.17, 0], [0.07, 0.07, 0.15], 'main', 0.2)); t.face(t.ball([t.fat(1.14) + 0.055, 1.14, 0], [0.014, 0.011, 0.08], 'deep', 0.2)); t.cap({ y: 1.43, r: 0.4, tall: 0.22, round: true });
        t.ball([-0.3, 0.82, 0], [0.36, 0.42, 0.45], 'shade', 0.35, null, [0.1, 0], 28, 18); t.net((u, v) => { const a = u * PI * 2, b = v * PI * 2; return [-0.24 + cos(b) * 0.05 + cos(a) * 0.03, 0.82 + cos(a) * (0.425 + sin(b) * 0.03), sin(a) * (0.455 + sin(b) * 0.03)]; }, 36, 8, 'gold', 0.3); for (const [y, z, r] of [[0.84, 0, 0.14], [1.05, 0.15, 0.1], [1.05, -0.15, 0.1], [0.62, 0.15, 0.1], [0.62, -0.15, 0.1], [0.84, 0.29, 0.09], [0.84, -0.29, 0.09]]) { const q = 1 - ((y - 0.82) / 0.42) ** 2 - (z / 0.45) ** 2; t.ball([-0.3 - 0.35 * Math.sqrt(Math.max(0, q)), y, z], [0.05, r, r], 'gold', 0.35, null, [(y - 0.82) * -1.6, 0]); } },
    },
    artist: {
      shape: PEAR, ink: { main: 'o', light: 'w', deep: 'O', hat: 'wear', brim: 'wear', trim: 'wear2', arm: 'o', leg: 'o', shoe: NAVY },
      paint: (p) => { p.band(0.3, 0.86, 'wear'); p.patch(0.6, 1.07, 34, 'wear'); for (const s of [-1, 1]) { p.line([[s * 26, 1.03], [s * 52, 1.0], [s * 120, 0.86]], 'wear', 24); p.dot(s * 25, 0.99, 10, 'y'); for (const y of [1.2, 1.3, 1.4]) p.line([[s * 82, y], [s * 112, y + 0.015]], 'deep', 16); } for (const [a, y, k] of [[-14, 0.84, 'r'], [10, 0.76, 'y'], [-4, 0.66, 'wear2'], [20, 0.9, 'w']]) p.dot(a, y, 14, k); p.patch(1.1, 1.3, 32, 'light'); },
      draw: (t) => { t.body(); t.eyes({ y: 1.34, k: 0.88, a: 0.42 }); muzzle(t, { y: 1.19, long: 0.09, tall: 0.075, wide: 0.14, tip: 0.034 }); pricked(t, { l: 0.27, y: 1.46, tall: 0.27, wide: 0.13 }); for (const s of [-1, 1]) for (const k of [-1, 1]) t.face(t.tube([[t.fat(1.19) - 0.01, 1.18 + k * 0.018, s * 0.15], [t.fat(1.19) - 0.05, 1.19 + k * 0.045, s * 0.38]], 0.007, 'light', 0.2, { side: [1, 0, 0], nu: 6, nv: 8 }));
        t.face(t.ball([-0.02, 1.56, 0.03], [0.38, 0.1, 0.4], 'hat', 0.1, null, [0.1, 0.16], 30, 14)); t.face(t.ball([-0.02, 1.665, 0.05], [0.022, 0.04, 0.022], 'hat', 0.1)); t.tail(t.tube([[-0.34, 0.6, 0], [-0.6, 0.6, 0], [-0.74, 0.8, 0.04], [-0.66, 1.04, 0.08]], (v) => 0.062 - v * 0.015, 'main', 0.2, { side: [0, 0, 1], nu: 12, nv: 24 })); },
    },
    junior: {
      shape: ROUND, size: 0.78, ink: { main: 'y', light: 'w', nose: 'o', shade: 'O', hat: 'wear', brim: 'wear', trim: 'wear2', arm: 'y', leg: 'o', shoe: 'r' },
      paint: (p) => { p.band(0.62, 1.04, 'wear'); p.band(0.8, 0.86, 'wear2'); },
      draw: (t) => { t.body(0.07); t.eyes({ y: 1.3, k: 1.12, a: 0.42 }); t.bill({ y: 1.13, long: 0.23, wide: 0.16, tall: 0.075, droop: 0.0, sharp: 0.45 }); t.cap({ y: 1.43, r: 0.42, tall: 0.28 }); for (const a of [0.5, 0.9]) t.face(t.ball([-0.36 - a * 0.06, 1.5 - a * 0.1, 0], [0.03, 0.13, 0.05], 'main', 0.1, null, [a, 0])); t.tail(t.cone([-0.4, 0.62, 0], [-0.68, 0.86, 0], 0.15, 'main', [0, 0, 1], 1.2)); },
    },
  };

  const CREW = [['g', 'G'], ['B', 'b'], ['O', 'o'], ['P', 'p'], ['M', 'm']], TOWN = [['B', 'b'], ['R', 'r'], ['P', 'p'], ['g', 'G'], ['O', 'y']], RIVAL = ['Eagle', 'Whippet', 'DoubleBogey', 'Bogey', 'TripleBogey'];
  /** Who a name stands for: 'Eagle', 'fisher3' (the fourth fisher) or 'rival0' (the same animal in blue). Anyone we don't know looks like the Hound. */
  G.castOf = (name) => {
    const kind = name.replace(/\d$/, ''), n = +name.slice(-1);
    if (kind === 'rival' && RIVAL[n]) { const who = CAST[RIVAL[n]], blue = { r: 'b', R: 'B' }, plain = { arm: 'b', red: 'b' }; return { who, ink: { ...plain, ...Object.fromEntries(Object.entries(who.ink).map(([k, v]) => [k, blue[v] || v])) }, label: G.RIVALS?.find((q) => q.art === name)?.name }; }
    if (!CAST[name] && CAST[kind]) { const [wear, wear2] = (['green', 'hand', 'coach'].includes(kind) ? CREW : TOWN)[n % 5], own = { wear, wear2 }; return { who: CAST[kind], ink: { ...own, ...Object.fromEntries(Object.entries(CAST[kind].ink).map(([k, v]) => [k, own[v] || v])) } }; }
    const id = CAST[name] ? name : 'Caddie'; return { who: CAST[id], ink: CAST[id].ink, label: G.GUESTS?.find((g) => g.art === name)?.name };
  };
  G.CAST = CAST;
})();
