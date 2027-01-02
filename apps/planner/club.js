// The long game: club projects, festivals, greens that age, and the club's memory.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, CONTESTS } = G, no = (why) => ({ ok: false, why }), gold = (n) => n.toLocaleString('en-US');
  const hearts = (n) => `${n} heart${n === 1 ? '' : 's'}`, scale = (s) => 1 + s.rank * 0.35 + s.rank ** 2 * 0.05, join = (q) => (q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q.at(-1)}` : q[0]);

  // ---- The club's memory
  /** Remembers a moment for the story of the club. With a key, only the first of its kind. */
  function moment(s, text, key = '') { s.firsts = s.firsts || {}; if (key && s.firsts[key]) return false; if (key) s.firsts[key] = 1; s.tale.push([s.month, text]); if (s.tale.length > 120) s.tale.splice(1, 1); return true; }
  /** One line a month, for the charts. */
  function jot(s) { const b = s.books, sum = (...k) => Math.round(k.reduce((n, q) => n + (b[q] || 0), 0)); s.log.push({ m: s.month, sales: sum('fees', 'shops', 'dues'), costs: -sum('upkeep', 'wages', 'stock', 'repairs', 'events', 'promotion'), turf: Math.round(s.turfed || 0), other: Math.max(0, -sum('stock', 'repairs', 'events', 'promotion') - Math.round(s.turfed || 0)), money: Math.round(s.money), joy: G.mood(s), people: G.people(s), members: G.members(s), course: G.course(s).score }); s.turfed = 0; if (s.log.length > 120) s.log.shift(); }
  /** What this save's story is made of, beyond its dates. */
  function annals(s) {
    const played = s.holes.filter((h) => h.played > 9).map((h) => [h, h.form - G.rate(s, h).par]).sort((a, b) => a[1] - b[1]), sold = Object.entries(s.sold || {}).filter(([k]) => KINDS[k]).sort((a, b) => b[1] - a[1])[0], tops = s.guests.map((g, i) => i).filter((i) => s.guests[i].known).sort((a, b) => s.guests[b].visits - s.guests[a].visits);
    return { rounds: s.guests.reduce((n, g) => n + g.visits, 0), holes: s.total, easy: played[0], hard: played.length > 1 ? played.at(-1) : null, shop: sold && { k: sold[0], n: sold[1] }, regular: tops[0] };
  }

  // ---- Projects: one at a time, paid at the start, finished some months later. They last for good.
  const PROJECTS = [
    { id: 'drains', name: 'Drains and sprinklers', rank: 2, cost: 15000, hearts: 45, months: 3, up: 250, does: 'Turf tires a third more slowly, and droughts do no harm' },
    { id: 'carts', name: 'Golf carts', rank: 2, cost: 20000, hearts: 60, months: 2, up: 300, does: 'Golfers and staff cover long walks half as fast again' },
    { id: 'museum', name: 'Club museum', rank: 2, cost: 16000, hearts: 50, months: 2, up: 200, does: 'Golfers pay to see your cups and cards on their way home. More exhibits, dearer tickets' },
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
  function startProject(s, id) { const p = PROJECTS.find((q) => q.id === id), why = projectOff(s, p); if (why) return no(why); G.spend(s, 'building', p.cost); if (!s.sandbox) s.hearts -= p.hearts; s.projects[id] = s.sandbox ? 0 : p.months; s.rev++; return { ok: true, project: p }; }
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
  // A playoff is kept shot by shot, so it can be watched: every fourth point of each ball's flight, rounded, and the rest filled in when it's shown
  const KEEP4 = 4, trim = (n, k) => Math.round(n * k) / k, OLD = [0, 1, 2, 2, 2, 3, 3, 4], pack = (q) => ({ c: 10 + q.club, s: q.shape || 0, m: trim(q.miss || 0, 100), e: q.end, x: q.x, y: q.y, ev: q.events, n: q.path.length, p: q.path.filter((_, i) => i % KEEP4 === 0 || i === q.path.length - 1).flatMap(([x, y, z]) => [trim(x, 1000), trim(y, 1000), trim(z, 100)]) });
  function unpack(q) {
    const last = q.p.length / 3 - 1, point = (i) => q.p.slice(i * 3, i * 3 + 3), path = Array.from({ length: q.n }, (_, i) => { const k = Math.min(last - 1, Math.floor(i / KEEP4)); if (last < 1) return point(0); const a = k * KEEP4, b = Math.min(q.n - 1, a + KEEP4), t = b > a ? Math.min(1, (i - a) / (b - a)) : 1, u = point(k), v = point(k + 1); return u.map((n, j) => n + (v[j] - n) * t); });
    return { club: q.c >= 10 ? q.c - 10 : OLD[q.c], // shots kept before there were five clubs use the old numbers
       shape: q.s, miss: q.m, end: q.e, x: q.x, y: q.y, events: q.ev, path };
  }
  const where = (h) => [h.tee, h.bend || 0, h.bend2 || 0, h.cup].join('|');
  /** The hole of the last playoff, if it still lies where it was played. */
  const duelHole = (s) => (s.duel && s.holes.find((h) => h.id === s.duel.hole && where(h) === s.duel.at)) || null;
  function closeFair(s) {
    const { n } = s.fair, f = FAIRS[n], q = G.GROUPS[n], who = crowd(s, n), liked = s.holes.filter((h) => q.style && G.styleOf(s, h).id === q.style), holes = [...new Set([...liked, ...s.holes])].slice(0, 3); s.fair = null; if (!who.length) return [];
    const cards = who.map((i) => { const r = holes.map((h) => G.simHole(s, h, G.player(s, i))), scores = r.map((q) => q.score); return { i, scores, low: scores.reduce((a, b) => a + b, 0), last: r.at(-1), stay: 0 }; }).sort((a, b) => a.low - b.low), duel = [], film = [];
    // Level at the top: they play the last hole again, until one of them is left
    for (let left = cards.filter((q) => q.low === cards[0].low); left.length > 1 && duel.length < 20; ) { const got = left.map((q) => { const r = G.simHole(s, holes.at(-1), G.player(s, q.i)); q.last = r; return [q, r.score]; }), best = Math.min(...got.map((q) => q[1])); film.push(got.map(([q, n]) => ({ i: q.i, n, holed: q.last.holed, shots: q.last.shots.map(pack) }))); duel.push(got.map(([q, n]) => [q.i, n])); left = got.filter((q) => q[1] === best).map((q) => q[0]); for (const q of left) q.stay++; }
    cards.sort((a, b) => a.low - b.low || b.stay - a.stay); const table = cards.map((q) => [q.i, q.low]), [win, low] = table[0], extra = duel.at(-1), end = cards[0].last.shots.at(-1), feet = Math.round(Math.hypot(end.path[0][0] - holes.at(-1).cup[0] - 0.5, end.path[0][1] - holes.at(-1).cup[1] - 0.5) * 90), g = s.guests[win], name = GUESTS[win].name, news = [];
    g.fairs = (g.fairs || 0) + 1; g.joy = Math.min(100, g.joy + 12); G.note(s, win, `Won the ${f.name} with ${low}${extra ? ', after a playoff' : ''}`); for (const i of who) if (i !== win) G.note(s, i, `Played in the ${f.name}`); s.guests.forEach((z) => { if (z.known) z.joy = Math.min(100, z.joy + 3); });
    s.fairLog.push({ m: s.month, id: f.id, win, low, holes: holes.map((h) => G.called(s, h)), pars: holes.map((h) => G.rate(s, h).par), table: cards.slice(0, 5).map((q) => [q.i, q.scores]), ...(extra ? { duel } : {}), say: extra ? `${name} beat ${join(extra.filter(([i]) => i !== win).map(([i]) => GUESTS[i].name))} in a playoff at ${G.called(s, holes.at(-1))}${duel.length > 1 ? `, at the ${['', '', 'second', 'third', 'fourth', 'fifth'][duel.length] || 'umpteenth'} time of asking` : ''}.` : cards[0].last.holed && feet > 2 ? `${name} holed ${feet < 90 ? `a ${feet}-foot putt` : `out from ${Math.round(feet / 3)} yards`} at ${G.called(s, holes.at(-1))} to ${table[1] && table[1][1] - low < 2 ? 'win by a whisker' : 'finish in style'}.` : `${name} was never in doubt.` }); if (s.fairLog.length > 30) s.fairLog.shift(); s.fairEnd = s.fairLog.length; if (film.length) s.duel = { m: s.month, id: f.id, low, hole: holes.at(-1).id, at: where(holes.at(-1)), skip: Math.max(0, film.length - 6), rounds: film.slice(-6) };
    if (extra) G.plaque(s, holes.at(-1), `${name} beat ${join(duel[0].map(([i]) => i).filter((i) => i !== win).map((i) => GUESTS[i].name))} in the ${f.name} playoff here`);
    s.hearts += 6; const first = !gift(s, f.id); if (first) { s.gifts[f.id] = 1; s.rev++; moment(s, `The first ${f.name}, won by ${name}`); }
    s.fairLog.at(-1).first = first ? 1 : 0; news.push(extra ? { big: true, title: `The ${f.name} ends level`, text: `${join(duel[0].map(([i]) => GUESTS[i].name))} all square on ${low}. It goes to a playoff · +6 hearts${first ? ` · ${f.gift}: ${f.does}` : ''}` } : { big: true, title: `${name} wins the ${f.name}`, text: `${low} over ${holes.length} hole${holes.length > 1 ? 's' : ''}, ahead of ${table[1] ? GUESTS[table[1][0]].name : 'nobody'} · +6 hearts${first ? ` · ${f.gift}: ${f.does}` : ''}` }); return news;
  }

  /** Course milestones, noted the moment they count, so the story of a star always has them. */
  const milestones = (s) => { for (const n of [9, 18]) if (s.holes.length >= n) moment(s, n === 9 ? 'Nine holes open: half a proper course' : 'The eighteenth hole opens', `holes${n}`); };
  /** Sales less running costs over the last twelve months. Building and prizes don’t count. */
  const thrift = (s) => s.log.slice(-12).reduce((n, q) => n + q.sales - q.costs, 0);

  // ---- Greens age. After fifteen months a hole earns less and wears faster, until it is relaid.
  const AGE = 15, age = (s, h) => s.month - (h.laid ?? s.month), tired = (s, h) => Math.max(0, Math.min(1, (age(s, h) - AGE) / 24)), relayCost = (s, h) => Math.round((260 * G.rate(s, h).par * scale(s)) / 50) * 50;
  function relay(s, id) { const h = s.holes.find((q) => q.id === id), cost = relayCost(s, h); if (age(s, h) < 12) return no('This turf is still young'); if (!s.sandbox && s.money < cost) return no(`This needs ${gold(cost)} G`); if (!s.sandbox) { G.book(s, 'repairs', -cost); s.turfed = (s.turfed || 0) + cost; } h.laid = s.month; h.wear = 0; return { ok: true }; }

  /** The month's news from all of this. Runs before the calendar turns. */
  function clubMonth(s) {
    const news = [], p = building(s);
    if (p && !--s.projects[p.id]) { s.rev++; moment(s, `${p.name} finished`); news.push({ big: true, title: `${p.name}: finished`, text: `${p.does}.` }); }
    G.groundsMonth(s);
    if (s.fair) news.push(...closeFair(s));
    milestones(s); if (s.autoRelay) { const r = G.relayDue(s, G.turfKeep(s)); if (r.ok) news.push({ title: `${r.count} hole${r.count > 1 ? 's' : ''} relaid`, text: `Fresh turf for ${gold(r.cost)} G, as you asked.` }); }
    jot(s); const old = s.autoRelay ? [] : s.holes.filter((h) => age(s, h) === AGE); if (old.length) news.push({ title: old.length > 1 ? `${old.length} holes are getting old` : `${G.called(s, old[0])} is getting old`, text: 'The turf begins to tire after fifteen months. Relay it from its page or from Books before the fee slips.' });
    return news;
  }
  /** Said when a season opens that somebody has been waiting for. */
  function fairNews(s) { if (s.month % 3) return []; const ready = FAIRS.filter((f, n) => f.season === seasonOf(s) && crowd(s, n).length >= 3); return ready.length ? [{ title: `${SEASON[seasonOf(s)][0].toUpperCase()}${SEASON[seasonOf(s)].slice(1)} is here`, text: `Time for the ${join(ready.map((f) => f.name))}? See Festivals, under People.` }] : []; }
  function adoptClub(s) {
    s.projects = s.projects || {}; s.fairs = s.fairs || {}; s.gifts = s.gifts || {}; s.fair = s.fair || null; s.log = s.log || []; s.sold = s.sold || {};
    // What an older save did before anyone was keeping count is not news
    if (!s.firsts) { s.firsts = {}; for (const n of [9, 18]) if (s.holes.length >= n) s.firsts[`holes${n}`] = 1; if (s.plots.every(Boolean)) s.firsts.land = 1; if (Object.values(s.bonds || {}).some((n) => n >= 50)) s.firsts.friends = 1; }
    // The chart used to miss the last day of each month, and a first cup won in a playoff was written down twice
    for (let n = 1; n <= Math.min(s.log.length, (s.moods || []).length); n++) s.log.at(-n).joy = s.moods.at(-n);
    for (const q of [...s.tale]) { const t = / wins? the (.+) in a playoff$/.exec(q[1]), one = t && s.tale.find((z) => z[0] === q[0] && z[1].endsWith(` the ${t[1]}, our first`)); if (one) { one[1] = one[1].replace(', our first', ' in a playoff, our first'); s.tale.splice(s.tale.indexOf(q), 1); } }
    for (const h of s.holes) { if (h.laid === undefined) h.laid = s.month; if (h.seen === undefined && (h.usual !== undefined || h.lately !== undefined)) h.seen = (h.usual ?? h.lately) >= 0.5 ? 9 : 0; } for (const k of ['raise', 'lower']) if (!s.open.includes(k)) s.open.push(k);
    if (s.guests.some((g) => g.life)) s.firsts.life = 1;
  }

  // ---- Sharing. A file from somebody else is only ever plain data: anything that could be markup is taken out.
  const clean = (q) => (typeof q === 'string' ? q.replace(/[<>&"`]/g, '') : Array.isArray(q) ? q.map(clean) : q && typeof q === 'object' ? Object.fromEntries(Object.entries(q).map(([k, v]) => [clean(k), clean(v)])) : q);
  const receive = (text) => { try { return G.restore(JSON.stringify(clean(JSON.parse(text)))); } catch { return null; } };
  Object.assign(G, { AGE, milestones, thrift, hearts, moment, annals, PROJECTS, done, underWay: building, projectOff, startProject, projectUpkeep, FAIRS, FAIR_HEARTS, fairCost, fairOff, holdFair, fairNews, gift, age, tired, relayCost, relay, clubMonth, adoptClub, receive, unpack, duelHole });
})();
