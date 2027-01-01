// The customer base. Thirty townsfolk in six groups join the fourteen club golfers. Each group likes one style of hole, and comes for it.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, mid, random } = G, CLUB = GUESTS.length; // everyone before this place is a club golfer

  // ---- What a hole looks like. Weights say how strongly each feature sets the style.
  const STYLES = {
    water: { name: 'Waterside', of: { pond: 1.3, reeds: 1.3, bridge: 4 }, add: 'ponds and reeds' }, woods: { name: 'Woodland', of: { pine: 1.9, birch: 1.9 }, add: 'pines and birches' },
    garden: { name: 'Garden', of: { flowers: 1.1, hedge: 1.3, lantern: 3 }, add: 'flowers and hedges' }, links: { name: 'Links', of: { heather: 1.3, rock: 1.6, bunker: 0.9 }, add: 'heather, rocks and sand' },
    colour: { name: 'Autumn colour', of: { maple: 2.6, ginkgo: 2.9 }, add: 'maples and ginkgos' },
  };
  /** The style of one hole, and how clear it is. A bit of everything has none. */
  const styleOf = (s, h) => G.memo(s, `style${h.id}`, () => {
    const near = G.rate(s, h).near, list = Object.entries(STYLES).map(([id, q]) => [id, Object.entries(q.of).reduce((n, [k, v]) => n + (near[k] || 0) * v, 0)]).sort((a, b) => b[1] - a[1]), [[id, top], [, next]] = list;
    return top >= 7 && top >= next * 1.2 ? { id, top, name: STYLES[id].name } : { id: '', top, lean: top > 2 ? id : '', name: top > 2 ? 'Mixed' : 'Plain' };
  });
  const styled = (s, id) => s.holes.filter((h) => styleOf(s, h).id === id).length;

  // ---- The six groups. bring: the invitation that reaches them.
  const GROUPS = [
    { id: 'fisher', name: 'Harbour folk', one: 'from the harbour', style: 'water', taste: 'views', wants: 'waterside holes', bring: 'Harbour fair', fav: 'noodles', names: ['Wade', 'Marina', 'Kelp', 'Finn', 'Pearl'], sky: 'rain' },
    { id: 'walker', name: 'Walkers', one: 'who walks the hills', style: 'woods', taste: 'test', wants: 'woodland holes', bring: 'Woodland ramble', fav: 'vending', names: ['Bracken', 'Hazel', 'Forrest', 'Fern', 'Tod'], sky: 'wind' },
    { id: 'gardener', name: 'Gardeners', one: 'with green paws', style: 'garden', taste: 'views', wants: 'garden holes', bring: 'Garden party', fav: 'florist', names: ['Poppy', 'Basil', 'Marigold', 'Parsley', 'Daisy'], sky: 'sun' },
    { id: 'elder', name: 'Old hands', one: 'who has played since forever', style: 'links', taste: 'company', wants: 'links holes', bring: 'Old friends’ day', fav: 'books', names: ['Wilfred', 'Mabel', 'Ernest', 'Dot', 'Humphrey'], sky: 'cloud' },
    { id: 'artist', name: 'Artists', one: 'with paint on their paws', style: 'colour', taste: 'views', wants: 'autumn colour', bring: 'Sketching day', fav: 'cafe', names: ['Umber', 'Sienna', 'Indigo', 'Russet', 'Ochre'], sky: 'frost' },
    { id: 'junior', name: 'Juniors', one: 'from the school', style: '', taste: 'short', wants: 'par 3s and ice cream', bring: 'Junior open day', fav: 'cone', names: ['Pip', 'Bean', 'Button', 'Squeak', 'Conker'], sky: 'heat' },
  ];
  const NEEDS = [0, 20, 40, 60, 80], CROWD = [10, 17, 24, 31, 38, 44]; // interest each of the five asks for; how many people a club with this many stars can draw
  /** How much a group likes the course, 0 to 100. */
  const interest = (s, n) => G.memo(s, `like${n}`, () => {
    const q = GROUPS[n], here = (G.siteOf(s).likes[q.id] || 0) + G.lore(s, q.id); if (q.style) return Math.min(100, here + styled(s, q.style) * 24 + Math.round(Math.min(30, s.grid.reduce((t, k) => t + (STYLES[q.style].of[k] || 0), 0) * 0.3)));
    return Math.min(100, G.lore(s, q.id) + s.holes.filter((h) => { const r = G.rate(s, h); return r.par === 3 && r.same < 2; }).length * 15 + (s.hall.items.some((i) => i.k === 'cone') ? 15 : 0) + (s.hall.items.some((i) => i.k === 'mat') ? 10 : 0));
  });

  // ---- The people
  const LINES = {
    fisher: ['Sells mackerel at dawn, plays at noon.', 'Ferries half the town across the bay.', 'Has never worn dry socks.', 'Measures every putt in fathoms.', 'Dives for lost balls and sells them back.'],
    walker: ['Takes the long way round, always.', 'Carries a flask for everyone.', 'Knows every bird by its cough.', 'Has walked the coast twice.', 'Reads maps for pleasure.'],
    gardener: ['Talks to the greens. They listen.', 'Grows the biggest marrows in town.', 'Replaces every divot, including yours.', 'Judges the flower show without mercy.', 'Can’t walk past a weed.'],
    elder: ['Remembers when a round cost a penny.', 'Has beaten everyone here at cards.', 'Plays slowly, and means to.', 'Tells the same story on every tee.', 'Keeps a spare hat in the spare hat.'],
    artist: ['Paints the seventh. Every seventh.', 'Calls it rust, never brown.', 'Late for every tee time.', 'Sketches your swing. Be kind.', 'Once sold a painting of a divot.'],
    junior: ['Runs between shots.', 'Counts in nines.', 'Will have another ice cream.', 'Hits it, loses it, laughs.', 'Going to be champion. Says so.'],
  };
  const has = (s, ...ks) => s.hall.items.some((i) => ks.includes(i.k)), tiles = (s, ...ks) => s.grid.reduce((n, k) => n + ks.includes(k), 0), any = (s, test) => s.holes.some((h) => test(G.rate(s, h)));
  const FIRSTS = {
    fisher: [['Ten tiles of water, so it feels like home.', (s) => tiles(s, 'pond') >= 10], ['Reeds! Eight tufts of them.', (s) => tiles(s, 'reeds') >= 8], ['A footbridge to fish from.', (s) => tiles(s, 'bridge') >= 1], ['Somewhere hot to eat when it rains.', (s) => has(s, 'noodles', 'bakery')], ['Twenty-five tiles of water. Think big.', (s) => tiles(s, 'pond') >= 25]],
    walker: [['Twelve trees for shade.', (s) => s.grid.filter((k) => G.TREES.has(k)).length >= 12], ['Two benches along the way.', (s) => tiles(s, 'bench') >= 2], ['A hole of 400 yards or more.', (s) => any(s, (r) => r.yards >= 400)], ['Twelve birches. They rustle.', (s) => tiles(s, 'birch') >= 12], ['Nine holes, for a proper walk.', (s) => s.holes.length >= 9]],
    gardener: [['Twenty tiles of flowers, please.', (s) => tiles(s, 'flowers') >= 20], ['A florist in the clubhouse.', (s) => has(s, 'florist')], ['Six tidy hedges.', (s) => tiles(s, 'hedge') >= 6], ['Two stone lanterns to plant around.', (s) => tiles(s, 'lantern') >= 2], ['A hole with 80 scenery.', (s) => any(s, (r) => r.scenery >= 80)]],
    elder: [['Somewhere soft to sit indoors.', (s) => has(s, 'sofa')], ['Fifteen bunkers, like the old days.', (s) => tiles(s, 'bunker') >= 15], ['A bookstall with large print.', (s) => has(s, 'books')], ['Heather. Twelve tiles of it.', (s) => tiles(s, 'heather') >= 12], ['A piano, and I’ll play it.', (s) => has(s, 'piano')]],
    artist: [['Two maples to paint.', (s) => tiles(s, 'maple') >= 2], ['A café with good light.', (s) => tiles(s, 'cafe') >= 1], ['Four ginkgos, all gold.', (s) => tiles(s, 'ginkgo') >= 4], ['Eight maples. I have a commission.', (s) => tiles(s, 'maple') >= 8], ['A statue to draw on wet days.', (s) => has(s, 'statue')]],
    junior: [['Ice cream! Please!', (s) => has(s, 'cone')], ['A par 3 I can reach.', (s) => any(s, (r) => r.par === 3 && r.yards <= 190)], ['A putting mat to practise on.', (s) => has(s, 'mat')], ['Three short holes in a row of fun.', (s) => s.holes.filter((h) => G.rate(s, h).par === 3).length >= 3], ['A driving net. I’ll be careful.', (s) => has(s, 'net')]],
  };
  const TALENT = { fisher: 'glider', walker: 'workhorse', gardener: 'patient', elder: 'reader', artist: 'collector', junior: 'scrambler' };
  GROUPS.forEach((q, n) => q.names.forEach((name, k) => {
    const i = GUESTS.length, skill = (a) => 34 + ((i * a + k * 7) % 22) - (q.id === 'junior' ? 6 : 0), cap = (a) => 66 + ((i * a) % 17);
    GUESTS.push({ name, art: `${q.id}${k}`, town: true, group: n, need: NEEDS[k], carry: skill(5), control: skill(7), putting: skill(3) + (q.id === 'elder' ? 14 : 0), talent: TALENT[q.id], taste: q.taste, caps: { carry: cap(5), control: cap(7), putting: cap(11) }, fav: q.fav, about: LINES[q.id][k] });
    const [text, done] = FIRSTS[q.id][k], goal = [40, 50, 60, 70, 80][k];
    G.WISHES[i] = [{ text, done, hearts: 4, money: 300 }, { text: q.style ? `More ${q.wants}, and I’ll bring a friend.` : 'More par 3s, and I’ll bring a friend.', hint: (s) => `${q.name} like the course ${interest(s, n)} of ${goal}`, done: (s) => interest(s, n) >= goal, hearts: 6, money: 600, friend: true }];
    G.LIKES.push(q.sky);
  }));
  const isTown = (i) => i >= CLUB, people = (s) => s.guests.filter((g) => g.known).length, townsfolk = (s) => s.guests.slice(CLUB).filter((g) => g.known).length;
  /** Places left for townsfolk. The club golfers' own places are kept for them. */
  const room = (s) => (s.sandbox ? GUESTS.length - CLUB : CROWD[s.rank] - G.FAME[s.rank]) - townsfolk(s);
  const members = (s) => s.guests.filter((g) => g.known && g.joy >= 70).length;

  // ---- How people arrive: invitations, word of mouth, cups, and a friend who already comes
  /** Townsfolk who would come today if they heard about the club. */
  const ready = (s, group = -1) => s.guests.map((g, i) => i).filter((i) => isTown(i) && !s.guests[i].known && GUESTS[i].need <= interest(s, GUESTS[i].group) && (group < 0 || GUESTS[i].group === group) && s.month >= (s.guests[i].back || 0));
  function join(s, i, how) { const g = s.guests[i]; g.known = true; g.joy = Math.max(g.joy, 28); g.away = 1.5 + random(s) * 5; g.since = s.month; g.low2 = 0; G.note(s, i, how); return GUESTS[i].name; }
  /** Brings up to n of them. The keenest groups come first. */
  function gather(s, n, how, group = -1) {
    const got = []; while (got.length < n && room(s) > 0) { const list = ready(s, group); if (!list.length) break; const like = (i) => interest(s, GUESTS[i].group) - GUESTS[i].need + random(s) * 45; got.push(join(s, list.map((i) => [like(i), i]).sort((a, b) => b[0] - a[0])[0][1], how)); } return got;
  }
  /** What word of mouth needs before someone new turns up, and what happy members add each month. */
  const talkNeed = (s) => 6 + Math.round(people(s) * 0.55), talk = (s) => Math.round((G.gift(s, 'junior') ? 1.5 : 1) * s.guests.reduce((n, g) => n + (g.known && !g.out ? (g.joy >= 90 ? 1.5 : g.joy >= 70 ? 1 : g.joy >= 50 ? 0.35 : g.joy < 20 && g.visits > 2 ? -0.5 : 0) : 0), 0) * 10) / 10;
  function month(s) {
    const news = []; s.word = Math.max(0, Math.min(talkNeed(s) * 2, (s.word || 0) + talk(s)));
    while (s.word >= talkNeed(s) && room(s) > 0 && ready(s).length) {
      s.word -= talkNeed(s); const fans = s.guests.map((g, i) => i).filter((i) => s.guests[i].known && s.guests[i].joy >= 70), by = fans[Math.floor(random(s) * fans.length)], who = by === undefined ? 'A friend' : GUESTS[by].name, kin = by !== undefined && isTown(by) && ready(s, GUESTS[by].group).length ? GUESTS[by].group : -1, [name] = gather(s, 1, `Came along with ${who}`, kin); if (!name) break;
      const i = GUESTS.findIndex((g) => g.name === name); news.push({ title: `${who} brought ${name} along`, text: `${name} is one of the ${GROUPS[GUESTS[i].group].name.toLowerCase()}. Happy golfers talk.` });
    }
    // Townsfolk who stay unhappy find something else to do. They may be back in half a year.
    s.guests.forEach((g, i) => { if (!isTown(i) || !g.known || g.out) return; g.low2 = g.joy < 14 && g.visits > 1 ? (g.low2 || 0) + 1 : 0; if (g.low2 >= 2) { g.known = false; g.back = s.month + 6; g.joy = 20; g.low2 = 0; G.note(s, i, 'Stopped coming'); news.push({ title: `${GUESTS[i].name} has stopped coming`, text: 'Two unhappy months in a row. Shorter queues and holes they like would help.' }); } });
    return news;
  }
  /** One group's invitation. */
  const inviteCost = (s) => Math.round((350 * (1 + s.rank * 0.45)) / 50) * 50, INVITE = { hearts: 5, brings: 2 };
  function invite(s, n) {
    const no = (why) => ({ ok: false, why }), q = GROUPS[n], cost = inviteCost(s); if (s.adMonth === s.month && !s.sandbox) return no('One campaign a month'); if (!ready(s, n).length) return no(`No more ${q.name.toLowerCase()} are ready to come`); if (room(s) <= 0) return no('Earn your next star to draw more people');
    if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); if (!s.sandbox && s.hearts < INVITE.hearts) return no(`This needs ${INVITE.hearts} hearts`);
    G.spend(s, 'promotion', cost); if (!s.sandbox) s.hearts -= INVITE.hearts; s.campaigns++; s.adMonth = s.month; s.buzz = Math.max(s.buzz, 1); return { ok: true, met: gather(s, INVITE.brings, `Came to the ${q.bring.toLowerCase()}`, n) };
  }
  /** A hole this golfer's group comes for. */
  const suits = (s, h, i) => (isTown(i) && GROUPS[GUESTS[i].group].style && styleOf(s, h).id === GROUPS[GUESTS[i].group].style ? 9 : 0);
  /** Townsfolk play a few holes, not all eighteen. The starter sends them wherever it is quiet. */
  function loop(w, i) {
    if (!isTown(i)) return null; const s = w.s, n = Math.min(s.holes.length, 3 + Math.floor(random(s) * 4)), last = s.holes.length - n, busy = (k) => w.on.reduce((t, p) => t + (p.hole === s.holes[k].id ? 3 : 0), 0) + (s.holes[k].rounds || 0) * 0.5 - suits(s, s.holes[k], i) * 0.2;
    let from = 0, best = Infinity; for (let k = 0; k <= last; k++) { const v = busy(k) + random(s) * 2; if (v < best) { best = v; from = k; } } return { n, from };
  }
  /** Gives a save from before the townsfolk their places, and everyone a joining month. */
  function settle(s) { while (s.guests.length < GUESTS.length) { const g = GUESTS[s.guests.length]; s.guests.push({ carry: g.carry, control: g.control, putting: g.putting, joy: 10, known: false, request: 0, visits: 0, away: 3, story: [], chapter: 0 }); } s.word = s.word || 0; s.tale = s.tale || []; return s; }
  /** The regulars, whose joy counts towards the club's name. Newcomers get half a year to make up their minds. */
  const regulars = (s) => { const all = s.guests.filter((g) => g.known), old = all.filter((g) => g.since === undefined || s.month - g.since >= 6); return old.length ? old : all; };
  const mood = (s) => { const q = regulars(s); return Math.round(q.reduce((n, g) => n + g.joy, 0) / q.length); };
  Object.assign(G, { CLUB, STYLES, styleOf, styled, GROUPS, NEEDS, CROWD, townsfolk, interest, isTown, people, members, room, ready, gather, talk, talkNeed, townMonth: month, inviteCost, INVITE, invite, suits, loop, settle, regulars, mood });
})();
