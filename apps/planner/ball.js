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
  const drag = (k) => DRAG[k] || 5, firm = (k) => FIRM[k] || 0.5, lie = (k) => LIE[k] || 1;

  /** Each green tilts a little, always the same way for the same flag. */
  function slope(h, s) {
    const n = Math.sin(h.cup[0] * 12.9898 + h.cup[1] * 78.233) * 43758.5453, f = n - Math.floor(n), m = 0.04 + ((f * 97) % 1) * 0.1;
    const hill = s ? G.grade(s, ...mid(h.cup)) : [0, 0]; return [Math.cos(f * Math.PI * 2) * m - hill[0] * 0.07, Math.sin(f * Math.PI * 2) * m - hill[1] * 0.07]; // a green on a hillside falls away downhill
  }
  function launch(club, power, from) {
    const d = (club.carry * power * lie(from)) / YARDS, time = 0.7 + d * 0.24, high = d * club.loft;
    return { d, time, speed: d / time, rise: (4 * high) / time, fall: (8 * high) / (time * time) };
  }
  /** Carry plus run on flat, even ground. */
  function reach(club, power, from, ground = 'fairway', soil = 1) {
    if (club.putt) return (club.putt * power * drag('green')) / drag(from);
    const l = launch(club, power, from);
    let v = l.speed * club.run * firm(ground) * soil, up = l.rise * 0.35, d = l.d;
    while (up > 0.5) { d += (v * 2 * up) / l.fall; v *= 0.8; up *= 0.35; }
    return d + (v * v) / (2 * drag(ground));
  }
  function powerFor(club, distance, from, ground, soil) {
    let lo = 0.03, hi = 1;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (reach(club, m, from, ground, soil) < distance) lo = m; else hi = m; }
    return hi;
  }
  function pickClub(distance, from, ground, soil) {
    if (from === 'green') return PUTTER;
    for (let i = PUTTER - 1; i > 0; i--) if (reach(CLUBS[i], 1, from, ground, soil) >= distance) return i;
    return from === 'tee' || from === 'fairway' ? 0 : 1;
  }

  /**
   * Plays one stroke. miss runs from -1 (left) to 1 (right).
   * path holds [x, y, height] thirty times a second.
   */
  function strike(s, h, from, angle, index, power, miss = 0, wind = [0, 0]) {
    const club = CLUBS[index], start = G.lieAt(s, ...from), cup = mid(h.cup), tilt = slope(h, s), dt = 1 / 60, hills = !!s.high,  soil = G.sky(s).soil;
    const path = [[from[0], from[1], 0]], events = [], hit = new Set([`${Math.floor(from[0])},${Math.floor(from[1])}`]);
    let [x, y] = from, z = 0, vx, vy, vz = 0, ax = 0, ay = 0, fall = 0, floor = s.high ? G.lift(s, ...from) : 0, air = false, landed = false, end = 'rest';
    if (club.putt) {
      const v = Math.sqrt(2 * drag('green') * club.putt * power), a = angle + miss * 0.06;
      vx = Math.cos(a) * v; vy = Math.sin(a) * v;
    } else {
      const l = launch(club, power, start), a = angle + miss * 0.1, bend = (miss * l.d * 0.1 * 2) / (l.time * l.time);
      vx = Math.cos(a) * l.speed; vy = Math.sin(a) * l.speed; vz = l.rise; fall = l.fall; air = true;
      const blow = (0.03 * 2) / l.time;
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
        const keep = landed ? 0.8 : club.run * firm(k) * soil;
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
        const next = v - drag(k) * dt;
        if (next <= 0.02) break;
        vx *= next / v; vy *= next / v;
        if (k === 'green') { vx += tilt[0] * dt; vy += tilt[1] * dt; } else if (hills) { const [gx, gy] = G.grade(s, x, y); vx -= gx * ROLL * dt; vy -= gy * ROLL * dt; }
      }
      if (i % 2 === 0) path.push([x, y, z]);
    }
    path.push([x, y, 0]);
    return { path, events, end, x, y, club: index };
  }

  /** Extra distance to allow for the climb to a target, in tiles. Less than nothing when it's downhill. */
  const uphill = (s, from, to) => (s.high ? ((G.lift(s, ...to) - G.lift(s, ...from)) * G.STEP) / YARDS : 0);
  const wobble = (s) => random(s) + random(s) - 1;
  /** A computer golfer always plays straight at the flag. wet counts balls just lost from here. */
  /** How to play a shot. Careful golfers lay up short of trouble; bold ones swing hard. */
  const PLANS = { careful: { name: 'Careful', might: 0.92, loose: 0.8, does: 'Shorter and straighter. Lays up short of water and sand' }, even: { name: 'Balanced', might: 1, loose: 1, does: 'The usual game' }, bold: { name: 'Bold', might: 1.14, loose: 1.16, does: 'Longer, wilder, and at the flag' } };
  function guestShot(s, h, from, g, wet = 0, wind = [0, 0], plan = 'even') {
    const cup = mid(h.cup), start = G.lieAt(s, ...from), gap = span(from, cup); let to = cup, angle; if (g.make) g = g.make({ lie: start, gap: gap * YARDS, yards: G.line(h).len * YARDS });
    if (start === 'green') {
      const tilt = slope(h, s), time = Math.sqrt((2 * gap) / drag('green')), read = (g.putting / 110) * 0.5 * time * time * 0.75;
      const ax = cup[0] - tilt[0] * read, ay = cup[1] - tilt[1] * read;
      angle = Math.atan2(ay - from[1], ax - from[0]) + wobble(s) * (1.4 - g.putting * 0.0086);
      const far = (span(from, [ax, ay]) + 0.18) * (1 + wobble(s) * (1.05 - g.putting * 0.0072));
      return strike(s, h, from, angle, PUTTER, Math.min(1, Math.max(0.02, far / 3.5)));
    }
    const soil = G.sky(s).soil, way = PLANS[plan], might = (0.5 + g.carry / 330) * way.might; if (h.bend) to = G.aimAt(h, from, reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, plan); angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const go = to === cup ? gap : span(from, to); let aim = go * 0.72 ** wet;
    if (plan === 'careful' && !wet) { const most = reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, far = Math.min(go, most); for (const f of [1, 0.88, 0.76, 0.64]) { const d = far * f, bad = [-0.5, 0, 0.5].some((e) => ['pond', 'bunker', 'heather', 'reeds'].includes(kindAt(s, from[0] + Math.cos(angle) * (d + e), from[1] + Math.sin(angle) * (d + e)))); if (!bad) { if (f < 1) aim = d; break; } } }
    if (s.high) aim = Math.max(1, aim + uphill(s, from, to)); const ground = to === cup && gap < 8 ? 'green' : 'fairway';
    const club = pickClub(aim / might, start, ground, soil), power = powerFor(CLUBS[club], aim / might, start, ground, soil);
    const loose = (1.5 - g.control * 0.01) * way.loose;
    return strike(s, h, from, angle, club, Math.min(1.08, power * might * (1 + wobble(s) * loose * 0.3)), wobble(s) * loose * 2, wind.map((w) => (g.calm ? 0 : w * (1 - g.control / 140))));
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
    const was = s.rng, tries = 40, out = {}, start = G.lieAt(s, ...from), far = span(from, mid(h.cup)) * YARDS;
    for (const plan of Object.keys(PLANS)) {
      const q = (out[plan] = { score: 0, lost: 0, sand: 0, on: 0 });
      for (let i = 0; i < tries; i++) { s.rng = 7919 * (i + 1); const r = simHole(s, h, g, wind, plan, { from, wet, score: strokes }), one = r.shots[0]; q.score += r.score / tries; if (one.end === 'water' || one.end === 'out') q.lost += 1 / tries; else if (one.end === 'holed' || G.lieAt(s, one.x, one.y) === 'green') q.on += 1 / tries; else if (['bunker', 'heather', 'reeds'].includes(kindAt(s, one.x, one.y))) q.sand += 1 / tries; }
    }
    s.rng = was; const plans = Object.keys(PLANS), best = plans.reduce((p, q) => (out[q].score < out[p].score - 1e-9 ? q : p)), plan = out.even.score - out[best].score < 0.06 ? 'even' : best, mine = out[plan], odds = (n) => (n > 0.45 ? 'half the time' : `one time in ${Math.max(2, Math.round(1 / n))}`);
    const spread = Math.max(...plans.map((k) => out[k].score)) - Math.min(...plans.map((k) => out[k].score)), { careful, even, bold } = out;
    const turn = h.bend && start === 'tee', why = wet ? 'Forget the last one. Get this one dry.' : spread < 0.08 ? 'Any plan works here. Trust the swing.'
      : turn && plan === 'bold' ? 'Cut the corner. It’s worth the risk.' : turn && plan === 'careful' ? 'Play to the corner, and leave a clear second shot.' : plan === 'careful' ? (even.lost - careful.lost > 0.05 ? `A full swing is lost ${odds(even.lost)}. Lay up.` : even.sand - careful.sand > 0.08 ? `A full swing finds trouble ${odds(even.sand)}. Stay short of it.` : 'Straight matters more than long here.')
      : plan === 'bold' ? (bold.on - even.on > 0.1 ? 'The green is in reach. Go for it.' : start === 'tee' ? 'There’s room out there. Let it go.' : 'Be brave. A miss costs very little.')
      : bold.lost - mine.lost > 0.05 ? `Going bold is lost ${odds(bold.lost)}. Not today.` : bold.sand - mine.sand > 0.08 ? 'Bold brings the sand into play.' : far > 260 ? 'No need to force it. There’s another shot to come.' : 'Just play to the flag.';
    return { plan, score: mine.score, scores: Object.fromEntries(plans.map((k) => [k, out[k].score])), why };
  }
  const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
  const scoreName = (score, par) => (score === 1 ? 'Hole in one' : NAMES[score - par] || `${score - par} over`);

  Object.assign(G, { PLANS, CLUBS, PUTTER, slope, uphill, reach, powerFor, pickClub, strike, guestShot, simHole, advise, scoreName, limit, lie });
})();
