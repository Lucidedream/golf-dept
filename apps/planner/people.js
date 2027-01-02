// Who the fourteen golfers are: what they are good at, what they enjoy, and what they ask for as you get to know them.
(() => {
  const G = globalThis.G, { KINDS, GUESTS } = G;
  // form: what a talent does to one shot. at: { lie, gap to the flag in yards, yards of the hole, contest }.
  const plus = (g, key, n) => { g[key] += n; };
  const TALENTS = {
    steady: ['Steady hand', 'Straighter with every full shot', (g, at) => at.lie !== 'green' && plus(g, 'control', 8)],
    reader: ['Reads greens', 'Putts far better than practice explains', (g, at) => at.lie === 'green' && plus(g, 'putting', 22)],
    scrambler: ['Scrambler', 'Hardly minds sand, rough or heather', (g, at) => !['green', 'fairway', 'tee'].includes(at.lie) && (plus(g, 'control', 24), plus(g, 'carry', 20))],
    clutch: ['Big moments', 'Lifts every part of the game in contests', (g, at) => at.contest && (plus(g, 'carry', 12), plus(g, 'control', 12), plus(g, 'putting', 12))],
    wedge: ['Short game', 'Deadly from inside 120 yards', (g, at) => at.lie !== 'green' && at.gap < 120 && plus(g, 'control', 26)],
    workhorse: ['Workhorse', 'Tires half as fast, and is ready for a contest every month'],
    long: ['Long hitter', 'Finds extra yards on par 5s', (g, at) => at.yards > 420 && at.lie !== 'green' && plus(g, 'carry', 22)],
    sprinter: ['Big driver', 'Huge tee shots, and walks fast', (g, at) => at.lie === 'tee' && plus(g, 'carry', 20)],
    eagle: ['Hawk eye', 'Ignores the wind', (g) => { g.calm = true; }],
    spender: ['Big spender', 'Pays 30% more in every shop'],
    collector: ['Collector', 'Never walks past a stall without looking'],
    glider: ['Long flight', 'The wind carries every shot a little further', (g, at) => at.lie !== 'green' && plus(g, 'carry', 10)],
    patient: ['Patient', 'Never minds a queue'],
    charmer: ['Crowd pleaser', 'Everyone on the course cheers up when they arrive'],
  };
  const TASTES = {
    views: ['Scenery', 'Loves beautiful holes and barely notices the hard ones'], test: ['A challenge', 'Gets bored on easy holes'], shops: ['The clubhouse', 'Comes for lunch as much as the golf'],
    company: ['Company', 'Enjoys a busy course'], short: ['Par 3s', 'Likes short holes best'], long: ['Par 5s', 'Likes room to hit it'],
  };
  // caps: the best each golfer can ever be at carry, control and putting. fav: the one shop they always look for.
  const ABOUT = [
    ['steady', 'company', [78, 86, 84], 'bakery', 'Helped cut the first hole and still counts every stroke aloud.'],
    ['reader', 'views', [68, 92, 99], 'bakery', 'Once the club’s caddie. Knows how every putt breaks.'],
    ['scrambler', 'shops', [74, 84, 76], 'noodles', 'Finds every bunker, then finds the way out.'],
    ['clutch', 'views', [80, 88, 90], 'florist', 'Quiet all week. Unbeatable with a crowd watching.'],
    ['wedge', 'short', [74, 96, 88], 'cone', 'Believes every hole should be a par 3.'],
    ['workhorse', 'test', [86, 82, 78], 'noodles', 'First on the tee, last to leave, never complains.'],
    ['long', 'long', [97, 76, 72], 'cafe', 'Has never knowingly laid up.'],
    ['sprinter', 'long', [99, 72, 78], 'clubs', 'Fast feet, faster swing, short attention.'],
    ['eagle', 'test', [90, 94, 74], 'books', 'Studies each hole like a chart before playing it.'],
    ['spender', 'shops', [92, 66, 72], 'restaurant', 'All teeth and generosity.'],
    ['collector', 'shops', [76, 74, 92], 'outfit', 'Owns forty caps and can tell you about each.'],
    ['glider', 'views', [98, 84, 76], 'cone', 'Flew in from the coast and decided to stay.'],
    ['patient', 'company', [72, 80, 96], 'books', 'Would happily watch grass grow. Has done.'],
    ['charmer', 'company', [82, 70, 86], 'cafe', 'Plays badly, laughs loudly, makes everyone’s day.'],
  ];
  ABOUT.forEach(([talent, taste, caps, fav, about], i) => Object.assign(GUESTS[i], { talent, taste, caps: { carry: caps[0], control: caps[1], putting: caps[2] }, fav, about }));

  const hall = (s, k) => s.hall.items.some((i) => i.k === k), pieces = (s, ...ks) => s.hall.items.filter((i) => ks.includes(i.k)).length;
  const grid = (s, ...ks) => s.grid.reduce((n, k) => n + ks.includes(k), 0), holes = (s, test) => s.holes.filter((h) => test(G.rate(s, h), h)).length, par = (s, n) => holes(s, (r) => r.par === n);
  // Second and third wishes. The first is in rules.js. Each opens as the golfer grows fonder of the club.
  const LATER = [
    [['My back isn’t what it was. Three places to sit in the clubhouse?', (s) => pieces(s, 'sofa', 'table2', 'table4') >= 3], ['I’d love to see nine holes here in my lifetime.', (s) => s.holes.length >= 9]],
    [['A putting mat, so I can teach the young ones.', (s) => hall(s, 'mat')], ['They’re making a statue of me? Put it somewhere by water.', (s) => hall(s, 'statue') && hall(s, 'fountain')]],
    [['Something hot in a bowl after all that sand.', (s) => hall(s, 'noodles')], ['Forty bunkers. I want to be tested.', (s) => grid(s, 'bunker') >= 40]],
    [['I’d like to play in a contest. Pick me?', (s, g) => (g.played || 0) >= 1], ['I want to win one. Just one.', (s, g) => (g.cups || 0) >= 1]],
    [['Three par 3s, all different, please.', (s) => holes(s, (r) => r.par === 3 && r.same < 1) >= 3], ['Build me one island green. I’ll name my boat after it.', (s) => holes(s, (r) => r.par === 3 && r.combos.some((c) => c.id === 'island')) >= 1]],
    [['The turf deserves care. Keep every hole in good shape with four open.', (s) => s.holes.length >= 4 && s.holes.every((h) => (h.wear || 0) < 20)], ['Give me a hole with 80 challenge and I’ll stop asking.', (s) => holes(s, (r) => r.challenge >= 80) >= 1]],
    [['A driving net for rainy days.', (s) => hall(s, 'net')], ['Three par 5s. Let me swing.', (s) => par(s, 5) >= 3]],
    [['Get my carry up to 92. I can feel it.', (s, g) => g.carry >= 92], ['Win me the Pines Trophy and I’ll sit still for a week.', (s, g) => !!g.won?.D]],
    [['A quiet bookstall would suit me.', (s) => hall(s, 'books')], ['Show me a varied course: two par 3s, three par 4s and two par 5s.', (s) => par(s, 3) >= 2 && par(s, 4) >= 3 && par(s, 5) >= 2]],
    [['A table for four. I’m buying.', (s) => hall(s, 'table4')], ['A hall with ten stalls. Take my money.', (s) => s.hall.items.filter((i) => KINDS[i.k].shop).length >= 10]],
    [['An outfitter! With caps!', (s) => hall(s, 'outfit')], ['A cabinet for the club’s cups. I’ll dust it.', (s) => hall(s, 'trophy')]],
    [['Twelve tiles of water to fly over.', (s) => grid(s, 'pond') >= 12], ['A hole so lovely I’d land there: 95 scenery.', (s) => holes(s, (r) => r.scenery >= 95) >= 1]],
    [['Somewhere to hear the piano.', (s) => hall(s, 'piano')], ['Fish are good listeners. An aquarium?', (s) => hall(s, 'aquarium')]],
    [['Ten of us here as regulars would be a party.', (s) => s.guests.filter((g) => g.known).length >= 10], ['Make everyone a member. Eight will do.', (s) => s.guests.filter((g) => g.joy >= 70).length >= 8]],
  ];
  const WISHES = G.REQUESTS.map((first, i) => [first, ...LATER[i].map(([text, done], n) => ({ text, done, hearts: n ? 10 : 6, money: n ? 2500 : 800, life: n === 1 }))]);
  const OPENS = [30, 50, 75];
  const wish = (s, i) => WISHES[i][s.guests[i].chapter] || null;

  /** The way a golfer's shots turn when they just swing: -1 draw, 0 straight, 1 fade. */
  const natural = (i) => [0, 1, -1, 1, 0, -1, 1][i % 7];
  /** A golfer as the ball physics sees them: skills with talent, and tiredness, worked in shot by shot. */
  function player(s, i, contest = false, weather) {
    const g = s.guests[i], form = TALENTS[GUESTS[i].talent][2], keen = contest && G.likes(s, i, weather), tired = (contest && s.month < (g.rest || 0) ? 14 : 0) - (keen ? 5 : 0);
    const make = (at) => { const q = { carry: g.carry - tired, control: g.control - tired, putting: g.putting - tired }; form?.(q, { ...at, contest }); return q; };
    const mean = (at) => { const q = make(at); return (q.carry + q.control + q.putting) / 3; };
    return { shape: natural(i), carry: g.carry, control: g.control, putting: g.putting, make, rating: Math.round((mean({ lie: 'tee', gap: 350, yards: 350 }) + mean({ lie: 'rough', gap: 100, yards: 350 }) + mean({ lie: 'green', gap: 5, yards: 350 })) / 3), tired: contest && s.month < (g.rest || 0), keen };
  }
  /** How much one golfer enjoyed one hole, 0 to 100. */
  function enjoy(s, h, i, score, { waited = 0, company = 0 } = {}) {
    const r = G.rate(s, h), g = s.guests[i], who = GUESTS[i], able = (g.carry + g.control + g.putting) / 3, t = who.taste;
    const [views, test, fear] = { views: [0.5, 0.02, 0.35], test: [0.15, 0.5, 0.15], shops: [0.25, 0.08, 0.7] }[t] || [0.3, 0.14, 0.5];
    const hoped = Math.max(-0.5, (74 - able) * 0.03), result = Math.max(-14, Math.min(14, 3 + (hoped - (score - r.par)) * 7)); // a beginner is glad of a bogey
    const extra = t === 'company' ? Math.min(14, company * 2) - 4 : t === 'short' ? (r.par === 3 ? 12 : r.par === 5 ? -8 : 0) : t === 'long' ? (r.par === 5 ? 14 : r.par === 3 ? -8 : 0) : 0;
    const dull = t === 'test' ? Math.max(0, 35 - r.challenge) * 0.5 : 0;
    return Math.max(0, Math.min(100, Math.round(45 + r.scenery * views + Math.min(r.challenge, able) * test + result + extra - dull - Math.max(0, r.challenge - able) * fear - (who.talent === 'patient' ? 0 : Math.min(15, waited)) - (h.wear || 0) * 0.28 - r.same * 7 + G.design(s, h).joy + G.suits(s, h, i) + (s.rank ? 0 : 4) - s.rank * 2.5)));
  }
  /** Hearts for the next four points, and what is stopping it. */
  function coached(s, stat) { const c = s.crew.find((q) => q.job === 'coach'); if (!c) return 1; const best = G.person(c).best; return !best ? 0.65 : best === stat ? 0.5 : 0.8; }
  const ROOM = { carry: 'net', control: 'sim', putting: 'mat' };
  function lesson(s, i, stat) {
    const n = s.guests[i][stat], cap = GUESTS[i].caps[stat], base = n < 60 ? 3 : n < 70 ? 6 : n < 80 ? 10 : n < 90 ? 18 : 30;
    const hearts = Math.ceil(base * coached(s, stat) * (G.gift(s, 'elder') ? 0.8 : 1));
    return { hearts, cap, why: n >= cap ? 'At their best' : s.sandbox ? '' : n >= 75 && !s.hall.items.some((q) => q.k === ROOM[stat]) ? `Needs a ${KINDS[ROOM[stat]].name.toLowerCase()}` : s.hearts < hearts ? `Needs ${G.hearts(hearts)}` : '' };
  }
  function train(s, i, stat) {
    const q = lesson(s, i, stat); if (q.why) return { ok: false, why: q.why };
    if (!s.sandbox) s.hearts -= q.hearts; s.guests[i][stat] = Math.min(q.cap, s.guests[i][stat] + 4); return { ok: true };
  }
  // What a member for life does for the club, month after month.
  const ROLES = [
    ['host', 'Club captain', 'Greets everyone. Joy drifts up each month'], ['putting', 'Putting tutor', 'Teaches the weakest putter a little each month'], ['control', 'Sand tutor', 'Teaches the wildest golfer a little each month'], ['sponsor', 'Face of the club', 'Brings in a sponsor’s cheque each month'],
    ['control', 'Short-game tutor', 'Teaches the wildest golfer a little each month'], ['turf', 'Volunteer greenkeeper', 'Spends a morning each month on your most worn hole'], ['carry', 'Driving tutor', 'Teaches the shortest hitter a little each month'], ['carry', 'Speed tutor', 'Teaches the shortest hitter a little each month'],
    ['scout', 'Course surveyor', 'Shows the greenkeepers where to start. They mow a fifth faster'], ['sponsor', 'Generous patron', 'Gives the club money each month'], ['sponsor', 'Cap merchant', 'Shares the profits of a cap stall each month'], ['hearts', 'Travel writer', 'Wins the club a heart or two each month'], ['host', 'Peacemaker', 'Settles squabbles. Joy drifts up each month'], ['hearts', 'Party planner', 'Wins the club a heart or two each month'],
  ];
  function roles(s) {
    const news = []; s.guests.forEach((g, i) => { if (!g.life || g.out) return; const [kind] = ROLES[i];
      if (kind === 'host') s.guests.forEach((q) => { if (q.known) q.joy = Math.min(100, q.joy + 1); }); else if (kind === 'turf') { const h = s.holes.reduce((p, q) => (q.wear > p.wear ? q : p)); h.wear = Math.max(0, h.wear - 15); } else if (kind === 'scout') return; else if (kind === 'hearts') s.hearts += 1; else if (kind === 'sponsor') G.book(s, 'prizes', Math.round(120 * G.prestige(s)));
      else { const j = s.guests.map((q, n) => n).filter((n) => n !== i && !G.isTown(n) && s.guests[n].known && s.guests[n][kind] < Math.min(75, GUESTS[n].caps[kind])).sort((a, b) => s.guests[a][kind] - s.guests[b][kind])[0]; if (j !== undefined) { const q = s.guests[j], was = q[kind]; q[kind] = Math.min(GUESTS[j].caps[kind], Math.round((was + 1) * 10) / 10); if (Math.floor(q[kind] / 5) > Math.floor(was / 5)) { G.note(s, j, `Took ${kind} lessons from ${GUESTS[i].name}`); news.push({ title: `${GUESTS[i].name} is teaching ${GUESTS[j].name}`, text: `${GUESTS[j].name}’s ${kind} is up to ${Math.floor(q[kind])}.` }); } } }
    }); return news;
  }
  const note = (s, i, text) => { const g = s.guests[i]; g.story.push([s.month, text]); if (g.story.length > 14) g.story.splice(1, 1); };
  /** The first win of each cup is in the paper, and people who read it come to see the place. */
  function cupCrowd(s, c, who, extra) { G.moment(s, `${who} wins the ${c.name}${extra ? ' in a playoff' : ''}, our first`); if (extra) s.firsts[`playoff${c.id}`] = 1; const met = G.gather(s, 2, `Read about the ${c.name}`); return met.length ? [`${met.join(' and ')} read about it, and will come and see the course`] : []; }
  /** After a contest: the golfer needs a rest, and remembers how it went. */
  function playedFor(s, i, c, r, byYou = false) {
    const says = [...(r.place === 1 && s.won[c.id] === 1 ? cupCrowd(s, c, byYou ? 'Our own player' : GUESTS[i].name, r.extra) : []), ...G.aftermath(s, i, c, r)], g = s.guests[i], who = GUESTS[i]; g.played = (g.played || 0) + 1; if (!byYou) g.rest = s.month + (who.talent === 'workhorse' ? 1 : 3);
    if (r.place === 1 && s.honours.at(-1)?.ours) s.honours.at(-1).art = i;
    if (r.place === 1) { g.cups = (g.cups || 0) + 1; g.won = { ...g.won, [c.id]: 1 }; note(s, i, `Won the ${c.name}`); } else note(s, i, `Finished ${r.place}${['', 'st', 'nd', 'rd'][r.place] || 'th'} in the ${c.name}`);
    g.joy = Math.min(100, g.joy + (r.place === 1 ? 12 : 3)); return says;
  }
  const scouted = (s) => (ROLES.some(([k], i) => k === 'scout' && s.guests[i].life && !s.guests[i].out) ? 1.2 : 1);
  Object.assign(G, { natural, scouted, TALENTS, TASTES, WISHES, OPENS, wish, ROLES, roles, player, enjoy, lesson, train, note, playedFor });
})();
