// How good a hole is: six categories, a grade from D to S, and what would improve it. Nothing here changes the course.
(() => {
  const G = globalThis.G, { KINDS, YARDS, TREES, kind, mid, span } = G; let N = G.N; G.follow((n) => { N = n; });
  const PARTS = {
    routing: ['Routing', 0.17, 'A short walk to the next tee'], variety: ['Variety', 0.17, 'Unlike the holes around it'], beauty: ['Beauty', 0.2, 'Scenery, and plenty of different kinds'],
    play: ['Playability', 0.16, 'Fairway to land on, a fair green, a clear line'], strategy: ['Strategy', 0.18, 'Risks worth taking, and a safer way round'], safety: ['Safety', 0.12, 'Nobody in the line of fire'],
  };
  // from: lowest score. pays: what it does to the green fee. joy: what golfers feel.
  const GRADES = [
    { id: 'S', from: 90, pays: 1.3, joy: 5 }, { id: 'A', from: 80, pays: 1.18, joy: 3 }, { id: 'B', from: 68, pays: 1.08, joy: 1 }, { id: 'C', from: 52, pays: 1, joy: 0 }, { id: 'D', from: 0, pays: 0.88, joy: -5 },
  ];
  const gradeOf = (n) => GRADES.find((g) => n >= g.from), atLeast = (g, id) => GRADES.findIndex((q) => q.id === g) <= GRADES.findIndex((q) => q.id === id);
  const clip = (n) => Math.max(0, Math.min(100, Math.round(n))), yards = (n) => Math.round((n * YARDS) / 10) * 10, few = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const TROUBLE = new Set(['pond', 'bunker', 'heather', 'rock', 'reeds']), SMOOTH = new Set(['fairway', 'green', 'path', 'tee']);
  const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const cross = (a, b, c, d) => turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);
  /** Do the lines of two holes meet anywhere? */
  const meet = (p, q) => { const a = G.line(p).pts, b = G.line(q).pts; for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) if (cross(a[i - 1], a[i], b[j - 1], b[j])) return true; return false; };

  /** { score, grade, parts: { routing: { score, tip } ... }, tips } for one hole. */
  const design = (s, h) => G.memo(s, `design${h.id}|${h.played > 9 ? Math.round(h.form * 2) : 0}`, () => {
    const r = G.rate(s, h), i = s.holes.indexOf(h), b = mid(h.cup), long = G.line(h).len, on = (t) => G.pointOn(h, t), parts = {}, set = (k, score, tip) => { parts[k] = { score: clip(score), tip }; };
    const next = s.holes[i + 1], prev = s.holes[i - 1];
    // Routing: the walk to the next tee, or home to the clubhouse from the last green
    const walk = span(b, next ? mid(next.tee) : [3.5, 0]);
    const order = s.holes.length > 3 ? 'let Holes, under Course, suggest an order' : 'change the order'; if (next) set('routing', 100 - Math.max(0, walk - 4) * 6, `It’s a ${yards(walk)}-yard walk to hole ${i + 2}. Start that hole nearer this flag, or ${order}.`);
    else set('routing', 100 - Math.max(0, walk - 9) * 3.5, `The last flag is ${yards(walk)} yards from the clubhouse. Finish nearer the door.`);
    // Variety: length, par and direction
    const pars = s.holes.map((q) => G.rate(s, q).par), lacks = [3, 4, 5].filter((p) => !pars.includes(p)), common = pars.filter((p) => p === r.par).length > s.holes.length / 2, before = prev && G.rate(s, prev);
    const angle = (q) => Math.atan2(q.cup[1] - q.tee[1], q.cup[0] - q.tee[0]), alike = prev && Math.cos(angle(prev) - angle(h)) > 0.88, twin = before && before.par === r.par, missing = s.holes.length >= 3 && lacks.length && common;
    // The first two holes in any style are fresh. After that golfers have seen it
    const style = G.styleOf(s, h), kin = style.id ? s.holes.slice(0, i).filter((q) => G.styleOf(s, q).id === style.id) : [], name = (list) => { const q = list.map((z) => (z.name ? `${z.name} (hole ${s.holes.indexOf(z) + 1})` : `hole ${s.holes.indexOf(z) + 1}`)); return q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q.at(-1)}` : q[0]; }, worn = style.id ? Math.max(0, kin.length - 1 - Math.floor(s.holes.length / 7)) : 0, unused = Object.entries(G.STYLES).filter(([k]) => !G.styled(s, k)).map(([, q]) => q.name.toLowerCase());
    set('variety', 100 + (h.bend ? 8 : 0) - r.same * 30 - (twin ? 22 : 0) - (alike ? 18 : 0) - (missing ? 20 : 0) - Math.min(36, worn * 12), worn * 12 > r.same * 30 ? `Golfers have already seen the ${style.name.toLowerCase()} style at ${name(kin.slice(-4))}. Try ${unused.length ? unused.slice(0, 2).join(' or ') : 'a different look'} here.` : r.same ? `Much like ${name(r.twins.map((id) => s.holes.find((q) => q.id === id)))}. Change its length, direction or hazards${r.par > 3 && !h.bend ? ', or bend it' : ''}.` : missing ? `Too many par ${r.par}s. The course has no par ${lacks.join(' or ')}.` : twin ? `Hole ${i} is a par ${r.par} too. Put a different par between them.` : `It runs the same way as hole ${i}. Turn it so the wind plays differently.`);
    // Beauty: how much, and how many kinds
    const pretty = Object.keys(r.near).filter((k) => KINDS[k].scenery).length;
    const look = style.id ? 1 : style.top >= 7 ? 0.35 : 0.15, lean = G.STYLES[style.lean];
    set('beauty', r.scenery * 0.66 + Math.min(4, pretty) * 5 + look * 20, look < 1 && r.scenery > 30 && pretty > 1 ? `A bit of everything, and no look of its own. Let one thing lead: add ${lean ? lean.add : 'ponds and reeds, or pines'}.` : pretty < 4 ? `Only ${few(pretty, 'kind')} of scenery here. Mix in ${['flowers', 'pond', 'heather', 'birch', 'rock', 'maple'].filter((k) => !r.near[k] && s.open.includes(k)).slice(0, 2).map((k) => ({ pond: 'water', birch: 'birches', maple: 'maples' })[k] || KINDS[k].name.toLowerCase()).join(' and ') || 'something new'}.` : 'Plant more within three tiles of the line. A combo helps most.');
    // What lies where
    const lands = (r.par === 3 ? [] : r.par === 4 ? [Math.min(6.3, long - 2.4)] : [6.3, Math.min(12.4, long - 2.4)]).map((d) => on(d / long)), sector = Array(8).fill(0);
    let greens = 0, guard = 0, risk = 0, side = 0; const wide = lands.map(() => 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = kind(s, x, y); if (k === 'rough') continue; const c = [x + 0.5, y + 0.5], flag = span(c, b);
      if (k === 'green' && flag < 3.3) greens++;
      if (TROUBLE.has(k) && flag < 3.1) { guard++; sector[Math.floor((Math.atan2(c[1] - b[1], c[0] - b[0]) / (Math.PI * 2) + 1) * 8) % 8] = 1; }
      lands.forEach((l, n) => { const d = span(c, l); if (d < 1.9 && SMOOTH.has(k)) wide[n]++; if (TROUBLE.has(k) && d < 3.2) risk++; });
      if (k === 'fairway' && r.par > 3) { const { off, t } = G.offHole(h, ...c); if (off > 1.5 && off < 5 && t > 0.15 && t < 0.95) side++; }
    }
    let smooth = 0, count = 0, block = 0, water = 0; const hit = new Set();
    for (let d = 1; d < long - 1.3; d += 0.5) { const p = on(d / long), k = G.kindAt(s, ...p); if (d > 2.6) { count++; if (SMOOTH.has(k)) smooth++; } if ((KINDS[k].tall || 0) > 0.6) hit.add(`${Math.floor(p[0])},${Math.floor(p[1])}`); if (k === 'pond') water++; }
    block = hit.size;
    // Playability
    const grass = r.par === 3 ? 1 : smooth / Math.max(1, count), room = r.par === 3 ? (sector.filter((q) => !q).length >= 2 ? 1 : 0.2) : Math.min(1, wide.reduce((n, q) => n + q, 0) / wide.length / 10);
    const loss = [[(1 - Math.min(1, greens / 12)) * 30, `The green is small, at ${few(greens, 'tile')}. Make it 12 or more.`], [(1 - grass) * 32, 'There are gaps in the fairway. Fill in the line from tee to green.'], [(1 - room) * 18, r.par === 3 ? 'Trouble rings the green. Leave a side open to miss on.' : 'The landing area is narrow. Widen the fairway about 190 yards from the tee.'], [Math.min(20, block * 10), `${few(block, 'tree or building stands', 'trees or buildings stand')} right on the line. Move ${block === 1 ? 'it' : 'them'} to the side.`], [h.played > 9 ? Math.max(0, Math.min(40, (h.form - r.par - 1.5) * 16)) : 0, `Golfers average ${(h.form || 0).toFixed(1)} on this par ${r.par}. ${block ? 'Clear what stands on the line first.' : 'Take away some trouble, or widen the fairway.'}`]].sort((p, q) => q[0] - p[0]);
    set('play', 100 - loss.reduce((n, q) => n + q[0], 0), loss[0][1]);
    // Strategy
    const open = sector.filter((q) => !q).length, route = r.par === 3 ? Math.min(1, Math.max(0, greens - 9) / 6) : Math.min(1, side / 8), tempt = r.par === 3 ? Math.min(1, guard / 4) : Math.min(1, risk / 5 + (h.bend ? 0.4 : 0));
    const want = [[(1 - tempt) * 34, r.par === 3 ? 'Nothing guards this green. Add sand or water on one side.' : 'The tee shot is safe everywhere. Add a bunker or pond beside the landing area.'], [(1 - Math.min(1, guard / 3)) * 24, 'Put two or three hazards close to the green.'], [guard && open < 3 ? 16 : guard ? 0 : 8, 'Leave a clear way in to the green.'], [(1 - route) * 26, r.par === 3 ? 'A bigger green gives a safe side and a brave side. Aim for 15 tiles.' : 'Add fairway down one side, so golfers can choose a safer way round.']].sort((p, q) => q[0] - p[0]);
    set('strategy', 100 - want.reduce((n, q) => n + q[0], 0), want[0][1]);
    // Safety
    const over = [], close = []; s.holes.forEach((q, n) => { if (q === h) return; if (meet(h, q)) over.push(n + 1); else if ([0.2, 0.35, 0.5, 0.65, 0.8].some((t) => { const p = on(t), o = G.offHole(q, ...p); return o.off < 2.3 && o.t > 0.15 && o.t < 0.85; })) close.push(n + 1); });
    const shop = G.shopTiles(s).map((q) => ({ ...q, ...G.offHole(h, q.x + 0.5, q.y + 0.5) })).filter((q) => q.off < 1.7 && q.t > 0.05);
    set('safety', 100 - over.length * 45 - close.length * 20 - shop.length * 15, over.length ? `It crosses hole ${over.join(' and ')}. Move a tee or flag so they don’t meet.` : close.length ? `Hole ${close[0]} runs right beside it. Keep three tiles between them.` : shop.length ? `The ${KINDS[shop[0].k].name.toLowerCase()} is in the line of fire. Move it two tiles away.` : '');
    // A dangerous hole can't be a great one, however pretty it is
    const raw = clip(Object.entries(PARTS).reduce((n, [k, q]) => n + parts[k].score * q[1], 0)), held = parts.safety.score <= 60 && raw > 79, score = held ? 79 : raw, g = gradeOf(score), up = GRADES[GRADES.indexOf(g) - 1];
    const tips = Object.keys(PARTS).filter((k) => parts[k].score < 96).map((k) => ({ part: k, text: parts[k].tip, gain: Math.round((100 - parts[k].score) * PARTS[k][1]) })).filter((t) => t.gain > 0).sort((p, q) => q.gain - p.gain);
    if (held) { const n = tips.findIndex((t) => t.part === 'safety'), [t] = tips.splice(n, 1); tips.unshift({ ...t, gain: Math.max(t.gain, raw - 79 + t.gain), text: `Held at B until it’s safe. ${t.text}` }); } tips.splice(3);
    return { score, grade: g.id, pays: g.pays, joy: g.joy, parts, tips, held, next: up && { id: up.id, need: up.from - score } };
  });
  /** The whole course: the average hole, category by category. */
  const course = (s) => {
    const all = s.holes.map((h) => design(s, h)), mean = (f) => Math.round(all.reduce((n, q) => n + f(q), 0) / all.length), parts = {}; for (const k in PARTS) parts[k] = mean((q) => q.parts[k].score);
    const score = mean((q) => q.score); return { score, grade: gradeOf(score).id, parts };
  };
  const graded = (s, id) => s.holes.filter((h) => atLeast(design(s, h).grade, id)).length;

  // ---- Trying things out on a copy
  const copy = (s) => ({ ...s, grid: [...s.grid], holes: s.holes.map((h) => h), sandbox: true });
  const view = (s, h) => { const r = G.rate(s, h), d = design(s, h); return { grade: d.grade, score: d.score, scenery: r.scenery, challenge: r.challenge, fee: G.fee(s, h) }; };
  /** What laying these tiles would do to the holes near them. cells = [[x, y, kind]]. */
  function whatIf(s, cells) {
    const near = s.holes.filter((h) => cells.some(([x, y]) => G.offHole(h, x + 0.5, y + 0.5).off < 5)); if (!near.length || !cells.length) return [];
    const t = copy(s), by = KINDS[cells[0][2]].shape; if (by) { const r = G.mould(t, cells, by); if (r.ok) t.high = r.high; } else for (const [x, y, k] of cells) t.grid[G.at(x, y)] = k;
    return near.map((h) => ({ n: s.holes.indexOf(h) + 1, id: h.id, was: view(s, h), now: view(t, h) })).filter((q) => ['score', 'scenery', 'challenge', 'fee'].some((k) => q.was[k] !== q.now[k])).sort((p, q) => Math.abs(q.now.score - q.was.score) - Math.abs(p.now.score - p.was.score)).slice(0, 3);
  }
  /** Holes whose line these tiles would block. */
  const blocks = (s, cells) => s.holes.filter((h) => cells.some(([x, y, k]) => { const o = G.offHole(h, x + 0.5, y + 0.5); return (KINDS[k].shop ? o.off < 1.7 : (KINDS[k].tall || 0) > 0.25 && o.off < 0.9) && o.t > 0.03 && o.t < 0.98; }));
  /** Rounds a hole gets in a month. One with a history goes by its own. A new one, or one not built yet, goes by what the others get, shared out with it. */
  function plays(s, h = null) {
    const own = (q) => q.usual ?? q.lately, known = (q) => own(q) !== undefined && (q.seen ?? 9) >= 2, sure = !!h && known(h), old = s.holes.filter((q) => own(q) !== undefined), share = (old.length ? old.reduce((m, q) => m + own(q), 0) : s.guests.filter((g) => g.known).length) / (s.holes.length + (h ? 0 : 1)), n = sure ? own(h) : Math.max(h ? own(h) ?? share : share, share / 2);
    const low = Math.max(0, Math.round(n - Math.sqrt(n))); return { n, low, high: Math.max(low + (sure ? 1 : 2), Math.round(n + Math.sqrt(n))), sure };
  }
  const rounds = (s, h) => Math.round(plays(s, h).n);
  /** What a hole between two tiles would cost, score and earn. Adding one spreads the same golfers over more holes. */
  function preview(s, tee, cup) {
    const plan = G.planHole(s, tee, cup); if (!plan.ok) return plan; const t = copy(s); G.addHole(t, tee, cup, true); const h = t.holes.at(-1), fee = G.fee(t, h), p = plays(s), round = (n) => Math.round((fee * n) / 10) * 10, [low, high] = [p.low, p.high].map(round), up = G.upkeep(t) - G.upkeep(s), months = (n) => (n * fee > up ? Math.ceil(plan.cost / (n * fee - up)) : 0);
    return { ...plan, fee, plays: p, earns: round(p.n), low, high, design: design(t, h), hits: G.ripples(s, t, h.id), pays: months(p.high) ? [months(p.high), months(p.low)] : null }; // the new hole alone: judging what it does to all the others is too slow to follow the mouse
  }
  /** The club in a few figures, to set one plan beside another. */
  const appraise = (s) => ({ score: course(s).score, grade: course(s).grade, upkeep: Math.round(G.upkeep(s)), comfort: G.comfort(s), holes: s.holes.map((h) => { const d = design(s, h); return { id: h.id, name: G.called(s, h), score: d.score, grade: d.grade, fee: G.fee(s, h), plays: plays(s, h) }; }) });
  /** What changed between two of those. fees: green fees a month from the holes that were there before. */
  function compare(a, b) {
    const was = new Map(a.holes.map((h) => [h.id, h])), kept = b.holes.filter((h) => was.has(h.id)), fees = Math.round(kept.reduce((n, h) => n + (h.fee - was.get(h.id).fee) * was.get(h.id).plays.n, 0));
    const gone = a.holes.filter((h) => !b.holes.some((q) => q.id === h.id)); return { added: b.holes.filter((h) => !was.has(h.id)), gone, changed: kept.map((h) => [was.get(h.id), h]).filter(([p, q]) => p.score !== q.score || p.fee !== q.fee).sort((p, q) => Math.abs(q[1].score - q[0].score) - Math.abs(p[1].score - p[0].score)), fees: fees - Math.round(gone.reduce((n, h) => n + h.fee * h.plays.n, 0)) };
  }
  /** What a plan brings in a month, at worst and at best, and how many months it takes to pay for itself: [soonest, latest], where 0 is never. */
  function returns(a, b, cost) {
    const q = compare(a, b), up = b.upkeep - a.upkeep, more = q.added.reduce((n, h) => [n[0] + h.plays.low * h.fee, n[1] + h.plays.high * h.fee], [q.fees, q.fees]), net = more.map((n) => n - up), months = (n) => (n > 0 ? Math.ceil(cost / n) : 0); return { ...q, up, more, net, pays: net[1] > 0 ? [months(net[1]), months(net[0])] : null };
  }
  /** Scenery around each tile, for the map. */
  const scenic = (s) => G.memo(s, 'scenic', () => { const out = new Float32Array(N * N); s.grid.forEach((k, i) => { const n = KINDS[k].scenery; if (!n) return; const x = i % N, y = Math.floor(i / N); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (G.inside(x + a, y + b)) out[G.at(x + a, y + b)] += n / (1 + Math.abs(a) + Math.abs(b)); }); return out; });
  Object.assign(G, { PARTS, GRADES, atLeast, design, course, graded, blocks, whatIf, preview, appraise, compare, returns, plays, rounds, scenic });
})();
