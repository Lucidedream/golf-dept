// What the club remembers: plaques on holes, champions, rivals who hold a grudge, statues, and a front page for every year.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, RIVALS, at, mid } = G, no = (why) => ({ ok: false, why }), gold = (n) => Math.round(n).toLocaleString('en-US'), yearOf = (m) => Math.floor(m / 12);
  const list = (q) => (q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} and ${q.at(-1)}`), nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
  const named = (name) => GUESTS.findIndex((g) => g.name === name);
  /** A number from 0 to 1 that is the same every time for a club and a month, so nothing here disturbs the dice. */
  const chance = (s, n) => { let t = Math.imul(((s.climate || 1) ^ Math.imul(s.month * 31 + n + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  // ---- Plaques: what happened on a hole. The first is always kept, with the latest few.
  const PLAQUES = 6;
  function plaque(s, h, text) { if (!h) return; h.tales = h.tales || []; if (h.tales.some(([, t]) => t === text)) return; h.tales.push([s.month, text]); if (h.tales.length > PLAQUES) h.tales.splice(1, 1); }

  // ---- Champions, newest first, from our own cups, April and the festivals
  function champions(s) {
    const own = s.honours.filter((h) => h.ours).map((h) => ({ m: h.month, i: h.art ?? (named(h.who) < 0 ? s.you : named(h.who)), what: h.contest, total: h.total, tier: Math.min(3, Math.floor(G.CONTESTS.findIndex((c) => c.name === h.contest) / 2)) }));
    const spring = (s.azalea?.rounds || []).filter((r) => r.place === 1).map((r) => ({ m: r.y * 12 + 1, i: r.art ?? (named(r.who) < 0 ? s.you : named(r.who)), what: G.AZALEA.EVENT.name, total: r.total, tier: 4 }));
    return [...own, ...spring].filter((q) => GUESTS[q.i] && q.tier >= 0).sort((a, b) => b.m - a.m);
  }

  // ---- Rivals. One who loses to us goes away and practises; one who wins is satisfied.
  const MOST = 6, DRILL = { carry: ['hitting it further', 'on the range'], control: ['finding fairways', 'in the wind'], putting: ['holing out', 'on the putting green'] };
  const up = (s, name, k) => s.rivals[name]?.up?.[k] || 0;
  /** Adds what a rival has learned to the golfer they bring to a contest. */
  function honed(s, name, g) { for (const k in DRILL) g[k] += up(s, name, k); return g; }
  /** After a contest. who: our golfer's name, or 'You'. */
  function remember(s, entry, r, who) {
    const c = entry.contest.name, us = who === 'You' ? 'our own player' : who; if (r.place > 1) { const q = s.rivals[r.table[0].name]; if (q) { delete q.sore; q.last = { c, m: s.month }; } return; }
    const top = r.table.find((q) => !q.ours); if (!top) return; const q = (s.rivals[top.name] = s.rivals[top.name] || { played: 0, wins: 0, beat: 0 }); q.sore = { who: us, c, m: s.month };
  }
  /** The month's news of them. */
  function rivalsMonth(s) {
    const news = []; delete s.dare;
    for (const q of RIVALS) { const r = s.rivals[q.name]; if (!r?.sore || r.sore.done || s.month - r.sore.m < 2) continue; r.sore.done = 1; r.up = r.up || {}; const k = Object.keys(DRILL).filter((n) => up(s, q.name, n) < MOST).sort((a, b) => up(s, q.name, a) - up(s, q.name, b) || (a === q.edge) - (b === q.edge))[0]; if (!k) continue; r.up[k] = up(s, q.name, k) + 2; news.push({ title: `${q.name} has been practising`, text: `Losing to ${r.sore.who} at the ${r.sore.c} stung. Two months ${DRILL[k][1]}, and ${q.name} is better at ${DRILL[k][0]}.` }); break; }
    // March: who will be waiting at Azalea Hollow
    const last = s.azalea?.rounds.at(-1); if (s.month % 12 === 0 && last) {
      const foe = last.champ || RIVALS.map((q) => q.name).find((n) => s.rivals[n]?.sore?.c === G.AZALEA.EVENT.name); if (foe) { const k = Object.keys(DRILL).sort((a, b) => up(s, foe, b) - up(s, foe, a))[0]; news.push({ title: `${foe} is going back to Azalea Hollow`, text: last.champ ? `The champion means to keep the cup${last.who === 'You' ? '' : `, and hasn’t forgotten ${last.who}`}. Our invitation comes next month.` : `Beaten there last April${up(s, foe, k) ? `, ${foe} has spent the winter ${DRILL[k][1]}` : ''}. Our invitation comes next month.` }); }
    }
    // Now and then one turns up at our gate
    if (s.rank > 0 && !s.shut && s.month - (s.dared ?? -9) >= 7 && chance(s, 5) < 0.4) {
      const sore = (q) => (s.guests.some((g) => g.nemesis === q.name && g.known) ? 3 : 0) + (s.rivals[q.name]?.sore ? 2 : 0) + (s.rivals[q.name]?.wins || 0) * 0.1, foe = RIVALS.filter((q) => (s.rivals[q.name]?.played || 0) > 1 && sore(q) >= 2).sort((a, b) => sore(b) - sore(a))[0];
      if (foe) { s.dare = { name: foe.name, m: s.month }; s.dared = s.month; }
    }
    return news;
  }
  /** Three holes against one rival, finishing where there is most history. Returns an entry like any contest's. */
  function takeDare(s) {
    const d = s.dare, q = d && RIVALS.find((z) => z.name === d.name); if (!q) return no('They’ve gone home'); delete s.dare;
    const past = (h) => (h.tales || []).filter(([, t]) => !t.includes('private match')).length, last = [...s.holes].sort((a, b) => past(b) - past(a))[0], holes = [...s.holes.filter((h) => h !== last).slice(0, 2), last], winds = holes.map(() => G.gust(s)), k = 34 + s.rank * 11, g = honed(s, q.name, { shape: [0, -1, 1, 0, 1][q.n ?? RIVALS.indexOf(q)], carry: k, control: k, putting: k }); g[q.edge] += 6;
    return { ok: true, dare: true, contest: { id: 'R', name: 'private match', title: `${q.name}’s challenge`, holes: holes.length, entry: 0, skill: k }, holes, winds, field: [{ name: q.name, art: q.art, about: q.about, skill: g, scores: holes.map((h, n) => G.simHole(s, h, g, winds[n]).score) }] };
  }
  function settleDare(s, entry, name, scores, i, byYou) {
    const sum = (q) => q.reduce((a, b) => a + b, 0), foe = entry.field[0], ours = { name, scores, art: i, ours: true, total: sum(scores) }, theirs = { ...foe, total: sum(foe.scores) }, won = !entry.lost && ours.total <= theirs.total, table = won ? [ours, theirs] : [theirs, ours], who = byYou ? 'You' : name, g = s.guests[i], r = (s.rivals[foe.name] = s.rivals[foe.name] || { played: 0, wins: 0, beat: 0 });
    r.met = (r.met || 0) + 1; if (won) r.lost = (r.lost || 0) + 1; const res = { table, place: won ? 1 : 2 }; remember(s, entry, res, who); if (won) s.hearts += 8;
    const says = G.aftermath(s, i, entry.contest, res); G.note(s, i, won ? `Beat ${foe.name} in a private match` : `Lost a private match to ${foe.name}`); g.joy = Math.min(100, g.joy + (won ? 8 : 2)); if (!byYou && !s.sandbox) g.rest = s.month + 1;
    plaque(s, entry.holes.at(-1), `${byYou ? 'We' : name} ${won ? 'beat' : 'lost to'} ${foe.name} in a private match here${entry.extra ? ', in extra holes' : ''}`); return { ...res, won, hearts: won ? 8 : 0, says };
  }
  /** One line on where we stand with a rival. */
  function feeling(s, q) {
    const r = s.rivals[q.name]; if (!r) return 'Hasn’t played here yet'; const learnt = Object.keys(DRILL).filter((k) => up(s, q.name, k)).sort((a, b) => up(s, q.name, b) - up(s, q.name, a)), foe = s.guests.findIndex((g) => g.nemesis === q.name);
    return [r.sore ? `Hasn’t forgotten losing to ${r.sore.who} at the ${r.sore.c}` : r.last ? `Still smiling about the ${r.last.c}` : '', learnt.length ? `better at ${DRILL[learnt[0]][0]} than when we met` : '', foe >= 0 ? `${GUESTS[foe].name} has sworn to win` : ''].filter(Boolean).join(' · ').replace(/^b/, 'B') || 'No hard feelings so far';
  }

  // ---- Hosting: a bigger occasion costs more and is remembered longer, whoever wins
  const HOSTING = [{ name: 'Simple', share: 0, hearts: 0, joy: 0, word: 0, does: 'A table, a flag and a kettle' }, { name: 'Proper', share: 0.12, hearts: 0.3, joy: 2, word: 0.3, does: 'Marquees and a band' }, { name: 'Grand', share: 0.3, hearts: 0.7, joy: 4, word: 0.8, does: 'The whole town on the lawn' }];
  const hosting = (s) => HOSTING[s.hosting] || HOSTING[0], hostCost = (s, c, q = hosting(s)) => Math.round((c.prize * q.share) / 50) * 50;
  /** Takes the money when a contest is entered. */
  function host(s, c) { const q = hosting(s); if (!q.share) return 0; G.spend(s, 'promotion', hostCost(s, c)); return s.hosting; }
  function hosted(s, entry) { const q = HOSTING[entry.host]; if (!q?.share) return 0; const n = Math.round(entry.contest.hearts * q.hearts); s.hearts += n; s.word = (s.word || 0) + G.talkNeed(s) * q.word; for (const g of s.guests) if (g.known && !g.out) g.joy = Math.min(100, g.joy + q.joy); return n; }

  // ---- Statues of champions, out on the course
  const statues = (s) => Object.entries(s.bronze || {}).map(([k, i]) => [...k.split(',').map(Number), i]).filter(([x, y]) => G.inside(x, y) && s.grid[at(x, y)] === 'monument');
  const statueCost = (s) => 4000 + 3000 * statues(s).length, medals = (s, i) => (s.guests[i].cups || 0) + (s.azalea?.rounds || []).filter((r) => r.place === 1 && (r.art ?? named(r.who)) === i).length;
  function statueOff(s, i) { if (statues(s).some((q) => q[2] === i)) return 'Already has a statue'; if (!medals(s, i)) return 'For golfers who have won a cup'; return !s.sandbox && s.money < statueCost(s) ? `Needs ${gold(statueCost(s))} G` : ''; }
  function raise(s, i, x, y) {
    const why = statueOff(s, i); if (why) return no(why); const k = G.kind(s, x, y); if (!G.inside(x, y) || !G.owned(s, x, y) || G.pinned(s, x, y) || G.building(k) || ['pond', 'bridge', 'green'].includes(k)) return no('Choose clear, dry land you own');
    const cost = statueCost(s), g = s.guests[i], name = GUESTS[i].name; G.spend(s, 'building', cost); (s.bronze = s.bronze || {})[`${x},${y}`] = i; s.grid[at(x, y)] = 'monument'; s.rev++; if (!g.cast) { g.cast = 1; g.joy = Math.min(100, g.joy + 20); s.hearts += 10; G.note(s, i, 'Saw their own statue on the course'); G.moment(s, `A statue of ${name} goes up`); } return { ok: true, cost };
  }

  // ---- Ideas from members for life: one at a time, for a hole that could be better
  const LATE = 8;
  function ideasMonth(s) {
    const q = s.idea; if (q) {
      const h = s.holes.find((z) => z.id === q.h); if (!h || !s.guests[q.i]) delete s.idea; else if (G.design(s, h).parts[q.part].score >= q.was + q.by) { const who = GUESTS[q.i].name; delete s.idea; s.hearts += 6; s.guests[q.i].joy = Math.min(100, s.guests[q.i].joy + 8); G.note(s, q.i, `Saw an idea of theirs built at ${G.called(s, h)}`); plaque(s, h, `Made better on ${who}’s advice`); return [{ title: `${who}’s idea worked`, text: `${G.called(s, h)} is the better for it · +6 hearts` }]; } else if (s.month - q.m >= LATE) delete s.idea;
      return [];
    }
    const life = s.guests.map((g, i) => i).filter((i) => s.guests[i].life && !s.guests[i].out); if (!life.length || chance(s, 9) > 0.5) return [];
    const best = s.holes.flatMap((h) => G.design(s, h).tips.slice(0, 1).map((t) => ({ h, t }))).filter(({ t }) => t.gain >= 3).sort((a, b) => b.t.gain - a.t.gain)[0]; if (!best) return [];
    const i = life[Math.floor(chance(s, 11) * life.length)], { h, t } = best, was = G.design(s, h).parts[t.part].score; s.idea = { i, h: h.id, part: t.part, text: t.text, was, by: Math.max(4, Math.round((100 - was) * 0.4)), m: s.month }; return [{ title: `${GUESTS[i].name} has an idea`, text: `For ${G.called(s, h)}. See Goals.` }];
  }

  // ---- The year: who did what, and the front page that says so
  const skill = (g) => g.carry + g.control + g.putting, tally = (s) => ({ m: s.month, rank: s.rank, holes: s.holes.length, people: G.people(s), sk: s.guests.map((g) => Math.round(skill(g) * 10) / 10), kn: s.guests.map((g) => (g.known ? 1 : 0)) });
  /** Runs as the calendar turns to March. sales: what the year brought in. */
  function yearEnd(s, sales) {
    const was = s.yearMark || tally(G.fresh(1)), y = yearOf(s.month) - 1, from = s.month - 12, since = (m) => m >= from && m < s.month, known = s.guests.map((g, i) => i).filter((i) => s.guests[i].known), cups = s.honours.filter((h) => h.ours && since(h.month)), all = champions(s).filter((c) => since(c.m)), fairs = s.fairLog.filter((f) => since(f.m)), spring = (s.azalea?.rounds || []).filter((r) => r.y === y).at(-1);
    // Awards. Nobody takes two.
    const awards = [], taken = new Set(), give = (title, order, why) => { const i = order.find((k) => !taken.has(k)); if (i === undefined) return; taken.add(i); awards.push([title, i, why(i)]); G.note(s, i, `${title}, year ${y + 1}`); s.guests[i].joy = Math.min(100, s.guests[i].joy + 5); };
    const feats = (i) => all.filter((c) => c.i === i), won = (i) => fairs.filter((f) => f.win === i), points = (i) => feats(i).reduce((n, c) => n + 2 + c.tier, 0) + won(i).length + s.guests[i].joy / 1000, grew = (i) => skill(s.guests[i]) - (was.sk[i] ?? skill(s.guests[i]));
    give('Golfer of the year', [...known].sort((a, b) => points(b) - points(a)), (i) => { const q = [...feats(i).map((c) => c.what), ...won(i).map((f) => G.FAIRS.find((z) => z.id === f.id)?.name)].filter(Boolean); return q.length ? `Won the ${list([...new Set(q)].slice(0, 3))}` : 'Nobody enjoyed it more'; });
    give('Most improved', known.filter((i) => grew(i) >= 1).sort((a, b) => grew(b) - grew(a)), (i) => `${Math.round(grew(i))} point${Math.round(grew(i)) === 1 ? '' : 's'} better than a year ago`);
    give('Newcomer of the year', known.filter((i) => !was.kn[i] && s.guests[i].visits > 1).sort((a, b) => s.guests[b].joy - s.guests[a].joy), (i) => `${s.guests[i].visits} visits already`);
    const last = s.papers?.at(-1)?.hole, fine = [...s.holes].sort((a, b) => G.design(s, b).score - G.design(s, a).score), hole = fine.find((h) => h.id !== last) || fine[0];
    // The headline is the biggest thing that happened
    const head = [], say = (n, title, sub, i, tier) => head.push({ n, title, sub, i, tier }), who = (c) => GUESTS[c.i].name, big = all.sort((a, b) => b.tier - a.tier)[0], first = (c) => !champions(s).some((z) => z.what === c.what && z.m < from), master = all.find((c) => c.what === 'Bellwick Masters'), april = all.find((c) => c.tier === 4), tied = fairs.filter((f) => f.duel).at(-1), stars = s.rank - was.rank;
    if (G.slam(s) >= G.CONTESTS.length && cups.length >= G.CONTESTS.length) say(99, 'The grand slam!', 'All seven cups in a single year', big.i, 3); if (s.rank >= 5 && stars > 0) say(95, 'Five stars for Bellwick', 'From one plain hole to the finest resort in the land', awards[0]?.[1], 2); if (master) say(first(master) ? 93 : 70, `${who(master)} keeps the Masters at home`, `${master.total} strokes over all eighteen`, master.i, 3);
    if (april) say(first(april) ? 88 : 66, first(april) ? `${who(april)} conquers Azalea Hollow` : `${who(april)} does it again in April`, `A round of ${april.total} among the pines`, april.i, 4); if (s.place === 1) say(85, 'First in the land', 'Royal Fernhill must settle for second', awards[0]?.[1], 2); if (stars > 0 && s.rank < 5) say(60 + s.rank * 4, `${['', 'A first star', 'A second star', 'A third star', 'A fourth star'][s.rank]} for Bellwick`, `The club is now a ${G.TITLES[s.rank].toLowerCase()}`, awards[0]?.[1], 1);
    if (big && big.tier < 4 && big !== master) say(first(big) ? 58 + big.tier * 6 : 40 + big.tier * 4, first(big) ? `${who(big)} brings home the ${big.what}` : `${who(big)} holds on to the ${big.what}`, first(big) ? 'It has never been to Bellwick before' : 'The cabinet stays full', big.i, big.tier);
    if (tied) say(38, `${GUESTS[tied.win].name} wins it the hard way`, tied.say, tied.win, 1); if (s.holes.length > was.holes) say(30 + s.holes.length - was.holes, s.holes.length >= 18 && was.holes < 18 ? 'Eighteen holes at last' : 'The diggers never stopped', `${s.holes.length - was.holes} new hole${s.holes.length - was.holes > 1 ? 's' : ''} in a year`, awards[0]?.[1]); if (spring && !april) say(28, `${spring.who === 'You' ? 'Our player' : spring.who} goes close in April`, `${nth(spring.place)} at Azalea Hollow, behind ${spring.champ}`, spring.art ?? Math.max(0, named(spring.who)));
    const before = s.papers?.at(-1)?.sales, more = before ? Math.round((sales / before - 1) * 100) : 0, fest = fairs.at(-1), faces = G.people(s) - was.people, fair = fest && G.FAIRS.find((f) => f.id === fest.id);
    if (fair) say(20, `${GUESTS[fest.win].name} is the toast of the ${fair.name}`, fest.say, fest.win, 1); if (more >= 12) say(18, 'The till never stopped ringing', `Sales are up ${more}% on last year`, awards[0]?.[1]); if (faces > 3) say(16, 'New faces at every table', `${faces} people joined the club this year`, awards[2]?.[1] ?? awards[0]?.[1]);
    const [calm, sub] = [['A quiet year at Bellwick', 'The kettle was never cold'], ['Nothing to report, and glad of it', 'The grass grew. The crew cut it'], ['Steady as she goes', 'Another good year of tea and short putts'], ['The cabinet waits', 'No cups came home, but nobody gave up']][y % 4]; say(1, calm, sub, awards[0]?.[1]); const top = head.sort((a, b) => b.n - a.n)[0];
    const items = [...head.slice(1, 4).filter((q) => q.n > 5).map((q) => `${q.title}. ${q.sub}${/[.!?]$/.test(q.sub) ? '' : '.'}`), `Sales came to ${gold(sales)} G${before ? `, ${more >= 0 ? 'up' : 'down'} ${Math.abs(more)}% on last year` : ''}.`, `The club ends the year ranked ${nth(s.place)} in the land.`]; if (G.people(s) > was.people) items.push(`${G.people(s) - was.people} new faces joined, which makes ${G.people(s)}.`);
    for (const i of known) { const g = s.guests[i]; (g.years = g.years || []).push([y + 1, Math.floor(g.carry), Math.floor(g.control), Math.floor(g.putting)]); if (g.years.length > 12) g.years.shift(); }
    s.papers = [...(s.papers || []), { y: y + 1, title: top.title, sub: top.sub, i: top.i ?? s.you, ...(top.tier === undefined ? {} : { tier: top.tier }), items, awards, hole: hole.id, best: `${G.called(s, hole)}, graded ${G.design(s, hole).grade}`, sales: Math.round(sales) }].slice(-15); s.gazette = 1; s.yearMark = tally(s);
  }

  // ---- The twelve-month profit, taken apart
  /** leaving: the month that drops out of the sum when this one ends. need: what this month must make to get there. */
  function profit(s, target) { const q = s.log.slice(-12), net = (z) => z.sales - z.costs, now = q.reduce((n, z) => n + net(z), 0), out = q.length > 11 ? q[0] : null, leaving = out ? net(out) : 0, b = s.books, sum = (...k) => k.reduce((n, z) => n + (b[z] || 0), 0); return { now, target, out: out?.m, leaving, need: Math.max(0, target - (now - leaving)), sofar: Math.round(sum('fees', 'shops', 'dues') + sum('wages', 'stock', 'repairs', 'events', 'promotion')), bills: Math.round(G.upkeep(s) + G.payroll(s)), relaid: q.reduce((n, z) => n + (z.turf || 0), 0) }; }

  /** What these changes would do to the grades of the other holes. t: the course as it would be. */
  function ripples(s, t, but) { return s.holes.filter((h) => h.id !== but).map((h) => { const z = t.holes.find((q) => q.id === h.id); return z && { h, was: G.design(s, h), now: G.design(t, z) }; }).filter((q) => q && (q.was.grade !== q.now.grade || Math.abs(q.was.score - q.now.score) > 3)).sort((a, b) => Math.abs(b.now.score - b.was.score) - Math.abs(a.now.score - a.was.score)); }
  /** A copy of the course to try things on, holes and all. */
  const trial = (s) => ({ ...s, grid: [...s.grid], stock: { ...s.stock }, books: { ...s.books }, year: { ...s.year }, holes: s.holes.map((h) => ({ ...h })), ...(s.high ? { high: [...s.high] } : {}), sandbox: true });

  function adoptLegacy(s) {
    s.papers = Array.isArray(s.papers) ? s.papers.filter((p) => p && GUESTS[p.i] && Array.isArray(p.items) && Array.isArray(p.awards) && p.awards.every((a) => GUESTS[a[1]])) : []; if (!s.yearMark || !Array.isArray(s.yearMark.sk) || !Array.isArray(s.yearMark.kn)) s.yearMark = tally(s); if (!HOSTING[s.hosting]) s.hosting = 0;
    s.bronze = Object.fromEntries(Object.entries(s.bronze && typeof s.bronze === 'object' ? s.bronze : {}).filter(([, i]) => GUESTS[i])); s.grid.forEach((k, n) => { if (k === 'monument' && s.bronze[`${n % G.N},${Math.floor(n / G.N)}`] === undefined) s.grid[n] = 'rough'; }); for (const h of s.holes) if (h.tales && !Array.isArray(h.tales)) delete h.tales; if (s.idea && !(GUESTS[s.idea.i] && G.PARTS[s.idea.part])) delete s.idea; if (s.dare && !RIVALS.some((q) => q.name === s.dare.name)) delete s.dare;
  }
  Object.assign(G, { plaque, champions, honed, remember, rivalsMonth, takeDare, settleDare, feeling, HOSTING, hosting, hostCost, host, hosted, statues, statueCost, statueOff, raise, medals, ideasMonth, yearEnd, profit, ripples, trial, adoptLegacy, nth });
})();
