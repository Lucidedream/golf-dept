// Running the club: staff and wages, turf that wears, shelves that empty, and events that need an answer.
(() => {
  const G = globalThis.G, { KINDS, GUESTS } = G, MONTH = 45;
  const STAFF = {
    green: { name: 'Greenkeeper', wage: 110, does: 'Keeps about three holes in good shape', care: 34 },
    hand: { name: 'Stall hand', wage: 90, does: 'Keeps about four shops stocked', units: 70 },
    coach: { name: 'Golf coach', wage: 220, does: 'Lessons cost a third fewer hearts', most: 1 },
  };
  const SHELF = 16, no = (why) => ({ ok: false, why }), pick = (s, list) => list[Math.floor(G.random(s) * list.length)];
  /** Everything gets dearer as the club gets grander. */
  const scale = (s) => 1 + s.rank * 0.45;
  const wage = (s, k) => Math.round((STAFF[k].wage * scale(s)) / 10) * 10;
  const payroll = (s) => Object.keys(STAFF).reduce((n, k) => n + wage(s, k) * s.staff[k], 0);
  function hire(s, k) { if (STAFF[k].most && s.staff[k] >= STAFF[k].most) return no('One is enough'); if (!s.sandbox && s.money < wage(s, k)) return no(`Keep a month’s pay in hand: ${wage(s, k)} G`); s.staff[k]++; return { ok: true }; }
  function dismiss(s, k) { if (!s.staff[k]) return no('Nobody to let go'); s.staff[k]--; return { ok: true }; }

  // ---- Turf. wear runs from 0, perfect, to 100.
  const pays = (h) => 1 - (h.wear || 0) * 0.006;
  const fee = (s, h) => Math.round(G.rate(s, h).fee * pays(h));
  const mendCost = (s, h) => Math.round((h.wear || 0) * 3 * scale(s));
  function mendHole(s, id) { const h = s.holes.find((q) => q.id === id), cost = mendCost(s, h); if (h.wear < 1) return no('It’s in perfect shape'); if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); if (!s.sandbox) G.book(s, 'repairs', -cost); h.wear = 0; return { ok: true }; }

  // ---- Shelves. Every shop is known by its tile; a missing entry means a full shelf.
  const shelves = (s) => [...s.hall.items.filter((i) => KINDS[i.k].shop).map((i) => ({ k: i.k, x: i.x, y: i.y })), ...G.shopTiles(s)];
  const key = (q) => `${q.x},${q.y}`, stockOf = (s, q) => s.stock[key(q)] ?? SHELF;
  const unit = (s, k) => KINDS[k].price * G.prestige(s) * (s.dear ? 0.58 : 0.4);
  function sell(s, q) { s.stock[key(q)] = stockOf(s, q) - 1; }
  function restock(s, q) { const need = SHELF - stockOf(s, q), cost = Math.round(need * unit(s, q.k)); if (need < 1) return no('The shelves are full'); if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); if (!s.sandbox) G.book(s, 'stock', -cost); delete s.stock[key(q)]; return { ok: true }; }
  /** Staff at work. dt is in seconds of play. */
  function tend(s, dt) {
    const m = dt / MONTH; let care = s.staff.green * STAFF.green.care * m; for (const h of s.holes) h.wear = Math.min(100, (h.wear || 0) + 3 * m);
    for (const h of [...s.holes].sort((a, b) => b.wear - a.wear)) { const n = Math.min(h.wear, care, 40 * m); h.wear -= n; care -= n; if (care <= 0) break; }
    s.carry = Math.min(3, s.carry + s.staff.hand * STAFF.hand.units * m);
    while (s.carry >= 1) { const q = shelves(s).filter((a) => stockOf(s, a) < SHELF).sort((a, b) => stockOf(s, a) - stockOf(s, b))[0]; if (!q || (!s.sandbox && s.money < 0)) break; s.carry--; s.stock[key(q)] = stockOf(s, q) + 1; if (!s.sandbox) G.book(s, 'stock', -unit(s, q.k)); }
  }

  // ---- Events. Each has an answer that costs nothing but money or goodwill later.
  const big = (s, n) => Math.round((n * 0.6 * scale(s) * (1 + s.holes.length * 0.12)) / 50) * 50, all = (s, n) => s.guests.forEach((g) => { if (g.known) cheer(g, n); });
  const cheer = (g, n) => { g.joy = Math.max(g.life ? 70 : 0, Math.min(100, g.joy + n)); }, wear = (s, n) => s.holes.forEach((h) => { h.wear = Math.min(100, h.wear + n); });
  const pay = (s, n) => { if (!s.sandbox) G.book(s, 'events', -n); }, love = (s, n) => { s.hearts = Math.max(0, s.hearts + n); }, known = (s) => s.guests.map((g, i) => i).filter((i) => s.guests[i].known);
  const EVENTS = {
    storm: { title: 'A storm came through', text: () => 'Branches on every fairway, and the bunkers are soup.', say: (s) => [['Bring in a crew', big(s, 500), () => wear(s, 6), 'Tidy by lunchtime.'], ['Clear it ourselves, slowly', 0, () => wear(s, 32), 'It will take the turf a while to recover.']] },
    drought: { title: 'No rain for weeks', text: () => 'The greens are browning. Water is expensive this year.', say: (s) => [['Water everything', big(s, 600), () => {}, 'Green as ever.'], ['Water only the greens', big(s, 250), () => wear(s, 18), 'The fairways are crisp, but it’ll do.'], ['Wait for rain', 0, () => wear(s, 40), 'It was a long wait.']] },
    film: { title: 'A film crew calls', text: () => 'They want the course for a romance about a caddie. Golfers would have to play around them.', say: (s) => [['Let them film', -big(s, 900), () => { all(s, -9); wear(s, 12); }, 'The cheque cleared. The regulars grumbled.'], ['Turn them down', 0, () => all(s, 3), 'The regulars noticed, and liked it.']] },
    supply: { title: 'Suppliers raise their prices', text: () => 'Stock for your shops is about to cost half as much again.', when: (s) => G.shops(s) >= 2 && !s.dear, say: (s) => [['Buy in bulk now', big(s, 550), () => { s.stock = {}; }, 'Every shelf is full, at the old price.'], ['Pay more for four months', 0, () => { s.dear = 4; }, 'Margins will be thin for a while.']] },
    raise: { title: 'Your staff would like a word', text: () => 'They’ve had an offer from Copperbeech.', when: (s) => s.staff.green + s.staff.hand >= 2, say: (s) => [['Pay a bonus', big(s, 450), () => all(s, 1), 'Smiles all round.'], ['Wish them luck', 0, () => { s.staff[s.staff.green > s.staff.hand ? 'green' : 'hand']--; }, 'One of them packed a bag.']] },
    juniors: { title: 'The school asks for a junior day', text: () => 'Thirty children, one morning, no fees.', say: (s) => [['Host it', big(s, 400), () => { love(s, 8); wear(s, 10); }, '+8 hearts, and a lot of divots.'], ['Not this year', 0, () => {}, 'They’ll ask again.']] },
    banner: { title: 'A sponsor offers money', text: () => 'A very large banner on every hole. Bright orange.', say: (s) => [['Take the money', -big(s, 1100), () => { all(s, -12); love(s, -4); }, 'The banners are up. You can see them from the sea.'], ['Keep the course clean', 0, () => love(s, 3), '+3 hearts. Nobody misses the banners.']] },
    moles: { title: 'Moles!', text: (s, e) => `Hole ${hole(s, e) + 1} looks like a map of the moon.`, who: (s) => pick(s, s.holes).id, say: (s, e) => [['Move them kindly', big(s, 300), () => { s.holes[hole(s, e)].wear = Math.min(100, s.holes[hole(s, e)].wear + 8); }, 'They live behind the clubhouse now.'], ['Leave them be', 0, () => { s.holes[hole(s, e)].wear = Math.min(100, s.holes[hole(s, e)].wear + 60); love(s, 2); }, 'The moles are very happy.']] },
    quarrel: { title: 'A quarrel on the tee', when: (s) => known(s).length >= 4, who: (s) => { const a = pick(s, known(s)); return [a, pick(s, known(s).filter((i) => i !== a))]; }, text: (s, { who: [a, b] }) => `${GUESTS[a].name} says ${GUESTS[b].name} moved a ball. ${GUESTS[b].name} says the ball moved itself.`,
      say: (s, { who: [a, b] }) => [[`Side with ${GUESTS[a].name}`, 0, () => { cheer(s.guests[a], 10); cheer(s.guests[b], -14); G.note(s, b, `Fell out with ${GUESTS[a].name}`); }, `${GUESTS[b].name} went home early.`], [`Side with ${GUESTS[b].name}`, 0, () => { cheer(s.guests[b], 10); cheer(s.guests[a], -14); G.note(s, a, `Fell out with ${GUESTS[b].name}`); }, `${GUESTS[a].name} went home early.`], ['Lunch for both, on the club', big(s, 220), () => { cheer(s.guests[a], 5); cheer(s.guests[b], 5); G.note(s, a, `Made up with ${GUESTS[b].name} over lunch`); }, 'By pudding they were laughing about it.']] },
    poach: { title: 'Another club comes calling', when: (s) => s.guests.some((g) => g.joy >= 70 && !g.life), who: (s) => pick(s, known(s).filter((i) => s.guests[i].joy >= 70 && !s.guests[i].life)), text: (s, e) => `Royal Fernhill has offered ${GUESTS[e.who].name} a free membership.`,
      say: (s, e) => [['Give a personal locker', big(s, 380), () => { cheer(s.guests[e.who], 8); G.note(s, e.who, 'Turned down Royal Fernhill'); }, `${GUESTS[e.who].name} is staying.`], ['Say how much they mean to us', 0, () => { love(s, -6); cheer(s.guests[e.who], 4); G.note(s, e.who, 'Turned down Royal Fernhill'); }, 'It took 6 hearts, and it worked.', 6], ['Let them decide', 0, () => cheer(s.guests[e.who], -35), `${GUESTS[e.who].name} will visit less for a while.`]] },
    rescue: { title: 'The club is in the red', text: () => 'The regulars have heard. They’ve passed a hat around the clubhouse.', when: () => false, say: (s) => [['Accept, gratefully', -(Math.ceil(-s.money / 100) * 100 + Math.round(1200 * scale(s))), () => { all(s, -4); for (const k in s.staff) s.staff[k] = Math.floor(s.staff[k] / 2); }, 'Enough to start again. Half the staff have been let go to keep the books straight.'], ['We’ll manage', 0, () => all(s, 3), 'They admire the nerve.']] },
    fridge: { title: 'The cold store has failed', text: () => 'Half the food stock is on the turn.', when: (s) => G.shops(s) >= 3, say: (s) => [['Repair it today', big(s, 420), () => {}, 'Just in time.'], ['Write the stock off', 0, () => { for (const q of shelves(s)) s.stock[key(q)] = Math.floor(stockOf(s, q) / 3); }, 'The shelves look bare.']] },
  };
  const hole = (s, e) => Math.max(0, s.holes.findIndex((h) => h.id === e.who));
  function happen(s, id) { const e = { id }; if (EVENTS[id].who) e.who = EVENTS[id].who(s); s.event = e; s.lastEvent = s.month; s.pastEvents = [id, ...(s.pastEvents || [])].slice(0, 4); }
  /** The event waiting for an answer. */
  function eventView(s) {
    if (!s.event) return null; const d = EVENTS[s.event.id];
    return { title: d.title, text: d.text(s, s.event), choices: d.say(s, s.event).map(([label, cost, run, after, hearts = 0]) => ({ label, cost, hearts, run, after, free: !cost && !hearts, off: !s.sandbox && ((cost > 0 && s.money < cost) || s.hearts < hearts) })) };
  }
  function choose(s, n) { const c = eventView(s).choices[n]; if (c.off) return no('You can’t afford that'); if (c.cost) pay(s, c.cost); c.run(); s.event = null; return { ok: true, after: c.after }; }

  /** Wages, and sometimes an event, at the end of each month. */
  function month(s) {
    const due = payroll(s); if (due && !s.sandbox) G.book(s, 'wages', -due); s.dear = Math.max(0, s.dear - 1);
    if (!s.event && !s.sandbox && s.money < -300 && s.month - (s.rescued ?? -9) >= 6) { s.rescued = s.month; return happen(s, 'rescue'); }
    if (!s.event && s.month >= 4 && s.month - s.lastEvent >= 3 && G.random(s) < 0.5) happen(s, pick(s, Object.keys(EVENTS).filter((k) => !(s.pastEvents || []).includes(k) && (!EVENTS[k].when || EVENTS[k].when(s)))));
  }
  /** Fills in whatever a save from before this update is missing. */
  function adopt(s) {
    const old = !s.staff;
    if (old) Object.assign(s, { staff: { green: 0, hand: 0, coach: 0 }, stock: {}, carry: 0, dear: 0, event: null, lastEvent: s.month });
    for (const h of s.holes) h.wear = h.wear || 0;
    for (const g of s.guests) if (!g.story) { g.story = []; g.chapter = 0; if (g.request === 2) { g.request = 0; g.chapter = 1; } }
    for (const b of [s.books, s.year, s.last]) if (b) for (const k of ['wages', 'stock', 'repairs', 'events']) b[k] = b[k] || 0;
    // A running club already has people doing this work, so it starts with enough of them.
    if (old && s.month > 0) { s.staff.green = Math.ceil(s.holes.length / 3); s.staff.hand = Math.ceil(G.shops(s) / 4); }
    if (old && s.month > 0) s.welcome = 1;
    for (const [id, n] of Object.entries(s.won)) s.won[id] = +n;
    return s;
  }
  Object.assign(G, { STAFF, SHELF, wage, payroll, hire, dismiss, fee, mendCost, mendHole, shelves, stockOf, sell, restock, unit, tend, EVENTS, happen, eventView, choose, runMonth: month, adopt });
})();
