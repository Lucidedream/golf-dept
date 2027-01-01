// Running the club: staff and wages, turf that wears, shelves that empty, and events that need an answer.
(() => {
  const G = globalThis.G, { KINDS, GUESTS } = G, MONTH = 45;
  // What the golfers were called in older saves
  const WAS = { Par: 'Percy', Bogey: 'Rusty', Birdie: 'Robin', 'Par 3': 'Trey', 'Par 4': 'Ivy', 'Par 5': 'Quin', Eagle: 'Talon', 'Double Bogey': 'Snap', 'Triple Bogey': 'Bandit', Albatross: 'Gale', 'Double Par': 'Dozer', 'Quadruple Bogey': 'Gus' };
  const STAFF = {
    green: { name: 'Greenkeeper', wage: 110, does: 'Mowing and mending, worst hole first' },
    hand: { name: 'Stall hand', wage: 90, does: 'Carrying stock from the yard to each shop' },
    coach: { name: 'Golf coach', wage: 220, does: 'Lessons cost a third fewer hearts', most: 1 },
  };
  const SHELF = 10, no = (why) => ({ ok: false, why }), pick = (s, list) => list[Math.floor(G.random(s) * list.length)];
  /** Everything gets dearer as the club gets grander. */
  const scale = (s) => 1 + s.rank * 0.35 + s.rank ** 2 * 0.05;
  const wage = (s, k) => Math.round((STAFF[k].wage * scale(s)) / 10) * 10;

  // ---- Turf. wear runs from 0, perfect, to 100.
  const pays = (h) => 1 - (h.wear || 0) * 0.006;
  const fee = (s, h) => Math.round(G.rate(s, h).fee * pays(h) * (1 - G.tired(s, h) * 0.15) * G.design(s, h).pays);
  const mendCost = (s, h) => Math.round((h.wear || 0) * 3 * scale(s));
  function mendHole(s, id) { const h = s.holes.find((q) => q.id === id), cost = mendCost(s, h); if (h.wear < 1) return no('It’s in perfect shape'); if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); if (!s.sandbox) G.book(s, 'repairs', -cost); h.wear = 0; return { ok: true }; }

  // ---- Shelves. Every shop is known by its tile; a missing entry means a full shelf.
  const shelves = (s) => [...s.hall.items.filter((i) => KINDS[i.k].shop).map((i) => ({ k: i.k, x: i.x, y: i.y })), ...G.shopTiles(s)];
  const key = (q) => `${q.x},${q.y}`, stockOf = (s, q) => s.stock[key(q)] ?? SHELF;
  const unit = (s, k) => KINDS[k].price * G.prestige(s) * (s.dear ? 0.58 : 0.4) * (G.gift(s, 'fisher') ? 0.8 : 1);
  function sell(s, q) { s.stock[key(q)] = stockOf(s, q) - 1; const k = q.k || G.kind(s, q.x, q.y); s.sold[k] = (s.sold[k] || 0) + 1; }
  function restock(s, q) { const need = SHELF - stockOf(s, q), cost = Math.round(need * unit(s, q.k)); if (need < 1) return no('The shelves are full'); if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); if (!s.sandbox) G.book(s, 'stock', -cost); delete s.stock[key(q)]; return { ok: true }; }
  /** Drains and volunteers both slow the wear. */
  const hardy = (s) => (G.done(s, 'drains') ? 0.67 : 1) * (G.gift(s, 'walker') ? 0.85 : 1) * G.siteOf(s).turf;
  /** Turf grows tired even when nobody plays. dt is in seconds of play. */
  function tend(s, dt) {
    const m = dt / MONTH; for (const h of s.holes) h.wear = Math.min(100, (h.wear || 0) + 3 * m * G.sky(s).turf * hardy(s) * (1 + G.tired(s, h)));
  }

  // ---- Events. Each has an answer that costs nothing but money or goodwill later.
  const big = (s, n) => Math.round((n * 0.6 * scale(s) * (1 + s.holes.length * 0.12)) / 50) * 50, all = (s, n) => s.guests.forEach((g) => { if (g.known) cheer(g, n); });
  const cheer = (g, n) => { g.joy = Math.max(g.life ? 70 : 0, Math.min(100, g.joy + n)); }, wear = (s, n) => s.holes.forEach((h) => { h.wear = Math.min(100, h.wear + n); });
  const pay = (s, n) => { if (!s.sandbox) G.book(s, 'events', -n); }, love = (s, n) => { s.hearts = Math.max(0, s.hearts + n); }, known = (s) => s.guests.map((g, i) => i).filter((i) => s.guests[i].known);
  const EVENTS = {
    storm: { title: 'A storm came through', text: () => 'Branches on every fairway, and the bunkers are soup.', say: (s) => [['Bring in a crew', big(s, 500), () => wear(s, 6), 'Tidy by lunchtime.'], ['Clear it ourselves, slowly', 0, () => wear(s, 32), 'It will take the turf a while to recover.']] },
    drought: { title: 'No rain for weeks', text: () => 'The greens are browning. Water is expensive this year.', when: (s) => !G.done(s, 'drains'), say: (s) => [['Water everything', big(s, 600), () => {}, 'Green as ever.'], ['Water only the greens', big(s, 250), () => wear(s, 18), 'The fairways are crisp, but it’ll do.'], ['Wait for rain', 0, () => wear(s, 40), 'It was a long wait.']] },
    film: { title: 'A film crew calls', text: () => 'They want the course for a romance about a caddie. Golfers would have to play around them.', say: (s) => [['Let them film', -big(s, 900), () => { all(s, -9); wear(s, 12); }, 'The cheque cleared. The regulars grumbled.'], ['Turn them down', 0, () => all(s, 3), 'The regulars noticed, and liked it.']] },
    supply: { title: 'Suppliers raise their prices', text: () => 'Stock for your shops is about to cost half as much again.', when: (s) => G.shops(s) >= 2 && !s.dear, say: (s) => [['Buy in bulk now', big(s, 550), () => { s.stock = {}; }, 'Every shelf is full, at the old price.'], ['Pay more for four months', 0, () => { s.dear = 4; }, 'Margins will be thin for a while.']] },
    raise: { title: 'Your staff would like a word', text: () => 'They’ve had an offer from Copperbeech.', when: (s) => s.staff.green + s.staff.hand >= 2, say: (s) => [['Pay a bonus', big(s, 450), () => G.cheerCrew(s, 30), 'Smiles all round.'], ['Wish them luck', 0, () => { G.dismiss(s, s.staff.green > s.staff.hand ? 'green' : 'hand'); }, 'One of them packed a bag.']] },
    juniors: { title: 'The school asks for a junior day', text: () => 'Thirty children, one morning, no fees.', say: (s) => [['Host it', big(s, 400), () => { love(s, 8); wear(s, 10); }, '+8 hearts, and a lot of divots.'], ['Not this year', 0, () => {}, 'They’ll ask again.']] },
    banner: { title: 'A sponsor offers money', text: () => 'A very large banner on every hole. Bright orange.', say: (s) => [['Take the money', -big(s, 1100), () => { all(s, -12); love(s, -4); }, 'The banners are up. You can see them from the sea.'], ['Keep the course clean', 0, () => love(s, 3), '+3 hearts. Nobody misses the banners.']] },
    moles: { title: 'Moles!', text: (s, e) => `Hole ${hole(s, e) + 1} looks like a map of the moon.`, who: (s) => pick(s, s.holes).id, say: (s, e) => [['Move them kindly', big(s, 300), () => { s.holes[hole(s, e)].wear = Math.min(100, s.holes[hole(s, e)].wear + 8); }, 'They live behind the clubhouse now.'], ['Leave them be', 0, () => { s.holes[hole(s, e)].wear = Math.min(100, s.holes[hole(s, e)].wear + 60); love(s, 2); }, 'The moles are very happy.']] },
    quarrel: { title: 'A quarrel on the tee', when: (s) => known(s).length >= 4, who: (s) => { const sore = known(s).flatMap((i) => known(s).filter((j) => j > i && G.bond(s, i, j) < -15).map((j) => [i, j])); if (sore.length) return pick(s, sore); const a = pick(s, known(s)); return [a, pick(s, known(s).filter((i) => i !== a))]; }, text: (s, { who: [a, b] }) => `${GUESTS[a].name} says ${GUESTS[b].name} moved a ball. ${GUESTS[b].name} says the ball moved itself.`,
      say: (s, { who: [a, b] }) => [[`Side with ${GUESTS[a].name}`, 0, () => { cheer(s.guests[a], 10); cheer(s.guests[b], -14); G.warm(s, a, b, -25); G.note(s, b, `Fell out with ${GUESTS[a].name}`); }, `${GUESTS[b].name} went home early.`], [`Side with ${GUESTS[b].name}`, 0, () => { cheer(s.guests[b], 10); cheer(s.guests[a], -14); G.warm(s, a, b, -25); G.note(s, a, `Fell out with ${GUESTS[b].name}`); }, `${GUESTS[a].name} went home early.`], ['Lunch for both, on the club', big(s, 220), () => { cheer(s.guests[a], 5); cheer(s.guests[b], 5); G.warm(s, a, b, 30); G.note(s, a, `Made up with ${GUESTS[b].name} over lunch`); }, 'By pudding they were laughing about it.']] },
    poach: { title: 'Another club comes calling', when: (s) => s.guests.some((g) => g.joy >= 70 && !g.life), who: (s) => pick(s, known(s).filter((i) => s.guests[i].joy >= 70 && !s.guests[i].life)), text: (s, e) => `Royal Fernhill has offered ${GUESTS[e.who].name} a free membership.`,
      say: (s, e) => [['Give a personal locker', big(s, 380), () => { cheer(s.guests[e.who], 8); G.note(s, e.who, 'Turned down Royal Fernhill'); }, `${GUESTS[e.who].name} is staying.`], ['Say how much they mean to us', 0, () => { love(s, -6); cheer(s.guests[e.who], 4); G.note(s, e.who, 'Turned down Royal Fernhill'); }, 'It took 6 hearts, and it worked.', 6], ['Let them decide', 0, () => cheer(s.guests[e.who], -35), `${GUESTS[e.who].name} will visit less for a while.`]] },
    rescue: { title: 'The club is in the red', text: () => 'The regulars have heard. They’ve passed a hat around the clubhouse.', when: () => false, say: (s) => [['Accept, gratefully', -(Math.ceil(-s.money / 100) * 100 + Math.round(1200 * scale(s))), () => { all(s, -4); for (const k of ['green', 'hand', 'coach']) for (let n = Math.ceil(s.staff[k] / 2); n > 0; n--) G.dismiss(s, k); }, 'Enough to start again. Half the staff have been let go to keep the books straight.'], ['We’ll manage', 0, () => all(s, 3), 'They admire the nerve.']] },
    host: { title: 'A tour wants Bellwick', text: () => 'The Coastal Masters needs a course for two months. It would put us on every front page, but members couldn’t play.', when: (s) => s.rank >= 2 && s.holes.length >= 6 && !s.shut, say: (s) => [['Host it', 0, () => { s.shut = 2; s.hosted = (s.hosted || 0) + 1; love(s, 22); s.buzz = Math.max(s.buzz, 8); s.guests.forEach((g, i) => { if (g.known) cheer(g, GUESTS[i].taste === 'company' ? -4 : -14); }); }, 'The course is closed to members for two months. +22 hearts, and the town will talk all year.'], ['Members come first', 0, () => { all(s, 9); s.buzz = 0; }, 'The regulars bought each other lunch. The tour went to Royal Fernhill.']] },
    prodigy: { title: 'A season away', when: (s) => known(s).some((i) => !s.guests[i].life && !s.guests[i].out), who: (s) => pick(s, known(s).filter((i) => !s.guests[i].life && !s.guests[i].out)), text: (s, e) => `${GUESTS[e.who].name} has been offered four months at a famous academy. It would do wonders for the swing, and leave a gap here.`,
      say: (s, e) => [['Let them go and learn', 0, () => { const g = s.guests[e.who], w = GUESTS[e.who]; g.out = 4; for (const k of ['carry', 'control', 'putting']) g[k] = Math.max(g[k], Math.min(w.caps[k], g[k] + 5)); G.note(s, e.who, 'Left for a season at the academy'); }, `${GUESTS[e.who].name} will be back in four months, and better.`], ['Ask them to stay', 0, () => { cheer(s.guests[e.who], -12); G.note(s, e.who, 'Turned down the academy for Bellwick'); all(s, 2); }, 'They stayed. They keep looking at the brochure.']] },
    tired: { title: 'The staff are exhausted', text: () => 'It has been a long season. They’re asking for a fortnight off, all together.', when: (s) => s.crew.length >= 2, say: (s) => [['Give them the fortnight', 0, () => { G.cheerCrew(s, 35); wear(s, 16); for (const q of shelves(s)) s.stock[key(q)] = Math.max(0, stockOf(s, q) - 5); }, 'They came back with tans. The course looks a little wild.'], ['We need everyone', 0, () => G.cheerCrew(s, -28), 'They’re at their posts. Nobody is whistling.']] },
    novices: { title: 'Beginners’ month', text: () => 'The town asks us to open the course to people who have never held a club.', when: (s) => s.rank >= 1, say: (s) => [['Open the gates', 0, () => { love(s, 12); wear(s, 28); s.buzz = Math.max(s.buzz, 3); s.guests.forEach((g, i) => { if (g.known && GUESTS[i].talent !== 'patient') cheer(g, -5); }); }, '+12 hearts, a thousand divots, and a lot of new friends.'], ['Keep it for golfers', 0, () => { love(s, -3); all(s, 2); }, 'Quiet fairways. The town was a little hurt.']] },
    duel: { title: 'They want to settle it', when: (s) => known(s).some((i) => G.rivalsOf(s, i).length), who: (s) => { const a = pick(s, known(s).filter((i) => G.rivalsOf(s, i).length)) ?? 0; return [a, pick(s, G.rivalsOf(s, a)) ?? (a ? 0 : 1), pick(s, s.holes).id]; }, text: (s, { who: [a, b, h] }) => `${GUESTS[a].name} and ${GUESTS[b].name} have agreed on one thing: one hole, loser rakes bunkers for a month. ${G.called(s, s.holes.find((q) => q.id === h) || s.holes[0])}, tonight.`,
      say: (s, { who: [a, b, h] }) => { const at = s.holes.find((q) => q.id === h) || s.holes[0]; let tale = ''; return [['Let them play', 0, () => { let x, y, n = 0; do { x = G.simHole(s, at, G.player(s, a)).score; y = G.simHole(s, at, G.player(s, b)).score; } while (x === y && ++n < 6); const [win, lose, p, q] = x <= y ? [a, b, x, y] : [b, a, y, x]; cheer(s.guests[win], 12); cheer(s.guests[lose], -8); love(s, 4); G.warm(s, a, b, -8); G.note(s, win, `Beat ${GUESTS[lose].name} in a duel, ${p} to ${q}`); G.note(s, lose, `Lost a duel to ${GUESTS[win].name}, ${q} to ${p}`); tale = `${GUESTS[win].name} won, ${p} to ${q}. The whole club came to watch. +4 hearts.`; }, () => tale], ['Make them play as a pair', 0, () => { cheer(s.guests[a], -5); cheer(s.guests[b], -5); G.warm(s, a, b, 45); G.note(s, a, `Was made to play as a pair with ${GUESTS[b].name}`); }, 'They didn’t speak until the seventh. Then somebody holed a long one.']]; } },
    sunrise: { title: 'A round at sunrise', when: (s) => s.crew.length >= 1 && known(s).some((i) => G.friends(s, i).length), who: (s) => { const a = pick(s, known(s).filter((i) => G.friends(s, i).length)) ?? 0; return [a, pick(s, G.friends(s, a)) ?? (a ? 0 : 1)]; }, text: (s, { who: [a, b] }) => `${GUESTS[a].name} and ${GUESTS[b].name} would like to play before anyone else is up. The staff would have to start at four.`,
      say: (s, { who: [a, b] }) => [['Open early for them', 0, () => { cheer(s.guests[a], 12); cheer(s.guests[b], 12); G.warm(s, a, b, 15); G.cheerCrew(s, -14); love(s, 3); G.note(s, a, `Played at sunrise with ${GUESTS[b].name}`); G.note(s, b, `Played at sunrise with ${GUESTS[a].name}`); }, 'Mist on the greens, two sets of footprints. The staff yawned all week. +3 hearts.'], ['Let the staff sleep', 0, () => { G.cheerCrew(s, 8); cheer(s.guests[a], -4); cheer(s.guests[b], -4); }, 'The staff heard about it, and were grateful.']] },
    fridge: { title: 'The cold store has failed', text: () => 'Half the food stock is on the turn.', when: (s) => G.shops(s) >= 3, say: (s) => [['Repair it today', big(s, 420), () => {}, 'Just in time.'], ['Write the stock off', 0, () => { for (const q of shelves(s)) s.stock[key(q)] = Math.floor(stockOf(s, q) / 3); }, 'The shelves look bare.']] },
  };
  const hole = (s, e) => Math.max(0, s.holes.findIndex((h) => h.id === e.who));
  function happen(s, id) { const e = { id }; if (EVENTS[id].who) e.who = EVENTS[id].who(s); s.event = e; s.lastEvent = s.month; s.pastEvents = [id, ...(s.pastEvents || [])].slice(0, 4); }
  /** The event waiting for an answer. */
  function eventView(s) {
    if (!s.event) return null; const d = EVENTS[s.event.id];
    return { title: d.title, text: d.text(s, s.event), choices: d.say(s, s.event).map(([label, cost, run, after, hearts = 0]) => ({ label, cost, hearts, run, after, free: !cost && !hearts, off: !s.sandbox && ((cost > 0 && s.money < cost) || s.hearts < hearts) })) };
  }
  function choose(s, n) { const c = eventView(s).choices[n]; if (c.off) return no('You can’t afford that'); if (c.cost) pay(s, c.cost); c.run(); s.event = null; return { ok: true, after: typeof c.after === 'function' ? c.after() : c.after }; }

  /** Wages, and sometimes an event, at the end of each month. */
  function month(s) {
    const due = G.payroll(s), news = [...G.reviewCrew(s), ...G.roles(s), ...G.townMonth(s)]; s.shut = Math.max(0, (s.shut || 0) - 1); if (s.shutWas && !s.shut) news.push({ big: true, title: 'The tour has gone home', text: 'The course is open to members again.' }); s.shutWas = s.shut; s.guests.forEach((g, i) => { if (g.out && !--g.out) { g.away = 1; news.push({ title: `${GUESTS[i].name} is back`, text: 'The academy did wonders.' }); } }); if (due && !s.sandbox) G.book(s, 'wages', -due); s.dear = Math.max(0, s.dear - 1);
    if (!s.event && !s.sandbox && s.money < -300 && s.month - (s.rescued ?? -9) >= 6) { s.rescued = s.month; happen(s, 'rescue'); return news; }
    if (!s.event && s.month >= 4 && s.month - s.lastEvent >= 3 && G.random(s) < 0.5) happen(s, pick(s, Object.keys(EVENTS).filter((k) => !(s.pastEvents || []).includes(k) && (!EVENTS[k].when || EVENTS[k].when(s)))));
    return news;
  }
  /** Fills in whatever a save from before this update is missing. */
  function adopt(s) {
    const old = !s.staff; G.settle(s);
    if (old) Object.assign(s, { staff: { green: 0, hand: 0, coach: 0 }, stock: {}, carry: 0, dear: 0, event: null, lastEvent: s.month });
    G.adoptCrew(s); s.honours = s.honours || []; s.rivals = s.rivals || {};
    for (const q of s.honours) if (q.ours) q.who = WAS[q.who] || q.who;
    for (const g of s.guests) for (const q of g.story || []) q[1] = q[1].replace(/ lessons from (.+)$/, (t, n) => ` lessons from ${WAS[n] || n}`);
    for (const h of s.holes) { h.wear = h.wear || 0; h.name = h.name || ''; h.rounds = h.rounds || 0; if (!(h.form > 0) || h.played < 25) h.form = h.played ? h.strokes / h.played : 0; }
    s.climate = s.climate || (s.rng >>> 0) || 1; s.bonds = s.bonds || {}; s.moods = s.moods || []; s.records = s.records || {}; s.laurels = s.laurels || [];
    s.tale = s.tale || []; G.adoptClub(s); s.fairLog = Array.isArray(s.fairLog) ? s.fairLog : []; s.heat = s.heat || G.heat(); s.awards = s.awards || []; G.adoptCareer(s); G.adoptLegacy(s); for (const k of ['birch', 'hedge', 'reeds']) if (!s.open.includes(k)) s.open.push(k);
    for (const g of s.guests) if (!g.story) { g.story = []; g.chapter = 0; if (g.request === 2) { g.request = 0; g.chapter = 1; } }
    for (const b of [s.books, s.year, s.last]) if (b) for (const k of ['wages', 'stock', 'repairs', 'events']) b[k] = b[k] || 0;
    // A running club already has people doing this work, so it starts with enough of them.
    if (old && s.month > 0) { s.staff.green = Math.ceil(s.holes.length / 3); s.staff.hand = Math.ceil(G.shops(s) / 6); delete s.crew; G.adoptCrew(s); }
    if (old && s.month > 0) s.welcome = 1;
    for (const [id, n] of Object.entries(s.won)) s.won[id] = +n;
    return s;
  }
  Object.assign(G, { STAFF, SHELF, wage, fee, mendCost, mendHole, shelves, stockOf, sell, restock, unit, tend, hardy, EVENTS, happen, eventView, choose, runMonth: month, adopt });
})();
