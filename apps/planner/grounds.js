// The grounds beside the drive: what each finished project puts up there, and the people who use it.
(() => {
  const G = globalThis.G, { GUESTS, CONTESTS, PROJECTS, random } = G;

  // Where each building stands: its tiles, and where people step in from the drive. Rows -9 to -6 are behind the drive.
  const LOTS = {
    stand: { x: 20, y: -8, w: 5, d: 3, door: [22.5, -4.6] }, museum: { x: 26, y: -8, w: 4, d: 3, door: [28, -4.6] },
    school: { x: 31, y: -7, w: 2, d: 2, door: [32, -4.6] }, rooms: { x: 33, y: -8, w: 3, d: 3, door: [34.5, -4.6] },
  };
  const SPOTS = { carts: [20.6, -1.3], masters: [26.8, -1.3], nets: [31.5, -1.5], drains: [4, 0] }, BEDS = 8;
  const under = (s, id) => s.projects[id] > 0, up = (s, id) => G.done(s, id) || under(s, id);
  const centre = (id) => { const q = LOTS[id]; return q ? [q.x + q.w / 2, q.y + q.d / 2] : SPOTS[id]; };
  /** The building, or building site, on a tile. */
  const lotAt = (s, x, y) => (y >= -4 || y < -8 || x < 20 ? null : Object.keys(LOTS).find((id) => { const q = LOTS[id]; return x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.d && up(s, id); }) || null);
  const builtKey = (s) => Object.keys(LOTS).map((id) => (G.done(s, id) ? 2 : under(s, id) ? 1 : 0)).join('');
  /** The prize-giving is held in front of the grandstand once there is one. */
  const stageAt = (s) => [G.done(s, 'stand') ? 22.5 : G.hallSize(s)[0] + 7, -3.5];

  // ---- The grandstand: three rows of six
  const ROWS = 3, SEATS = 6, seat = (n) => { const row = Math.floor(n / SEATS) % ROWS, k = n % SEATS; return { x: 20.45 + k * 0.82 + (row % 2) * 0.1, y: -5.35 - row * 0.85 }; }, rake = (y) => (y > -5 ? 0 : 0.35 + Math.min(2, Math.max(0, (-5.35 - y) / 0.85)) * 0.42);
  /** People who come to watch a festival. Nobody is in two places at once. */
  function watching(s, out) {
    if (!G.done(s, 'stand') || !s.fair) return []; const group = s.fair.n, list = s.guests.map((g, i) => i).filter((i) => s.guests[i].known && !s.guests[i].out && !out.has(i)).sort((a, b) => (GUESTS[b].group === group) - (GUESTS[a].group === group));
    return list.slice(0, 13).map((i, n) => ({ i, n: (n * 7 + 3) % 18, ...seat((n * 7 + 3) % 18), row: true }));
  }

  // ---- The museum
  const exhibits = (s) => CONTESTS.filter((c) => s.won[c.id]).length + s.cards.length + Object.keys(s.gifts).length + (s.chapters || 0) + Math.min(8, s.album.length);
  const ticket = (s) => Math.round((4 + exhibits(s) * 0.4) * G.prestige(s));
  const VIEWS = [[27, -6.7], [28.1, -6.8], [29, -6.7], [27.1, -5.9], [28.9, -5.9]];
  const LINES = ['What a cabinet', 'I was there that day', 'Look how small it was', 'One day, my card', 'So much history'];

  // ---- The golf school: two golfers a month, working on what they do worst
  const weakest = (s, i) => ['carry', 'control', 'putting'].filter((q) => s.guests[i][q] < GUESTS[i].caps[q]).sort((a, b) => s.guests[i][a] - s.guests[i][b])[0];
  function enrol(s) { const list = s.guests.map((g, i) => i).filter((i) => s.guests[i].known && !s.guests[i].out && weakest(s, i)), out = []; while (out.length < 2 && list.length) out.push(list.splice(Math.floor(random(s) * list.length), 1)[0]); return out; }
  /** The month is over: everyone in the class has improved, and the next class is chosen. */
  function classDay(s) { for (const i of s.class || enrol(s)) { const k = weakest(s, i); if (k && !s.guests[i].out) s.guests[i][k] = Math.min(GUESTS[i].caps[k], s.guests[i][k] + 1); } s.class = enrol(s); }
  const SAYS = ['Head still', 'Turn, don’t heave', 'Lovely tempo', 'Once more', 'Softer hands', 'Finish high'];
  /** The class at the nets in front of the school: whoever of them isn't out on the course, and their teacher. */
  function lessons(s, time, out) {
    if (!G.done(s, 'school') || !s.class) return []; const here = s.class.filter((i) => s.guests[i].known && !s.guests[i].out && !out.has(i)), beat = Math.floor(time / 9), people = here.map((i, n) => ({ i, x: 30.9 + n * 2.2, y: -1.6, inside: true, mode: 'practice', item: { k: 'net' }, left: 9 - ((time + n * 0.7) % 9), stride: 0 }));
    const c = s.crew.find((q) => q.job === 'coach'); people.push({ i: c ? G.person(c).art : G.POOL.coach[0].art, x: 29.7, y: -1.2, pose: 'idle', stride: 0, say: here.length && time % 9 < 2.4 && beat % 2 ? { text: SAYS[beat % SAYS.length], good: true } : null }); return people;
  }

  // ---- On the way home
  const tally = (s, k, n = 1) => { const q = (s.tally ||= {}); q[k] = (q[k] || 0) + n; };
  function outings(w, p) {
    const s = w.s, list = []; if (G.done(s, 'museum') && random(s) < 0.45) list.push('museum'); if (G.done(s, 'stand') && random(s) < 0.3) list.push('stand');
    if (G.done(s, 'rooms') && G.isTown(p.i) && (w.inn ||= []).length < BEDS && random(s) < 0.5) list.push('rooms'); return list;
  }
  /** One step of whatever a guest is doing out on the grounds. Called each time a walk or a wait ends. */
  function outing(w, p) {
    const s = w.s, g = s.guests[p.i], k = p.outing[0], lot = LOTS[k]; if (!k) { p.outing = null; return G.go(w, p, G.porch(s), 'home'); }
    const walk = (...way) => { p.way = way; p.mode = 'walk'; }, wait = (n) => { p.mode = 'look'; p.left = n; }, next = () => { p.outing.shift(); p.leg = 0; p.spot = undefined; return outing(w, p); };
    p.leg = (p.leg || 0) + 1; if (p.leg === 1) return G.go(w, p, lot.door, 'outing');
    if (k === 'museum') {
      const free = () => { const list = VIEWS.map((_, n) => n).filter((n) => n !== p.spot && !w.on.some((q) => q !== p && q.outing?.[0] === k && q.spot === n)); return list[Math.floor(random(s) * list.length)]; };
      if (p.leg === 2) { const n = free(); if (n === undefined) return next(); const pay = ticket(s); G.book(s, 'shops', pay); p.spent += pay; tally(s, 'tickets', pay); tally(s, 'visitors'); w.pops.push({ x: p.x, y: p.y, text: `+${pay} G`, age: 0 }); p.spot = n; return walk([28, -5.3], VIEWS[n]); }
      if (p.leg === 3) return wait(2.4); if (p.leg === 4) { const n = free(); if (n === undefined) return wait(1.5); p.spot = n; return walk(VIEWS[n]); }
      if (p.leg === 5) { const was = g.joy; g.joy = Math.min(100, g.joy + Math.min(3, 0.5 + exhibits(s) / 14)); tally(s, 'joy', g.joy - was); if (random(s) < 0.5) G.say(p, LINES[Math.floor(random(s) * LINES.length)], true); return wait(2.4); } if (p.leg === 6) return walk([28, -5.3], lot.door); return next();
    }
    if (k === 'stand') {
      if (p.leg === 2) { const list = Array.from({ length: ROWS * SEATS }, (_, n) => n).filter((n) => !w.on.some((q) => q !== p && q.outing?.[0] === k && q.spot === n)); if (!list.length) return next(); p.spot = list[Math.floor(random(s) * list.length)]; const q = seat(p.spot); return walk([q.x, -4.9], [q.x, q.y]); }
      if (p.leg === 3) { g.joy = Math.min(100, g.joy + 0.5); return wait(5); } if (p.leg === 4) return walk([p.x, -4.6]); return next();
    }
    // Checking in: they go to bed, and start from here next time
    (w.inn ||= []).push(p.i); tally(s, 'nights'); G.say(p, 'Good night', true); return G.away(w, p);
  }
  /** Where a guest starts the day. */
  function wake(w, i) { const n = w.inn ? w.inn.indexOf(i) : -1; if (n < 0) return G.porch(w.s); w.inn.splice(n, 1); return LOTS.rooms.door; }
  /** Keeps last month's figures for the buildings' own pages. */
  function groundsMonth(s) { s.tallied = s.tally || {}; s.tally = {}; if (G.done(s, 'museum')) { const g = (s.gate ||= { months: 0, visitors: 0, tickets: 0, joy: 0 }); g.months++; for (const k of ['visitors', 'tickets', 'joy']) g[k] += s.tallied[k] || 0; } if (G.done(s, 'school')) classDay(s); }
  Object.assign(G, { LOTS, SPOTS, BEDS, lotAt, lotOf: centre, builtKey, stageAt, seat, rake, watching, exhibits, ticket, weakest, enrol, lessons, outings, outing, wake, groundsMonth });
})();
