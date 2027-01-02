// Guests walking the course in real time. Nothing here is saved: after a reload everyone simply arrives again.
(() => {
  const G = globalThis.G, { DEEP, KINDS, GUESTS, kind, kindAt, mid, span, random } = G;
  const MONTH = 45, CROWDED = 30, PACE = 3.2; let N = G.N, ROWS = N + DEEP; G.follow((n) => { N = n; ROWS = N + DEEP; });
  const STEP = { pond: 14, pine: 5, maple: 5, birch: 5, ginkgo: 5, hedge: 6, lantern: 6, reeds: 3, bridge: 0.65, rock: 6, bunker: 2.5, heather: 1.8, flowers: 1.8, path: 0.65 };

  const world = (s) => ({ s, time: 0, on: [], tee: {}, pops: [], news: [], checked: 0 });

  /** The clubhouse walls: you can only step between these two neighbouring tiles at a door. */
  function wall(s, x, y, u, v) {
    const inA = G.inHall(s, x, y), inB = G.inHall(s, u, v); if (inA === inB) return false;
    const [cx, cy] = inA ? [x, y] : [u, v]; return !(G.doorway(s, cx, cy) && (y === v ? cy < -2 : cy === -1));
  }
  /** Cheapest walk between two points, around buildings and furniture and, when it can, around water. */
  function route(s, from, to) {
    const at = (x, y) => (y + DEEP) * N + x, { full } = G.floor(s), shut = (x, y) => (y < 0 ? G.lotAt(s, x, y) || G.inHall(s, x, y) && full[(y + DEEP) * G.WIDE + x] === 1 : G.building(kind(s, x, y)));
    const a = at(Math.floor(from[0]), Math.floor(from[1])), b = at(Math.floor(to[0]), Math.floor(to[1]));
    if (a === b) return [to];
    const cost = new Float64Array(N * ROWS).fill(Infinity), back = new Int16Array(N * ROWS).fill(-1), heap = [[0, a]];
    cost[a] = 0;
    while (heap.length) {
      const [d, i] = heap[0], tail = heap.pop();
      if (heap.length) {
        let p = 0;
        for (;;) { let c = p * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= tail[0]) break; heap[p] = heap[c]; p = c; }
        heap[p] = tail;
      }
      if (i === b) break;
      if (d > cost[i]) continue;
      const x = i % N, y = Math.floor(i / N) - DEEP;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const u = x + dx, v = y + dy;
        if (u < 0 || u >= N || v < -DEEP || v >= N) continue;
        const j = at(u, v), k = kind(s, u, v);
        if (shut(u, v) && j !== b) continue;
        if ((y < 1 || v < 1) && (dx && dy ? wall(s, x, y, u, y) || wall(s, x, y, x, v) || wall(s, u, y, u, v) || wall(s, x, v, u, v) : wall(s, x, y, u, v))) continue;
        if (dx && dy && (shut(u, y) || shut(x, v))) continue;
        const n = d + (STEP[k] || 1) * (dx && dy ? 1.42 : 1);
        if (n >= cost[j]) continue;
        cost[j] = n; back[j] = i;
        let p = heap.length; heap.push([n, j]);
        while (p) { const q = (p - 1) >> 1; if (heap[q][0] <= n) break; heap[p] = heap[q]; heap[q] = [n, j]; p = q; }
      }
    }
    if (back[b] < 0) return [to];
    const way = [to];
    for (let i = back[b]; i !== a && i >= 0; i = back[i]) way.unshift([(i % N) + 0.5, Math.floor(i / N) - DEEP + 0.5]);
    return way;
  }
  const say = (p, text, good) => { p.say = { text, good, left: 2.4 }; };
  const go = (w, p, to, then) => { p.way = route(w.s, [p.x, p.y], to); p.mode = 'walk'; p.then = then; };
  /** Where to stand for a shot: behind the ball as seen on screen, so the swing goes towards the flag. */
  function address(w, p, ball, h) { const c = mid(h.cup); p.lefty = c[0] - ball[0] - (c[1] - ball[1]) < -0.02; const o = p.lefty ? 0.2 : -0.2; go(w, p, [ball[0] + o, ball[1] - o], 'aim'); }
  const holeOf = (w, p) => w.s.holes.find((h) => h.id === p.hole);

  function toHole(w, p, i) {
    const s = w.s, t0 = p.loop; if (t0) { if (!t0.on) { t0.on = true; i = t0.from; } else if (p.holes >= t0.n) i = s.holes.length; }
    const h = s.holes[i];
    if (!h) { p.hole = 0; p.ball = null; p.after = true; p.errands = 1 + (random(s) < 0.65) + (random(s) < 0.4); return indoors(w, p); }
    p.inside = false; p.hole = h.id; p.strokes = 0; p.waited = 0; p.wet = 0; p.ball = mid(h.tee);
    // Wait in line behind the tee, away from the flag.
    const t = mid(h.tee), c = G.pointOn(h, 0.15), far = span(t, c), back = 0.9 + 0.5 * w.on.filter((q) => q !== p && q.hole === h.id && (q.mode === 'queue' || q.then === 'queue')).length;
    const spot = [t[0] + ((t[0] - c[0]) / far) * back, t[1] + ((t[1] - c[1]) / far) * back].map((n) => Math.max(0.5, Math.min(N - 0.5, n)));
    go(w, p, G.building(kindAt(s, ...spot)) ? [t[0] - 0.25, t[1] + 0.25] : spot, 'queue');
  }
  function finish(w, p, h, holed) {
    const s = w.s, g = s.guests[p.i], r = G.rate(s, h), score = holed ? p.strokes : G.limit(s, h);
    const joy = G.enjoy(s, h, p.i, score, { waited: p.waited, company: w.on.length - 1 }) + G.weathered(s, p.i) + G.company(w, p.i), fee = Math.round(G.fee(s, h) * (p.loop ? (G.done(s, 'rooms') ? 0.9 : 0.6) : 1)), who = GUESTS[p.i]; // day visitors pay less than club golfers
     h.wear = Math.min(100, h.wear + 0.55 * G.sky(s).mud * G.hardy(s)); p.holes = (p.holes || 0) + 1;
    h.played++; s.total++; h.form = h.played > 1 ? h.form + (score - h.form) * Math.max(0.06, 1 / h.played) : score; // a true average at first, then the recent trend
     h.rounds++; h.strokes += score; if (G.record(s, h, score, who.name) && h.played > 30) w.news.push({ title: `Course record at ${G.called(s, h)}`, text: `${who.name} goes round it in ${score}.` }); p.total += score - r.par; if (score === 1) { G.plaque(s, h, `${who.name} made a hole in one`); w.news.push({ title: 'Hole in one!', text: `${who.name}, at ${G.called(s, h)}.` }); }
    G.book(s, 'fees', fee); p.spent += fee; if (!g.low || score - r.par < g.low) { if (score - r.par <= -2) G.note(s, p.i, `Made ${score === 1 ? 'a hole in one' : 'an eagle'} on hole ${s.holes.indexOf(h) + 1}`); g.low = Math.min(g.low || 9, score - r.par); }
    // Golfers expect more of a famous club
    g.joy = Math.max(g.life ? 70 : 0, Math.min(100, g.joy + Math.max(-2.5, Math.min(2, (joy - 40 - s.rank * 4 - g.joy * 0.25) / 12))));
    const moan = h.wear > 45 && random(s) < 0.4 ? 'Bare patches' : r.same > 0 && random(s) < 0.3 ? 'Again?' : '';
    say(p, moan || (holed ? G.scoreName(score, r.par) : 'Picked up'), !moan && score <= r.par);
    w.pops.push({ x: p.x, y: p.y, text: `+${fee} G`, age: 0 });
    if (joy >= 66 && (p.loved || 0) < 1 + Math.floor(p.holes / 9) && random(s) < (p.loop ? 0.12 : 0.3)) { p.loved = (p.loved || 0) + 1; s.hearts++; w.pops.push({ x: p.x, y: p.y, text: '♥', heart: true, age: -0.4 }); }
    for (const [need, n] of [['drink', 24], ['food', 15], ['rest', 13]]) p.need[need] += n * (0.7 + random(s) * 0.6) * (who.talent === 'workhorse' ? 0.5 : 1);
    if (G.sky(s).dry) p.need.drink += 16; if (G.sky(s).wet) p.need.rest += 10;
    p.done = h.id; p.ball = null; p.mode = 'cheer'; p.left = 1.1;
  }
  /** Everything a guest does in the clubhouse, one errand at a time. */
  function indoors(w, p) {
    const s = w.s, g = s.guests[p.i], items = s.hall.items; p.inside = true; p.item = null; p.seat = null;
    const leave = () => { if (!p.after) return toHole(w, p, 0); g.joy = Math.min(100, g.joy + G.comfort(s) / 70); p.outing = G.outings(w, p); p.leg = 0; G.outing(w, p); };
    while (p.errands-- > 0) {
      const wants = Object.entries(p.need).filter(([k, n]) => n > (k === 'rest' ? 16 : 28)).sort((a, b) => b[1] - a[1]).map(([n]) => n);
      if (!wants.length || random(s) < 0.3) wants.unshift(random(s) < 0.45 ? 'practice' : 'gear');
      for (const want of wants) {
        const list = items.filter((i) => i !== p.was && (want === 'practice' ? KINDS[i.k].trains : KINDS[i.k].serves?.includes(want)) && (!KINDS[i.k].shop || G.stockOf(s, i) > 0) && G.standBy(s, i));
        if (!list.length) continue;
        const i = list.find((q) => q.k === GUESTS[p.i].fav) || list[Math.floor(random(s) * list.length)], seat = want === 'rest' && freeSeat(w, [i]);
        if (want === 'rest' && KINDS[i.k].seats && !seat) continue;
        p.item = i; p.want = want; if (seat) { p.seat = seat; return go(w, p, seat.at, 'sit'); }
        return go(w, p, G.standBy(s, i, w.on.filter((q) => q !== p && q.item === i).length), 'counter');
      }
    }
    leave();
  }
  /** One customer at a time. Waiting is fine for a while, then it isn't. */
  function busy(w, p, here) {
    if (!w.on.some((q) => q !== p && (q.mode === 'browse' || q.mode === 'practice') && here(q))) { p.line = 0; return false; }
    p.line = (p.line || 0) + 1; p.mode = 'line'; p.left = 0.6;
    if (p.line > 9 && GUESTS[p.i].talent !== 'patient') { const g = w.s.guests[p.i]; g.joy = Math.max(g.life ? 70 : 0, g.joy - 1.2); say(p, 'Too long a queue', false); p.line = 0; p.was = p.item; p.give = true; }
    return true;
  }
  function soldOut(w, p, k) { const g = w.s.guests[p.i]; say(p, 'Sold out?', false); g.joy = Math.max(g.life ? 70 : 0, g.joy - 1); if (!w.s.told || w.s.told !== w.s.month) { w.s.told = w.s.month; w.news.push({ title: `The ${k.name.toLowerCase()} has sold out`, text: 'Hire a stall hand, or restock it yourself from its panel.' }); } }
  function enjoyShop(w, p, kind, line) { const g = w.s.guests[p.i], who = GUESTS[p.i], best = kind === who.fav; g.joy = Math.min(100, g.joy + (best ? 2 : 0.5) * (who.taste === 'shops' ? 1.8 : 1)); say(p, best ? 'My favourite!' : line, true); }
  /** A seat nobody has taken, at any of these pieces. */
  function freeSeat(w, list) {
    for (const i of list) for (const [n, [a, b, front]] of (KINDS[i.k].seats || []).entries()) {
      if (w.on.some((q) => q.seat && q.seat.item === i && q.seat.n === n) || !G.standBy(w.s, i)) continue;
      return { item: i, n, front: !!front, at: i.flip ? [i.x + b, i.y + a] : [i.x + a, i.y + b], left: n % 2 === 1 };
    }
    return null;
  }
  function serve(w, p) {
    const s = w.s, i = p.item, k = KINDS[i.k], g = s.guests[p.i], [x, y] = G.middle(i);
    if (!s.hall.items.includes(i)) return indoors(w, p);
    if (busy(w, p, (q) => q.item === i)) return;
    if (k.shop && G.stockOf(s, i) < 1) { soldOut(w, p, k); p.was = i; return indoors(w, p); }
    const price = Math.round(G.worth(s, i).price * (k.shop && GUESTS[p.i].talent === 'spender' ? 1.3 : 1)); p.was = i; if (k.shop) G.sell(s, i); p.mode = 'browse'; p.left = 1.5;
    if (price) { G.book(s, 'shops', price); p.spent += price; w.pops.push({ x, y, text: `+${price} G`, age: 0 }); }
    for (const n of k.serves || []) if (n in p.need) p.need[n] = 0;
    enjoyShop(w, p, i.k, k.line);
    if (k.trains) {
      p.mode = 'practice'; p.left = 3.2; const more = G.worth(s, i).combo > 1 ? 0.6 : 0.4; g[k.trains] = Math.min(Math.max(g[k.trains], Math.min(85, GUESTS[p.i].caps[k.trains])), Math.max(g[k.trains], Math.round((g[k.trains] + more) * 10) / 10));
    } else if (p.want === 'food') p.seat = freeSeat(w, s.hall.items.filter((q) => KINDS[q.k].eat));
  }
  /** The nearest place that serves what this guest wants most. */
  function errand(w, p) {
    const s = w.s, wants = Object.entries(p.need).filter(([, n]) => n > 42).sort((a, b) => b[1] - a[1]).map(([n]) => n);
    if (s.guests[p.i].joy > 35 && random(s) < (GUESTS[p.i].talent === 'collector' ? 0.5 : 0.12)) wants.push('gear');
    for (const want of wants) {
      let best = null, near = 16;
      s.grid.forEach((k, i) => {
        if (!KINDS[k].serves || !KINDS[k].serves.includes(want)) return;
        const x = i % N, y = Math.floor(i / N), d = span([p.x, p.y], [x, y]) - (k === GUESTS[p.i].fav ? 6 : 0); if (KINDS[k].shop && G.stockOf(s, { x, y }) < 1) return;
        if (d < near) { near = d; best = { x, y, k, want }; }
      });
      if (best) return best;
      if (want !== 'gear') {
        say(p, { drink: 'So thirsty', food: 'I’m hungry', rest: 'I need a sit' }[want], false);
        s.guests[p.i].joy = Math.max(0, s.guests[p.i].joy - 0.5);
      }
    }
    return null;
  }
  function onward(w, p) {
    const s = w.s, shop = errand(w, p);
    if (shop) { p.shop = shop; return go(w, p, [shop.x + 0.5, shop.y + 0.5], 'shop'); }
    toHole(w, p, s.holes.findIndex((h) => h.id === p.done) + 1);
  }
  /** Gone for now. Happy golfers are back sooner. */
  function away(w, p) { const s = w.s, g = s.guests[p.i]; g.visits++; g.away = (5 + random(s) * 7) * (1.3 - g.joy / 130) * (s.buzz ? 0.5 : 1); p.gone = true; }
  function arrive(w, p) {
    const s = w.s, h = holeOf(w, p); if (p.outing) return G.outing(w, p);
    if (p.then === 'inside') return indoors(w, p);
    if (p.then === 'counter') return serve(w, p);
    if (p.then === 'sit') {
      if (!p.seat || !s.hall.items.includes(p.seat.item)) { p.seat = null; return indoors(w, p); }
      if (p.want === 'rest') serve(w, p); else { s.guests[p.i].joy = Math.min(100, s.guests[p.i].joy + 1); const tip = Math.round(4 * G.prestige(s)); G.book(s, 'shops', tip); p.spent += tip; say(p, 'What a day', true); }
      p.mode = 'sit'; p.left = 4.5; return;
    }
    if (p.then === 'home') away(w, p);
    else if (p.then === 'shop') {
      const { x, y, k, want } = p.shop, price = Math.round(KINDS[k].price * G.boost(s, x, y) * G.prestige(s) * (GUESTS[p.i].talent === 'spender' ? 1.3 : 1)), shop = KINDS[k].shop;
      if (shop && kind(s, x, y) === k && busy(w, p, (q) => q.shop && q.shop.x === x && q.shop.y === y)) return;
      if (shop && kind(s, x, y) === k && G.stockOf(s, p.shop) < 1) soldOut(w, p, KINDS[k]);
      else if (kind(s, x, y) === k) {
        if (shop) G.sell(s, p.shop);
        if (price) { G.book(s, 'shops', price); p.spent += price; w.pops.push({ x: x + 0.5, y: y + 0.5, text: `+${price} G`, age: 0 }); }
        for (const n of KINDS[k].serves) if (n in p.need) p.need[n] = 0;
        enjoyShop(w, p, k, { drink: 'Refreshed', food: 'Delicious', rest: 'Much better', gear: 'New gloves' }[want]);
      }
      p.mode = 'browse'; p.left = 1.6;
    } else if (!h) toHole(w, p, 0);
    else if (p.then === 'queue') p.mode = 'queue';
    else { p.mode = 'aim'; p.left = 0.7; const q = G.renown(s, h); if (q && G.isTown(p.i) && G.GROUPS[GUESTS[p.i].group].id === q.group && (p.i + s.month + h.id) % 3 === 0) { G.say(p, q.line, true); s.guests[p.i].joy = Math.min(100, s.guests[p.i].joy + 0.5); } }
  }
  /** In a cart: outdoors, with a fair way still to go. */
  const riding = (s, p) => G.done(s, 'carts') && p.mode === 'walk' && p.y > 0.5 && p.way.length > 4;
  function walk(w, p, dt) {
    let left = PACE * dt * (GUESTS[p.i].talent === 'sprinter' ? 1.3 : 1) * (kindAt(w.s, p.x, p.y) === 'path' || kindAt(w.s, p.x, p.y) === 'bridge' ? 1.5 : 1) * (G.riding(w.s, p) ? 1.5 : 1);
    while (left > 0 && p.way.length) {
      const [x, y] = p.way[0], d = Math.hypot(x - p.x, y - p.y);
      if (d <= left) { p.x = x; p.y = y; p.way.shift(); left -= d; } else { p.x += ((x - p.x) / d) * left; p.y += ((y - p.y) / d) * left; left = 0; }
    }
    p.stride += dt;
    if (!p.way.length) arrive(w, p);
  }
  function play(w, p, dt) {
    const s = w.s, h = holeOf(w, p); if (p.outing && p.mode !== 'walk') { p.left -= dt; return p.left > 0 ? undefined : G.outing(w, p); }
    if (!p.inside && p.mode !== 'walk' && p.mode !== 'cheer' && p.mode !== 'browse' && p.mode !== 'line' && !h) return toHole(w, p, 0);
    if (p.mode === 'walk') return walk(w, p, dt);
    if (p.mode === 'queue') {
      if ((w.tee[h.id] || 0) > w.time) { p.waited += dt; return; }
      w.tee[h.id] = w.time + 4; return address(w, p, mid(h.tee), h);
    }
    if (p.mode === 'fly') {
      p.frame += dt * 30;
      if (p.frame < p.shot.path.length - 1) return;
      const shot = p.shot;
      p.shot = null; p.strokes++; G.landed(s, h, shot);
      if (shot.end === 'holed') { p.x = shot.x - 0.3; p.y = shot.y + 0.3; return finish(w, p, h, true); }
      if (shot.end === 'rest') { p.ball = [shot.x, shot.y]; p.wet = 0; } else {
        p.strokes++; p.wet++;
        say(p, shot.end === 'water' ? 'Splash!' : 'Out of bounds', false);
      }
      if (p.strokes >= G.limit(s, h)) return finish(w, p, h, false);
      return address(w, p, p.ball, h);
    }
    p.left -= dt;
    if (p.left > 0) return;
    if (p.mode === 'line') { if (p.give) { p.give = false; return p.inside ? indoors(w, p) : toHole(w, p, s.holes.findIndex((q) => q.id === p.done) + 1); } return p.inside ? serve(w, p) : arrive(w, p); }
    if (p.inside) { if (p.mode === 'browse' && p.seat) return go(w, p, p.seat.at, 'sit'); return indoors(w, p); }
    if (p.mode === 'aim') { p.shot = G.guestShot(s, h, p.ball, G.player(s, p.i), p.wet, s.wind); p.frame = 0; p.mode = 'fly'; }
    else if (p.mode === 'cheer') onward(w, p);
    else toHole(w, p, s.holes.findIndex((q) => q.id === p.done) + 1);
  }
  function tick(w, dt) {
    const s = w.s, come = G.sky(s).come * (s.fair ? 1.3 : 1);
    w.time += dt; s.clock += dt / MONTH; G.tend(s, dt); G.work(w, dt);
    s.guests.forEach((g, i) => {
      if (!g.known || g.out || s.shut || w.on.some((p) => p.i === i)) return;
      g.away -= dt * come;
      if (g.away > 0) return;
      const town = G.isTown(i), line = w.on.filter((p) => !p.after && !!p.loop === town && (p.inside || (p.hole === s.holes[0].id && (p.mode === 'queue' || p.then === 'queue')))).length;
      if (line >= (town ? 4 : 5) || (town && w.on.length >= Math.min(CROWDED, 6 + s.holes.length * 1.5))) { g.away = 1 + random(s); return; } // wait for room at the first tee
      const [px, py] = G.wake(w, i), p = { i, x: px, y: py, errands: random(s) < 0.4 ? 1 : 0, inside: true, need: { drink: random(s) * 25, food: random(s) * 20, rest: random(s) * 15 }, spent: 0, total: 0, stride: 0, say: null, loop: G.loop(w, i) };
      if (GUESTS[i].talent === 'charmer') w.on.forEach((q) => { const o = s.guests[q.i]; o.joy = Math.min(100, o.joy + 0.7); });
      w.on.push(p); G.fetch(s, i); go(w, p, [G.hallSize(s)[0] - 1.5, -2.5], 'inside');
    });
    for (const p of w.on) { if (p.say && (p.say.left -= dt) <= 0) p.say = null; play(w, p, dt); G.trace(s, p, dt); }
    w.on = w.on.filter((p) => !p.gone);
    for (const q of w.pops) q.age += dt;
    w.pops = w.pops.filter((q) => q.age < 1.4);
    if (w.time - (w.met || 0) > 1) { w.met = w.time; G.mingle(w); }
    if (w.time - w.checked > 0.5) { w.checked = w.time; w.news.push(...G.review(s)); }
    if (s.clock >= 1) { s.clock -= 1; w.news.push(...G.endMonth(s)); w.monthEnded = true; }
  }
  Object.assign(G, { MONTH, world, tick, route, riding, go, say, away });
})();
