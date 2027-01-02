// What needs doing, most pressing first. Home lists it; nothing here changes the club.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, CONTESTS } = G, gold = (n) => Math.round(n).toLocaleString('en-US');
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, sum = (q) => q.reduce((n, v) => n + v, 0);
  const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];

  /**
   * Each entry: id, level, head, why, and the button (act, label). Level 0 is going wrong now, 1 is only on offer this month, 2 can wait.
   * `go` marks a button that does the job there and then. Others open the place where it's done, as do jobs that would take most of the money.
   * With `brief`, only what is going wrong, which is quick enough to keep asking.
   */
  function todo(s, brief) {
    const list = [], add = (level, id, head, why, act, label, go) => list.push({ level, id, head, why, act, label, go: !!go }), free = s.sandbox, spare = (cost) => free || s.money * 0.7 >= cost, pay = (cost, act, label, place) => (free || s.money * 0.5 >= cost ? [act, label, true] : [`tab:${place}`, 'See']), loved = (n) => free || s.hearts >= n, month = MONTHS[s.month % 12];

    if (s.holes.length === 1) add(0, 'first', 'Build your second hole', 'More holes bring more golfers, and each one pays a fee', 'build:hole', 'Build', true);
    // Going wrong
    if (!free && s.money < 0) add(0, 'debt', 'The club owes money', 'Staff won’t restock until it’s paid back. See where it goes', 'tab:books', 'Books');
    else if (!free) { const low = (G.outlook(s) || []).find((q) => q.money < 0); if (low) add(0, 'broke', `Money runs out in ${MONTHS[low.m % 12]}`, 'At this rate the club spends more than it earns', 'tab:books', 'Books'); }
    const jobs = { green: 'greenkeeper', hand: 'stall hand' }, lack = Object.keys(jobs).filter((k) => !s.crew.some((c) => c.job === k));
    const shelf = G.shelves(s), bare = shelf.filter((q) => G.stockOf(s, q) < (lack.includes('hand') ? 3 : 1)), fill = sum(shelf.map((q) => (G.SHELF - G.stockOf(s, q)) * G.unit(s, q.k)));
    if (bare.length) add(0, 'stock', `${many(bare.length, 'shop')} with little or nothing to sell`, `Filling every shelf costs ${gold(fill)} G`, ...pay(fill, 'fillall', 'Restock', 'staff'));
    const wear = s.holes.length ? sum(s.holes.map((h) => h.wear || 0)) / s.holes.length : 0, fix = sum(s.holes.map((h) => G.mendCost(s, h)));
    if (wear > 20) add(0, 'wear', 'The grass is worn', `Golfers pay about ${Math.round(wear * 0.6)}% less. Mending every hole costs ${gold(fix)} G`, ...pay(fix, 'mendall', 'Mend', 'staff'));
    const old = s.holes.filter((h) => G.tired(s, h) > 0), worst = Math.max(0, ...old.map((h) => G.tired(s, h))), lay = sum(old.map((h) => G.relayCost(s, h)));
    if (worst >= 0.25 && !s.autoRelay) add(0, 'turf', `Old turf on ${many(old.length, 'hole')}`, `Fees fall and it wears faster. New turf costs ${gold(lay)} G`, ...pay(lay, 'relaydue', 'Relay', 'books'));
    const spent = s.crew.filter((c) => c.mood < 40); if (spent.length && !s.crew.some((c) => c.since === s.month)) add(0, 'crew', spent.length === 1 ? `${G.person(spent[0]).name} is worn out` : `${spent.length} of your staff are worn out`, 'They’ll leave if it goes on. More hands would help', 'page:jobs', 'Hire');
    for (const a of G.TOUR) if (s[a.site]?.live) add(0, 'round', `${a.DAYS[s[a.site].live.day]} is still to play`, `Your round at ${a.venue} is waiting. It ends with ${a.when}`, `tourback:${a.id}`, 'Go back', true);
    if (brief) return list;

    // Only this month
    if (s.dare) add(1, 'dare', `${s.dare.name} is at the gate`, 'A private match over three holes, for 8 hearts', 'tab:contests', 'See');
    for (const a of G.TOUR) if (!free && !s[a.site]?.live && !a.shut(s)) add(1, a.site, `${a.venue} has invited you`, `Eighteen holes, free to enter, in ${a.when} only`, `tab:${a.site}`, 'See');
    const cup = CONTESTS.find((c) => !s.won[c.id] && !G.barred(s, c)); if (cup && s.contestMonth !== s.month && spare(cup.entry)) add(1, 'cup', `The ${cup.name} is open`, `${cup.holes} holes. First prize ${gold(cup.prize)} G, entry ${gold(cup.entry)} G`, 'tab:contests', 'See');
    const fair = G.FAIRS.find((f, n) => !free && !G.fairOff(s, n) && spare(G.fairCost(s))); if (fair) add(1, 'fair', `Time for the ${fair.name}`, G.gift(s, fair.id) ? fair.text : `The first one: ${fair.does}`, 'tab:fairs', 'See');
    const met = s.guests.slice(0, G.CLUB).filter((g) => g.known).length, space = met < (free ? G.CLUB : G.FAME[s.rank]) || (G.room(s) > 0 && G.ready(s).length > 0);
    if (space && s.adMonth !== s.month && G.CAMPAIGNS.some((c) => s.rank >= (c.rank || 0) && spare(c.cost) && loved(c.hearts))) add(1, 'advert', 'You can bring in new golfers', `One campaign a month, and ${month}’s hasn’t been used`, 'tab:promote', 'Choose');

    // When there's time
    if (s.holes.length > 1) for (const k of lack) add(2, k, `Hire a ${jobs[k]}`, k === 'green' ? 'Someone to mow and mend, so the grass stays good' : 'Someone to keep the shelves full', 'page:jobs', 'Hire');
    const ripe = s.crew.find((c) => G.ripe(s, c)); if (ripe) add(2, 'ripe', `${G.person(ripe).name} has earned a promotion`, 'Faster work, for a quarter more pay', 'tab:staff', 'Staff');
    if (s.idea && s.holes.some((h) => h.id === s.idea.h)) add(2, 'idea', `${GUESTS[s.idea.i].name} has an idea`, `For ${G.called(s, s.holes.find((h) => h.id === s.idea.h))}`, 'tab:goals', 'Read it');
    const rough = G.unshaped(s), shape = sum(rough.map((q) => q.cost)); if (rough.length && spare(shape)) add(2, 'shapes', `${many(rough.length, 'hole')} could have a better shape`, `A proper green and fairway for ${gold(shape)} G. Undo puts it back`, ...pay(shape, 'greens', 'Shape', 'holes'));
    if (s.holes.length >= 4) { const q = G.bestOrder(s); if (q.gain >= 1) add(2, 'order', 'A better order for your holes', `Shorter walks. Design ${q.was} → ${q.score}, for free`, 'tidy', 'Use it', true); }
    const big = G.nextSize(s); if (big && !big.why && spare(big.cost)) add(2, 'hall', 'The clubhouse could be bigger', `${big.size[0]} × ${big.size[1]} for ${gold(big.cost)} G`, 'tab:club', 'See');
    const work = G.PROJECTS.find((p) => !free && !G.projectOff(s, p) && spare(p.cost)); if (work) add(2, 'project', `Ready to build: ${work.name.replace(/^The /, '')}`, `${work.does}. ${gold(work.cost)} G and ${G.hearts(work.hearts)}`, 'tab:projects', 'See');
    const shut = Object.keys(KINDS).filter((k) => KINDS[k].hall && !s.open.includes(k) && G.locked(s, k) === 'hearts' && s.hearts >= KINDS[k].hearts).sort((a, b) => KINDS[a].hearts - KINDS[b].hearts)[0];
    if (shut && !free) add(2, 'unlock', `Unlock the ${KINDS[shut].name.toLowerCase()}`, `${KINDS[shut].hint}. Takes ${KINDS[shut].hearts} of your ${s.hearts} hearts`, `offer:${shut}`, 'See');
    return list.sort((a, b) => a.level - b.level); // sort keeps the order within a level
  }

  /** Where to go for each kind of goal: the button's action and its label. */
  const WAYS = [[/^Holes$/, 'build:hole', 'Build'], [/^Shops$/, 'build:Shops', 'Build'], [/^Campaigns/, 'tab:promote', 'Promote'], [/^(Sales|Members|Months in a row)/, 'tab:members', 'People'], [/graded/, 'tab:holes', 'Holes'], [/^(Win|Golfers who have won)/, 'tab:contests', 'Contests'], [/^Project/, 'tab:projects', 'Projects'], [/^(Profit|End a year)/, 'tab:books', 'Books']];
  const wayTo = (goal) => { const q = WAYS.find(([t]) => t.test(goal.text)); return q ? [q[1], q[2]] : ['tab:goals', 'Details']; };
  /** How far along the next star or laurel is, and what is left, nearest first. */
  function nextStar(s) {
    const all = G.goals(s), part = (g) => Math.min(1, Math.max(g.have / g.need, g.or ? g.or.have / g.or.need : 0)), left = all.filter((g) => !G.met(g)).sort((a, b) => part(b) - part(a));
    return { of: all.length, met: all.length - left.length, left: left.map((g) => { const best = g.or && g.or.have / g.or.need > g.have / g.need ? g.or : g; return { ...g, text: best.text, have: best.have, need: best.need, way: wayTo(g) }; }) };
  }
  Object.assign(G, { todo, nextStar });
})();
