// The long game: club projects, festivals, greens that age, and the club's memory.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, CONTESTS } = G, no = (why) => ({ ok: false, why }), gold = (n) => n.toLocaleString('en-US');
  const hearts = (n) => `${n} heart${n === 1 ? '' : 's'}`, scale = (s) => 1 + s.rank * 0.35 + s.rank ** 2 * 0.05, join = (q) => (q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q.at(-1)}` : q[0]);

  // ---- The club's memory
  /** Remembers a moment for the story of the club. With a key, only the first of its kind. */
  function moment(s, text, key = '') { s.firsts = s.firsts || {}; if (key && s.firsts[key]) return false; if (key) s.firsts[key] = 1; s.tale.push([s.month, text]); if (s.tale.length > 120) s.tale.splice(1, 1); return true; }
  /** One line a month, for the charts. */
  function jot(s) { const b = s.books, sum = (...k) => Math.round(k.reduce((n, q) => n + (b[q] || 0), 0)); s.log.push({ m: s.month, sales: sum('fees', 'shops', 'dues'), costs: -sum('upkeep', 'wages', 'stock', 'repairs', 'events', 'promotion'), money: Math.round(s.money), joy: G.mood(s), people: G.people(s), members: G.members(s), course: G.course(s).score }); if (s.log.length > 120) s.log.shift(); }
  /** What this save's story is made of, beyond its dates. */
  function annals(s) {
    const played = s.holes.filter((h) => h.played > 9).map((h) => [h, h.form - G.rate(s, h).par]).sort((a, b) => a[1] - b[1]), sold = Object.entries(s.sold || {}).filter(([k]) => KINDS[k]).sort((a, b) => b[1] - a[1])[0], tops = s.guests.map((g, i) => i).filter((i) => s.guests[i].known).sort((a, b) => s.guests[b].visits - s.guests[a].visits);
    return { rounds: s.guests.reduce((n, g) => n + g.visits, 0), holes: s.holes.reduce((n, h) => n + h.played, 0), easy: played[0], hard: played.length > 1 ? played.at(-1) : null, shop: sold && { k: sold[0], n: sold[1] }, regular: tops[0] };
  }

  // ---- Projects: one at a time, paid at the start, finished some months later. They last for good.
  const PROJECTS = [
    { id: 'drains', name: 'Drains and sprinklers', rank: 2, cost: 15000, hearts: 45, months: 3, up: 250, does: 'Turf tires a third more slowly, and droughts do no harm' },
    { id: 'carts', name: 'Golf carts', rank: 2, cost: 20000, hearts: 60, months: 2, up: 300, does: 'Golfers and staff cover long walks half as fast again' },
    { id: 'school', name: 'Golf school', rank: 3, cost: 30000, hearts: 90, months: 4, up: 450, does: 'Every month two golfers each improve where they are weakest' },
    { id: 'stand', name: 'Grandstand', rank: 3, cost: 35000, hearts: 100, months: 3, up: 400, does: 'Bigger crowds at every contest, and prizes worth 40% more' },
    { id: 'rooms', name: 'Guest rooms', rank: 4, cost: 50000, hearts: 150, months: 5, up: 900, does: 'Townsfolk stay the night and play for nearly the full price' },
    { id: 'masters', name: 'The Bellwick Masters', rank: 5, cost: 80000, hearts: 250, months: 4, up: 1200, needs: ['stand', 'rooms'], does: 'A championship of our own, over all 18 holes, once a year' },
  ];
  const done = (s, id) => !!s.projects && s.projects[id] === 0, building = (s) => PROJECTS.find((p) => s.projects[p.id] > 0);
  function projectOff(s, p) {
    if (done(s, p.id)) return 'Finished'; if (s.projects[p.id]) return 'Under way'; if (s.rank < p.rank && !s.sandbox) return `Needs ${'★'.repeat(p.rank)}`;
    const miss = (p.needs || []).filter((q) => !done(s, q)).map((q) => PROJECTS.find((z) => z.id === q).name.toLowerCase()); if (miss.length) return `Needs ${join(miss)}`;
    if (p.id === 'masters' && !s.sandbox) { const c = G.course(s); if (s.holes.length < 18) return 'Needs 18 holes'; if (!G.atLeast(c.grade, 'S')) return 'Needs a course graded S'; if (c.parts.safety < 100) return 'Needs 100 for safety'; }
    if (building(s)) return 'One at a time'; if (!s.sandbox && s.money < p.cost) return `Needs ${gold(p.cost)} G`; if (!s.sandbox && s.hearts < p.hearts) return `Needs ${hearts(p.hearts)}`; return '';
  }
  function startProject(s, id) { const p = PROJECTS.find((q) => q.id === id), why = projectOff(s, p); if (why) return no(why); G.spend(s, 'building', p.cost); if (!s.sandbox) s.hearts -= p.hearts; s.projects[id] = s.sandbox ? 0 : p.months; if (s.sandbox) s.rev++; return { ok: true, project: p }; }
  const projectUpkeep = (s) => PROJECTS.reduce((n, p) => n + (done(s, p.id) ? p.up : 0), 0);

  // ---- Festivals: one for each group of townsfolk, in its own season, once a year. The first one leaves something behind.
  const FAIRS = [
    { id: 'fisher', name: 'Harbour Regatta', season: 1, text: 'Model boats on every pond', gift: 'Harbour suppliers', does: 'shop stock costs a fifth less' },
    { id: 'walker', name: 'Midsummer Ramble', season: 1, text: 'Forty miles of walkers, one very long lunch', gift: 'Footpath volunteers', does: 'turf tires 15% more slowly' },
    { id: 'gardener', name: 'Blossom Show', season: 0, text: 'Prizes for the best bed on the course', gift: 'Gardening club', does: '+5 scenery on every hole' },
    { id: 'elder', name: 'Lantern Evening', season: 3, text: 'Old clubs, old stories, and a fire outside', gift: 'Old hands’ advice', does: 'lessons cost a fifth fewer hearts' },
    { id: 'artist', name: 'Autumn Exhibition', season: 2, text: 'Easels along the fairways', gift: 'Gallery prints', does: 'green fees rise 5%' },
    { id: 'junior', name: 'Junior Championship', season: 0, text: 'Small clubs, large ambitions', gift: 'School friends', does: 'word of mouth spreads half as fast again' },
  ];
  const SEASON = ['spring', 'summer', 'autumn', 'winter'], FAIR_HEARTS = 20, seasonOf = (s) => Math.floor((s.month % 12) / 3), year = (s) => Math.floor(s.month / 12), fairCost = (s) => Math.round((900 * scale(s)) / 50) * 50, gift = (s, id) => !!(s.gifts && s.gifts[id]);
  const crowd = (s, n) => s.guests.map((g, i) => i).filter((i) => GUESTS[i].group === n && s.guests[i].known && !s.guests[i].out);
  function fairOff(s, n) {
    const f = FAIRS[n]; if (s.fair) return s.fair.n === n ? 'On now' : 'One at a time'; if ((s.fairs[f.id] ?? -1) === year(s) && !s.sandbox) return 'Next year'; if (s.shut) return 'A tour has the course';
    if (crowd(s, n).length < 3) return `${crowd(s, n).length} of 3 people`; if (seasonOf(s) !== f.season && !s.sandbox) return `In ${SEASON[f.season]}`; if (!s.sandbox && s.money < fairCost(s)) return `Needs ${gold(fairCost(s))} G`; if (!s.sandbox && s.hearts < FAIR_HEARTS) return `Needs ${hearts(FAIR_HEARTS)}`; return '';
  }
  function holdFair(s, n) { const why = fairOff(s, n), f = FAIRS[n]; if (why) return no(why); G.spend(s, 'events', fairCost(s)); if (!s.sandbox) s.hearts -= FAIR_HEARTS; s.fairs[f.id] = year(s); s.fair = { n, m: s.month }; for (const i of crowd(s, n)) { const g = s.guests[i]; g.joy = Math.min(100, g.joy + 10); g.away = Math.min(g.away, 1 + G.random(s) * 6); } return { ok: true, fair: f }; }
  /** The last day of a festival: its own little competition, over the holes that group likes best. */
  function closeFair(s) {
    const { n } = s.fair, f = FAIRS[n], q = G.GROUPS[n], who = crowd(s, n), liked = s.holes.filter((h) => q.style && G.styleOf(s, h).id === q.style), holes = [...new Set([...liked, ...s.holes])].slice(0, 3); s.fair = null; if (!who.length) return [];
    const table = who.map((i) => [i, holes.reduce((t, h) => t + G.simHole(s, h, G.player(s, i)).score, 0)]).sort((a, b) => a[1] - b[1]), [win, low] = table[0], g = s.guests[win], name = GUESTS[win].name, news = [];
    g.fairs = (g.fairs || 0) + 1; g.joy = Math.min(100, g.joy + 12); G.note(s, win, `Won the ${f.name} with ${low}`); for (const i of who) if (i !== win) G.note(s, i, `Played in the ${f.name}`); s.guests.forEach((z) => { if (z.known) z.joy = Math.min(100, z.joy + 3); });
    s.hearts += 6; const first = !gift(s, f.id); if (first) { s.gifts[f.id] = 1; s.rev++; moment(s, `The first ${f.name}, won by ${name}`); }
    news.push({ big: true, title: `${name} wins the ${f.name}`, text: `${low} over ${holes.length} hole${holes.length > 1 ? 's' : ''}, ahead of ${table[1] ? GUESTS[table[1][0]].name : 'nobody'} · +6 hearts${first ? ` · ${f.gift}: ${f.does}` : ''}` }); return news;
  }

  // ---- Greens age. After two years a hole earns less and wears faster, until it is relaid.
  const age = (s, h) => s.month - (h.laid ?? s.month), tired = (s, h) => Math.max(0, Math.min(1, (age(s, h) - 24) / 24)), relayCost = (s, h) => Math.round((260 * G.rate(s, h).par * scale(s)) / 50) * 50;
  function relay(s, id) { const h = s.holes.find((q) => q.id === id), cost = relayCost(s, h); if (age(s, h) < 12) return no('This turf is still young'); if (!s.sandbox && s.money < cost) return no(`This needs ${gold(cost)} G`); if (!s.sandbox) G.book(s, 'repairs', -cost); h.laid = s.month; h.wear = 0; return { ok: true }; }

  /** The month's news from all of this. Runs before the calendar turns. */
  function clubMonth(s) {
    const news = [], p = building(s); jot(s);
    if (p && !--s.projects[p.id]) { s.rev++; moment(s, `${p.name} finished`); news.push({ big: true, title: `${p.name}: finished`, text: `${p.does}.` }); }
    if (done(s, 'school')) { const list = s.guests.map((g, i) => i).filter((i) => s.guests[i].known && !s.guests[i].out); for (let n = 0; n < 2 && list.length; n++) { const i = list.splice(Math.floor(G.random(s) * list.length), 1)[0], g = s.guests[i], k = ['carry', 'control', 'putting'].filter((q) => g[q] < GUESTS[i].caps[q]).sort((a, b) => g[a] - g[b])[0]; if (k) g[k] = Math.min(GUESTS[i].caps[k], g[k] + 1); } }
    if (s.fair) news.push(...closeFair(s));
    for (const n of [9, 18]) if (s.holes.length >= n) moment(s, n === 9 ? 'Nine holes open: half a proper course' : 'The eighteenth hole opens', `holes${n}`);
    const old = s.holes.filter((h) => age(s, h) === 24); if (old.length) news.push({ title: old.length > 1 ? `${old.length} holes are two years old` : `${G.called(s, old[0])} is two years old`, text: 'The turf is getting tired. Relay it from its page before the fee slips.' });
    return news;
  }
  /** Said when a season opens that somebody has been waiting for. */
  function fairNews(s) { if (s.month % 3) return []; const ready = FAIRS.filter((f, n) => f.season === seasonOf(s) && crowd(s, n).length >= 3); return ready.length ? [{ title: `${SEASON[seasonOf(s)][0].toUpperCase()}${SEASON[seasonOf(s)].slice(1)} is here`, text: `Time for the ${join(ready.map((f) => f.name))}? See Promote.` }] : []; }
  function adoptClub(s) {
    s.projects = s.projects || {}; s.fairs = s.fairs || {}; s.gifts = s.gifts || {}; s.fair = s.fair || null; s.log = s.log || []; s.sold = s.sold || {};
    // What an older save did before anyone was keeping count is not news
    if (!s.firsts) { s.firsts = {}; for (const n of [9, 18]) if (s.holes.length >= n) s.firsts[`holes${n}`] = 1; if (s.plots.every(Boolean)) s.firsts.land = 1; if (Object.values(s.bonds || {}).some((n) => n >= 50)) s.firsts.friends = 1; }
    for (const h of s.holes) if (h.laid === undefined) h.laid = s.month; for (const k of ['raise', 'lower']) if (!s.open.includes(k)) s.open.push(k);
    if (s.guests.some((g) => g.life)) s.firsts.life = 1;
  }

  // ---- Sharing. A file from somebody else is only ever plain data: anything that could be markup is taken out.
  const clean = (q) => (typeof q === 'string' ? q.replace(/[<>&"`]/g, '') : Array.isArray(q) ? q.map(clean) : q && typeof q === 'object' ? Object.fromEntries(Object.entries(q).map(([k, v]) => [clean(k), clean(v)])) : q);
  const receive = (text) => { try { return G.restore(JSON.stringify(clean(JSON.parse(text)))); } catch { return null; } };
  Object.assign(G, { hearts, moment, annals, PROJECTS, done, underWay: building, projectOff, startProject, projectUpkeep, FAIRS, FAIR_HEARTS, fairCost, fairOff, holdFair, fairNews, gift, age, tired, relayCost, relay, clubMonth, adoptClub, receive });
})();
