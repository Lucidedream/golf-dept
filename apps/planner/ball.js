// One set of ball physics for everyone: you, the guests and contest rivals. Distances are in tiles.
(() => {
  const G = globalThis.G, { KINDS, YARDS, kindAt, owned, mid, span, random } = G;

  // carry in yards, loft = height per tile of carry, run = speed kept on landing.
  const CLUBS = [
    { name: 'Driver', carry: 200, loft: 0.17, run: 0.5 }, { name: '3 wood', carry: 176, loft: 0.2, run: 0.46 },
    { name: '5 iron', carry: 150, loft: 0.25, run: 0.4 }, { name: '7 iron', carry: 125, loft: 0.31, run: 0.33 },
    { name: '9 iron', carry: 100, loft: 0.38, run: 0.25 }, { name: 'Wedge', carry: 72, loft: 0.46, run: 0.18 },
    { name: 'Chip', carry: 35, loft: 0.24, run: 0.5 }, { name: 'Putter', putt: 3.5 },
  ];
  const PUTTER = CLUBS.length - 1, CUP = 0.11, FLY = 0.055; // a ball from off the green has to be much straighter to drop
  const LIE = { rough: 0.88, heather: 0.68, bunker: 0.62, flowers: 0.8, pine: 0.75, maple: 0.75, birch: 0.75, ginkgo: 0.75, hedge: 0.7, reeds: 0.65, rock: 0.7 };
  const DRAG = { green: 0.9, fairway: 2, tee: 2, path: 1.2, bridge: 1.2, reeds: 9, rough: 5, heather: 9, flowers: 7, bunker: 10 };
  const FIRM = { green: 1, fairway: 1.1, tee: 1.1, path: 1.3, bridge: 1.3, reeds: 0.3, rough: 0.55, heather: 0.25, flowers: 0.4, bunker: 0.1 };
  const HILL = 0.14, ROLL = 1.3; // how much one step of land matters to a ball in the air, and on the ground
  // How much of a clean strike a lie takes away. far: how much longer or shorter it can come out. side: how far off line. turn: how much of a draw or fade it can lose.
  const GRIP = { tee: null, fairway: null, green: null, path: null, bridge: null, rough: { far: 0.11, side: 0.5, turn: 0.55 }, bunker: { far: 0.18, side: 0.7, turn: 0.85 }, heather: { far: 0.2, side: 0.8, turn: 0.8 }, reeds: { far: 0.2, side: 0.8, turn: 0.8 } }, DEEP = { far: 0.14, side: 0.6, turn: 0.65 };
  /** What a lie can do to a shot with this club, or null from a clean one. Long clubs suffer most. */
  function grip(k, club) { const g = k in GRIP ? GRIP[k] : DEEP; if (!g || club.putt) return null; const m = club.carry >= 170 ? 1.3 : club.carry >= 100 ? 1 : club.carry >= 60 ? 0.9 : 0.75; return { far: g.far * m, side: g.side * m, turn: Math.min(1, g.turn * m) }; }
  /** One shot's luck from a lie. luck: three numbers from -1 to 1. Returns how much further it goes, how far off line, and how much of its curve is left. */
  const scuff = (k, club, luck) => { const g = grip(k, club); return g ? { far: luck[0] * g.far, side: luck[1] * g.side, hold: 1 - ((luck[2] + 1) / 2) * g.turn } : { far: 0, side: 0, hold: 1 }; };
  const drag = (k) => DRAG[k] || 5, firm = (k) => FIRM[k] || 0.5, lie = (k) => LIE[k] || 1;

  /** How long this hole's tiles are. Most are 30 yards; the holes at Azalea Hollow are drawn smaller than they play. K: how far a ball goes there, in tiles, next to here. */
  let per = YARDS, K = 1;
  function gauge(h) { per = h?.per || YARDS; K = (YARDS * (h?.zip || 1)) / per; }
  /** Each green tilts a little, always the same way for the same flag. A contoured green tilts differently from place to place. */
  function slope(h, s, x, y) {
    if (h.contour) return G.contour(h, x ?? h.cup[0] + 0.5, y ?? h.cup[1] + 0.5);
    const n = Math.sin(h.cup[0] * 12.9898 + h.cup[1] * 78.233) * 43758.5453, f = n - Math.floor(n), m = 0.04 + ((f * 97) % 1) * 0.1;
    const hill = s ? G.grade(s, ...mid(h.cup)) : [0, 0]; return [Math.cos(f * Math.PI * 2) * m - hill[0] * 0.07, Math.sin(f * Math.PI * 2) * m - hill[1] * 0.07]; // a green on a hillside falls away downhill
  }
  // Shots can be bent on purpose: -1 is a draw, which turns left, flies low and runs on; 1 is a fade, which turns right, flies high and stops.
  // Directions are for a right-handed golfer. TURN is how far to the side the ball starts, for each tile forward.
  const TURN = 0.5, SHAPES = { '-1': { name: 'Draw', carry: 0.98, high: 0.8, run: 1.35, does: 'Turns left. Flies low and runs on' }, 0: { name: 'Straight', carry: 1, high: 1, run: 1, does: 'No curve' }, 1: { name: 'Fade', carry: 0.95, high: 1.25, run: 0.55, does: 'Turns right. Flies high and stops soon' } };
  /** Wedges, chips and putts are too short or too steep to bend. */
  const bends = (club) => (club.carry || 0) >= 100;
  const mould = (club, shape) => SHAPES[bends(club) ? shape : 0];
  function launch(club, power, from, shape = 0) {
    const way = mould(club, shape), full = (club.carry * way.carry * power * lie(from)) / YARDS, d = full * K, time = 0.7 + full * 0.24, high = full * club.loft * way.high;
    return { d, time, high, speed: d / time, rise: (4 * high) / time, fall: (8 * high) / (time * time) };
  }
  /** How far a shot flies before it first lands, in tiles. */
  const flight = (club, power, from, shape = 0) => (club.putt ? 0 : launch(club, power, from, shape).d);
  /** Carry plus run on flat, even ground. */
  function reach(club, power, from, ground = 'fairway', soil = 1, shape = 0) {
    if (club.putt) return (club.putt * power * drag('green')) / drag(from);
    const l = launch(club, power, from, shape);
    let v = l.speed * club.run * mould(club, shape).run * firm(ground) * soil, up = l.rise * 0.35, d = l.d;
    while (up > 0.5) { d += (v * 2 * up) / l.fall; v *= 0.8; up *= 0.35; }
    return d + (v * v) / (2 * drag(ground) * K);
  }
  function powerFor(club, distance, from, ground, soil, shape = 0) {
    let lo = 0.03, hi = 1;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (reach(club, m, from, ground, soil, shape) < distance) lo = m; else hi = m; }
    return hi;
  }
  function pickClub(distance, from, ground, soil, shape = 0) {
    if (from === 'green') return PUTTER;
    for (let i = PUTTER - 1; i > 0; i--) if (reach(CLUBS[i], 1, from, ground, soil, shape) >= distance) return i;
    return from === 'tee' || from === 'fairway' ? 0 : 1;
  }

  /** The line a clean shot takes over the ground, as [x, y, height], bent so that it still finishes where it was aimed. */
  function curve(s, from, angle, club, power, shape = 0, soil = 1) {
    if (!bends(club)) shape = 0; const start = G.lieAt(s, ...from), rough = reach(club, power, start, 'fairway', soil, shape), land = G.lieAt(s, from[0] + Math.cos(angle) * rough, from[1] + Math.sin(angle) * rough), l = launch(club, power, start, shape), far = reach(club, power, start, land === 'green' ? 'green' : 'fairway', soil, shape), turn = shape * TURN, a = angle - Math.atan((turn * (far - l.d)) / far), cos = Math.cos(a), sin = Math.sin(a), pts = [], high = l.high;
    const add = (f, q, z) => pts.push([from[0] + cos * f - sin * q, from[1] + sin * f + cos * q, z]); for (let i = 0; i <= 20; i++) { const t = i / 20; add(l.d * t, turn * l.d * (t * t - t), 4 * high * t * (1 - t)); } for (let i = 1; i <= 3; i++) { const r = ((far - l.d) * i) / 3; add(l.d + r, turn * r, 0); }
    return { pts, angle: a };
  }
  /** The first tree or building a clean shot would hit, if any. */
  function blocked(s, from, angle, club, power, shape, soil) {
    const { pts } = curve(s, from, angle, club, power, shape, soil), own = `${Math.floor(from[0])},${Math.floor(from[1])}`; for (let i = 1; i < pts.length; i++) for (const t of [0, 0.5]) { const [x, y, z] = pts[i].map((n, k) => n + (pts[i - 1][k] - n) * t), k = kindAt(s, x, y), tall = KINDS[k].tall || 0; if (!tall || z >= tall || `${Math.floor(x)},${Math.floor(y)}` === own) continue; if (!G.TREES.has(k) || Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5) < 0.4) return k; }
    return null;
  }
  /** What a golfer would call the shot just hit. Empty when there's nothing to say. */
  function shotName(shape, miss) {
    const m = shape ? miss * shape : Math.abs(miss), side = miss > 0 ? 'right' : 'left'; if (!shape) return m > 0.5 ? (miss > 0 ? 'Slice' : 'Hook') : m > 0.25 ? `A touch ${side}` : miss === 0 ? 'Pure strike' : '';
    return m > 0.35 ? (shape > 0 ? 'Slice' : 'Hook') : m < -0.35 ? `The ${SHAPES[shape].name.toLowerCase()} didn’t turn` : `Nice ${SHAPES[shape].name.toLowerCase()}`;
  }

  /**
   * Plays one stroke. miss runs from -1 (left) to 1 (right), and shape from -1 (draw) to 1 (fade).
   * path holds [x, y, height] thirty times a second.
   */
  function strike(s, h, from, angle, index, power, miss = 0, wind = [0, 0], shape = 0, hold = 1) {
    gauge(h); const club = CLUBS[index], start = G.lieAt(s, ...from), cup = mid(h.cup), even = h.contour ? null : slope(h, s), dt = 1 / 60, hills = !!s.high,  soil = G.sky(s).soil;
    const path = [[from[0], from[1], 0]], events = [], hit = new Set([`${Math.floor(from[0])},${Math.floor(from[1])}`]);
    let [x, y] = from, z = 0, vx, vy, vz = 0, ax = 0, ay = 0, fall = 0, floor = s.high ? G.lift(s, ...from) : 0, air = false, landed = false, end = 'rest';
    if (club.putt) {
      const v = Math.sqrt(2 * drag('green') * club.putt * power), a = angle + miss * 0.06;
      vx = Math.cos(a) * v; vy = Math.sin(a) * v;
    } else {
      if (!bends(club)) shape = 0; const l = launch(club, power, start, shape), turn = shape * TURN, a = (shape ? curve(s, from, angle, club, power, shape, soil).angle : angle) + miss * 0.1, bend = ((miss * 0.1 + turn * hold - lean(s, from, angle)) * l.d * 2) / (l.time * l.time);
      vx = (Math.cos(a) + Math.sin(a) * turn) * l.speed; vy = (Math.sin(a) - Math.cos(a) * turn) * l.speed; vz = l.rise; fall = l.fall; air = true;
      const blow = (0.03 * 2 * K) / l.time;
      ax = -Math.sin(a) * bend + wind[0] * blow; ay = Math.cos(a) * bend + wind[1] * blow;
    }
    for (let i = 1; i < 1500; i++) {
      if (air) { vx += ax * dt; vy += ay * dt; vz -= fall * dt; z += vz * dt; }
      x += vx * dt; y += vy * dt; if (hills) { const g = G.lift(s, x, y); if (air) z -= (g - floor) * HILL; floor = g; }
      const cx = Math.floor(x), cy = Math.floor(y), k = G.lieAt(s, x, y), tall = KINDS[k].tall || 0, cell = `${cx},${cy}`;
      if (tall && z < tall && !hit.has(cell)) {
        const tree = G.TREES.has(k);
        if (!tree || Math.hypot(x - cx - 0.5, y - cy - 0.5) < 0.32) {
          hit.add(cell); events.push([path.length, tree ? 'tree' : 'knock']);
          const keep = tree ? 0.12 : -0.35;
          if (!tree) { x -= vx * dt * 2; y -= vy * dt * 2; hit.delete(cell); }
          vx *= keep; vy *= keep; vz = Math.min(0, vz); ax = ay = 0;
        }
      }
      if (air && z <= 0) {
        z = 0;
        if (!owned(s, cx, cy)) end = 'out';
        else if (k === 'pond') end = 'water';
        if (end !== 'rest') { events.push([path.length, end]); break; }
        const keep = landed ? 0.8 : club.run * mould(club, shape).run * firm(k) * soil;
        vx *= keep; vy *= keep; ax = ay = 0;
        vz = k === 'bunker' ? 0 : -vz * 0.35;
        if (!landed) events.push([path.length, k === 'bunker' ? 'sand' : 'land']);
        landed = true;
        if (vz < 0.5) { air = false; vz = 0; }
      } else if (!air) {
        if (!owned(s, cx, cy)) { end = 'out'; events.push([path.length, end]); break; }
        if (k === 'pond') { end = 'water'; events.push([path.length, end]); break; }
        const v = Math.hypot(vx, vy);
        if (Math.hypot(x - cup[0], y - cup[1]) < (club.putt ? CUP : FLY) && v < (club.putt ? 1.5 : 1.1)) { [x, y] = cup; end = 'holed'; events.push([path.length, end]); break; }
        const next = v - drag(k) * (club.putt ? 1 : K) * dt;
        if (next <= 0.02) break;
        vx *= next / v; vy *= next / v;
        if (k === 'green') { const tilt = even || slope(h, s, x, y); vx += tilt[0] * dt; vy += tilt[1] * dt; } else if (hills) { const [gx, gy] = G.grade(s, x, y); vx -= gx * ROLL * dt; vy -= gy * ROLL * dt; }
      }
      if (i % 2 === 0) path.push([x, y, z]);
    }
    path.push([x, y, 0]);
    return { path, events, end, x, y, club: index, shape, miss };
  }

  /** Extra distance to allow for the climb to a target, in tiles. Less than nothing when it's downhill. */
  const uphill = (s, from, to) => (s.high ? ((G.lift(s, ...to) - G.lift(s, ...from)) * G.STEP) / per : 0);
  /** How much a ball turns from a side slope, where the course has them: above nought when the land is higher on the right, and the ball goes left. */
  const lean = (s, from, angle) => { if (!s.sidehill || ['tee', 'green'].includes(G.lieAt(s, ...from))) return 0; const [gx, gy] = G.grade(s, ...from); return Math.max(-0.12, Math.min(0.12, (-Math.sin(angle) * gx + Math.cos(angle) * gy) * 0.14)); };
  /** The wind in a corner where it never makes up its mind. */
  const swirl = (wind, a, b) => { const t = (a - 0.5) * 2.6, k = 0.5 + b, cos = Math.cos(t) * k, sin = Math.sin(t) * k; return [wind[0] * cos - wind[1] * sin, wind[0] * sin + wind[1] * cos]; };
  const wobble = (s) => random(s) + random(s) - 1;
  /** A computer golfer always plays straight at the flag. wet counts balls just lost from here. */
  /** How to play a shot. Careful golfers lay up short of trouble; bold ones swing hard. */
  const PLANS = { careful: { name: 'Careful', might: 0.92, loose: 0.8, does: 'Shorter and straighter. Lays up short of water and sand' }, even: { name: 'Balanced', might: 1, loose: 1, does: 'The usual game' }, bold: { name: 'Bold', might: 1.14, loose: 1.16, does: 'Longer, wilder, and at the flag' } };
  function guestShot(s, h, from, g, wet = 0, wind = [0, 0], plan = 'even') {
    gauge(h); const cup = mid(h.cup), start = G.lieAt(s, ...from), gap = span(from, cup); let to = cup, angle; const own = g.shape || 0; if (g.make) g = g.make({ lie: start, gap: gap * per, yards: G.line(h).len * per });
    if (s.level) { const even = (v) => s.field + (v - 80) * s.level; g = { ...g, carry: even(g.carry), control: even(g.control), putting: even(g.putting) }; } // a great course brings golfers closer together
    if (start === 'green') {
      const tilt = h.contour ? [0.15, 0.5, 0.85].map((t) => slope(h, s, from[0] + (cup[0] - from[0]) * t, from[1] + (cup[1] - from[1]) * t)).reduce((a, b) => [a[0] + b[0] / 3, a[1] + b[1] / 3], [0, 0]) : slope(h, s), time = Math.sqrt((2 * gap) / drag('green')), read = (g.putting / 110) * 0.5 * time * time * 0.75;
      const ax = cup[0] - tilt[0] * read, ay = cup[1] - tilt[1] * read;
      angle = Math.atan2(ay - from[1], ax - from[0]) + wobble(s) * (1.4 - g.putting * 0.0086);
      const far = (span(from, [ax, ay]) + 0.18) * (1 + wobble(s) * (1.05 - g.putting * 0.0072));
      return strike(s, h, from, angle, PUTTER, Math.min(1, Math.max(0.02, far / 3.5)));
    }
    const soil = G.sky(s).soil, way = PLANS[plan], might = (0.5 + g.carry / 330) * way.might; if (h.bend) to = G.aimAt(h, from, reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, plan); angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const go = to === cup ? gap : span(from, to); let aim = go * 0.72 ** wet;
    if (plan === 'careful' && !wet) { const most = reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, far = Math.min(go, most); for (const f of [1, 0.88, 0.76, 0.64]) { const d = far * f, bad = [-0.5, 0, 0.5].some((e) => ['pond', 'bunker', 'heather', 'reeds'].includes(kindAt(s, from[0] + Math.cos(angle) * (d + e), from[1] + Math.sin(angle) * (d + e)))); if (!bad) { if (f < 1) aim = d; break; } } }
    if (s.away && wet) { // once wet, a golfer plays up to the water and then over it, or has the same club again if the green is in range
      const most = reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might; aim = go; if (to !== cup || go > most * 0.8) for (let d = 1.5; d < Math.min(go, most) + 1; d += 0.3) if (kindAt(s, from[0] + Math.cos(angle) * d, from[1] + Math.sin(angle) * d) === 'pond') { if (d > 3) aim = d - 1; break; }
    }
    if (s.away && !wet && plan !== 'bold') { // a creek that can't be carried is played short of
      const most = reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, damp = (d) => [-0.7, 0, 0.6, 1.2].some((e) => kindAt(s, from[0] + Math.cos(angle) * (d + e), from[1] + Math.sin(angle) * (d + e)) === 'pond'), far = Math.min(aim, most);
      if ((to !== cup || go > most * 0.94) && damp(far)) for (let d = far - 0.3; d > 1.2; d -= 0.3) if (!damp(d)) { aim = d; break; }
      if (start !== 'tee' && go > most * 0.72) for (let d = go * 0.65; d < go; d += 0.3) if (kindAt(s, from[0] + Math.cos(angle) * d, from[1] + Math.sin(angle) * d) === 'pond') { const o = G.offHole(h, ...from).t, was = angle; for (let t = 0.96; t > o + 0.05; t -= 0.03) { const p = G.pointOn(h, t), q = span(from, p); if (q > go * 0.75) continue; angle = Math.atan2(p[1] - from[1], p[0] - from[0]); if (damp(q)) { angle = was; continue; } to = p; aim = q; break; } break; } // a long club lands well short of where it stops: not over a pond, so play on down the fairway instead
    }
    if (s.high) aim = Math.max(1, aim + uphill(s, from, to)); const ground = to === cup && gap < 8 ? 'green' : 'fairway';
    // Golfers play the shape that comes naturally when there's room. To get round a tree, a good one will bend it either way.
    const load = (q) => { const c = pickClub(aim / might, start, ground, soil, q); return [c, powerFor(CLUBS[c], aim / might, start, ground, soil, q)]; }; let shape = 0, round = null, [club, power] = load(0);
    if (g.control >= 45 && bends(CLUBS[club]) && ['tee', 'fairway', 'rough'].includes(start)) { const stop = (q) => { const [c, p] = q ? load(q) : [club, power]; return q && !bends(CLUBS[c]) ? 'none' : blocked(s, from, angle, CLUBS[c], Math.min(1, p * might), q, soil); }; round = stop(0); if (round) { shape = (own ? [own, -own] : [-1, 1]).find((q) => (q === own || g.control >= 60) && !stop(q)) || 0; if (!shape) round = null; } else if (own && start === 'tee' && !stop(own)) shape = own; if (shape) [club, power] = load(shape); }
    const loose = (1.5 - g.control * 0.01) * way.loose * (shape && shape !== own ? 1.25 : 1);
    if (s.sidehill) angle += lean(s, from, angle) * Math.min(1, g.control / 105); const held = grip(start, CLUBS[club]) ? scuff(start, CLUBS[club], [wobble(s), wobble(s), random(s) * 2 - 1].map((n) => n * (1.5 - g.control * 0.008))) : scuff('tee', CLUBS[club], []);
    const shot = strike(s, h, from, angle, club, Math.min(1.08, power * might * (1 + wobble(s) * loose * 0.3) * (1 + held.far)), wobble(s) * loose * 2 + held.side, (h.swirl ? swirl(wind, random(s), random(s)) : wind).map((w) => (g.calm ? 0 : w * (1 - g.control / 140))), shape, Math.max(0, Math.min(1, held.hold))); shot.round = round; return shot;
  }
  const limit = (s, h) => G.rate(s, h).par * 2;
  /** Plays a whole hole at once, for contests and tests. */
  function simHole(s, h, g, wind = [0, 0], plan = 'even', at = null) {
    let from = at ? at.from : mid(h.tee), score = at ? at.score : 0, wet = at ? at.wet : 0;
    const most = limit(s, h), shots = [];
    while (score < most) {
      const shot = guestShot(s, h, from, g, wet, wind, plan);
      score++; shots.push(shot);
      if (shot.end === 'holed') return { score, holed: true, shots };
      if (shot.end === 'rest') { from = [shot.x, shot.y]; wet = 0; } else { score++; wet++; }
    }
    return { score: most, holed: false, shots };
  }
  /** What the caddie thinks: every plan played out many times with the same luck, and what happens to the first ball. */
  function advise(s, h, from, g, wet, wind, strokes) {
    const was = s.rng, tries = 40, out = {}, start = G.lieAt(s, ...from), far = span(from, mid(h.cup)) * per;
    for (const plan of Object.keys(PLANS)) {
      const q = (out[plan] = { score: 0, lost: 0, sand: 0, on: 0 });
      for (let i = 0; i < tries; i++) { s.rng = 7919 * (i + 1); const r = simHole(s, h, g, wind, plan, { from, wet, score: strokes }), one = r.shots[0]; q.score += r.score / tries; if (!i) { q.shape = one.shape; q.round = one.round; } if (one.end === 'water' || one.end === 'out') q.lost += 1 / tries; else if (one.end === 'holed' || G.lieAt(s, one.x, one.y) === 'green') q.on += 1 / tries; else if (['bunker', 'heather', 'reeds'].includes(kindAt(s, one.x, one.y))) q.sand += 1 / tries; }
    }
    s.rng = was; const plans = Object.keys(PLANS), best = plans.reduce((p, q) => (out[q].score < out[p].score - 1e-9 ? q : p)), plan = out.even.score - out[best].score < 0.06 ? 'even' : best, mine = out[plan], odds = (n) => (n > 0.45 ? 'half the time' : `one time in ${Math.max(2, Math.round(1 / n))}`);
    const spread = Math.max(...plans.map((k) => out[k].score)) - Math.min(...plans.map((k) => out[k].score)), { careful, even, bold } = out;
    const turn = h.bend && start === 'tee', why = wet ? 'Forget the last one. Get this one dry.' : mine.round ? `${mine.shape < 0 ? 'Draw' : 'Fade'} it round the ${KINDS[mine.round].name.toLowerCase()}.` : spread < 0.08 ? 'Any plan works here. Trust the swing.'
      : turn && plan === 'bold' ? 'Cut the corner. It’s worth the risk.' : turn && plan === 'careful' ? 'Play to the corner, and leave a clear second shot.' : plan === 'careful' ? (even.lost - careful.lost > 0.05 ? `A full swing is lost ${odds(even.lost)}. Lay up.` : even.sand - careful.sand > 0.08 ? `A full swing finds trouble ${odds(even.sand)}. Stay short of it.` : 'Straight matters more than long here.')
      : plan === 'bold' ? (bold.on - even.on > 0.1 ? 'The green is in reach. Go for it.' : start === 'tee' ? 'There’s room out there. Let it go.' : 'Be brave. A miss costs very little.')
      : bold.lost - mine.lost > 0.05 ? `Going bold is lost ${odds(bold.lost)}. Not today.` : bold.sand - mine.sand > 0.08 ? 'Bold brings the sand into play.' : far > 260 ? 'No need to force it. There’s another shot to come.' : 'Just play to the flag.';
    return { plan, score: mine.score, scores: Object.fromEntries(plans.map((k) => [k, out[k].score])), why };
  }
  const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
  const scoreName = (score, par) => (score === 1 ? 'Hole in one' : NAMES[score - par] || `${score - par} over`);

  Object.assign(G, { grip, scuff, gauge, lean, swirl, per: (h) => h?.per || YARDS, SHAPES, bends, curve, blocked, shotName, PLANS, CLUBS, PUTTER, slope, uphill, flight, reach, powerFor, pickClub, strike, guestShot, simHole, advise, scoreName, limit, lie });
})();
