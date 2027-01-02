// What the club remembers: plaques on holes, champions, rivals who hold a grudge, statues, and a front page for every year.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, RIVALS, at, mid } = G, no = (why) => ({ ok: false, why }), gold = (n) => Math.round(n).toLocaleString('en-US'), yearOf = (m) => Math.floor(m / 12);
  const list = (q) => (q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} and ${q.at(-1)}`), nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
  const named = (name) => GUESTS.findIndex((g) => g.name === name);
  /** A number from 0 to 1 that is the same every time for a club and a month, so nothing here disturbs the dice. */
  const chance = (s, n) => { let t = Math.imul(((s.climate || 1) ^ Math.imul(s.month * 31 + n + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  // ---- Plaques: what happened on a hole. The first is always kept, with the latest few.
  /** What can be told of a hole while a playoff is being shown on it: everything but how that one ends. */
  const told = (s, h) => (h.tales || []).filter(([m, t]) => !(s.duel && h.id === s.duel.hole && m === s.duel.m && t.endsWith('playoff here')));
  const PLAQUES = 6;
  function plaque(s, h, text) { if (!h) return; h.tales = h.tales || []; if (h.tales.some(([, t]) => t === text)) return; h.tales.push([s.month, text]); s.rev++; if (h.tales.length > PLAQUES) h.tales.splice(1, 1); }

  // ---- Reputations. A hole where enough has happened gets a name for it, and people come to stand there
  const RENOWN = {
    playoff: { name: 'the Decider', why: 'Ties are settled here', group: 'junior', draw: 'Juniors dream of a putt on it', test: (t) => t.includes('playoff'), line: 'This is where it was settled!' },
    match: { name: 'the Duelling Ground', why: 'Old scores are settled here', group: 'elder', draw: 'Old hands love a grudge', test: (t) => t.includes('private match'), line: 'I heard about the match here' },
    cup: { name: 'the Champions’ Hole', why: 'Cups are won here', group: 'artist', draw: 'Artists come to paint it', test: (t) => t.includes('won the'), line: 'So this is where champions stand' },
  };
  /** What a hole is known for, or nothing: { id, name, why, group, draw, line, level, adds }. Three stories make a name; five make it famous. */
  function renown(s, h) {
    const tales = told(s, h).map(([, t]) => t), n = {}; let all = 0; for (const t of tales) { const k = Object.keys(RENOWN).find((z) => RENOWN[z].test(t)); if (k) { n[k] = (n[k] || 0) + 1; all++; } } if (all < 3) return null;
    const id = Object.keys(n).sort((a, b) => n[b] - n[a])[0], level = all > 4 ? 2 : 1; return { id, ...RENOWN[id], level, adds: level > 1 ? 16 : 10 };
  }
  /** How much more a group likes the course for the stories on its holes. The same story told twice draws nobody new. */
  const lore = (s, group) => Math.max(0, ...s.holes.map((h) => renown(s, h)).filter((q) => q?.group === group).map((q) => q.adds));
  function renownMonth(s) {
    for (const h of s.holes) { const q = renown(s, h), k = q && q.id + q.level; if (!k || h.famed === k) continue; const grown = h.famed && h.famed.slice(0, -1) === q.id; h.famed = k; G.moment(s, `${G.called(s, h)} becomes ${q.name}`, `famed${h.id}${q.id}`); return [{ big: true, title: grown ? `${q.name[0].toUpperCase()}${q.name.slice(1)} is famous now` : `They call it ${q.name}`, text: `${q.why}, at ${G.called(s, h)}. ${q.draw}: ${G.GROUPS.find((g) => g.id === q.group).name} like the course ${q.adds} more.` }]; } return [];
  }

  // ---- The hole that decided it
  /** Index of the hole where the winner went ahead of the runner-up for good, or pulled furthest away. start: strokes in hand before the first. */
  function decider(ours, theirs, extra, start = 0) {
    if (extra || !theirs) return ours.length - 1; let lead = start, at = -1, best = 0, big = -9; ours.forEach((n, i) => { const was = lead; lead += theirs[i] - n; if (was <= 0 && lead > 0) at = i; if (theirs[i] - n > big) { big = theirs[i] - n; best = i; } }); return at >= 0 ? at : best;
  }
  /** The scorecard behind a photograph from champions(s), if it was kept. */
  function cardOf(s, q) {
    if (q.tier === 4) { const A = G.TOUR.find((a) => a.name === q.what), r = s[A.site].rounds.find((z) => z.y * 12 + A.month === q.m && z.card && z.total === q.total), H = A.HOLES; return r ? { who: r.who, names: H.map((h) => h.name), nos: H.map((_, i) => i + 1), pars: H.map((h) => h.par), scores: r.card, foe: r.foe, extra: r.extra, days: r.days, at: decider(r.card, r.foe?.scores, r.extra, r.foe?.ahead || 0), ids: [] } : null; }
    const c = G.CONTESTS.find((z) => z.name === q.what), r = c && s.cards.find((z) => z.m === q.m && z.c === c.id); return r ? { who: r.who, names: r.holes.map((n, i) => r.names?.[i] || `Hole ${n}`), nos: r.holes, pars: r.pars, scores: r.scores, foe: r.foe, extra: r.extra, at: decider(r.scores, r.foe?.scores, r.extra), ids: r.ids || [] } : null;
  }

  // ---- What the rivals say. Each has a voice, and remembers how often we have met
  const VOICE = {
    Marlow: { sore: 'I walked every fairway again that night, in my head. I know where I went wrong.', even: 'Straight down the middle, both of us. Shall we?', old: 'We’ve done this so often I know where you’ll miss.', lost: ['I didn’t miss a fairway. I’d like that written down.', 'You left the fairway twice and still beat me. Explain it.', 'I’ll be back when the grass is shorter.'], won: ['Fairway, green, two putts. Nothing to it.', 'Patience. That’s all it ever is.'], letter: 'I have kept every card I lost at Bellwick. They’re the only ones worth reading.' },
    Fenwick: { sore: 'I’ve been hearing that last putt of mine lip out. Every night.', even: 'I’ve brought my own ball marker. It’s lucky.', old: 'Your greens know my name by now.', lost: ['It was in. The hole moved.', 'I shut my eyes, as always. Next time I’ll look.', 'Your greens are lying to me.'], won: ['I heard it drop. I never look.', 'Lovely greens. They listen.'], letter: 'I opened my eyes for a putt last week, because I wanted to see it the way you do. I missed. Thank you anyway.' },
    Odell: { sore: 'I’ve bought a bigger driver.', even: 'Stand back a bit. Further. That’ll do.', old: 'One of these days I’ll drive it straight over your clubhouse.', lost: ['I was past you all day long. ALL day.', 'Who puts a green that close?', 'I broke a tee peg. That’s what it was.'], won: ['Did anyone see where that landed?', 'Short holes, these. Nice, though.'], letter: 'They measured my longest drive at Bellwick. It went into your pond. You may name the pond after me.' },
    Pryce: { sore: 'One hundred and four paces from your clubhouse to the gate. I counted them on the way out, last time.', even: 'I’ve paced it. I like my chances: fifty-two in a hundred.', old: 'By my count you owe me four strokes, over the years.', lost: ['By my figures, that can’t have happened.', 'One stroke. Six hundred and eleven paces, and one stroke.', 'I shall check the card again.'], won: ['Exactly as calculated.', 'I had it at one shot by the turn.'], letter: 'I have worked it out. Of all the clubs I visit, I smile most at yours. By eleven per cent.' },
    Tamsin: { sore: 'I smiled all the way home. It took some doing.', even: 'Lovely day for it. Shame one of us has to lose.', old: 'You again! I’d have been sad if it was anyone else.', lost: ['Well, I enjoyed that. Nearly all of it.', 'You should smile more when you win. Like this.', 'I’ll be lovely about it. In a week or so.'], won: ['You were wonderful. I was a bit more wonderful.', 'Smile! It was close.'], letter: 'I always come to Bellwick hoping to win, and leave not minding. Don’t tell the others.' },
  };
  const losses = (s, name) => s.rivals[name]?.fell || 0, pickOne = (s, q, n) => q[Math.floor(chance(s, n) * q.length)];
  /** What a rival says: 'dare' at the gate, 'lost' or 'won' after playing us. */
  function speak(s, name, when) {
    const v = VOICE[name], r = s.rivals[name] || {}, met = (r.met || 0) + (r.played || 0); if (!v) return ''; if (when === 'dare') return r.sore ? v.sore : met > 7 ? v.old : v.even;
    if (when === 'lost' && losses(s, name) > 2 && losses(s, name) % 3 === 0) return `${pickOne(s, v.lost, met)} That’s ${losses(s, name)} times now.`; return pickOne(s, v[when], met + 20);
  }
  /** A rival we have beaten five times stops being only a rival. */
  function letters(s) { const q = RIVALS.find((z) => losses(s, z.name) >= 5 && !s.rivals[z.name].friend); if (!q) return []; s.rivals[q.name].friend = s.month + 1; s.hearts += 8; G.moment(s, `A letter from ${q.name}, beaten five times`, `letter${q.name}`); return [{ big: true, title: `A letter from ${q.name}`, text: `“${VOICE[q.name].letter}” It hangs in the bar · +8 hearts` }]; }

  // ---- Champions, newest first, from our own cups and visiting championships
  function champions(s) {
    const own = s.honours.filter((h) => h.ours).map((h) => ({ m: h.month, i: h.art ?? (named(h.who) < 0 ? s.you : named(h.who)), what: h.contest, total: h.total, tier: Math.min(3, Math.floor(G.CONTESTS.findIndex((c) => c.name === h.contest) / 2)) }));
    const tour = G.TOUR.flatMap((a) => (s[a.site]?.rounds || []).filter((r) => r.place === 1).map((r) => ({ m: r.y * 12 + a.month, i: r.art ?? (named(r.who) < 0 ? s.you : named(r.who)), what: a.name, total: r.total, tier: 4, cup: a.cup })));
    return [...own, ...tour].filter((q) => GUESTS[q.i] && q.tier >= 0).sort((a, b) => b.m - a.m);
  }

  // ---- Rivals. One who loses to us goes away and practises; one who wins is satisfied.
  const MOST = 6, DRILL = { carry: ['hitting it further', 'on the range'], control: ['finding fairways', 'in the wind'], putting: ['holing out', 'on the putting green'] };
  const up = (s, name, k) => s.rivals[name]?.up?.[k] || 0;
  /** Adds what a rival has learned to the golfer they bring to a contest. */
  function honed(s, name, g) { for (const k in DRILL) g[k] += up(s, name, k); return g; }
  /** After a contest. who: our golfer's name, or 'You'. */
  function remember(s, entry, r, who) {
    const c = entry.contest.name, us = who === 'You' ? 'our own player' : who; if (r.place > 1) { const q = s.rivals[r.table[0].name]; if (q) { delete q.sore; q.last = { c, m: s.month }; } return; }
    const top = r.table.find((q) => !q.ours); if (!top) return; const q = (s.rivals[top.name] = s.rivals[top.name] || { played: 0, wins: 0, beat: 0 }); q.fell = (q.fell || 0) + 1; q.sore = { who: us, c, m: s.month };
  }
  /** The month's news of them. */
  function rivalsMonth(s) {
    const news = [...letters(s), ...renownMonth(s)]; delete s.dare;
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
    return [r.friend ? `Writes to us at New Year` : '', r.sore ? `Hasn’t forgotten losing to ${r.sore.who} at the ${r.sore.c}` : r.last ? `Still smiling about the ${r.last.c}` : '', learnt.length ? `better at ${DRILL[learnt[0]][0]} than when we met` : '', foe >= 0 ? `${GUESTS[foe].name} has sworn to win` : ''].filter(Boolean).join(' · ').replace(/^b/, 'B') || 'No hard feelings so far';
  }

  // ---- Hosting: a bigger occasion costs more and is remembered longer, whoever wins
  const HOSTING = [{ name: 'Simple', share: 0, hearts: 0, joy: 0, word: 0, does: 'A table, a flag and a kettle' }, { name: 'Proper', share: 0.12, hearts: 0.3, joy: 2, word: 0.3, does: 'Marquees and a band' }, { name: 'Grand', share: 0.3, hearts: 0.7, joy: 4, word: 0.8, does: 'The whole town on the lawn' }];
  /** How much of a treat another big occasion is, 1 to 0. Each one in the past year takes away from the next. */
  const treat = (s) => [1, 0.5, 0.25, 0.1][(s.feasts || []).filter((m) => s.month - m < 12).length] ?? 0;
  const hosting = (s) => HOSTING[s.hosting] || HOSTING[0], hostCost = (s, c, q = hosting(s)) => Math.round((c.prize * q.share) / 50) * 50;
  /** Takes the money when a contest is entered. */
  function host(s, c) { const q = hosting(s); if (!q.share) return 0; G.spend(s, 'promotion', hostCost(s, c)); return s.hosting; }
  function hosted(s, entry) { const q = HOSTING[entry.host]; if (!q?.share) return 0; const k = treat(s), n = Math.round(entry.contest.hearts * q.hearts * k); s.feasts = [...(s.feasts || []).filter((m) => s.month - m < 12), s.month]; s.hearts += n; s.word = (s.word || 0) + G.talkNeed(s) * q.word * k; for (const g of s.guests) if (g.known && !g.out) g.joy = Math.min(100, g.joy + q.joy * k); return n; }

  // ---- Statues of champions, out on the course
  const statues = (s) => Object.entries(s.bronze || {}).map(([k, i]) => [...k.split(',').map(Number), i]).filter(([x, y]) => G.inside(x, y) && s.grid[at(x, y)] === 'monument');
  const statueCost = (s) => 4000 + 3000 * statues(s).length, medals = (s, i) => (s.guests[i].cups || 0) + G.TOUR.flatMap((a) => s[a.site]?.rounds || []).filter((r) => r.place === 1 && (r.art ?? named(r.who)) === i).length;
  function statueOff(s, i) { if (statues(s).some((q) => q[2] === i)) return 'Already has a statue'; if (!medals(s, i)) return 'For golfers who have won a cup'; return !s.sandbox && s.money < statueCost(s) ? `Needs ${gold(statueCost(s))} G` : ''; }
  function raise(s, i, x, y) {
    const why = statueOff(s, i); if (why) return no(why); const k = G.kind(s, x, y); if (!G.inside(x, y) || !G.owned(s, x, y) || G.pinned(s, x, y) || G.building(k) || ['pond', 'bridge', 'green'].includes(k)) return no('Choose clear, dry land you own');
    const cost = statueCost(s), g = s.guests[i], name = GUESTS[i].name; G.spend(s, 'building', cost); (s.bronze = s.bronze || {})[`${x},${y}`] = i; s.grid[at(x, y)] = 'monument'; s.rev++; if (!g.cast) { g.cast = 1; g.joy = Math.min(100, g.joy + 20); s.hearts += 10; G.note(s, i, 'Saw their own statue on the course'); G.moment(s, `A statue of ${name} goes up`); } return { ok: true, cost };
  }

  // ---- Ideas from members for life: one at a time, for a hole that could be better
  const LATE = 8;
  /** The walk an idea is about: from the last flag to our door, or from one hole to the next tee. In tiles; nothing if that walk is no longer there. */
  function stroll(s, h, home) { const last = home ? s.holes.at(-1) : h, next = home ? null : s.holes[s.holes.indexOf(h) + 1], [x, y] = mid(last.cup), to = home ? [3.5, 0] : next && mid(next.tee); return to ? Math.hypot(x - to[0], y - to[1]) : null; }
  const hopes = (s, h) => { const home = s.holes.at(-1) === h, walk = stroll(s, h, home); return { home, walk, goal: walk - Math.max(2, (walk - (home ? 9 : 4)) * 0.4) }; };
  /** How far along an idea is: { now, was, goal, done }. A shorter walk has to be a shorter walk, however the holes are numbered. */
  function idea(s) {
    const q = s.idea, h = q && s.holes.find((z) => z.id === q.h); if (!h) return null; if (q.part !== 'routing') { const now = G.design(s, h).parts[q.part].score, goal = Math.min(100, q.was + q.by); return { now, was: q.was, goal, done: now >= q.was + q.by }; }
    if (!q.stroll) q.stroll = hopes(s, h); const { home, walk, goal } = q.stroll, now = stroll(s, h, home); return { walk: true, home, was: walk, goal, now, done: now !== null && now <= goal };
  }
  function ideasMonth(s) {
    const q = s.idea; if (q) {
      const h = s.holes.find((z) => z.id === q.h); if (!h || !s.guests[q.i]) delete s.idea; else if (idea(s).done) { const who = GUESTS[q.i].name; delete s.idea; s.hearts += 6; s.guests[q.i].joy = Math.min(100, s.guests[q.i].joy + 8); G.note(s, q.i, `Saw an idea of theirs built at ${G.called(s, h)}`); plaque(s, h, `Made better on ${who}’s advice`); return [{ title: `${who}’s idea worked`, text: `${G.called(s, h)} is the better for it · +6 hearts` }]; } else if (s.month - q.m >= LATE) delete s.idea;
      return [];
    }
    const life = s.guests.map((g, i) => i).filter((i) => s.guests[i].life && !s.guests[i].out); if (!life.length || chance(s, 9) > 0.5) return [];
    const best = s.holes.flatMap((h) => G.design(s, h).tips.slice(0, 1).map((t) => ({ h, t }))).filter(({ t }) => t.gain >= 3).sort((a, b) => b.t.gain - a.t.gain)[0]; if (!best) return [];
    const i = life[Math.floor(chance(s, 11) * life.length)], { h, t } = best, was = G.design(s, h).parts[t.part].score; s.idea = { i, h: h.id, part: t.part, text: t.text, was, by: Math.max(4, Math.round((100 - was) * 0.4)), m: s.month, ...(t.part === 'routing' ? { stroll: hopes(s, h) } : {}) }; return [{ title: `${GUESTS[i].name} has an idea`, text: `For ${G.called(s, h)}. See Goals.` }];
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
    const head = [], say = (n, title, sub, i, tier) => head.push({ n, title, sub, i, tier }), who = (c) => GUESTS[c.i].name, big = all.sort((a, b) => b.tier - a.tier)[0], first = (c) => !champions(s).some((z) => z.what === c.what && z.m < from), master = all.find((c) => c.what === 'Bellwick Masters'), april = all.find((c) => c.what === G.AZALEA.name), tied = fairs.filter((f) => f.duel).at(-1), stars = s.rank - was.rank;
    if (G.slam(s) >= G.CONTESTS.length && cups.length >= G.CONTESTS.length) say(99, 'The grand slam!', 'All seven cups in a single year', big.i, 3); if (s.rank >= 5 && stars > 0) say(95, 'Five stars for Bellwick', 'From one plain hole to the finest resort in the land', awards[0]?.[1], 2); if (master) say(first(master) ? 93 : 70, `${who(master)} keeps the Masters at home`, `${master.total} strokes over all eighteen`, master.i, 3);
    for (const a of G.TOUR) {
      const win = all.find((c) => c.what === a.name);
      if (win && win !== april) say(first(win) ? 88 : 66, `${who(win)} wins the ${a.name}`, `${win.total} strokes at ${a.venue}`, win.i, win.cup);
    }
    if (april) say(first(april) ? 88 : 66, first(april) ? `${who(april)} conquers Azalea Hollow` : `${who(april)} does it again in April`, `${april.days ? "Four rounds" : "A round"}, ${april.total} strokes among the pines`, april.i, 4); if (s.place === 1) say(85, 'First in the land', 'Royal Fernhill must settle for second', awards[0]?.[1], 2); if (stars > 0 && s.rank < 5) say(60 + s.rank * 4, `${['', 'A first star', 'A second star', 'A third star', 'A fourth star'][s.rank]} for Bellwick`, `The club is now a ${G.TITLES[s.rank].toLowerCase()}`, awards[0]?.[1], 1);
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
    if (!Array.isArray(s.feasts)) delete s.feasts;
    s.papers = Array.isArray(s.papers) ? s.papers.filter((p) => p && GUESTS[p.i] && Array.isArray(p.items) && Array.isArray(p.awards) && p.awards.every((a) => GUESTS[a[1]])) : []; if (!s.yearMark || !Array.isArray(s.yearMark.sk) || !Array.isArray(s.yearMark.kn)) s.yearMark = tally(s); if (!HOSTING[s.hosting]) s.hosting = 0;
    s.bronze = Object.fromEntries(Object.entries(s.bronze && typeof s.bronze === 'object' ? s.bronze : {}).filter(([, i]) => GUESTS[i])); s.grid.forEach((k, n) => { if (k === 'monument' && s.bronze[`${n % G.N},${Math.floor(n / G.N)}`] === undefined) s.grid[n] = 'rough'; }); for (const h of s.holes) if (h.tales && !Array.isArray(h.tales)) delete h.tales; if (s.idea && !(GUESTS[s.idea.i] && G.PARTS[s.idea.part])) delete s.idea; if (s.dare && !RIVALS.some((q) => q.name === s.dare.name)) delete s.dare;
  }
  Object.assign(G, { told, renown, lore, decider, cardOf, speak, idea, plaque, champions, honed, remember, rivalsMonth, takeDare, settleDare, feeling, HOSTING, treat, hosting, hostCost, host, hosted, statues, statueCost, statueOff, raise, medals, ideasMonth, yearEnd, profit, ripples, trial, adoptLegacy, nth });
})();
