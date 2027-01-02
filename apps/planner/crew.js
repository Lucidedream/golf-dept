// The people who work here. They walk, carry and mow in real time, so distance and workload decide how many you need.
(() => {
  const G = globalThis.G, { KINDS, MONTH, mid, span, random } = G, no = (why) => ({ ok: false, why });
  // pay: share of the usual wage. walk, work: speed. carry: units a trip. thrift: off the cost of stock. cheer: joy for golfers they pass. start: skill on day one.
  const POOL = {
    green: [
      { name: 'Moss', trait: 'Early riser', does: 'Mows a third faster', pay: 1.2, work: 1.35 }, { name: 'Bramble', trait: 'Long strides', does: 'Walks half as fast again', pay: 1.1, walk: 1.5 },
      { name: 'Dill', trait: 'Apprentice', does: 'Cheap and slow, but learns every month', pay: 0.7, start: 0.7 }, { name: 'Sorrel', trait: 'Whistler', does: 'Golfers nearby cheer up', pay: 1.1, cheer: 1 }, { name: 'Fennel', trait: 'Steady', does: 'Never gets worn out', pay: 1.05, calm: true },
    ],
    hand: [
      { name: 'Pippin', trait: 'Strong back', does: 'Carries five items, not three', pay: 1.25, carry: 5 }, { name: 'Clover', trait: 'Quick feet', does: 'Walks half as fast again', pay: 1.15, walk: 1.5 },
      { name: 'Nettle', trait: 'Apprentice', does: 'Cheap and slow, but learns every month', pay: 0.7, start: 0.7 }, { name: 'Biscuit', trait: 'Haggler', does: 'Stock costs a fifth less', pay: 1.1, thrift: 0.2 }, { name: 'Tansy', trait: 'Chatty', does: 'Golfers nearby cheer up', pay: 1.1, cheer: 1 },
    ],
    coach: [{ name: 'Alder', trait: 'All-rounder', does: 'Every lesson costs a third fewer hearts', pay: 1 }, { name: 'Juniper', trait: 'Putting guru', does: 'Putting lessons cost half, others a fifth less', pay: 1.1, best: 'putting' }, { name: 'Rowan', trait: 'Big hitter', does: 'Carry lessons cost half, others a fifth less', pay: 1.1, best: 'carry' }],
  };
  for (const job in POOL) POOL[job].forEach((p, n) => { p.art = job + n; });
  const person = (c) => POOL[c.job][c.n], wageOf = (s, job, n) => Math.round((G.wage(s, job) * POOL[job][n].pay * (s.crew.find((c) => c.job === job && c.n === n)?.senior ? 1.25 : 1)) / 10) * 10, payroll = (s) => s.crew.reduce((t, c) => t + wageOf(s, c.job, c.n), 0);
  const count = (s) => { for (const k in POOL) s.staff[k] = s.crew.filter((c) => c.job === k).length; }, seeking = (s, job) => POOL[job].map((p, n) => n).filter((n) => !s.crew.some((c) => c.job === job && c.n === n));
  function hire(s, job, n = seeking(s, job)[0]) {
    if (job === 'coach' && s.staff.coach) return no('One coach is enough'); if (n === undefined || !seeking(s, job).includes(+n)) return no('Nobody else is looking for work');
    const pay = wageOf(s, job, n); if (!s.sandbox && s.money < pay) return no(`Keep a month’s pay in hand: ${pay} G`);
    s.crew.push({ job, n: +n, since: s.month, load: 0.5, busy: 0, mood: 70, skill: POOL[job][n].start || 1 }); count(s); return { ok: true };
  }
  function dismiss(s, job, n) { const i = n === undefined ? s.crew.findLastIndex((c) => c.job === job) : s.crew.findIndex((c) => c.job === job && c.n === +n); if (i < 0) return no('Nobody to let go'); const [c] = s.crew.splice(i, 1); (s.alumni ||= []).push({ job, n: c.n, since: c.since, left: s.month }); if (s.alumni.length > 20) s.alumni.shift(); count(s); return { ok: true }; }
  /** Once a month: overworked people lose heart and leave; apprentices learn. */
  function review(s) {
    const news = [];
    for (const c of [...s.crew]) {
      const p = person(c); const load = Math.min(1, c.busy / MONTH), years = (s.month + 1 - c.since) / 12; c.days = [...(c.days || []), [Math.round(load * 100), Math.round((Math.min(c.afoot || 0, c.busy) / MONTH) * 100)]].slice(-6); c.load = c.days.slice(-3).reduce((t, q) => t + q[0], 0) / Math.min(3, c.days.length) / 100; c.busy = c.afoot = 0;
      if (years >= 1 && years % 1 === 0) { c.mood = Math.min(100, c.mood + 12); news.push({ title: `${p.name}: ${years} year${years > 1 ? 's' : ''} at Bellwick`, text: c.senior || c.job === 'coach' ? 'There was cake.' : 'There was cake. Ready for a promotion, too.' }); }
      c.skill = Math.min(1.3 + (c.senior ? 0.3 : 0), c.skill + (p.start ? 0.05 : 0.01)); if (p.calm || c.job === 'coach') continue;
      const was = c.mood; c.mood = Math.max(0, Math.min(100, c.mood + (load > 0.93 ? -8 : load > 0.8 ? -1 : 5)));
      if (c.mood <= 15) { dismiss(s, c.job, c.n); news.push({ title: `${p.name} has quit`, text: 'Too much work for one pair of hands.' }); } else if (c.mood < 40 && was >= 40) news.push({ title: `${p.name} is worn out`, text: 'Hire some help, or expect a resignation.' });
    }
    return news;
  }
  /** After a year someone can be promoted: faster work, happier, and a quarter more pay. */
  const ripe = (s, c) => c.job !== 'coach' && !c.senior && s.month - c.since >= 12;
  function promote(s, job, n) { const c = s.crew.find((q) => q.job === job && q.n === +n); if (!c || !ripe(s, c)) return no('Needs a year of service'); c.senior = 1; c.skill += 0.3; c.mood = Math.min(100, c.mood + 25); return { ok: true }; }
  const cheerUp = (s, n) => s.crew.forEach((c) => { c.mood = Math.min(100, c.mood + n); });
  function adopt(s) { if (!s.crew) { const want = s.staff; s.crew = []; s.staff = { green: 0, hand: 0, coach: 0 }; const was = s.sandbox; s.sandbox = true; for (const k in POOL) for (let i = 0; i < Math.min(want[k] || 0, POOL[k].length); i++) hire(s, k); s.sandbox = was; } count(s); return s; }

  // ---- At work
  const PACE = 2.9, CARRY = 3, MOW = 0.58, yard = (s, job) => (job === 'green' ? [1.5, 0.5] : [5.5, 0.5]), walkTo = (w, p, to, then) => { p.way = G.route(w.s, [p.x, p.y], to); p.mode = 'walk'; p.then = then; };
  const key = (q) => `${q.x},${q.y}`, taken = (w, p, f) => w.crew.some((q) => q !== p && q.task && f(q.task));
  function rest(w, p) { p.task = null; const [x, y] = yard(w.s, p.c.job), n = w.crew.indexOf(p) * 0.45; if (Math.hypot(p.x - x - n, p.y - y) > 0.6) walkTo(w, p, [x + n, y], 'rest'); else { p.mode = 'rest'; p.left = 1; } }
  function nextShop(w, p) {
    const s = w.s, list = G.shelves(s).filter((q) => G.stockOf(s, q) <= G.SHELF - 3 && !taken(w, p, (t) => t.shop && key(t.shop) === key(q))); if (!list.length || (!s.sandbox && s.money < 0)) return null;
    return list.sort((a, b) => G.stockOf(s, a) + span([p.x, p.y], [a.x, a.y]) / 5 - G.stockOf(s, b) - span([p.x, p.y], [b.x, b.y]) / 5)[0];
  }
  function nextHole(w, p) { const s = w.s, rush = s.holes.find((h) => h.id === s.urgent); if (rush && rush.wear > 2) return rush; if (rush) s.urgent = 0; return s.holes.filter((h) => h.wear > 11 && !taken(w, p, (t) => t.hole === h.id)).sort((a, b) => b.wear - a.wear)[0]; }
  function choose(w, p) {
    const s = w.s, job = p.c.job;
    if (job === 'hand') {
      const q = nextShop(w, p); if (!q) return rest(w, p); if (!p.load) { const [x, y] = yard(s, job); if (Math.hypot(p.x - x, p.y - y) > 2.2) { p.task = { shop: q }; return walkTo(w, p, [x, y], 'load'); } p.load = person(p.c).carry || CARRY; }
      p.task = { shop: q }; const item = q.y < 0 && G.itemAt(s, q.x, q.y); return walkTo(w, p, item ? G.standBy(s, item) || yard(s, job) : [q.x + 0.5, q.y + 0.5], 'stock');
    }
    if (job === 'green') { const h = nextHole(w, p); if (!h) return rest(w, p); const t = 0.15 + random(s) * 0.4; p.task = { hole: h.id, to: G.pointOn(h, Math.min(1, t + 0.45)) }; return walkTo(w, p, G.pointOn(h, t), 'mow'); }
    const item = s.hall.items.filter((i) => KINDS[i.k].trains)[Math.floor(random(s) * 3)] || s.hall.items.find((i) => KINDS[i.k].trains); if (!item) return rest(w, p); const at = G.standBy(s, item, 1); if (!at) return rest(w, p); walkTo(w, p, at, 'teach');
  }
  function arrive(w, p) {
    const s = w.s, t = p.task; if (p.then === 'rest') { p.mode = 'rest'; p.left = 1; return; } if (p.then === 'load') { p.load = person(p.c).carry || CARRY; p.mode = 'load'; p.left = 0.8; return; }
    if (p.then === 'stock') { p.mode = 'stock'; p.left = 2 / (p.c.skill * (person(p.c).work || 1)); return; } if (p.then === 'mow') { p.mode = 'mow'; p.left = 6.5; p.turn = 1; return; } p.mode = 'teach'; p.left = 9; void t;
  }
  function done(w, p) {
    const s = w.s, t = p.task;
    if (p.mode === 'stock' && t?.shop && G.shelves(s).some((q) => key(q) === key(t.shop))) { const n = Math.min(p.load, G.SHELF - G.stockOf(s, t.shop)); if (n > 0) { s.stock[key(t.shop)] = G.stockOf(s, t.shop) + n; if (s.stock[key(t.shop)] >= G.SHELF) delete s.stock[key(t.shop)]; if (!s.sandbox) G.book(s, 'stock', -n * G.unit(s, t.shop.k) * (1 - (person(p.c).thrift || 0))); p.load -= n; } }
    p.task = null; choose(w, p);
  }
  function work(w, dt) {
    const s = w.s; w.crew = (w.crew || []).filter((p) => s.crew.includes(p.c)); for (const c of s.crew) if (!w.crew.some((p) => p.c === c)) { const [x, y] = yard(s, c.job); w.crew.push({ c, crew: true, i: person(c).art, x, y, way: [], mode: 'rest', left: 0.2, stride: 0, load: 0 }); }
    for (const p of w.crew) {
      const me = person(p.c); if (p.say && (p.say.left -= dt) <= 0) p.say = null; if (p.mode !== 'rest' && !(p.mode === 'walk' && p.then === 'rest')) { p.c.busy += dt; if (p.mode === 'walk') p.c.afoot = (p.c.afoot || 0) + dt; }
      if (me.cheer) for (const q of w.on) if (Math.hypot(q.x - p.x, q.y - p.y) < 2) { const g = s.guests[q.i]; g.joy = Math.min(100, g.joy + dt * 0.12); }
      if (p.mode === 'walk') { let left = PACE * dt * (me.walk || 1) * (G.riding(s, p) ? 1.5 : 1) * (p.task?.hole && p.task.hole === s.urgent ? 1.6 : 1); p.stride += dt; while (left > 0 && p.way.length) { const [x, y] = p.way[0], d = Math.hypot(x - p.x, y - p.y); if (d <= left) { p.x = x; p.y = y; p.way.shift(); left -= d; } else { p.x += ((x - p.x) / d) * left; p.y += ((y - p.y) / d) * left; left = 0; } } if (!p.way.length) arrive(w, p); continue; }
      if (p.mode === 'mow') { const h = s.holes.find((q) => q.id === p.task?.hole); if (!h) { p.mode = 'rest'; p.left = 0; } else { h.wear = Math.max(0, h.wear - MOW * G.scouted(s) * dt * p.c.skill * (me.work || 1) * (h.id === s.urgent ? 1.5 : 1)); const b = p.task.to, d = Math.hypot(b[0] - p.x, b[1] - p.y) || 1; p.stride += dt; p.going = [(b[0] - p.x) / d, (b[1] - p.y) / d]; if (d > 1.2) { p.x += p.going[0] * dt * 0.7; p.y += p.going[1] * dt * 0.7; } if (h.wear <= 2) p.left = 0; } }
      p.left -= dt; if (p.left <= 0) done(w, p);
    }
  }
  Object.assign(G, { POOL, person, wageOf, payroll, hire, dismiss, seeking, reviewCrew: review, ripe, promoteCrew: promote, cheerCrew: cheerUp, adoptCrew: adopt, work });
})();
