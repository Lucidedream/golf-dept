// Visiting courses use the same terrain, four-day field and checkpoint rules.
(() => {
  const G = globalThis.G, { at, mid, span, inside, RIVALS, GUESTS } = G, N = 60, no = (why) => ({ ok: false, why });
  const TOUR = [], DAYS = ['Thursday', 'Friday', 'Saturday', 'Sunday'];
  const flags = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  /** Which way, and how hard, a green pulls on a ball at a spot. */
  function contour(h, x, y) {
    const q = h.contour, dx = x - q.at[0], dy = y - q.at[1], u = dx * q.cos + dy * q.sin, v = dy * q.cos - dx * q.sin; let [a, b] = q.lean;
    if (q.crown) {
      const d = Math.hypot(u, v), fall = q.crown * Math.min(1, Math.max(0, d - 0.35)) / (d || 1);
      a += u * fall; b += v * fall;
    }
    if (q.front && u < q.front[0]) a -= q.front[1] * Math.min(1, (q.front[0] - u) / 0.4); if (q.ridge) a -= q.ridge[1] * Math.max(0, 1 - Math.abs(u - q.ridge[0]) / 0.5);
    if (q.funnel) { const p = q.funnel[0] - u, r = q.funnel[1] - v, d = Math.hypot(p, r) || 1, k = q.funnel[2] * Math.min(1, d / 0.4) * Math.max(0, 1 - d / 3); a += (p / d) * k; b += (r / d) * k; } return [a * q.cos - b * q.sin, a * q.sin + b * q.cos];
  }

  function championship(spec) {
    const { site, id, venue, name, month, when, HOLES, LAND, BRIDGES = [], BEDS = [], water = [], swirl = [], coast, weather = 'sun' } = spec;
    const holder = site === 'azalea' ? 'blazer' : 'cup', conditions = { ...G.SKIES[weather], ...spec.conditions };
    HOLES.forEach((h, i) => { h.pins ||= flags.map((_, day) => flags[(i + day) % 4]); });
    const noise = (x, y, n) => { let h = (Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const shapeOf = (k) => ({ k: k.replace('-', ''), flip: k[0] === '-' ? 1 : 0 });

    /** The course itself, with our golfers on it. s: the club that was invited. */
    const course = (s, day) => G.sized({ wide: N }, () => lay(s, day));
    function lay(s, day = 2) {
      const t = G.fresh(4); Object.assign(t, { away: true, wide: N, heat: G.heat(), sandbox: true, site, coast, month: s.month, clock: s.clock, guests: s.guests, you: s.you, low: -6, sidehill: true, level: 0.55, field: 94, plots: Array(G.PLOTS).fill(1), wind: [0, 0], projects: { stand: 0 }, crew: [], rank: 5 }); t.hall.level = 2;
      t.conditions = conditions;
      t.weather = weather;
      const g = Array(N * N).fill('rough'), put = (x, y, k, over = ['rough', 'fairway']) => { x = Math.floor(x); y = Math.floor(y); if (inside(x, y) && over.includes(g[at(x, y)])) g[at(x, y)] = k; };
      t.holes = HOLES.map((q, i) => {
        const tee = q.line[0], cup = q.line.at(-1), h = { id: i + 1, tee: [...tee], cup: [...cup], ...(q.line[2] ? { bend: [...q.line[1]] } : {}), ...(q.line[3] ? { bend2: [...q.line[2]] } : {}), best: 0, played: 0, strokes: 0, wear: 0, rounds: 0, form: 0, laid: 0, seen: 9, name: q.name }, made = G.outlines(i, h);
        if (q.layup) h.layup = true;
        if (q.island) h.island = true;
        h.green = { ...made.green, ...shapeOf(q.green) }; if (q.turn) h.green.turn += q.turn; if (q.fair) h.fair = { ...made.fair, ...shapeOf(q.fair) }; return h;
      });
      for (const h of t.holes) for (const [x, y] of G.cover(h.fair)) put(x, y, 'fairway', ['rough']);
      for (const [x, y] of water) put(x, y, 'pond');
      for (const h of t.holes) for (const [x, y] of G.cover(h.green, true)) put(x, y, 'green', ['rough', 'fairway', 'pond']);
      t.holes.forEach((h, i) => {
        const q = HOLES[i], c = mid(h.cup), b = G.pointOn(h, h.bend ? 0.85 : 0), a = Math.atan2(c[1] - b[1], c[0] - b[0]), cos = Math.cos(a), sin = Math.sin(a);
        for (const [u, v] of q.by || []) put(c[0] + cos * u - sin * v, c[1] + sin * u + cos * v, 'bunker');
        for (const [d, v] of q.way || []) { const p = G.pointOn(h, d - 0.03), r = G.pointOn(h, d + 0.03), l = span(p, r) || 1; put((p[0] + r[0]) / 2 - ((r[1] - p[1]) / l) * v, (p[1] + r[1]) / 2 + ((r[0] - p[0]) / l) * v, 'bunker'); }
      });
      for (const h of t.holes) { g[at(...h.tee)] = 'tee'; g[at(...h.cup)] = 'green'; }
      for (const [x, y] of BRIDGES) put(x, y, 'bridge', ['pond']); for (const [x, y] of BEDS) put(x, y, 'flowers', ['rough']);
      // Keep the playing corridors clear while dressing the gaps between holes.
      const box = t.holes.map((h) => { const p = Array.from({ length: 41 }, (_, i) => G.pointOn(h, i / 40)), on = (k) => p.map((q) => q[k]); return [Math.min(...on(0)) - 3, Math.min(...on(1)) - 3, Math.max(...on(0)) + 3, Math.max(...on(1)) + 3]; }); // holes further off than this don't matter to a tile
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (g[at(x, y)] !== 'rough') continue; const c = [x + 0.5, y + 0.5], off = Math.min(...t.holes.map((h, i) => { const [a, b, d, e] = box[i]; return c[0] < a || c[1] < b || c[0] > d || c[1] > e ? 5 : G.offHole(h, ...c).off; })), ends = Math.min(...t.holes.flatMap((h) => [span(mid(h.tee), c) + 0.5, span(mid(h.cup), c) - 0.8])), r = noise(x, y, 3); if (off < 1.75 || ends < 1.5) continue;
        if (spec.plant) {
          const k = spec.plant(x, y, r, off);
          if (k) put(x, y, k);
        } else if (coast) {
          if (y < 34 && x < 49 && r > 0.66) put(x, y, 'pine');
          else if (r < 0.04) put(x, y, 'rock');
        } else if (off < 2.3 && r < 0.16) put(x, y, 'flowers'); else if (r > (off < 2.3 ? 0.5 : 0.22)) put(x, y, r > 0.97 ? 'maple' : 'pine');
      }
      // Inland water shapes the valley. Coastal water drops away at the cliff instead.
      const pegs = []; for (let x = 0; x < N; x++) pegs.push([x, 0, 0]);
      if (!coast) for (const [x, y] of water) if (spec.waterLevel === undefined || ['pond', 'bridge'].includes(g[at(x, y)])) pegs.push([x, y, spec.waterLevel ?? Math.max(-5, -y)]);
      for (const [n, d, v, z] of LAND) { const h = t.holes[n - 1], p = G.pointOn(h, d - 0.03), r = G.pointOn(h, d + 0.03), l = span(p, r) || 1; pegs.push([Math.floor((p[0] + r[0]) / 2 - ((r[1] - p[1]) / l) * v), Math.floor((p[1] + r[1]) / 2 + ((r[0] - p[0]) / l) * v), z]); }
      HOLES.forEach((q) => { const [x, y] = q.line[0], [u, v] = q.line.at(-1); pegs.push([x, y, q.rise[0]]); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!['pond', 'bridge'].includes(g[at(u + a, v + b)])) pegs.push([u + a, v + b, q.rise[1]]); });
      const far = (x, y, [u, v]) => Math.max(Math.abs(x - u), Math.abs(y - v)), lo = [], hi = []; let high = [];
      for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N); let sum = 0, all = 0; lo[i] = -9; hi[i] = 9; for (const p of pegs) { const d = far(x, y, p), w = 1 / (d + 0.2) ** 3; lo[i] = Math.max(lo[i], p[2] - d); hi[i] = Math.min(hi[i], p[2] + d); sum += w * p[2]; all += w; } high[i] = Math.max(lo[i], Math.min(hi[i], sum / all)); }
      for (let n = 0; n < 6; n++) high = high.map((h, i) => { const x = i % N, y = Math.floor(i / N); let sum = 0, all = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b)) { sum += high[at(x + a, y + b)]; all++; } return Math.max(lo[i], Math.min(hi[i], sum / all)); });
      t.holes.forEach((h, i) => {
        const q = HOLES[i], b = G.pointOn(h, h.bend ? 0.85 : 0), c = mid(h.cup), a = Math.atan2(c[1] - b[1], c[0] - b[0]), cos = Math.cos(a), sin = Math.sin(a); Object.assign(h, { par: q.par, yards: q.yards, per: q.yards / G.line(h).len, zip: ZIP, contour: { at: c, cos, sin, ...q.tilt }, ...(swirl.includes(i + 1) ? { swirl: true } : {}) });
        if (spec.crown) h.contour.crown = spec.crown;
        const open = G.cover(h.green, true).filter(([x, y]) => inside(x, y) && g[at(x, y)] === 'green'); h.pins = q.pins.map(([u, v]) => { const x = c[0] + cos * u - sin * v, y = c[1] + sin * u + cos * v; return open.reduce((p, z) => (span(mid(z), [x, y]) < span(mid(p), [x, y]) ? z : p), h.cup); });
      });
      for (const [a, b] of spec.doubles || []) {
        const first = t.holes[a - 1], second = t.holes[b - 1];
        first.contour.shared = true;
        second.contour = first.contour;
        // Rotate the return hole's schedule to keep the two flags apart on every day.
        const room = (shift) => Math.min(...first.pins.map((p, day) => span(p, second.pins[(day + shift) % 4])));
        const shift = [1, 2, 3].reduce((best, n) => room(n) > room(best) ? n : best, 0);
        second.pins = second.pins.slice(shift).concat(second.pins.slice(0, shift));
      }
      if (coast) for (const [x, y] of water) if (g[at(x, y)] === 'pond') high[at(x, y)] = -5;
      t.high = high; t.grid = g; return pin(t, day);
    }
    const ZIP = 1.3;
    /** Moves the flags to where they stand on a day, 0 to 3. */
    function pin(t, day) { for (const h of t.holes) h.cup = [...h.pins[day]]; t.day = day; t.rev++; return t; }
    // ---- The tournament
    const yearOf = (s) => Math.floor(s.month / 12), EVENT = { id, name, holes: 18, days: 4, entry: 0 };
    const log = (s) => (s[site] = s[site] || { won: 0, rounds: [] });
    const open = (s) => s.sandbox || s.month % 12 === month;
    /** Why we can't enter now, or ''. */
    const shut = (s) => (!s.sandbox && s[site]?.year === yearOf(s) ? 'Played this year' : !open(s) ? `Opens in ${when}` : '');
    /** The field and the prizes grow with the club. */
    const terms = (s) => ({ ...EVENT, skill: 60 + Math.min(5, s.rank) * 6, prize: 1500 * (1 + Math.min(5, s.rank)), hearts: 10 + 3 * Math.min(5, s.rank) });
    const add = (q) => q.reduce((a, b) => a + b, 0);
    /** t: the course, from course(s). */
    function enter(s, t) {
      const why = shut(s); if (why) return no(why); const c = terms(s), won = s[site]?.won || 0; t.rng = Math.floor(G.random(s) * 4294967296) >>> 0; log(s).year = yearOf(s);
      // Everyone has good weeks and bad ones
      const field = RIVALS.map(({ name, edge, art, about }, i) => { const week = Math.round((G.random(s) * 2 - 1) * 9), k = Math.min(105, c.skill + i * 2 - 4 + won * 2) + week, g = { shape: [0, -1, 1, 0, 1][i], carry: k - 3, control: k - 3, putting: k - 3 }; g[edge] = k + 6; G.honed(s, name, g); return { name, art, about, skill: g, before: 0, days: [] }; });
      return startDay(t, { ok: true, contest: c, holes: t.holes, field, away: true, day: 0, before: 0, days: [] });
    }
    /** Sets out a day: flags moved, a new wind, and the rivals' rounds over it. */
    const startDay = (t, e) => G.sized(t, () => dawn(t, e));
    function dawn(t, e) { e.seed = t.rng; pin(t, e.day); e.winds = e.holes.map(() => G.gust(t)); for (const q of e.field) q.scores = e.holes.map((h, n) => G.simHole(t, h, q.skill, e.winds[n]).score); return e; }
    /** Puts a finished round on the board and turns to the next day. */
    function endDay(e, scores) { e.days.push([...scores]); e.before += add(scores); for (const q of e.field) { q.days.push(q.scores); q.before += add(q.scores); } e.day++; return e; }
    /** A round for a golfer nobody is watching. from: the scores so far today. */
    const round = (t, e, g, plan, from = []) => G.sized(t, () => e.holes.map((h, n) => from[n] ?? G.simHole(t, h, g, e.winds[n], plan).score));
    /** Keeps a tournament between days, so that it can be taken up again. */
    function keep(s, t, e, i, byYou) { log(s).live = { day: e.day, days: e.days, i, byYou: byYou ? 1 : 0, rng: e.seed, field: e.field.map((q) => ({ name: q.name, skill: q.skill, days: q.days })) }; }
    function resume(s, t) { const q = s[site]?.live; if (!q) return no('No round is waiting'); t.rng = q.rng; const all = (days) => days.reduce((n, d) => n + add(d), 0); return { ...startDay(t, { ok: true, contest: terms(s), holes: t.holes, away: true, day: q.day, days: q.days.map((d) => [...d]), before: all(q.days), field: q.field.map((f) => { const r = RIVALS.find((z) => z.name === f.name); return { ...f, days: f.days.map((d) => [...d]), art: r.art, about: r.about, before: all(f.days) }; }) }), i: q.i, byYou: !!q.byYou }; }
    /** Every round still to come, at once, with a playoff if it takes one. Returns the scores of the last day. from: the scores so far today. */
    const playOut = (t, ...more) => G.sized(t, () => finish(t, ...more));
    function finish(t, e, g, plan, from) {
      while (e.day < 3) { endDay(e, round(t, e, g, plan, from)); from = undefined; startDay(t, e); } const last = round(t, e, g, plan, from); e.ours = last;
      let won = G.level(e, last).length ? null : true; while (won === null) won = G.sudden(t, e, G.simHole(t, e.holes.at(-1), g, e.winds.at(-1), plan).score); return last;
    }
    /** The month is over with rounds still to play: they are played without us watching. */
    function close(s) {
      const q = s[site]?.live; if (!q) return []; const t = course(s, q.day), e = resume(s, t), g = G.player(s, q.i, true, weather), name = GUESTS[q.i].name, last = playOut(t, e, g), r = settle(s, e, name, last, q.i, e.byYou);
      return [{ big: r.place === 1, title: r.place === 1 ? `${name} wins the ${EVENT.name}!` : `${name} finishes ${G.nth(r.place)} at ${venue}`, text: `The last rounds were played while you were busy. ${r.prize ? `+${r.prize.toLocaleString('en-US')} G` : `${r.table[0].name} won it`}.` }];
    }
    /** i: who we sent, or our own golfer when byYou. */
    const settle = (s, ...more) => G.sized(s, () => reckon(s, ...more));
    function reckon(s, entry, name, scores, i, byYou) {
      const sum = (q) => add(q.scores) + (q.before || 0), table = [...entry.field, { name, scores, art: i, ours: true, before: entry.before || 0, days: entry.days || [] }].map((q) => ({ ...q, total: sum(q), days: [...(q.days || []), q.scores].map(add) })).sort((a, b) => a.total - b.total || (entry.lost ? (entry.lost === b.name) - (entry.lost === a.name) || 0 : (b.ours ? 1 : 0) - (a.ours ? 1 : 0)));
      const place = table.findIndex((q) => q.ours) + 1, c = entry.contest, share = [1, 0.4, 0.2, 0.15, 0.12, 0.1][place - 1] || 0, prize = Math.round(c.prize * share), hearts = Math.round(c.hearts * share), a = log(s), fresh = [], g = s.guests[i], ours = table[place - 1];
      for (const q of table) if (!q.ours) { const r = (s.rivals[q.name] = s.rivals[q.name] || { played: 0, wins: 0, beat: 0 }); r.played++; if (table[0] === q) r.wins++; if (table.indexOf(q) < place - 1) r.beat++; } G.remember(s, entry, { table, place }, byYou ? 'You' : name);
      if (prize) G.book(s, 'prizes', prize); s.hearts += hearts;
      if (place === 1) { a.won++; if (a.won === 1) { G.moment(s, `${byYou ? 'We win' : `${name} wins`} the ${c.name}`, site); fresh.push('That goes straight into the club’s story'); } }
      const prior = a[holder]; delete a.live; a[holder] = { i: table[0].art, y: yearOf(s) }; const low = Math.min(...ours.days); if (!a.best || low < a.best.total) { if (a.best) fresh.push(`${low} is our lowest round at ${venue}`); a.best = { total: low, who: byYou ? 'You' : name, y: yearOf(s) }; }
      a.rounds.push({ y: yearOf(s), who: byYou ? 'You' : name, art: i, total: ours.total, days: ours.days, ...(place === 1 ? { card: [...scores], foe: { name: table[1].name, scores: [...table[1].scores], ahead: (table[1].before || 0) - ours.before }, extra: entry.extra ? 1 : 0 } : {}), place, champ: table[0].ours ? '' : table[0].name }); if (a.rounds.length > 12) a.rounds.shift();
      g.played = (g.played || 0) + 1; g.joy = Math.min(100, g.joy + (place === 1 ? 12 : 4)); if (!byYou && !s.sandbox) g.rest = s.month + (GUESTS[i].talent === 'workhorse' ? 1 : 3); G.note(s, i, place === 1 ? `Won the ${c.name}` : `Finished ${place}${['', 'st', 'nd', 'rd'][place] || 'th'} at the ${c.name}`);
      return { table, place, prize, hearts, fresh, prior, extra: entry.extra || 0 };
    }
    /** Makes sure a saved club's record of the tournament can be read. */
    function adopt(s) { const a = s[site]; if (a && !(Array.isArray(a.rounds) && a.rounds.every((r) => r && r.total > 0) && a.won >= 0)) delete s[site]; else if (a?.live && !(GUESTS[a.live.i] && a.live.day >= 0 && a.live.day < 4 && Array.isArray(a.live.days) && Array.isArray(a.live.field) && a.live.field.every((f) => RIVALS.some((r) => r.name === f.name) && f.skill && Array.isArray(f.days)))) delete a.live; }
    const event = { ...spec, holder, conditions, weather, EVENT, DAYS, BRIDGES, course, pin, open, shut, terms, enter, startDay, endDay, round, playOut, keep, resume, close, settle, adopt, log };
    TOUR.push(event);
    return event;
  }
  Object.assign(G, { championship, TOUR, DAYS, contour });
})();
