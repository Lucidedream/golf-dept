// One set of ball physics for everyone: you, the guests and contest rivals. Distances are in tiles.
(() => {
  const G = globalThis.G, { KINDS, YARDS, kindAt, owned, mid, span, random } = G;

  // Five clubs, each for a stretch of distances. carry in yards, loft = height per tile of carry, least = the shortest shot it's meant for, in yards.
  // spin = backspin for each bit of forward speed: a driver hardly has any, a wedge has more than it can use. turn = how far it can be bent.
  const CLUBS = [
    { name: 'Driver', carry: 200, loft: 0.17, spin: 0.25, turn: 1, least: 150 }, { name: 'Wood', carry: 174, loft: 0.21, spin: 0.45, turn: 0.9, least: 120 },
    { name: 'Iron', carry: 145, loft: 0.29, spin: 1.2, turn: 0.75, least: 70 }, { name: 'Wedge', carry: 92, loft: 0.44, spin: 1.6, turn: 0.35, least: 10 }, { name: 'Putter', putt: 3.5, least: 0 },
  ];
  const PUTTER = CLUBS.length - 1, CUP = 0.032, FLY = 0.055; // capture radii in tiles for putts and approach shots
  const LIE = { rough: 0.88, heather: 0.68, bunker: 0.62, flowers: 0.8, pine: 0.75, maple: 0.75, birch: 0.75, ginkgo: 0.75, hedge: 0.7, reeds: 0.65, rock: 0.7 };
  const DRAG = { green: 0.9, fairway: 2.4, tee: 2.4, path: 1.2, bridge: 1.2, reeds: 9, rough: 5, heather: 9, flowers: 7, bunker: 10 };
  // What the ground does to a ball that lands on it. A landing ball is slowed more on a green than a putt is (see drag). up: how much of its fall it bounces back with. bite: how well the turf holds a spinning ball. keep: speed left after the thud.
  const TURF = { green: { up: 0.34, bite: 0.54, keep: 0.96 }, fairway: { up: 0.34, bite: 0.44, keep: 0.86 }, path: { up: 0.55, bite: 0.25, keep: 1 }, rough: { up: 0.17, bite: 0.55, keep: 0.5 }, bunker: { up: 0, bite: 0.9, keep: 0.12 }, heather: { up: 0.1, bite: 0.8, keep: 0.28 }, reeds: { up: 0.1, bite: 0.8, keep: 0.3 }, flowers: { up: 0.18, bite: 0.6, keep: 0.42 } }; TURF.tee = TURF.fairway; TURF.bridge = TURF.path;
  const GRASP = { tee: 1, fairway: 1, green: 1, path: 0.8, bridge: 0.8, rough: 0.55, bunker: 0.8 }; // how much backspin a club can put on from here: grass gets between it and the ball
  const HILL = 0.14, ROLL = 1.3; // how much one step of land matters to a ball in the air, and on the ground
  // How much of a clean strike a lie takes away. far: how much longer or shorter it can come out. side: how far off line. turn: how much of a draw or fade it can lose.
  const GRIP = { tee: null, fairway: null, green: null, path: null, bridge: null, rough: { far: 0.11, side: 0.5, turn: 0.55 }, bunker: { far: 0.18, side: 0.7, turn: 0.85 }, heather: { far: 0.2, side: 0.8, turn: 0.8 }, reeds: { far: 0.2, side: 0.8, turn: 0.8 } }, DEEP = { far: 0.14, side: 0.6, turn: 0.65 };
  /** What a lie can do to a shot with this club, or null from a clean one. Long clubs suffer most. */
  function grip(k, club) { const g = k in GRIP ? GRIP[k] : DEEP; if (!g || club.putt) return null; const m = club.carry >= 170 ? 1.3 : club.carry >= 100 ? 1 : club.carry >= 60 ? 0.9 : 0.75; return { far: g.far * m, side: g.side * m, turn: Math.min(1, g.turn * m) }; }
  /** One shot's luck from a lie. luck: three numbers from -1 to 1. Returns how much further it goes, how far off line, and how much of its curve is left. */
  const scuff = (k, club, luck) => { const g = grip(k, club); return g ? { far: luck[0] * g.far, side: luck[1] * g.side, hold: 1 - ((luck[2] + 1) / 2) * g.turn } : { far: 0, side: 0, hold: 1 }; };
  const lie = (k) => LIE[k] || 1;
  /** Wet ground is soft and slow, and dry or frozen ground is hard and quick. soil comes from the weather. */
  const drag = (k, soil = 1, putt = false) => (k === 'green' && !putt ? 1.5 : DRAG[k] || 5) / soil ** (k === 'green' ? 0.35 : 0.6);
  const turf = (k, soil = 1) => { const q = TURF[k] || TURF.flowers; return soil === 1 ? q : { up: q.up * soil ** 0.5, bite: q.bite / soil ** 0.3, keep: Math.min(1, q.keep * soil ** 0.5) }; };
  /**
   * A ball meeting the ground. v: its speed over the ground, and w: its backspin as the speed of its skin, both as [x, y]. fall: how hard it comes down.
   * The bottom of a spinning ball slides over the turf at v + w. The turf drags against that, by as much as its grip allows, until the ball only rolls.
   * So a low drive skids on, an iron checks, and a wedge with spin to spare stops or comes back. Changes v and w, and returns the speed it goes up with.
   */
  function bounce(v, w, fall, t) {
    const sx = v[0] + w[0], sy = v[1] + w[1], slip = Math.hypot(sx, sy); if (slip > 1e-6) { const pull = Math.min(t.bite * (1 + t.up) * fall, (slip * 2) / 7) / slip; v[0] -= sx * pull; v[1] -= sy * pull; w[0] -= sx * pull * 2.5; w[1] -= sy * pull * 2.5; }
    v[0] *= t.keep; v[1] *= t.keep; w[0] *= t.keep; w[1] *= t.keep; return fall * t.up;
  }
  const SKID = 0.5; // the grip of turf on a ball that slides along it, next to the pull of the ground on that shot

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
  const TURN = 0.5, SHAPES = { '-1': { name: 'Draw', carry: 0.98, high: 0.8, spin: 0.7, does: 'Turns left. Flies low and runs on' }, 0: { name: 'Straight', carry: 1, high: 1, spin: 1, does: 'No curve' }, 1: { name: 'Fade', carry: 0.95, high: 1.25, spin: 1.35, does: 'Turns right. Flies high and stops soon' } };
  /** Wedges, chips and putts are too short or too steep to bend. */
  const bends = (club) => (club.carry || 0) >= 100;
  const mould = (club, shape) => SHAPES[bends(club) ? shape : 0];
  // You bend a ball another way: it sets off where you aim, and leaves that line by the way you flick. BEND is how far, for each tile of carry.
  const BEND = 0.23;
  /**
   * How a ball leaves the club. spin: how fast the flick was, from -1 to 1. A quick one puts on more backspin and climbs; a slow one stays low and runs, which with a wedge is a chip and run.
   */
  function launch(club, power, from, shape = 0, spin = 0) {
    const way = mould(club, shape), full = (club.carry * way.carry * power * lie(from)) / YARDS, d = full * K, lob = 1 + spin * (club.spin > 1 ? (spin < 0 ? 0.62 : 0.25) : 0.2), time = (0.7 + full * 0.24) * Math.sqrt(lob), high = full * club.loft * way.high * lob, speed = d / time;
    return { d, time, high, speed, rise: (4 * high) / time, fall: (8 * high) / (time * time), back: speed * club.spin * way.spin * (GRASP[from] || 0.5) * (1 + spin * (spin < 0 ? 0.85 : 0.7)) };
  }
  /** How far a ball goes on after it first lands, on flat ground. */
  function run(l, ground, soil) {
    const t = turf(ground, soil), v = [l.speed, 0], w = [l.back, 0]; let up = bounce(v, w, l.rise, t), d = 0;
    while (up > 0.1) { d += (v[0] * 2 * up) / l.fall; up = bounce(v, w, up, t); }
    const slip = v[0] + w[0], a = SKID * l.fall * Math.sign(slip), time = Math.abs(slip) / (SKID * l.fall * 3.5), end = v[0] - a * time; d += ((v[0] + end) / 2) * time; return d + (Math.sign(end) * end * end) / (2 * drag(ground, soil) * K);
  }
  /** How far a shot flies before it first lands, in tiles. */
  const flight = (club, power, from, shape = 0, spin = 0) => (club.putt ? 0 : launch(club, power, from, shape, spin).d);
  /** Carry plus run on flat, even ground. */
  function reach(club, power, from, ground = 'fairway', soil = 1, shape = 0, spin = 0) {
    if (club.putt) return (club.putt * power * DRAG.green) / drag(from, soil, true);
    const l = launch(club, power, from, shape, spin); return l.d + run(l, ground, soil);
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
  /** The line a ball takes over the ground when you bend it with the flick: it starts where you aim, and leaves that line more and more. Points are [x, y, height]. */
  function arc(s, from, angle, club, power, curl = 0, spin = 0) {
    const soil = G.sky(s).soil, l = launch(club, power, G.lieAt(s, ...from), 0, spin), far = reach(club, power, G.lieAt(s, ...from), 'fairway', soil, 0, spin), q = curl * club.turn * BEND, cos = Math.cos(angle), sin = Math.sin(angle), pts = [], add = (f, o, z) => pts.push([from[0] + cos * f - sin * o, from[1] + sin * f + cos * o, z]);
    for (let i = 0; i <= 20; i++) { const t = i / 20; add(l.d * t, q * l.d * t * t, 4 * l.high * t * (1 - t)); } for (let i = 1; i <= 3; i++) { const r = (Math.max(0, far - l.d) * i) / 3; add(l.d + r, q * l.d + q * 2.3 * r, 0); } return pts;
  }
  /** How much higher a spot on the green lies than the hole. It follows from the slopes a putt feels, added up along the way. */
  function elev(s, h, x, y, cup = mid(h.cup)) {
    const dx = (x - cup[0]) / 8, dy = (y - cup[1]) / 8, flat = h.contour ? null : slope(h, s); let z = 0; for (let i = 0; i < 8; i++) { const [a, b] = flat || slope(h, s, cup[0] + dx * (i + 0.5), cup[1] + dy * (i + 0.5)); z -= a * dx + b * dy; } return z;
  }
  /** The first tree or building a clean shot would hit, if any. */
  function blocked(s, from, angle, club, power, shape, soil) {
    const { pts } = curve(s, from, angle, club, power, shape, soil), own = `${Math.floor(from[0])},${Math.floor(from[1])}`; for (let i = 1; i < pts.length; i++) for (const t of [0, 0.5]) { const [x, y, z] = pts[i].map((n, k) => n + (pts[i - 1][k] - n) * t), k = kindAt(s, x, y), tall = KINDS[k].tall || 0; if (!tall || z >= tall || `${Math.floor(x)},${Math.floor(y)}` === own) continue; if (!G.TREES.has(k) || Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5) < 0.4) return k; }
    return null;
  }
  /** Where in its path a shot first comes down. A putt never leaves the ground, so that's the start. */
  const landing = (shot) => { const e = shot.events.find((q) => q[1] !== 'tree' && q[1] !== 'knock'); return CLUBS[shot.club].putt ? 0 : Math.min(e ? e[0] : shot.path.length - 1, shot.path.length - 1); };
  /** What to call a shot you bent and spun yourself. */
  function flickName(club, curl, spin) {
    if (club.putt) return ''; const c = Math.abs(curl) * club.turn, way = curl > 0 ? 1 : -1, turn = c > 0.6 ? (way > 0 ? 'Big slice' : 'Big hook') : c > 0.12 ? (way > 0 ? 'Fade' : 'Draw') : '', snap = spin > 0.45 ? 'high spin' : spin < -0.45 ? (club.spin > 1.3 ? 'chip and run' : 'low runner') : '';
    const text = [turn, snap].filter(Boolean).join(', '); return text ? text[0].toUpperCase() + text.slice(1) : 'Pure strike';
  }
  /** What a golfer would call the shot just hit. Empty when there's nothing to say. */
  function shotName(shape, miss) {
    const m = shape ? miss * shape : Math.abs(miss), side = miss > 0 ? 'right' : 'left'; if (!shape) return m > 0.5 ? (miss > 0 ? 'Slice' : 'Hook') : m > 0.25 ? `A touch ${side}` : miss === 0 ? 'Pure strike' : '';
    return m > 0.35 ? (shape > 0 ? 'Slice' : 'Hook') : m < -0.35 ? `The ${SHAPES[shape].name.toLowerCase()} didn’t turn` : `Nice ${SHAPES[shape].name.toLowerCase()}`;
  }

  /**
   * Plays one stroke. miss runs from -1 (left) to 1 (right), and shape from -1 (draw) to 1 (fade).
   * spin: how quick the flick was, from -1 to 1. curl: how far you bent it, from -1 (left) to 1 (right).
   * path holds [x, y, height] thirty times a second.
   */
  function strike(s, h, from, angle, index, power, miss = 0, wind = [0, 0], shape = 0, hold = 1, spin = 0, curl = 0) {
    gauge(h); const club = CLUBS[index], start = G.lieAt(s, ...from), cup = mid(h.cup), even = h.contour ? null : slope(h, s), dt = 1 / 60, hills = !!s.high,  soil = G.sky(s).soil;
    const path = [[from[0], from[1], 0]], events = [], hit = new Set([`${Math.floor(from[0])},${Math.floor(from[1])}`]);
    let [x, y] = from, z = 0, vx, vy, vz = 0, ax = 0, ay = 0, fall = 0, floor = s.high ? G.lift(s, ...from) : 0, air = false, landed = false, lipped = false, back = 0, kick = 0, end = 'rest'; const v2 = [0, 0], w = [0, 0]; // w: backspin
    if (club.putt) {
      const v = Math.sqrt(2 * DRAG.green * club.putt * power), a = angle + miss * 0.06;
      vx = Math.cos(a) * v; vy = Math.sin(a) * v;
    } else {
      if (!bends(club)) shape = 0; const l = launch(club, power, start, shape, spin), turn = shape * TURN, a = (shape ? curve(s, from, angle, club, power, shape, soil).angle : angle) + miss * 0.1, bend = ((miss * 0.1 + curl * club.turn * BEND * hold + turn * hold - lean(s, from, angle)) * l.d * 2) / (l.time * l.time);
      vx = (Math.cos(a) + Math.sin(a) * turn) * l.speed; vy = (Math.sin(a) - Math.cos(a) * turn) * l.speed; vz = l.rise; fall = l.fall; air = true; back = l.back; kick = curl * club.turn * 0.2 * l.speed;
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
        const was = Math.hypot(vx, vy); if (!landed && was > 1e-6) { w[0] = (vx * back + vy * kick) / was; w[1] = (vy * back - vx * kick) / was; } v2[0] = vx; v2[1] = vy; vz = bounce(v2, w, -vz, turf(k, soil)); ax = ay = 0; const on = (v2[0] * vx + v2[1] * vy) / (was || 1); [vx, vy] = v2;
        events.push([path.length, k === 'bunker' ? 'sand' : landed ? 'hop' : 'land']); if (k === 'green' && !events.some((e) => e[1] === 'check') && on < was * 0.3 && was > 0.3) events.push([path.length, 'check']);
        landed = true;
        if (vz < 0.1) { air = false; vz = 0; }
      } else if (!air) {
        if (!owned(s, cx, cy)) { end = 'out'; events.push([path.length, end]); break; }
        if (k === 'pond') { end = 'water'; events.push([path.length, end]); break; }
        const v = Math.hypot(vx, vy);
        const gap = Math.hypot(x - cup[0], y - cup[1]);
        if (!club.putt && gap < FLY && v < 1.1) { [x, y] = cup; end = 'holed'; events.push([path.length, end]); break; }
        if (club.putt && !lipped && v > 0 && gap <= CUP + v * dt) {
          // Sweep the step across the opening. A glancing putt crosses a shorter chord and has less time to fall.
          const ux = vx / v, uy = vy / v, dx = x - cup[0], dy = y - cup[1];
          const side = (uy * dx - ux * dy) / CUP, along = ux * dx + uy * dy;
          const half = CUP * Math.sqrt(Math.max(0, 1 - side * side));
          if (half > 0 && along >= -half && along - v * dt <= half) {
            if (v < 1.05 * half / CUP) { [x, y] = cup; end = 'holed'; events.push([path.length, end]); break; }
            if (along >= half) {
              lipped = true;
              x -= ux * (along - half); y -= uy * (along - half);
              if (Math.abs(side) < 0.45) {
                // A hard, central putt hits the back lip and skips back onto the turf.
                events.push([path.length, 'skip']);
                vx *= 0.62; vy *= 0.62; vz = Math.min(0.64, v * 0.32); fall = 6;
                air = landed = true; w[0] = -vx; w[1] = -vy;
              } else {
                events.push([path.length, 'lip']);
                // A thin edge barely nudges the ball. Never turn it back inside the rim.
                const turn = Math.sign(side) * Math.acos(Math.abs(side)) * Math.min(1, 1.2 / v);
                const cos = Math.cos(turn), sin = Math.sin(turn), keep = 1 - 0.48 * half / CUP;
                [vx, vy] = [(vx * cos - vy * sin) * keep, (vx * sin + vy * cos) * keep];
              }
              path.push([x, y, 0]); continue;
            }
          }
        }
        const sx = vx + w[0], sy = vy + w[1], slip = Math.hypot(sx, sy), skid = SKID * fall * dt;
        if (!club.putt && slip > skid * 3.5) { const q = skid / slip; vx -= sx * q; vy -= sy * q; w[0] -= sx * q * 2.5; w[1] -= sy * q * 2.5; if (i % 2 === 0) path.push([x, y, z]); continue; } // still sliding, so still losing its spin
        w[0] = -vx; w[1] = -vy; const next = v - drag(k, soil, club.putt) * (club.putt ? 1 : K) * dt;
        if (next <= 0.02) break;
        vx *= next / v; vy *= next / v;
        if (k === 'green') { const tilt = even || slope(h, s, x, y); vx += tilt[0] * dt; vy += tilt[1] * dt; } else if (hills) { const [gx, gy] = G.grade(s, x, y); vx -= gx * ROLL * dt; vy -= gy * ROLL * dt; }
      }
      if (i % 2 === 0) path.push([x, y, z]);
    }
    path.push([x, y, 0]);
    return { path, events, end, x, y, club: index, shape, miss, spin, curl };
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
      const tilt = h.contour ? [0.15, 0.5, 0.85].map((t) => slope(h, s, from[0] + (cup[0] - from[0]) * t, from[1] + (cup[1] - from[1]) * t)).reduce((a, b) => [a[0] + b[0] / 3, a[1] + b[1] / 3], [0, 0]) : slope(h, s), time = Math.sqrt((2 * gap) / drag('green', G.sky(s).soil, true)), read = (g.putting / 110) * 0.5 * time * time * 0.75, pace = reach(CLUBS[PUTTER], 1, 'green', 'green', G.sky(s).soil);
      const ax = cup[0] - tilt[0] * read, ay = cup[1] - tilt[1] * read;
      angle = Math.atan2(ay - from[1], ax - from[0]) + wobble(s) * (0.6 - g.putting * 0.004);
      const far = (span(from, [ax, ay]) + 0.12) * (1 + wobble(s) * (0.85 - g.putting * 0.006));
      return strike(s, h, from, angle, PUTTER, Math.min(1, Math.max(0.02, far / pace)));
    }
    const soil = G.sky(s).soil, way = PLANS[plan], might = (0.5 + g.carry / 330) * way.might; if (h.bend || (h.island && start === 'tee' && plan !== 'bold')) to = G.aimAt(h, from, reach(CLUBS[start === 'tee' || start === 'fairway' ? 0 : 1], 1, start, 'fairway', soil) * might, plan); angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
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

  Object.assign(G, { launch, landing, arc, elev, flickName, grip, scuff, gauge, lean, swirl, per: (h) => h?.per || YARDS, SHAPES, bends, curve, blocked, shotName, PLANS, CLUBS, PUTTER, CUP, slope, uphill, flight, reach, powerFor, pickClub, strike, guestShot, simHole, advise, scoreName, limit, lie });
})();
