// Checks the rules without a browser: node test.cjs
const assert = require('node:assert/strict');
for (const f of ['rules', 'land', 'design', 'plan', 'people', 'manage', 'hall', 'ball', 'live', 'crew', 'sky', 'bonds', 'town', 'club', 'career', 'grounds', 'range', 'tour', 'azalea', 'heron', 'pacific', 'links', 'pines', 'legacy', 'todo']) require(`./${f}.js`);
const G = globalThis.G, { mid } = G;
const tests = {
  'the starter course is playable'() {
    const s = G.fresh(1), r = G.rate(s, s.holes[0]);
    assert.equal(s.holes.length, 1); assert.equal(r.par, 4); assert.ok(r.fee > 0); assert.equal(s.money, 4000);
  },
  'building charges the quoted price and refuses bad ground'() {
    const s = G.fresh(1), plan = G.planHole(s, [7, 12], [16, 14]);
    assert.ok(plan.ok); G.addHole(s, [7, 12], [16, 14]); assert.equal(s.money, 4000 - plan.cost);
    assert.equal(G.addHole(s, [20, 20], [30, 30]).ok, false, 'that land is not ours');
    assert.equal(G.paint(s, 7, 12, 'pond').ok, false, 'tees are protected');
    const before = s.money; assert.ok(G.paint(s, 2, 15, 'pond').ok); assert.equal(s.money, before - G.KINDS.pond.cost);
    s.money = 0; assert.equal(G.paint(s, 2, 16, 'pond').ok, false);
  },
  'features raise the fee and combos are found'() {
    const s = G.fresh(1), h = s.holes[0], plain = G.rate(s, h).fee; s.sandbox = true;
    for (let y = 3; y <= 11; y++) for (let x = 13; x <= 21; x++) if (G.kind(s, x, y) !== 'green') G.paint(s, x, y, 'pond');
    assert.ok(G.rate(s, h).combos.some((c) => c.id === 'island')); assert.ok(G.rate(s, h).fee > plain);
    for (const [x, y] of [[12, 4], [13, 4], [12, 5], [13, 5]]) G.paint(s, x, y, 'bunker');
    G.review(s); assert.ok(s.combos.island && s.combos.dune);
  },
  'every stroke starts where the last one finished'() {
    const s = G.fresh(4); s.sandbox = true; for (let x = 9; x < 15; x++) G.paint(s, x, 7, 'pond');
    let wet = 0;
    for (const g of G.GUESTS) for (let i = 0; i < 20; i++) {
      const h = s.holes[0], r = G.simHole(s, h, g, s.wind); let from = mid(h.tee), n = 0;
      for (const shot of r.shots) {
        assert.deepEqual(shot.path[0].slice(0, 2), from); n += shot.end === 'rest' || shot.end === 'holed' ? 1 : 2;
        if (shot.end === 'rest') { from = [shot.x, shot.y]; assert.notEqual(G.lieAt(s, ...from), 'pond'); } else if (shot.end === 'water') wet++;
      }
      assert.ok(r.score <= 8); if (r.holed) assert.equal(r.score, n); else assert.equal(r.score, 8);
    }
    assert.ok(wet > 0, 'the pond catches someone');
  },
  'better golfers score lower'() {
    const s = G.fresh(2), total = (k) => { let n = 0; for (let i = 0; i < 300; i++) n += G.simHole(s, s.holes[0], { carry: k, control: k, putting: k }).score; return n / 300; };
    const weak = total(35), strong = total(90); assert.ok(weak > strong + 0.5, `${weak} against ${strong}`);
  },
  'a full-power estimate matches the real shot'() {
    const s = G.fresh(1), h = s.holes[0]; s.plots.fill(1); s.grid.fill('fairway');
    G.CLUBS.forEach((c, i) => { if (c.putt) return; const shot = G.strike(s, h, [3.5, 30.5], 0, i, 1), far = shot.x - 3.5; assert.ok(Math.abs(far - G.reach(c, 1, 'fairway')) < 0.35, `${c.name} ${far}`); });
  },
  'guests pay, and the books add up'() {
    const s = G.fresh(5), w = G.world(s), start = s.money; for (let i = 0; i < 3000; i++) G.tick(w, 0.05);
    const sum = Object.values(s.year).reduce((a, b) => a + b, 0); assert.ok(s.year.fees > 0); assert.ok(Math.abs(s.money - start - sum) < 1e-6); assert.ok(s.month >= 3);
  },
  'a busy course stays fast'() {
    const s = G.fresh(6); s.sandbox = true; s.guests.forEach((g) => { g.known = true; }); for (const [a, b] of [[[21, 8], [21, 17]], [[19, 19], [9, 19]], [[7, 17], [7, 10]]]) assert.ok(G.addHole(s, a, b).ok);
    const w = G.world(s), t = Date.now(); for (let i = 0; i < 1800; i++) G.tick(w, 0.05); assert.ok(Date.now() - t < 2000, `${Date.now() - t} ms`);
  },
  'contests rank everyone and pay a repeat win less'() {
    const s = G.fresh(7); s.sandbox = true; G.addHole(s, [21, 8], [21, 17]); G.addHole(s, [19, 19], [9, 19]); s.sandbox = false; s.money = 9000;
    assert.notEqual(G.barred(s, G.CONTESTS[1]), '', 'win the first one first');
    const e = G.enterContest(s, G.CONTESTS[0]), r = G.settleContest(s, e, 'You', [1, 1, 1]); assert.equal(r.place, 1); assert.equal(r.prize, 1200); assert.equal(r.table.length, 6);
    assert.equal(G.enterContest(s, G.CONTESTS[0]).ok, false, 'one a month'); s.month++; assert.equal(G.settleContest(s, G.enterContest(s, G.CONTESTS[0]), 'You', [1, 1, 1]).prize, 300);
  },
  'stars are awarded when every goal is met'() {
    const s = G.fresh(8); s.sandbox = true; G.addHole(s, [21, 8], [21, 17]); G.addHole(s, [19, 19], [9, 19]); for (let x = 1; x < 5; x++) G.paint(s, x, 9, 'vending');
    s.campaigns = 2; s.yearSales = 7999; G.review(s); assert.equal(s.rank, 0); s.yearSales = 8000; G.review(s); assert.equal(s.rank, 1); assert.ok(s.open.includes('proshop'));
  },
  'the clubhouse takes furniture that leaves a way through'() {
    const s = G.fresh(10), before = s.money;
    assert.ok(G.furnish(s, 'table2', 4, -4).ok); assert.equal(s.money, before - G.KINDS.table2.cost);
    assert.equal(G.furnish(s, 'plant', 5, -4).ok, false, 'the table is two tiles long'); assert.equal(G.furnish(s, 'plant', 3, -1).ok, false, 'that is a doorway'); assert.equal(G.furnish(s, 'plant', 9, -2).ok, false, 'that is outside');
    assert.equal(G.furnish(s, 'bakery', 2, -3).ok, false, 'still locked'); s.hearts = 6; assert.ok(G.unlock(s, 'bakery').ok); assert.equal(s.hearts, 0); assert.ok(G.furnish(s, 'bakery', 2, -3).ok);
    s.sandbox = true; for (const x of [0, 1, 2]) assert.ok(G.furnish(s, 'plant', x, -2).ok); assert.equal(G.furnish(s, 'plant', 3, -2).ok && G.furnish(s, 'plant', 4, -2).ok && G.furnish(s, 'plant', 5, -1).ok, false, 'the course door is walled in');
    const plant = G.itemAt(s, 0, -2), moved = G.shift(s, plant, 6, -6); assert.ok(moved.ok); assert.equal(G.itemAt(s, 0, -2), undefined);
  },
  'a bigger hall costs more and keeps everything'() {
    const s = G.fresh(11), n = s.hall.items.length; s.money = 20000; assert.ok(G.expand(s).ok); assert.equal(s.money, 17000); assert.deepEqual(G.hallSize(s), [10, 7]); assert.equal(s.hall.items.length, n);
    assert.equal(G.expand(s).ok, false, 'needs a star'); s.rank = 4; s.money = 99999; while (G.nextSize(s)) assert.ok(G.expand(s).ok); assert.deepEqual(G.hallSize(s), [16, 10]);
  },
  'plants and combos raise prices in the hall'() {
    const s = G.fresh(12); s.sandbox = true; s.open = Object.keys(G.KINDS); G.furnish(s, 'bakery', 2, -3); const plain = G.worth(s, G.itemAt(s, 2, -3)).price;
    G.furnish(s, 'plant', 1, -3); assert.ok(G.worth(s, G.itemAt(s, 2, -3)).price > plain); G.furnish(s, 'cone', 2, -5); G.furnish(s, 'cone', 5, -4); G.furnish(s, 'table2', 3, -4); G.review(s); assert.ok(s.combos.court, 'food court');
  },
  'guests use every part of the hall and never cross a wall'() {
    const s = G.fresh(13), w = G.world(s), seen = new Set(); s.sandbox = true; s.hearts = 0; s.rank = 2; s.hall.level = 2; s.open = Object.keys(G.KINDS); s.guests.forEach((g) => { g.known = true; g.away = 1; });
    for (const [k, x, y, f] of [['cone', 2, -8], ['bakery', 4, -8], ['table2', 2, -5], ['table4', 5, -4], ['mat', 8, -8], ['books', 7, -8]]) { const r = G.furnish(s, k, x, y, f); assert.ok(r.ok, `${k}: ${r.why}`); }
    const was = new Map(); let bad = '';
    for (let n = 0; n < 9000; n++) { G.tick(w, 0.05); for (const p of w.on) { seen.add(p.mode); if (p.item) seen.add(p.item.k); const o = was.get(p), c = [Math.floor(p.x), Math.floor(p.y)]; if (o && G.inHall(s, ...o) !== G.inHall(s, ...c) && !G.doorway(s, ...(G.inHall(s, ...o) ? o : c))) bad = `${o} to ${c}`; was.set(p, c); } }
    assert.equal(bad, '', 'walked through a wall'); for (const q of ['sit', 'practice', 'soda', 'cone', 'bakery', 'mat', 'books', 'sofa']) assert.ok(seen.has(q), q); assert.ok(w.on.length < 15); assert.ok(s.guests[0].visits > 1);
  },
  'an old save swaps its clubhouse for the new hall'() {
    const s = G.fresh(14); delete s.hall; s.open = ['rough']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s.grid[G.at(x, y)] = 'club';
    const r = G.restore(JSON.stringify(s)); assert.ok(r); assert.equal(r.grid[0], 'rough'); assert.equal(r.hall.level, 0); assert.ok(r.open.includes('soda'));
  },
  'turf wears, lowers the fee, and can be mended or tended'() {
    const s = G.fresh(20), h = s.holes[0], full = G.fee(s, h); h.wear = 50; assert.ok(G.fee(s, h) < full * 0.75); const was = s.money, cost = G.mendCost(s, h);
    assert.ok(G.mendHole(s, h.id).ok); assert.equal(h.wear, 0); assert.equal(s.money, was - cost); h.wear = 50; G.hire(s, 'green'); const w = G.world(s); w.s.guests.forEach((g) => { g.away = 1e9; }); for (let i = 0; i < 3600; i++) G.tick(w, 0.05); assert.ok(h.wear < 15, `${h.wear}`);
  },
  'shops run out, and a stall hand fills them at a cost'() {
    const s = G.fresh(21), q = G.shelves(s)[0]; for (let i = 0; i < G.SHELF; i++) G.sell(s, q); assert.equal(G.stockOf(s, q), 0);
    s.guests.forEach((g) => { g.away = 1e9; }); const w = G.world(s), run = (n) => { for (let i = 0; i < n; i++) G.tick(w, 0.05); }; run(400); assert.equal(G.stockOf(s, q), 0, 'nobody to do it'); G.hire(s, 'hand'); run(1800); assert.ok(G.stockOf(s, q) > G.SHELF - 3); assert.ok(s.year.stock < 0); delete s.stock[`${q.x},${q.y}`];
    G.sell(s, q); const moved = G.shift(s, G.itemAt(s, q.x, q.y), 5, -4); assert.ok(moved.ok, moved.why); assert.equal(G.stockOf(s, moved.item), G.SHELF - 1, 'moving is not a free refill');
  },
  'training gets dearer, needs the right room, and stops at a limit'() {
    const s = G.fresh(22), i = 7; s.hearts = 999; assert.equal(G.lesson(s, i, 'carry').why, 'Needs a driving net'); s.sandbox = true; G.furnish(s, 'net', 5, -4); s.open.push('net'); assert.ok(G.furnish(s, 'net', 5, -4).ok); s.sandbox = false;
    const low = G.lesson(s, i, 'control').hearts, high = G.lesson(s, i, 'carry').hearts; assert.ok(high > low * 3); while (G.train(s, i, 'carry').ok); while (G.train(s, i, 'control').ok); assert.equal(s.guests[i].carry, 99); assert.equal(s.guests[i].control, 72, 'not everyone can do everything');
  },
  'every golfer can reach their limits, and talents change shots'() {
    const s = G.fresh(23); G.GUESTS.forEach((g, i) => { for (const k of ['carry', 'control', 'putting']) assert.ok(g.caps[k] >= s.guests[i][k], `${g.name} ${k}`); assert.ok(G.KINDS[g.fav].shop, g.fav); assert.equal(G.WISHES[i].length, G.isTown(i) ? 2 : 3); });
    const putt = { lie: 'green', gap: 10, yards: 300 }; assert.ok(G.player(s, 1).make(putt).putting > s.guests[1].putting); const lively = G.player(s, 3, true).rating, calm = G.player(s, 3).rating; assert.ok(lively > calm + 8); s.guests[3].rest = 9; assert.ok(G.player(s, 3, true).rating < lively);
  },
  'copying a hole is worth less than a new idea'() {
    const s = G.fresh(24); s.sandbox = true; G.addHole(s, [3, 12], [3, 18]); G.addHole(s, [8, 12], [8, 18]); G.addHole(s, [13, 12], [13, 16]); const [, a, b, c] = s.holes.map((h) => G.rate(s, h)); assert.equal(a.same, 0); assert.equal(b.same, 1); assert.equal(c.same, 0);
  },
  'wishes come in chapters and end in a life membership'() {
    const s = G.fresh(25), g = s.guests[3]; g.joy = 80; g.chapter = 1; G.review(s); assert.equal(g.request, 1); G.playedFor(s, 3, G.CONTESTS[0], { place: 1 }); G.review(s); assert.equal(g.chapter, 2); G.review(s); G.review(s); assert.equal(g.chapter, 3); assert.equal(g.life, 1); assert.ok(g.story.length >= 3);
  },
  'a wish for one trophy is not granted by another'() {
    const s = G.fresh(29), g = s.guests[7], c = (id) => G.CONTESTS.find((q) => q.id === id); g.known = true; g.joy = 90; g.chapter = 2; s.won.D = 1; G.playedFor(s, 7, c('F'), { place: 1 }); G.review(s); G.review(s); assert.equal(g.chapter, 2); G.playedFor(s, 7, c('D'), { place: 1 }); G.review(s); assert.equal(g.chapter, 3);
  },
  'every event can be answered, and one answer is always affordable'() {
    for (const id of Object.keys(G.EVENTS)) for (let n = 0; n < 3; n++) {
      const s = G.fresh(26); s.hearts = 20; s.guests.forEach((g) => { g.joy = 75; }); G.hire(s, 'green'); G.hire(s, 'green'); s.money = id === 'rescue' ? -900 : 9000; G.happen(s, id); const v = G.eventView(s); if (!v.choices[n]) continue; assert.ok(v.title && v.text && !/undefined|NaN/.test(v.text + JSON.stringify(v.choices)), id);
      assert.ok(G.choose(s, n).ok, id); assert.equal(s.event, null); assert.ok(Number.isFinite(s.money) && s.hearts >= 0); if (id === 'rescue' && n === 0) assert.ok(s.money > 0);
      const poor = G.fresh(27); poor.money = -50; poor.hearts = 0; poor.guests.forEach((g) => { g.joy = 75; }); poor.sandbox = true; G.hire(poor, 'green'); G.hire(poor, 'green'); poor.sandbox = false; G.happen(poor, id); assert.ok(G.eventView(poor).choices.some((c) => !c.off), id);
    }
  },
  'a running club from before this update gets staff'() {
    const s = G.fresh(28); s.month = 30; for (const k of ['staff', 'stock', 'carry', 'dear', 'event', 'lastEvent', 'heat', 'awards', 'crew', 'honours', 'rivals']) delete s[k]; delete s.holes[0].rounds; s.open = s.open.filter((k) => k !== 'birch'); s.guests.forEach((g) => { delete g.story; delete g.chapter; g.request = 2; }); delete s.holes[0].wear; s.won = { F: 1 };
    const r = G.restore(JSON.stringify(s)); assert.ok(r); assert.ok(r.staff.green >= 1 && r.staff.hand >= 1); assert.equal(r.guests[0].chapter, 1); assert.equal(r.holes[0].wear, 0); assert.ok(r.open.includes('birch')); assert.equal(r.awards.length, 0); const w = G.world(r); for (let i = 0; i < 1000; i++) G.tick(w, 0.05); assert.ok(Number.isFinite(r.money));
  },
  'better design earns a better grade, and the advice works'() {
    const s = G.fresh(30), h = s.holes[0], was = G.design(s, h), fee = G.fee(s, h); s.sandbox = true; assert.equal(was.tips.length, 3); assert.ok(was.tips.every((t) => t.gain > 0 && !/undefined|NaN/.test(t.text)));
    const L = (a, b, k) => assert.ok(G.lay(s, G.box(a, b).map(([x, y]) => [x, y, k])).ok, k); L([11, 4], [12, 5], 'bunker'); L([10, 8], [14, 8], 'fairway'); L([19, 5], [20, 6], 'pond'); L([15, 9], [16, 9], 'flowers'); L([9, 4], [10, 4], 'birch'); L([20, 8], [20, 9], 'heather'); L([14, 9], [14, 10], 'rock'); L([16, 4], [18, 5], 'green');
    const now = G.design(s, h); assert.ok(now.score > was.score + 15, `${was.score} to ${now.score}`); assert.ok(G.fee(s, h) > fee); assert.ok(G.atLeast('S', 'A') && !G.atLeast('C', 'B'));
  },
  'crossing holes are unsafe and twins lack variety'() {
    const s = G.fresh(31); s.sandbox = true; G.addHole(s, [3, 12], [14, 20]); G.addHole(s, [14, 13], [4, 20]); const [, a, b] = s.holes.map((h) => G.design(s, h)); assert.ok(a.parts.safety.score < 60 && b.parts.safety.score < 60); assert.ok(/crosses hole/.test(a.parts.safety.tip));
    const t = G.fresh(32); t.sandbox = true; G.addHole(t, [3, 12], [3, 18]); G.addHole(t, [8, 12], [8, 18]); assert.ok(G.design(t, t.holes[2]).parts.variety.score < 40);
  },
  'a preview says what will happen and changes nothing'() {
    const s = G.fresh(33), h = s.holes[0], before = JSON.stringify(s), cells = [[12, 5, 'bunker'], [13, 5, 'bunker']], [q] = G.whatIf(s, cells), p = G.preview(s, [3, 12], [13, 17]); assert.equal(JSON.stringify(s), before);
    assert.equal(G.lay(s, cells).cost, 40); assert.equal(G.design(s, h).score, q.now.score); assert.equal(G.fee(s, h), q.now.fee); assert.ok(p.ok && p.fee > 0 && p.earns > 0); const money = s.money; G.addHole(s, [3, 12], [13, 17]); assert.equal(money - s.money, p.cost); assert.equal(G.design(s, s.holes[1]).grade, p.design.grade);
  },
  'terrain drafts connect corners, fill only single gaps and respect the eraser'() {
    const s = G.fresh(34); s.grid.fill('rough'); s.rev++;
    const marks = new Map(), mark = (x, y, on = true) => marks.set(G.at(x, y), on);
    mark(10, 14); mark(11, 15);
    const before = JSON.stringify(s), corner = G.landscape(s, 'pond', marks);
    assert.equal(corner.cells.length, 3); assert.equal(corner.filled.size, 1); assert.equal(corner.cost, 90);
    assert.equal(JSON.stringify(s), before);
    marks.set([...corner.filled][0], false); assert.equal(G.landscape(s, 'pond', marks).cells.length, 2);
    marks.clear();
    for (const [x, y] of G.box([9, 14], [11, 16])) if (x !== 10 || y !== 15) mark(x, y);
    const pool = G.landscape(s, 'pond', marks); assert.ok(pool.filled.has(G.at(10, 15))); assert.equal(pool.cost, 270);
    mark(10, 15, false); assert.equal(G.landscape(s, 'pond', marks).cells.length, 8);
    marks.delete(G.at(10, 15)); marks.delete(G.at(10, 14));
    assert.equal(G.landscape(s, 'pond', marks).cells.length, 7, 'a channel is not a hole');
    mark(10, 14); s.grid[G.at(10, 15)] = 'pine'; assert.equal(G.landscape(s, 'pond', marks).cells.length, 8);
    s.grid[G.at(10, 15)] = 'rough'; s.money = pool.cost - 1;
    assert.ok(!G.buildLandscape(s, pool).ok); assert.equal(G.kind(s, 9, 14), 'rough');
    s.money++; assert.ok(G.buildLandscape(s, pool).ok); assert.equal(s.money, 0); assert.deepEqual(s.grid, pool.trial.grid);
  },
  'landscape previews preserve protected tiles and price all slope changes'() {
    const s = G.fresh(45), h = s.holes[0], marks = new Map([h.tee, h.cup, [12, 14], [16, 14]].map((p) => [G.at(...p), true]));
    s.grid[G.at(12, 14)] = 'vending'; s.grid[G.at(16, 14)] = 'rough'; s.rev++;
    for (const k of ['fairway', 'green', 'bunker', 'flowers', 'pine']) {
      const p = G.landscape(s, k, marks); assert.deepEqual(p.cells, [[16, 14, k]]); assert.equal(p.cost, G.KINDS[k].cost);
    }
    const single = new Map([[G.at(16, 14), true]]);
    assert.ok(G.buildLandscape(s, G.landscape(s, 'raise', single)).ok);
    const before = JSON.stringify(s), hill = G.landscape(s, 'raise', single);
    assert.ok(hill.filled.size > 0); assert.equal(JSON.stringify(s), before);
    const money = s.money; assert.ok(G.buildLandscape(s, hill).ok); assert.equal(money - s.money, hill.cost); assert.deepEqual(s.high, hill.trial.high);
    assert.equal(G.landscape(s, 'pond', single).cells.length, 0);
  },
  'areas and stamps cost what they quote and leave tees alone'() {
    const s = G.fresh(34), q = G.quote(s, G.box([5, 5], [7, 7]).map(([x, y]) => [x, y, 'pond'])); assert.equal(q.cells.length, 8, 'not the tee'); s.money = q.cost - 1; assert.equal(G.lay(s, q.cells).ok, false); assert.equal(G.kind(s, 5, 5), 'rough'); s.money = 900; assert.ok(G.lay(s, q.cells).ok); assert.equal(s.money, 900 - q.cost);
    const c = G.copyArea(s, [5, 5], [7, 6]); assert.equal(c.cells.length, 5); const t = G.turned(c); assert.deepEqual([t.w, t.h], [2, 3]); assert.deepEqual(G.turned(G.turned(G.turned(t))).cells.map(String).sort(), c.cells.map(String).sort()); assert.ok(G.lay(s, G.placed(c, [3, 17])).ok); assert.equal(G.copyArea(s, [0, 20], [1, 21]), null);
    assert.equal(G.paint(s, 9, 18, 'bridge').ok, false, 'needs water');
  },
  'buildings move with their stock'() {
    const s = G.fresh(35); G.paint(s, 9, 15, 'vending'); const q = { x: 9, y: 15 }; G.sell(s, q); G.sell(s, q); const m = s.money, r = G.relocate(s, [9, 15], [11, 15]); assert.ok(r.ok); assert.equal(m - s.money, r.cost); assert.equal(G.kind(s, 9, 15), 'rough'); assert.equal(G.stockOf(s, { x: 11, y: 15 }), G.SHELF - 2); assert.equal(G.relocate(s, [11, 15], ...[s.holes[0].tee]).ok, false);
  },
  'holes can be named and played in any order'() {
    const s = G.fresh(36); s.sandbox = true; G.addHole(s, [3, 12], [13, 17]); const [a, b] = s.holes.map((h) => h.id); G.rename(s, b, '  Old <Tom>  '); assert.equal(G.called(s, s.holes[1]), 'Old Tom'); assert.ok(G.reorder(s, b, -1).ok); assert.deepEqual(s.holes.map((h) => h.id), [b, a]); assert.equal(G.reorder(s, b, -1).ok, false); assert.ok(G.suggest(s, s.holes[0]).length > 3);
  },
  'good design is rewarded once, and stars ask for it'() {
    const s = G.fresh(37); s.sandbox = true; for (const [x, y] of [[11, 4], [12, 4], [11, 5], [12, 5]]) G.paint(s, x, y, 'bunker'); for (let x = 9; x < 17; x++) { G.paint(s, x, 9, 'flowers'); G.paint(s, x, 3, x % 2 ? 'birch' : 'heather'); } G.lay(s, G.box([10, 8], [14, 8]).map(([x, y]) => [x, y, 'fairway'])); G.paint(s, 20, 6, 'pond'); G.paint(s, 20, 7, 'pond');
    assert.ok(G.atLeast(G.design(s, s.holes[0]).grade, 'B'), G.design(s, s.holes[0]).grade); G.review(s); assert.ok(s.open.includes('ginkgo')); const n = s.awards.length, h = s.hearts; G.review(s); assert.equal(s.awards.length, n); assert.equal(s.hearts, h); s.rank = 1; assert.ok(G.goals(s).some((g) => /graded B/.test(g.text) && g.have >= 1));
  },
  'overworked staff lose heart and leave, and nobody works two jobs'() {
    const s = G.fresh(40); s.sandbox = true; assert.ok(G.hire(s, 'hand', 0).ok); assert.ok(!G.hire(s, 'hand', 0).ok); assert.ok(G.hire(s, 'coach', 1).ok); assert.ok(!G.hire(s, 'coach', 0).ok);
    let news = []; for (let i = 0; i < 12 && s.staff.hand; i++) { s.crew.find((c) => c.job === 'hand').busy = G.MONTH; news.push(...G.reviewCrew(s)); } assert.equal(s.staff.hand, 0); assert.ok(news.some((n) => n.title.includes('quit')));
    const calm = G.fresh(41); calm.sandbox = true; G.hire(calm, 'green', 4); for (let i = 0; i < 20; i++) { calm.crew[0].busy = G.MONTH; G.reviewCrew(calm); } assert.equal(calm.staff.green, 1);
  },
  'a tie for the lead goes to a playoff, and rivals remember'() {
    const s = G.fresh(42); s.sandbox = true; G.addHole(s, [3, 12], [13, 17]); G.addHole(s, [20, 5], [20, 12]); const c = G.CONTESTS[0], e = G.enterContest(s, c), ours = e.field[1].scores.slice(); e.field.forEach((q, i) => { if (i !== 1) q.scores = q.scores.map(() => 12); });
    assert.deepEqual(G.level(e, ours).map((q) => q.name), [e.field[1].name]); e.ours = ours; assert.equal(G.sudden(s, e, 99), false); const r = G.settleContest(s, e, 'You', ours); assert.equal(r.table[0].name, e.field[1].name); assert.equal(r.place, 2);
    assert.equal(s.rivals[e.field[1].name].wins, 1); assert.equal(s.honours.at(-1).ours, false);
  },
  'a visiting tour closes the course and the contests'() {
    const s = G.fresh(43); s.sandbox = true; s.shut = 2; assert.ok(G.barred(s, G.CONTESTS[0])); G.endMonth(s); assert.equal(s.shut, 1); s.event = null; G.endMonth(s); assert.equal(s.shut, 0);
  },
  'holes that look alike count as copies even at another length'() {
    const s = G.fresh(44), a = { par: 4, yards: 330, way: [0, 10], near: { oak: 4 } }; void s; assert.ok(G.alike(a, { ...a, yards: 372 }) >= 0.72); assert.ok(G.alike(a, { ...a, way: [10, 0], near: { pond: 5 } }) < 0.72);
  },
  'older saves without staff names or scoring averages still work'() {
    const s = G.fresh(45); s.holes[0].played = 40; s.holes[0].strokes = 200; delete s.holes[0].form; delete s.crew; delete s.rivals; delete s.honours; s.staff = { green: 1, hand: 9, coach: 1 }; const r = G.restore(JSON.stringify(s));
    assert.equal(r.holes[0].form, 5); assert.equal(r.staff.green, 1); assert.equal(r.staff.hand, 5); assert.ok(G.design(r, r.holes[0]).grade); const w = G.world(r); for (let i = 0; i < 400; i++) G.tick(w, 0.05);
  },
  'no golfer shares a name with a score, a rival or the staff, and old saves are renamed'() {
    const names = G.GUESTS.map((g) => g.name), others = [...G.RIVALS, ...Object.values(G.POOL).flat()].map((q) => q.name); assert.equal(new Set([...names, ...others]).size, names.length + others.length); assert.ok(!names.some((n) => /^par\b|bogey|birdie|eagle|albatross/i.test(n)));
    const s = G.fresh(46); s.honours = [{ month: 1, contest: 'Meadow Cup', who: 'Birdie', ours: true, total: 9 }]; s.guests[0].story.push([1, 'Took putting lessons from Par 3']); const r = G.restore(JSON.stringify(s)); assert.equal(r.honours[0].who, 'Robin'); assert.equal(r.guests[0].story.at(-1)[1], 'Took putting lessons from Trey');
  },
  'a dangerous hole is held at B'() {
    const s = G.fresh(50); s.sandbox = true; G.addHole(s, [11, 2], [12, 14]); for (const h of s.holes) { const d = G.design(s, h); assert.ok(d.parts.safety.score <= 60); assert.ok(d.score <= 79 && !G.atLeast(d.grade, 'A')); }
    G.removeHole(s, s.holes[1].id); assert.ok(G.design(s, s.holes[0]).parts.safety.score > 60);
  },
  'the forecast comes true, and rain shortens the run'() {
    const s = G.fresh(51); const next = G.forecast(s, 1); s.month = 1; s.clock = 0.5; assert.equal(G.skyId(s), next[1]); assert.ok(G.SKIES[G.upNext(s)]); assert.equal(G.forecast(s, 400).length, 3);
    assert.ok(G.reach(G.CLUBS[0], 1, 'tee', 'fairway', G.SKIES.rain.soil) < G.reach(G.CLUBS[0], 1, 'tee', 'fairway', 1)); const r = s.rng; G.forecast(s, 9); assert.equal(s.rng, r, 'looking ahead changes nothing');
  },
  'golfers become friends or rivals, and a cup stirs rivals'() {
    const s = G.fresh(52); let news = []; for (let i = 0; i < 60; i++) news.push(...G.warm(s, 1, 7, 1)); assert.deepEqual(G.friends(s, 1), []); s.guests[7].known = true; assert.deepEqual(G.friends(s, 1), [7]); assert.equal(news.length, 1);
    s.guests[8].known = true; G.warm(s, 3, 8, -60); const q = s.guests[8], was = q.carry + q.control + q.putting, c = G.CONTESTS[0], says = G.aftermath(s, 3, c, { place: 1, table: [{ name: 'Robin', ours: true }, { name: 'Marlow' }] }); assert.ok(says.length); assert.equal(q.carry + q.control + q.putting, was + 2);
  },
  'losing twice to one rival starts a grudge, and beating them ends it'() {
    const s = G.fresh(53), c = G.CONTESTS[0], lose = { place: 2, table: [{ name: 'Marlow' }, { name: 'Robin', ours: true }] }; G.aftermath(s, 3, c, lose); assert.ok(!s.guests[3].nemesis); G.aftermath(s, 3, c, lose); assert.equal(s.guests[3].nemesis, 'Marlow'); const h = s.hearts; G.aftermath(s, 3, c, { place: 1, table: [{ name: 'Robin', ours: true }, { name: 'Marlow' }] }); assert.equal(s.guests[3].nemesis, ''); assert.equal(s.hearts, h + 5);
  },
  'word spreads star by star, one campaign a month'() {
    const s = G.fresh(54); s.money = 1e6; s.hearts = 1e4; for (let i = 0; i < 12; i++) { s.month = i; assert.ok(G.campaign(s, 'flyer').ok); assert.ok(!G.campaign(s, 'flyer').ok); } assert.equal(s.guests.slice(0, G.CLUB).filter((g) => g.known).length, G.FAME[0]); assert.ok(G.people(s) <= G.CROWD[0]); s.rank = 4; s.month = 20; G.campaign(s, 'film'); assert.ok(s.guests.filter((g) => g.known).length > G.FAME[0]);
  },
  'big cups open with stars, rivals carry their story, and records stand'() {
    const s = G.fresh(55); s.money = 1e6; for (let i = 0; i < 4; i++) s.holes.push({ ...s.holes[0], id: 90 + i }); s.won = { F: 1, E: 1 }; assert.ok(G.barred(s, G.CONTESTS[2]).includes('★')); s.rank = 1; assert.equal(G.barred(s, G.CONTESTS[2]), '');
    const e = G.enterContest(s, G.CONTESTS[0]); assert.ok(e.field.every((q) => q.about)); assert.equal(e.winds.length, 3); G.settleContest(s, e, 'You', [3, 3, 3]); assert.ok(s.records.F.total <= 9); assert.ok(s.holes[0].record.score <= 3);
  },
  'a laurel is won once a year after five stars'() {
    const s = G.fresh(56); s.rank = 5; s.month = 50; s.yearSales = 9e5; s.moods = Array(8).fill(95); s.honours.push({ month: 49, contest: 'Forest Championship', who: 'Robin', ours: true, total: 30 }); const was = G.course; G.course = () => ({ score: 95, grade: 'S' }); try { G.review(s); assert.equal(s.laurels.length, 1); G.review(s); assert.equal(s.laurels.length, 1); assert.deepEqual(G.goals(s), []); s.month = 60; assert.ok(G.goals(s).length); } finally { G.course = was; }
  },
  'staff workload is averaged, and a year of service earns a promotion'() {
    const s = G.fresh(57); s.sandbox = true; G.hire(s, 'green', 0); const c = s.crew[0]; for (const b of [1, 0, 0]) { c.busy = b * G.MONTH; G.reviewCrew(s); } assert.ok(Math.abs(c.load - 1 / 3) < 0.01); assert.ok(!G.promoteCrew(s, 'green', 0).ok); s.month = 12; const pay = G.payroll(s); assert.ok(G.promoteCrew(s, 'green', 0).ok); assert.ok(G.payroll(s) > pay);
  },
  'each group comes for its own style of hole'() {
    const s = G.fresh(60); s.sandbox = true; assert.equal(G.GUESTS.length, 44); assert.equal(G.GROUPS.length, 6); G.GROUPS.forEach((q, n) => assert.equal(G.GUESTS.filter((g) => g.group === n).length, 5));
    assert.equal(G.styleOf(s, s.holes[0]).id, ''); const was = G.interest(s, 0); for (let x = 8; x < 16; x++) G.paint(s, x, 8, 'pond'); assert.equal(G.styleOf(s, s.holes[0]).id, 'water'); assert.ok(G.interest(s, 0) > was); assert.equal(G.suits(s, s.holes[0], 14), 9); assert.equal(G.suits(s, s.holes[0], 19), 0); assert.equal(G.suits(s, s.holes[0], 0), 0);
    for (let x = 8; x < 16; x++) G.paint(s, x, 9, 'heather'); assert.equal(G.styleOf(s, s.holes[0]).id, '', 'a bit of everything has no style');
    for (const s2 of G.GUESTS) assert.equal(G.GUESTS.filter((g) => g.name === s2.name).length, 1, s2.name);
  },
  'customers arrive by invitation, word of mouth and cups, up to what the stars allow'() {
    const s = G.fresh(61); s.money = 1e6; s.hearts = 100; const r = G.invite(s, 5); assert.ok(r.ok); assert.equal(r.met.length, 1, 'only one junior likes a course this plain'); assert.ok(!G.invite(s, 2).ok, 'one campaign a month');
    s.rank = 1; s.guests.forEach((g, i) => { if (i < 10) { g.known = true; g.joy = 95; } }); const n = G.people(s); let news = []; for (let i = 0; i < 4; i++) news.push(...G.townMonth(s)); assert.ok(G.people(s) > n); assert.ok(news.some((q) => /brought/.test(q.title)));
    for (let i = 0; i < 60; i++) G.townMonth(s); assert.ok(G.people(s) <= G.CROWD[1]);
    const t = G.fresh(62); t.money = 1e6; t.won.F = 1; const before = G.people(t), says = G.playedFor(t, 1, G.CONTESTS[0], { place: 1 }); assert.equal(G.people(t), before + 2); assert.ok(says.some((q) => /read about it/.test(q)));
  },
  'unhappy townsfolk stop coming, and club golfers never do'() {
    const s = G.fresh(63), g = s.guests[14]; g.known = true; g.visits = 5; s.guests[0].joy = 0; s.guests[0].visits = 5; for (let i = 0; i < 3; i++) { g.joy = 5; s.guests[0].joy = 0; G.townMonth(s); } assert.equal(g.known, false); assert.ok(!G.ready(s).includes(14)); assert.ok(s.guests[0].known); s.month = 9; assert.ok(G.ready(s).includes(14));
  },
  'a star can be earned with customers instead of sales'() {
    const s = G.fresh(64); s.sandbox = true; for (const [a, b] of [[[21, 8], [21, 17]], [[19, 19], [9, 19]]]) G.addHole(s, a, b); for (let x = 1; x < 5; x++) G.paint(s, x, 20, 'vending'); s.campaigns = 2; G.review(s); assert.equal(s.rank, 0);
    s.guests.forEach((g, i) => { g.known = i < 9; }); G.review(s); assert.equal(s.rank, 1); assert.equal(s.party, 1); assert.ok(s.tale.length);
  },
  'scores sit near par, and holes in one are rare'() {
    const s = G.fresh(65); s.sandbox = true; G.addHole(s, [20, 18], [14, 18]); const h = s.holes[1], play = (k, n = 1500) => { let t = 0, a = 0; for (let i = 0; i < n; i++) { const q = G.simHole(s, h, { carry: k, control: k, putting: k }).score; t += q; a += q === 1; } return [t / n - G.rate(s, h).par, a / n]; };
    const good = play(85), weak = play(45); assert.ok(good[0] > -0.9 && good[0] < 0.1, `good ${good}`); assert.ok(weak[0] > good[0] + 0.5, `weak ${weak}`); assert.ok(good[1] < 0.06, `aces ${good[1]}`);
  },
  'the caddie weighs every plan and says why'() {
    const s = G.fresh(66), h = s.holes[0], seen = new Set(), rng = s.rng; s.sandbox = true; for (let x = 12; x < 15; x++) for (let y = 5; y < 9; y++) G.paint(s, x, y, 'pond');
    for (const k of [40, 60, 80, 95]) for (const [x, y] of [[6.5, 6.5], [9.5, 6.5], [11.5, 7.5], [15.3, 7.5]]) { const t = G.advise(s, h, [x, y], { carry: k, control: k, putting: k }, 0, [0, 0], 0); seen.add(t.plan); assert.equal(Object.keys(t.scores).length, 3); assert.ok(t.why.length > 10 && !/undefined|NaN/.test(t.why)); }
    assert.ok(seen.size > 1, [...seen].join()); assert.equal(s.rng, rng, 'asking changes nothing');
  },
  'averages are true averages from the first round'() {
    const s = G.fresh(67), w = G.world(s); for (let i = 0; i < 2500; i++) G.tick(w, 0.05); const h = s.holes[0]; assert.ok(h.played > 3 && h.played < 17, `played ${h.played}`); assert.ok(Math.abs(h.form - h.strokes / h.played) < 1e-6);
  },
  'volunteers help the greenkeepers without replacing them'() {
    const s = G.fresh(68); s.sandbox = true; G.addHole(s, [21, 8], [21, 17]); s.holes[0].wear = 50; s.holes[1].wear = 30; s.guests[5].life = 1; G.roles(s); assert.equal(s.holes[0].wear, 35); assert.equal(s.holes[1].wear, 30); assert.equal(G.scouted(s), 1); s.guests[8].life = 1; G.roles(s); assert.ok(G.scouted(s) > 1); assert.equal(s.holes[1].wear, 30);
  },
  'the suggested order is never worse, and keeps every hole'() {
    const s = G.fresh(69); s.sandbox = true; s.plots.fill(1); for (const [a, b] of [[[30, 30], [20, 30]], [[2, 9], [2, 21]], [[33, 3], [33, 16]], [[21, 8], [21, 17]], [[17, 20], [9, 20]], [[6, 19], [6, 11]]]) assert.ok(G.addHole(s, a, b).ok);
    const ids = s.holes.map((h) => h.id).sort().join(), q = G.bestOrder(s), was = G.course(s).score; assert.ok(q.gain > 0); assert.ok(G.tidy(s).ok); assert.equal(G.course(s).score, was + q.gain); assert.equal(s.holes.map((h) => h.id).sort().join(), ids); assert.ok(!G.tidy(s).ok);
  },
  'repeating one style wears thin'() {
    const s = G.fresh(70); s.sandbox = true; s.plots.fill(1); for (let x = 2; x < 34; x += 6) G.addHole(s, [x, 22], [x, 31]); const deck = (k) => { for (const h of s.holes.slice(1)) for (let y = 23; y < 30; y++) G.paint(s, h.tee[0] + 2, y, k(h)); return s.holes.slice(1).reduce((n, h) => n + G.design(s, h).parts.variety.score, 0); };
    const same = deck(() => 'pond'), kinds = ['pond', 'birch', 'flowers', 'heather', 'maple'], mixed = deck((h) => kinds[h.id % 5]); assert.ok(mixed > same + 50, `${mixed} against ${same}`);
  },
  'a save from before the townsfolk opens and plays on'() {
    const s = G.fresh(71), old = JSON.parse(JSON.stringify(s)); old.guests = old.guests.slice(0, 14); delete old.word; delete old.tale; const t = G.restore(JSON.stringify(old)); assert.ok(t); assert.equal(t.guests.length, 44); const w = G.world(t); for (let i = 0; i < 2000; i++) G.tick(w, 0.05); assert.ok(t.month >= 2 && Number.isFinite(t.money));
  },
  'a changed hole starts new records and keeps the old one as history'() {
    const s = G.fresh(80), h = s.holes[0]; h.played = 40; h.strokes = 160; h.form = 4; h.best = 3; G.record(s, h, 2, 'Robin'); const was = G.rate(s, h); s.grid[G.at(16, 6)] = 'green';
    assert.ok(G.moveHole(s, h.id, 'cup', [16, 6]).ok); assert.equal(h.record, undefined); assert.equal(h.played, 0); assert.equal(h.form, 0); assert.deepEqual([h.past.score, h.past.who, h.past.yards, h.past.par], [2, 'Robin', was.yards, was.par]); assert.ok(G.record(s, h, 5, 'Gus'));
  },
  'the club tells rounds from holes'() { const s = G.fresh(81), w = G.world(s); for (let i = 0; i < 3000; i++) G.tick(w, 0.05); const a = G.annals(s); assert.equal(a.rounds, s.guests.reduce((n, g) => n + g.visits, 0)); assert.equal(a.holes, s.holes[0].played); },
  'joy goals say what they need, and every month is written down'() {
    const s = G.fresh(82); s.rank = 4; assert.equal(G.goals(s).find((g) => g.joy).joy, 80); for (let i = 0; i < 3; i++) G.endMonth(s); assert.equal(s.log.length, 3); assert.equal(s.log[2].joy, s.moods[2]); assert.ok(s.log.every((q) => q.costs > 0 && Number.isFinite(q.sales)));
  },
  'warnings name the hole they mean'() {
    const s = G.fresh(83); s.sandbox = true; G.addHole(s, [2, 18], [13, 19]); const [a, b] = s.holes; G.rename(s, a.id, 'The Narrows'); assert.deepEqual(G.rate(s, b).twins, [a.id]); assert.match(G.design(s, b).parts.variety.tip, /The Narrows \(hole 1\)/);
  },
  'one heart is one heart'() { assert.equal(G.hearts(1), '1 heart'); assert.equal(G.hearts(2), '2 hearts'); assert.equal(G.hearts(0), '0 hearts'); },
  'holes can bend, and straighten again'() {
    const s = G.fresh(84); s.sandbox = true; G.addHole(s, [8, 20], [20, 20]); const h = s.holes[1], was = G.rate(s, h).yards; assert.ok(!G.bendHole(s, h.id, [9, 17]).ok, 'too near the tee'); assert.ok(!G.bendHole(s, h.id, [14, 20]).ok, 'no bend at all');
    assert.ok(G.bendHole(s, h.id, [14, 16]).ok); assert.ok(G.rate(s, h).yards > was + 50); assert.ok(G.offHole(h, 14.5, 16.5).off < 0.2); assert.equal(G.kind(s, 14, 16), 'fairway'); assert.equal(G.kind(s, 14, 20), 'rough', 'the old fairway grows over'); assert.ok(Math.abs(G.offHole(h, 14.5, 16.5).t - 0.5) < 0.08);
    const [x, y] = G.aimAt(h, mid(h.tee), 8); assert.ok(y < 18.5 && x < 17, 'the first shot goes to the corner'); assert.deepEqual(G.aimAt(h, mid(h.tee), 20), mid(h.cup)); assert.deepEqual(G.restore(JSON.stringify(s)).holes[1].bend, [14, 16]);
    assert.ok(G.bendHole(s, h.id, null).ok); assert.equal(G.rate(s, h).yards, was); assert.equal(G.kind(s, 14, 20), 'fairway');
  },
  'hills rise gently and leave water, buildings and the shore alone'() {
    const s = G.fresh(85); s.sandbox = true; s.plots.fill(1); const gentle = () => { for (let y = 0; y < 35; y++) for (let x = 0; x < 35; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) assert.ok(Math.abs(G.high(s, x, y) - G.high(s, x + a, y + b)) <= 1); };
    for (let i = 0; i < 5; i++) assert.ok(G.paint(s, 20, 22, 'raise').ok); assert.equal(G.high(s, 20, 22), 5); gentle(); assert.ok(!G.paint(s, 20, 22, 'raise').ok); assert.ok(!G.paint(s, 20, 23, 'pond').ok); assert.ok(!G.paint(s, 0, 20, 'raise').ok);
    G.paint(s, 30, 30, 'pond'); assert.ok(G.paint(s, 31, 30, 'raise').ok); assert.ok(!G.paint(s, 31, 30, 'raise').ok, 'water keeps its banks low'); assert.equal(G.high(s, 30, 30), 0); G.paint(s, 10, 30, 'vending'); assert.ok(!G.paint(s, 10, 30, 'raise').ok);
    for (let i = 0; i < 5; i++) G.paint(s, 20, 22, 'lower'); gentle(); assert.equal(G.high(s, 20, 22), 0); assert.ok(!G.paint(s, 20, 22, 'lower').ok);
    const t = G.fresh(86); t.money = 1000; const q = G.quote(t, [[20, 20, 'raise']]); assert.ok(G.lay(t, [[20, 20, 'raise']]).ok); assert.equal(t.money, 1000 - q.cost); assert.deepEqual(G.restore(JSON.stringify(t)).high, t.high); assert.equal(G.restore(JSON.stringify({ ...t, high: t.high.map(() => 99) })), null);
  },
  'uphill plays longer and downhill shorter'() {
    const make = (up, steps = 4) => { const s = G.fresh(87); s.sandbox = true; s.plots.fill(1); for (let n = 0; n < steps; n++) G.shape(s, G.box([15, 20], [23, 26]), 1); assert.ok(G.addHole(s, up ? [7, 23] : [19, 23], up ? [19, 23] : [7, 23]).ok); return [s, s.holes[1]]; }, far = ([s, h], dir) => Math.abs(G.strike(s, h, mid(h.tee), dir, 0, 1).x - mid(h.tee)[0]);
    const up = make(true), down = make(false), plain = far(make(true, 0), 0); assert.equal(G.climb(...up), 4); assert.equal(G.climb(...down), -4); assert.ok(far(up, 0) < plain - 0.5, 'up'); assert.ok(far(down, Math.PI) > plain + 0.5, 'down'); assert.ok(G.rate(...up).combos.some((c) => c.id === 'summit')); assert.ok(G.rate(...down).combos.some((c) => c.id === 'lookout'));
    for (const [s, h] of [up, down]) { let n = 0; for (let i = 0; i < 400; i++) n += G.simHole(s, h, { carry: 80, control: 80, putting: 80 }).score / 400; assert.ok(n < 5 && n > 3.2, `average ${n}`); }
  },
  'projects take time, cost hearts and last'() {
    const s = G.fresh(88); assert.match(G.projectOff(s, G.PROJECTS[0]), /★/); s.rank = 2; s.money = 50000; s.hearts = 90; assert.ok(G.startProject(s, 'drains').ok); assert.equal(s.hearts, 45); assert.ok(!G.startProject(s, 'carts').ok, 'one at a time'); const up = G.upkeep(s); for (let i = 0; i < 3; i++) { assert.ok(!G.done(s, 'drains')); G.endMonth(s); } assert.ok(G.done(s, 'drains')); assert.equal(G.upkeep(s), up + 250); assert.ok(G.hardy(s) < 0.7);
    s.rank = 5; assert.match(G.projectOff(s, G.PROJECTS.find((p) => p.id === 'masters')), /Needs grandstand and guest rooms/); assert.match(G.barred(s, G.CONTESTS.find((c) => c.id === 'M')), /Masters project/);
  },
  'festivals belong to a season, end with a winner and leave a gift once'() {
    const s = G.fresh(89); s.money = 1e5; s.hearts = 100; assert.match(G.fairOff(s, 5), /of 3 people/); s.guests.forEach((g, i) => { if (G.GUESTS[i].group === 5 || G.GUESTS[i].group === 4) g.known = true; }); assert.match(G.fairOff(s, 4), /autumn/); assert.ok(G.holdFair(s, 5).ok); assert.ok(!G.holdFair(s, 2).ok);
    const news = G.endMonth(s), result = s.fairLog.at(-1), winner = G.GUESTS[result.win].name;
    assert.ok(news.some((n) => n.title === (result.duel ? 'The Junior Championship ends level' : `${winner} wins the Junior Championship`)));
    assert.ok(G.gift(s, 'junior')); assert.equal(s.fair, null); assert.equal(G.fairOff(s, 5), 'Next year'); assert.ok(s.tale.some((q) => q[1] === `The first Junior Championship, won by ${winner}`));
  },
  'turf ages after fifteen months until it is relaid'() {
    const s = G.fresh(90), h = s.holes[0]; s.money = 1e5; const fee = G.fee(s, h); s.month = 15; assert.equal(G.fee(s, h), fee); s.month = 39; assert.ok(G.fee(s, h) < fee * 0.9); assert.ok(G.relay(s, h.id).ok); assert.equal(G.fee(s, h), fee); assert.ok(!G.relay(s, h.id).ok);
  },
  'a course from a stranger is only data'() {
    const s = G.fresh(91); s.holes[0].name = '<img src=x onerror=alert(1)>'; s.tale.push([0, '<script>x</script>']); const t = G.receive(JSON.stringify(s)); assert.ok(t); assert.ok(!/[<>]/.test(JSON.stringify(t))); assert.equal(G.receive('hello'), null); assert.equal(G.receive('{"v":1}'), null);
  },
  'the ground has round edges, and golf agrees with the picture'() {
    const s = G.fresh(92); s.sandbox = true; s.plots.fill(1); s.still = true; for (const [x, y] of G.box([20, 20], [22, 22])) G.paint(s, x, y, 'bunker'); G.paint(s, 28, 20, 'pond'); G.paint(s, 20, 28, 'pine'); G.paint(s, 21, 28, 'pond');
    assert.equal(G.lieAt(s, 21.5, 21.5), 'bunker'); assert.equal(G.lieAt(s, 20.1, 21.5), 'bunker', 'the sides stay put'); for (const [x, y] of [[20.2, 20.2], [22.8, 20.2], [20.2, 22.8], [22.8, 22.8]]) assert.equal(G.lieAt(s, x, y), 'rough', 'the corners go');
    assert.equal(G.lieAt(s, 28.5, 20.5), 'pond', 'one tile of water is still water'); assert.equal(G.lieAt(s, 20.5, 28.5), 'pine'); s.still = false; for (const h of s.holes) { assert.equal(G.lieAt(s, ...mid(h.cup)), 'green'); assert.equal(G.lieAt(s, ...mid(h.tee)), 'tee'); }
  },
  'greens and fairways have classic outlines'() {
    const s = G.fresh(93); s.sandbox = true; s.plots.fill(1); s.grid = s.grid.map((k) => (k === 'pine' ? 'rough' : k)); assert.ok(G.addHole(s, [8, 31], [20, 22]).ok); assert.ok(G.addHole(s, [30, 8], [30, 24]).ok); const [a, b, c] = s.holes; assert.equal(new Set(s.holes.map((h) => h.green.k)).size, 3);
    for (const k of Object.keys(G.GREENS)) for (const flip of [0, 1]) {
      const r = G.cut(s, b.id, 'green', k, flip); assert.ok(r.ok || r.now, `${k} ${r.why}`); assert.ok(!G.cut(s, b.id, 'green', k, flip).ok); const edge = G.greenEdge(b.green), m = mid(b.cup); assert.ok(Math.min(...edge.map((p) => G.span(p, m))) > 0.5, 'the flag has room'); assert.equal(G.lieAt(s, ...m), 'green');
      const tiles = G.cover(b.green, true); assert.ok(tiles.length >= 7 && tiles.length <= 18, `${k} ${tiles.length}`); assert.ok(tiles.every(([x, y]) => G.kind(s, x, y) === 'green')); let on = 0; for (const [x, y] of edge) { const p = (f) => [m[0] + (x - m[0]) * f, m[1] + (y - m[1]) * f]; if (G.lieAt(s, ...p(1.06)) !== 'green') on++; } assert.ok(on > edge.length * 0.85, 'the edge is where it is drawn');
    }
    const odd = (k) => { G.cut(s, c.id, 'fair', k, 0); return G.cover(c.fair).map(String).join('|'); }; assert.equal(new Set(Object.keys(G.FAIRWAYS).map(odd)).size, Object.keys(G.FAIRWAYS).length); G.cut(s, c.id, 'fair', 'split', 0); assert.equal(G.lieAt(s, 30.5, 8.5 + 6.4), 'rough', 'an island of rough'); assert.equal(G.lieAt(s, 32, 8.5 + 6.4), 'fairway'); assert.equal(G.lieAt(s, 29, 8.5 + 6.4), 'fairway');
    const t = G.restore(JSON.stringify(s)); assert.deepEqual(t.holes[2].fair, c.fair); const bad = JSON.parse(JSON.stringify(s)); bad.holes[1].green.k = 'toString'; bad.holes[2].fair.tee = ['a', 1]; const u = G.restore(JSON.stringify(bad)); assert.ok(u && !u.holes[1].green && !u.holes[2].fair);
  },
  'the ground can still be changed by hand inside an outline'() {
    const s = G.fresh(94), h = s.holes[0]; s.sandbox = true; const [x, y] = G.cover(h.fair).find((p) => G.cover(h.fair).filter((q) => Math.abs(q[0] - p[0]) < 2 && Math.abs(q[1] - p[1]) < 2).length === 9); assert.equal(G.lieAt(s, x + 0.5, y + 0.5), 'fairway');
    G.paint(s, x, y, 'bunker'); assert.equal(G.lieAt(s, x + 0.5, y + 0.5), 'bunker'); G.paint(s, x, y, 'rough'); assert.equal(G.lieAt(s, x + 0.5, y + 0.5), 'rough'); G.paint(s, x, y, 'fairway'); assert.equal(G.lieAt(s, x + 0.5, y + 0.5), 'fairway'); G.paint(s, 20, 18, 'fairway'); assert.equal(G.lieAt(s, 20.5, 18.5), 'fairway');
  },
  'a flick bends the ball off its line, and its speed sets the spin'() {
    const s = G.fresh(501), h = s.holes[0], from = [3.5, 30.5], soil = G.sky(s).soil; s.plots.fill(1); s.grid.fill('green'); s.rev++; const hit = (club, power, spin, curl = 0) => G.strike(s, h, from, 0, club, power, 0, [0, 0], 0, 1, spin, curl), land = (q) => q.path[G.landing(q)];
    for (const c of [-1, -0.4, 0.4, 1]) { const q = hit(0, 1, 0, c), side = (q.y - from[1]) * c; assert.ok(side > 0, 'it goes the way of the flick'); assert.ok(Math.abs(q.path[8][1] - from[1]) < 0.12, 'and starts on the line'); const a = G.arc(s, from, 0, G.CLUBS[0], 1, c), l = land(q), p = a[20]; assert.ok(Math.hypot(p[0] - l[0], p[1] - l[1]) < 0.35, 'the line drawn is the line it takes'); }
    for (const [i, power] of [[2, 1], [3, 1], [3, 0.4]]) { const roll = [-1, -0.5, 0, 0.5, 1].map((n) => { const q = hit(i, power, n); return q.x - land(q)[0]; }); for (let k = 1; k < 5; k++) assert.ok(roll[k] < roll[k - 1], `${i}: a quicker flick stops sooner ${roll}`); }
    const q = hit(3, 1, 1); assert.ok(q.x < Math.max(...q.path.map((p) => p[0])) - 0.02, 'a full wedge with all the spin comes back'); assert.ok(q.events.some((e) => e[1] === 'check'));
    const chip = hit(3, 0.35, -1); assert.ok(chip.x - land(chip)[0] > 0.4 * (land(chip)[0] - from[0]), 'a slow chip runs'); assert.ok(Math.max(...chip.path.map((p) => p[2])) < Math.max(...hit(3, 0.35, 0).path.map((p) => p[2])) * 0.6, 'and stays low');
    for (const c of G.CLUBS.slice(0, 4)) { const on = (k, w = soil) => G.reach(c, 1, 'fairway', k, w) - G.flight(c, 1, 'fairway'); assert.ok(on('green') > on('fairway') && on('fairway') > on('rough') * 1.5 && on('rough') > on('bunker'), `${c.name}: the ground matters`); assert.ok(on('fairway', G.SKIES.heat.soil) > on('fairway', 1) && on('fairway', 1) > on('fairway', G.SKIES.rain.soil), 'and so does the weather'); }
    const runs = G.CLUBS.slice(0, 4).map((c) => G.reach(c, 1, 'fairway', 'green') - G.flight(c, 1, 'fairway')); for (let i = 1; i < 4; i++) assert.ok(runs[i] < runs[i - 1], 'more loft, less roll'); assert.ok(G.reach(G.CLUBS[4], 1, 'green', 'green', G.SKIES.rain.soil) < G.CLUBS[4].putt, 'wet greens are slow');
    assert.equal(G.flickName(G.CLUBS[0], 0, 0), 'Pure strike'); assert.equal(G.flickName(G.CLUBS[3], 0, -1), 'Chip and run'); assert.equal(G.flickName(G.CLUBS[0], -0.3, 1), 'Draw, high spin'); assert.equal(G.flickName(G.CLUBS[1], 1, 0), 'Big slice');
  },
  'a putt must cross the smaller cup and the ball stays inside as it drops'() {
    require('./buildings.js'); require('./stage.js');
    const s = G.fresh(502), h = s.holes[0], cup = mid(h.cup), [x, y] = cup;
    s.grid.fill('green'); s.plots.fill(1); s.rev++;
    h.contour = { at: cup, cos: 1, sin: 0, lean: [0, 0] };
    const putt = (offset) => G.strike(s, h, [x - 1, y + offset], 0, G.PUTTER, 0.34);
    for (const offset of [-0.05, 0.05]) assert.equal(putt(offset).end, 'rest');
    for (const offset of [0, 0.025]) {
      const shot = putt(offset); assert.equal(shot.end, 'holed');
      const drop = G.sink(shot, cup, G.PUTT_SCALE);
      assert.ok(drop.at(-1)[2] < 0 && drop.every((p) => p[2] >= 0 || G.span(p, cup) < G.CUP));
    }
  },
  'arrival speed and the part of the rim struck decide a putt'() {
    const s = G.fresh(502), h = s.holes[0], cup = mid(h.cup), [x, y] = cup;
    s.grid.fill('green'); s.plots.fill(1); s.rev++;
    h.contour = { at: cup, cos: 1, sin: 0, lean: [0, 0] };
    const putt = (power, offset = 0) => G.strike(s, h, [x - 1, y + offset], 0, G.PUTTER, power);
    assert.ok(putt(0.23).x < x - G.CUP);
    assert.equal(putt(0.4).end, 'holed');
    const fast = putt(0.8), [rim, event] = fast.events[0];
    assert.equal(event, 'skip'); assert.equal(fast.end, 'rest'); assert.ok(fast.x > x + G.CUP);
    assert.ok(Math.abs(fast.path[rim][0] - x - G.CUP) < 1e-6 && fast.path.slice(rim).some((p) => p[2] > 0));
    assert.ok(Math.abs(fast.y - y) < 1e-6 && fast.x < putt(0.8, 0.05).x);
    for (const side of [-1, 1]) {
      const firm = putt(0.4, side * 0.025);
      assert.equal(putt(0.3, side * 0.025).end, 'holed');
      assert.equal(firm.end, 'rest'); assert.deepEqual(firm.events.map((e) => e[1]), ['lip']);
      assert.ok((firm.y - y) * side < 0, 'the lip turns the ball across the original line');
      assert.deepEqual(putt(0.4, side * 0.04).events, []);
    }
    h.contour.lean = [-0.15, 0]; assert.equal(putt(0.45).end, 'holed');
    h.contour.lean = [0.15, 0]; assert.equal(putt(0.45).events[0][1], 'skip');
  },
  'the lie of a green matches the way putts roll'() {
    const s = G.fresh(502), h = s.holes[0], [cx, cy] = mid(h.cup), [a, b] = G.slope(h, s), m = Math.hypot(a, b); assert.ok(Math.abs(G.elev(s, h, cx, cy)) < 1e-9); assert.ok(G.elev(s, h, cx - a / m, cy - b / m) > 0 && G.elev(s, h, cx + a / m, cy + b / m) < 0, 'a ball runs from high to low');
    const q = G.strike(s, h, [cx - b / m, cy + a / m], Math.atan2(-a, b), G.PUTTER, 0.1); assert.ok(q.end === 'holed' || G.elev(s, h, q.x, q.y) < G.elev(s, h, cx - b / m, cy + a / m) + 0.02);
  },
  'shots kept with the old eight clubs still play back'() {
    const q = { s: 0, m: 0, e: 'rest', x: 1, y: 1, ev: [], n: 2, p: [0, 0, 0, 1, 1, 0] }; assert.deepEqual([0, 3, 5, 6, 7].map((c) => G.unpack({ ...q, c }).club), [0, 2, 3, 3, 4]); assert.equal(G.unpack({ ...q, c: 14 }).club, G.PUTTER);
  },
  'older holes can be given classic shapes at the quoted price'() {
    const s = G.fresh(95); s.sandbox = true; G.addHole(s, [8, 20], [20, 20]); for (const h of s.holes) { delete h.green; delete h.fair; } s.grid[G.at(22, 21)] = 'bunker'; s.rev++;
    s.sandbox = false; s.money = 172;
    const before = JSON.stringify(s), offer = () => G.todo(s).find((q) => q.id === 'shapes'), list = G.unshaped(s), cost = list.reduce((n, q) => n + q.cost, 0);
    assert.equal(list.length, 2); assert.equal(offer().act, 'tab:holes'); assert.ok(offer().why.includes(String(cost))); assert.equal(JSON.stringify(s), before);
    s.money = cost - 1; const short = JSON.stringify(s); assert.ok(!G.shapeAll(s).ok); assert.equal(JSON.stringify(s), short, 'no partial cuts');
    s.money = cost * 2 - 1; assert.equal(offer().act, 'tab:holes');
    s.money++; assert.equal(offer().act, 'greens');
    const building = s.books.building, r = G.shapeAll(s); assert.ok(r.ok); assert.equal(r.cost, cost); assert.equal(s.money, cost); assert.equal(s.books.building, building - cost);
    assert.equal(G.unshaped(s).length, 0); assert.ok(s.holes.every((h) => h.green && h.fair)); assert.equal(G.kind(s, 22, 21), 'bunker', 'sand stays');
  },
  'draws and fades bend, and finish where they are aimed'() {
    const s = G.fresh(96); s.plots.fill(1); s.grid = s.grid.map(() => 'fairway'); s.holes[0].tee = [2, 2]; s.holes[0].cup = [33, 33]; delete s.holes[0].green; delete s.holes[0].fair; s.rev++; const h = s.holes[0], from = [6.5, 20.5], soil = G.sky(s).soil;
    for (const [i, sh] of [[0, -1], [0, 1], [2, -1], [2, 1]]) { const c = G.CLUBS[i], far = G.reach(c, 1, 'fairway', 'fairway', soil, sh), shot = G.strike(s, h, from, 0, i, 1, 0, [0, 0], sh), side = shot.path.map((p) => p[1] - from[1]); assert.ok(Math.abs(shot.x - from[0] - far) < 0.4, 'far'); assert.ok(Math.abs(shot.y - from[1]) < 0.3, 'straight in the end'); assert.ok((sh < 0 ? Math.max(...side) : -Math.min(...side)) > 0.45, 'a draw goes out to the right first'); }
    const top = (sh) => Math.max(...G.strike(s, h, from, 0, 2, 1, 0, [0, 0], sh).path.map((p) => p[2])); assert.ok(top(-1) < top(0) && top(0) < top(1)); const wedge = (sh) => G.strike(s, h, from, 0, 3, 1, 0, [0, 0], sh).y; assert.equal(wedge(1), wedge(0), 'wedges do not bend');
    assert.equal(G.shotName(0, 0.8), 'Slice'); assert.equal(G.shotName(0, -0.8), 'Hook'); assert.equal(G.shotName(-1, 0), 'Nice draw'); assert.equal(G.shotName(-1, -0.8), 'Hook'); assert.equal(G.shotName(1, 0.8), 'Slice'); assert.match(G.shotName(1, -0.8), /didn’t turn/);
    s.grid[G.at(9, 20)] = 'pine'; s.rev++; const p = G.powerFor(G.CLUBS[0], 7, 'fairway', 'fairway', soil); assert.equal(G.blocked(s, from, 0, G.CLUBS[0], p, 0, soil), 'pine'); assert.ok([-1, 1].some((q) => !G.blocked(s, from, 0, G.CLUBS[0], p, q, soil)));
    h.cup = [14, 20]; s.rev++; const good = G.guestShot(s, h, from, { carry: 90, control: 90, putting: 90, shape: 0 }); assert.ok(good.shape && good.round === 'pine'); assert.equal(G.guestShot(s, h, from, { carry: 60, control: 30, putting: 30, shape: 1 }).shape, 0, 'beginners just swing');
  },
  'books and goals agree about joy, even in a festival month'() {
    const s = G.fresh(101); s.sandbox = true; s.guests.forEach((g, i) => { if (G.GUESTS[i].group === 0) g.known = true; g.joy = 60; }); s.month = 3; assert.ok(G.holdFair(s, 0).ok); G.endMonth(s); assert.equal(s.log.at(-1).joy, s.moods.at(-1)); assert.equal(s.log.at(-1).joy, G.mood(s));
    const q = s.fairLog[0]; assert.equal(s.fairEnd, 1); assert.equal(q.table[0][0], q.win); assert.equal(q.table[0][1].reduce((a, b) => a + b, 0), q.low); assert.ok(q.say.includes(G.GUESTS[q.win].name));
    s.log.at(-1).joy = 12; const t = G.restore(JSON.stringify(s)); assert.equal(t.log.at(-1).joy, t.moods.at(-1), 'older charts are put right');
  },
  'holes played never go down'() {
    const s = G.fresh(102), h = s.holes[0]; s.sandbox = true; h.played = 40; s.total = 40; const n = () => G.annals(s).holes; assert.equal(n(), 40); assert.ok(G.moveHole(s, h.id, 'tee', [5, 6]).ok); assert.equal(h.played, 0); assert.equal(n(), 40); G.addHole(s, [8, 20], [20, 20]); s.holes[1].played = 9; G.removeHole(s, s.holes[1].id); assert.equal(n(), 40);
    const old = JSON.parse(JSON.stringify(s)); delete old.total; old.holes[0].played = 7; assert.equal(G.annals(G.restore(JSON.stringify(old))).holes, 7);
  },
  'the eighteenth hole is in the story before the star it earns'() {
    const s = G.fresh(103); s.rank = 4; while (s.holes.length < 18) s.holes.push({ ...s.holes[0], id: s.nextId++ }); s.sandbox = true; const was = G.RANKS[4]; G.RANKS[4] = { sales: 0, crowd: 0, holes: 18, unlock: [], money: 1 }; try { G.review(s); } finally { G.RANKS[4] = was; } const t = s.tale.map((q) => q[1]), a = t.findIndex((q) => q.includes('eighteenth')), b = t.findIndex((q) => q.startsWith('★★★★★')); assert.ok(a >= 0 && b > a);
  },
  'a first cup won in a playoff is one story, not two'() {
    const win = (s) => { const c = G.CONTESTS[0], e = { contest: c, holes: s.holes, field: G.RIVALS.map((r) => ({ name: r.name, scores: [9] })), extra: 1, winds: [[0, 0]] }, r = G.settleContest(s, e, 'Robin', [3]); G.playedFor(s, G.GUESTS.findIndex((g) => g.name === 'Robin'), c, r); return s.tale.filter((q) => q[1].includes('Meadow Cup')).map((q) => q[1]); };
    const s = G.fresh(104); assert.deepEqual(win(s), ['Robin wins the Meadow Cup in a playoff, our first']); s.month++; assert.equal(win(s).length, 1); assert.equal(s.cards.length, 2); assert.deepEqual(s.cards[0].scores, [3]);
    s.tale = [[2, 'Robin wins the Meadow Cup in a playoff'], [2, 'Robin wins the Meadow Cup, our first']]; assert.deepEqual(G.restore(JSON.stringify(s)).tale, [[2, 'Robin wins the Meadow Cup in a playoff, our first']]);
  },
  'five stars ask for finished projects and a year in profit'() {
    const s = G.fresh(105), find = (t) => G.goals(s).find((g) => g.text.includes(t)); s.rank = 4; assert.equal(find('rojects finished').have, 0); s.projects = { drains: 0, carts: 0, school: 2 }; assert.equal(find('rojects finished').have, 2); s.log = Array.from({ length: 14 }, (_, m) => ({ m, sales: 5000, costs: m === 9 ? 8000 : 2000, joy: 50 })); assert.equal(find('Profit').have, 11 * 3000 - 3000);
  },
  'the long career goes chapter by chapter after five stars'() {
    const s = G.fresh(106); assert.equal(G.chapter(s), null); s.rank = 5; assert.equal(G.chapter(s).n, 0); s.projects = { stand: 0, rooms: 0, masters: 0 }; assert.equal(G.turnPage(s).length, 0); s.mastered = 0; const was = s.hearts; assert.equal(G.turnPage(s).length, 1); assert.equal(s.hearts, was + G.PRIZE.hearts); assert.equal(s.feast, 1); assert.equal(G.chapter(s).n, 1); assert.equal(G.turnPage(s).length, 0);
    for (const c of G.CONTESTS) s.honours.push({ month: 13, contest: c.name, who: 'x', ours: true, total: 9 }); assert.equal(G.slam(s), 7); s.chapters = G.CHAPTERS.length; assert.equal(G.chapter(s), null);
  },
  'the forecast adds up, and tired turf can be relaid together'() {
    const s = G.fresh(107); assert.equal(G.outlook(s), null); for (let m = 0; m < 4; m++) s.log.push({ m, sales: 4000, costs: 1000, other: 300, joy: 50 }); s.month = 4; s.money = 9000; const o = G.outlook(s); assert.equal(o.length, 6); for (let i = 1; i < 6; i++) assert.ok(Math.abs(o[i].money - o[i - 1].money - o[i].sales + o[i].costs) < 3);
    s.holes[0].laid = 4 - G.AGE - 2; assert.deepEqual(G.outlook(s)[0].relay, [s.holes[0].id]); const r = G.relayDue(s); assert.ok(r.ok); assert.equal(s.money, 9000 - r.cost); assert.ok(!G.relayDue(s).ok); s.holes[0].laid = -40; s.money = 10; assert.ok(!G.relayDue(s).ok); assert.equal(s.money, 10);
  },
  'par 5s can bend twice, and fairways come narrow or wide'() {
    const s = G.fresh(108); s.sandbox = true; s.plots.fill(1); s.grid = s.grid.map((k) => (k === 'pine' ? 'rough' : k)); assert.ok(G.addHole(s, [3, 14], [18, 14]).ok); const h = s.holes[1]; assert.ok(!G.planBend(s, h, [11, 16], true).cells?.length || !h.bend); assert.ok(G.bendHole(s, h.id, [7, 12]).ok); assert.ok(!G.planBend(s, h, [8, 16], true).ok, 'too close'); assert.ok(G.bendHole(s, h.id, [14, 16], true).ok); assert.deepEqual([h.bend, h.bend2], [[7, 12], [14, 16]]);
    const near = (p) => Math.min(...G.line(h).pts.map((q) => G.span(q, mid(p)))); assert.ok(near(h.bend) < 0.3 && near(h.bend2) < 0.3); assert.deepEqual(h.fair.bend2, h.bend2); const size = (w) => { G.cut(s, h.id, 'fair', 'classic', 0, w); return G.cover(h.fair).length; }, [a, b, c] = [-1, 0, 1].map(size); assert.ok(a < b && b < c, `${a} ${b} ${c}`);
    const t = G.restore(JSON.stringify(s)); assert.deepEqual(t.holes[1].bend2, h.bend2); assert.equal(t.holes[1].fair.wide, 1); const g = { carry: 80, control: 80, putting: 80 }; let n = 0; for (let i = 0; i < 60; i++) n += G.simHole(s, h, g).score / 60; assert.ok(n < 7, `${n}`); assert.ok(G.bendHole(s, h.id, null).ok); assert.ok(!h.bend && !h.bend2);
  },
  'every place can be played, saved and founded from another'() {
    for (const site of Object.keys(G.SITES)) { const s = G.fresh(109, site), w = G.world(s); for (let y = 1; y < 35; y++) for (let x = 1; x < 35; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) assert.ok(Math.abs(G.high(s, x, y) - G.high(s, x + a, y + b)) <= 1, 'no cliffs'); for (let i = 0; i < 2000; i++) G.tick(w, 0.05); assert.ok(s.month > 0); const t = G.restore(JSON.stringify(s)); assert.equal(t.site, site); assert.equal(t.album.length, 1); }
    const s = G.fresh(110); assert.ok(!G.foundSister(s, 'dunes', 1).ok); s.rank = 5; s.money = 31000; s.hearts = 70; assert.ok(!G.foundSister(s, 'toString', 1).ok); const r = G.foundSister(s, 'dunes', 1); assert.ok(r.ok); assert.equal(s.money, 1000); assert.equal(s.hearts, 10); assert.equal(r.next.site, 'dunes'); assert.equal(r.next.money, 10000); s.site = 'constructor'; assert.equal(G.restore(JSON.stringify(s)).site, 'harbour');
  },
  'landings are counted, and the museum keeps its best'() {
    const s = G.fresh(111), h = s.holes[0], put = (x, y, end, club = 0) => G.landed(s, h, { club, end, path: [[6, 6, 0], [x, y, 0]] }); s.grid[G.at(20, 20)] = 'bunker'; s.rev++; put(20.5, 20.5, 'rest'); put(3, 3, 'water'); put(...mid(h.cup), 'rest'); put(...mid(h.cup), 'holed', G.PUTTER); assert.equal(h.lies.n, 3); assert.equal(h.lies.sand, 1); assert.equal(h.lies.lost, 1); assert.ok(s.heat.land[G.at(20, 20)] < 0 && s.heat.land[G.at(...h.cup)] > 0);
    const first = s.album[0].label; for (let m = 1; m < 40; m++) { s.month = m; G.snap(s, `Month ${m}`); } assert.ok(s.album.length <= 16); assert.equal(s.album[0].label, first); assert.equal(s.album.at(-1).label, 'Month 39'); assert.equal(s.album[0].g.length, 3600); G.hire(s, 'green', 0); G.dismiss(s, 'green', 0); assert.equal(s.alumni.length, 1);
  },
  'areas can be round or natural'() {
    const q = G.box([4, 4], [12, 10]), round = G.patch(q, 'round'), wild = G.patch(q, 'natural'); assert.equal(G.patch(q, 'square').length, 63); assert.ok(round.length < 55 && round.length > 40); assert.ok(wild.length < 58 && wild.length > 30); assert.ok(!round.some(([x, y]) => x === 4 && y === 4)); assert.equal(G.patch(G.box([1, 1], [2, 5]), 'round').length, 10);
  },
  'a festival that ends level is settled by a playoff'() {
    let level = 0, none = 0; const sum = (v) => v.reduce((a, b) => a + b, 0);
    for (let seed = 0; seed < 40; seed++) {
      const s = G.fresh(200 + seed); s.guests.forEach((g, i) => { if (G.GUESTS[i].group === 0) g.known = true; }); s.fair = { n: 0 }; G.clubMonth(s); const q = s.fairLog.at(-1); if (!q) { none++; continue; } const best = Math.min(...q.table.map(([, v]) => sum(v))), tied = q.table.filter(([, v]) => sum(v) === best);
      assert.equal(q.table[0][0], q.win); assert.equal(sum(q.table[0][1]), best); if (tied.length < 2) { assert.ok(!q.duel); continue; }
      level++; assert.ok(q.duel.length); const last = q.duel.at(-1), low = Math.min(...last.map(([, n]) => n)); assert.deepEqual(last.filter(([, n]) => n === low).map(([i]) => i), [q.win], 'one golfer is left'); assert.ok(/playoff/.test(q.say));
    }
    assert.ok(none < 40 && level > 3, `${level} playoffs, ${none} without a field`);
  },
  'a new hole is estimated from what golfers really play'() {
    const s = G.fresh(210); s.sandbox = true; s.plots.fill(1); assert.ok(G.addHole(s, [7, 14], [16, 16]).ok); const [a, b] = s.holes; a.usual = 6; const q = G.plays(s, b); assert.ok(!q.sure && q.low < q.high && q.n <= 6, JSON.stringify(q)); assert.ok(G.plays(s, a).sure); b.usual = 3; assert.equal(G.plays(s, b).n, 3);
    const p = G.preview(s, [3, 22], [12, 24]); assert.ok(p.ok && p.low <= p.earns && p.earns <= p.high); if (p.pays) assert.ok(p.pays[0] > 0 && (!p.pays[1] || p.pays[1] >= p.pays[0]));
    const was = G.appraise(s); G.addHole(s, [3, 22], [12, 24]); const r = G.returns(was, G.appraise(s), 900); assert.equal(r.added.length, 1); assert.ok(r.up > 0 && r.net[0] <= r.net[1]); assert.ok(Math.abs(r.net[1] - r.more[1] + r.up) < 1e-6);
  },
  'the forecast takes off the turf that is coming due'() {
    const s = G.fresh(211); for (let m = 0; m < 4; m++) s.log.push({ m, sales: 4000, costs: 1000, other: 300, joy: 50 }); s.month = 20; s.money = 9000; s.holes[0].laid = 20 - G.AGE + 2; const cost = G.relayCost(s, s.holes[0]), o = G.outlook(s);
    assert.deepEqual(o.map((q) => q.turf), [0, 0, cost, 0, 0, 0]); assert.equal(o[1].after, o[1].money); for (const q of o.slice(2)) assert.ok(Math.abs(q.money - q.after - cost) < 2); s.autoRelay = 1; s.money = -90000; assert.ok(G.outlook(s).at(-1).wait === 1 && G.outlook(s).every((q) => !q.turf));
  },
  'a landing says what the ball came down in'() {
    const s = G.fresh(212), h = s.holes[0], put = (k) => { s.grid[G.at(20, 20)] = k; s.rev++; G.landed(s, h, { club: 0, end: 'rest', path: [[6, 6, 0], [20.5, 20.5, 0]] }); }; for (const k of ['pine', 'rock', 'hedge', 'kiosk', 'rough'].filter((k) => G.KINDS[k])) put(k); assert.equal(h.lies.wood, 1); assert.equal(h.lies.rock, 2); assert.equal(h.lies.lost, 0);
  },
  'the museum, the stand and the rooms are used, and the school holds a class'() {
    const s = G.fresh(213), w = G.world(s); s.plots.fill(1); s.sandbox = true; for (let y = 13; y < 31; y += 4) assert.ok(G.addHole(s, [4, y], [13, y + 1]).ok); s.sandbox = false; s.rank = 2; s.projects = { stand: 0, museum: 0, rooms: 0, school: 0 }; s.rev++; s.guests.forEach((g, i) => { if (i < 24) { g.known = true; g.joy = 90; } }); const seen = new Set(); let took = 0, nights = 0, slept = 0;
    for (let i = 0; i < 9000; i++) { G.tick(w, 0.1); s.event = null; s.money = Math.max(s.money, 5000); for (const p of w.on) if (p.outing?.[0]) { seen.add(p.outing[0]); assert.ok(Number.isFinite(p.x + p.y)); } took = Math.max(took, s.tally?.tickets || 0); nights = Math.max(nights, s.tally?.nights || 0); slept = Math.max(slept, (w.inn || []).length); assert.ok((w.inn || []).length <= G.BEDS); }
    assert.ok(seen.has('museum') && seen.has('stand'), [...seen].join()); assert.ok(took > 0); assert.equal(s.class.length, 2); assert.ok(seen.has('rooms') && nights > 0 && slept > 0);
  },
  'range lessons can be passed once for hearts, and never touch the club'() {
    const s = G.fresh(214), before = JSON.stringify(s), t = (G.fit({ wide: 36 }), G.RANGE.field(s)), d = G.DRILLS[0], good = { ...G.RANGE.measure(t, { club: 0, shape: 0, end: 'rest', x: G.RANGE.ballAt()[0], y: G.RANGE.ballAt()[1], path: [[...G.RANGE.ballAt(), 0], [...G.RANGE.ballAt(), 0]] }) }; assert.ok(t.range); assert.equal(JSON.stringify(s), before); assert.equal(good.total, 0);
    for (const q of G.DRILLS) { assert.ok(q.need > 0 && q.need <= 5); G.RANGE.prepare(t, { ...G.RANGE.FREE, ...q.set }); assert.equal(G.lieAt(t, ...G.RANGE.ballAt()), q.set.lie || 'fairway', q.id); assert.equal(q.good(good), false, `${q.id}: a topped ball does not pass`); }
    const hearts = s.hearts; assert.equal(G.passed(s, d), 3); assert.ok(!G.passed(s, d)); assert.equal(s.hearts, hearts + 3); assert.deepEqual(G.restore(JSON.stringify(s)).drills, s.drills);
  },
  'a playoff is kept shot by shot and plays back the same'() {
    let seen = 0; for (let seed = 0; seed < 30 && seen < 3; seed++) {
      const s = G.fresh(300 + seed); s.guests.forEach((g, i) => { if (G.GUESTS[i].group === 0) g.known = true; }); s.fair = { n: 0 }; const news = G.clubMonth(s), q = s.fairLog.at(-1); if (!q.duel) { assert.ok(!s.duel); continue; } seen++;
      assert.ok(!news.some((z) => z.title.includes(G.GUESTS[q.win].name)), 'the news does not give it away'); assert.deepEqual(s.duel.rounds.map((r) => r.map((z) => [z.i, z.n])), q.duel.slice(-6)); const t = G.restore(JSON.stringify(s)), h = G.duelHole(t); assert.ok(h);
      for (const r of t.duel.rounds) for (const z of r) { let from = mid(h.tee), n = 0; for (const p of z.shots) { const u = G.unpack(p); n += u.end === 'rest' || u.end === 'holed' ? 1 : 2; assert.equal(u.path.length, p.n); assert.ok(G.span(u.path[0], from) < 0.01); assert.ok(G.span(u.path.at(-1), [u.x, u.y]) < 0.01); for (let i = 1; i < u.path.length; i++) assert.ok(u.path[i].every(Number.isFinite) && G.span(u.path[i], u.path[i - 1]) < 1.2); if (u.end === 'rest') from = [u.x, u.y]; } if (z.holed) assert.equal(n, z.n); }
      assert.ok(JSON.stringify(s.duel).length < 90000); s.holes.find((q) => q.id === h.id).cup = [h.cup[0] - 1, h.cup[1]]; assert.equal(G.duelHole(s), null, 'not on a hole that has moved');
    } assert.ok(seen);
  },
  'the crew relays turf in the order asked for, and keeps what it was told to'() {
    const make = () => { const s = G.fresh(320); s.plots.fill(1); s.sandbox = true; for (const y of [14, 20, 26]) assert.ok(G.addHole(s, [4, y], [13, y + 1]).ok); s.sandbox = false; s.month = 40; s.holes.forEach((h, i) => { h.laid = [20, 10, 15, 5][i]; h.usual = [1, 2, 9, 4][i]; h.seen = 9; }); return s; }, first = (by, keep, money) => { const s = make(); s.turfBy = by; s.money = money ?? 1e6; const r = G.relayDue(s, keep); return [s.holes.map((h, i) => (h.laid === 40 ? i : -1)).filter((i) => i >= 0), s.money, r.ok]; };
    const s = make(); assert.deepEqual(G.turfOrder(s).map((h) => s.holes.indexOf(h)), [3, 1, 2, 0]); s.turfBy = 'busy'; assert.deepEqual(G.turfOrder(s).map((h) => s.holes.indexOf(h)), [2, 3, 1, 0]); s.turfBy = 'cup'; assert.deepEqual(G.turfOrder(s), s.holes); s.turfBy = 'constructor'; assert.equal(G.turfBy(s), 'old');
    const cost = G.relayCost(s, s.holes[2]); assert.deepEqual(first('busy', 5000, 5000 + cost)[0], [2]); assert.equal(first('busy', 5000, 4999 + cost)[2], false); assert.equal(first('cup', 0)[0].length, 4); assert.equal(G.turfKeep(s), 5000); s.turfKeep = 0; assert.equal(G.turfKeep(s), 0);
    for (let m = 0; m < 4; m++) s.log.push({ m, sales: 4000, costs: 1000, other: 300, joy: 50 }); Object.assign(s, { autoRelay: 1, turfBy: 'cup', money: 3000 }); for (const keep of G.KEEPS) { s.turfKeep = keep; for (const q of G.outlook(s)) if (q.turf) assert.ok(q.after >= keep - 1, `${q.after} ${keep}`); }
  },
  'a hole with a month or two behind it is still a guess, never nothing'() {
    const s = G.fresh(330); s.plots.fill(1); s.sandbox = true; assert.ok(G.addHole(s, [4, 14], [13, 15]).ok); const [a, b] = s.holes; a.usual = 8; a.seen = 9; b.rounds = 0; G.fade(s); let q = G.plays(s, b); assert.ok(!q.sure && q.n > 0 && q.high >= 2, JSON.stringify(q)); for (let i = 0; i < 6; i++) { a.rounds = 8; b.rounds = 0; G.fade(s); } q = G.plays(s, b); assert.ok(q.sure && q.n < 1);
    const t = JSON.parse(JSON.stringify(s)); delete t.holes[0].seen; t.holes[0].usual = 5; delete t.holes[1].seen; t.holes[1].usual = 0; const r = G.restore(JSON.stringify(t)); assert.ok(G.plays(r, r.holes[0]).sure && !G.plays(r, r.holes[1]).sure, 'older saves too');
  },
  'the range coach picks a club, and records only ever get better'() {
    const s = G.fresh(340), t = (G.fit({ wide: 36 }), G.RANGE.field(s)), d = G.DRILLS[0], shot = (club, side, long, more = {}) => ({ club, shape: 0, side, long, total: 200 + long, left: Math.round(Math.hypot(side, long)), end: 'rest', lie: 'fairway', ...more }); G.RANGE.prepare(t, { ...G.RANGE.FREE, ...d.set });
    const three = (q) => [q, q, q]; assert.equal(G.rangeHint(t, t.set, d, [shot(2, 0, -90)]), null); assert.equal(G.rangeHint(t, t.set, d, three(shot(3, 0, -160))).club, 0); assert.match(G.rangeHint(t, t.set, d, three(shot(0, 30, 0))).text, /30 yards right/); const w = G.DRILLS.find((q) => q.id === 'draw'); G.RANGE.prepare(t, { ...G.RANGE.FREE, ...w.set }); assert.match(G.rangeHint(t, t.set, w, three(shot(1, 0, -90))).text, /flick up to the left/);
    const set = { ...G.RANGE.FREE }, log = []; const put = (q) => { log.push(q); return G.rangeMark(s, set, q, log); }; assert.equal(put(shot(0, 0, 10)), ''); assert.equal(s.marks.drive, 210); assert.equal(put(shot(0, 20, 5)), ''); assert.equal(s.marks.near[150], 10); assert.match(put(shot(0, 2, 0)), /closest/i); assert.match(put(shot(0, 0, 40)), /longest/i); put(shot(0, 0, 90, { end: 'out' })); assert.equal(s.marks.drive, 240); assert.deepEqual(G.restore(JSON.stringify(s)).marks, s.marks);
    const c = G.spread([shot(0, 10, 0), shot(0, 20, 10), shot(0, 0, 0, { end: 'water' })]); assert.deepEqual([c.list.length, c.side, c.long], [2, 15, 5]); assert.equal(G.spread([shot(0, 1, 1)]), null);
  },
  'April brings the Azalea Invitational, on a course that leaves the club alone'() {
    const s = G.fresh(9), A = G.AZALEA; assert.ok(A.shut(s), 'March'); s.month = 1; assert.equal(A.shut(s), ''); const before = JSON.stringify([s.grid, s.holes, s.money, s.hearts]), t = A.course(s); G.fit(t);
    assert.equal(t.holes.length, 18); t.holes.forEach((h, i) => { const r = G.rate(t, h); assert.equal(r.par, A.HOLES[i].par, h.name); assert.equal(G.kind(t, ...h.cup), 'green'); assert.equal(G.kind(t, ...h.tee), 'tee'); assert.ok(!G.cover(h.green, true).some(([x, y]) => G.kind(t, x, y) === 'tee'), `${h.name} has a tee on its green`); });
    assert.equal(t.holes.reduce((n, h) => n + G.rate(t, h).par, 0), 72); t.grid.forEach((k, i) => { if (k === 'pond' && i % G.N < 57) assert.ok(t.high[i] < -2.5, 'the creek lies in the valley'); });
    const e = A.enter(s, t); assert.ok(e.ok); assert.equal(e.winds.length, 18); assert.equal(JSON.stringify([s.grid, s.holes, s.money, s.hearts]), before, 'nothing at the club has moved'); assert.equal(A.shut(s), 'Played this year');
    const r = A.settle(s, e, 'You', Array(18).fill(1), 0, true); assert.equal(r.place, 1); assert.equal(s.money, JSON.parse(before)[2] + r.prize); assert.equal(s.azalea.won, 1); assert.equal(s.honours.length, 0, 'the grand slam counts only our own cups');
    const back = G.restore(JSON.stringify(s)); assert.deepEqual(back.azalea, s.azalea); back.azalea.rounds = 'x'; assert.equal(G.restore(JSON.stringify(back)).azalea, undefined); s.month = 13; assert.equal(A.shut(s), ''); assert.ok(A.terms({ rank: 5 }).prize > A.terms({ rank: 0 }).prize);
    const u = A.course(s), f = A.enter(s, u); assert.notDeepEqual(f.field.map((q) => q.scores), e.field.map((q) => q.scores), 'another year, another tournament');
  },
  'saves come back whole and damaged ones are refused'() {
    const s = G.fresh(9); G.paint(s, 2, 15, 'pond'); assert.deepEqual(G.restore(JSON.stringify(s)), s);
    assert.equal(G.restore(''), null); assert.equal(G.restore('{"v":1}'), null); assert.equal(G.restore(JSON.stringify({ ...s, grid: s.grid.map(() => 'lava') })), null);
  },
  'holes remember what happened on them, and champions hang on the wall'() {
    const s = G.fresh(301), c = G.CONTESTS[0], h = s.holes[0], e = { contest: c, holes: [h], field: [{ name: 'Pryce', art: 'rival4', scores: [9] }], winds: [[0, 0]], extra: 1 }, r = G.settleContest(s, e, 'Percy', [3]); G.playedFor(s, 1, c, r); assert.match(h.tales[0][1], /^Percy won the .* here, in a playoff$/);
    const q = G.champions(s); assert.equal(q.length, 1); assert.equal(q[0].i, 1); assert.equal(q[0].what, c.name); for (let i = 0; i < 9; i++) G.plaque(s, h, `Thing ${i}`); assert.equal(h.tales.length, 6); assert.match(h.tales[0][1], /^Percy won/, 'the first is never lost'); assert.match(h.tales.at(-1)[1], /8$/);
    const back = G.restore(JSON.stringify(s)); assert.deepEqual(back.holes[0].tales, h.tales); assert.equal(G.champions(back).length, 1);
  },
  'a beaten rival practises and comes back better, up to a point'() {
    const s = G.fresh(302), c = G.CONTESTS[0], lose = () => G.settleContest(s, { contest: c, holes: s.holes, field: [{ name: 'Pryce', art: 'rival4', scores: [9] }], winds: [[0, 0]] }, 'Percy', [3]); lose(); assert.equal(s.rivals.Pryce.sore.who, 'Percy'); assert.equal(G.rivalsMonth(s).length, 0, 'not at once'); s.month += 2; const news = G.rivalsMonth(s); assert.match(news[0].title, /Pryce has been practising/); assert.match(news[0].text, /Percy/);
    const plain = { carry: 50, control: 50, putting: 50 }, now = G.honed(s, 'Pryce', { ...plain }); assert.equal(now.carry + now.control + now.putting, 152); for (let i = 0; i < 40; i++) { lose(); s.month += 2; G.rivalsMonth(s); } const most = G.honed(s, 'Pryce', { ...plain }); assert.deepEqual(most, { carry: 56, control: 56, putting: 56 }); assert.deepEqual(G.honed(s, 'Tamsin', { ...plain }), plain);
    G.settleContest(s, { contest: c, holes: s.holes, field: [{ name: 'Pryce', art: 'rival4', scores: [2] }], winds: [[0, 0]] }, 'Percy', [7]); assert.equal(s.rivals.Pryce.sore, undefined, 'a winner lets it go');
  },
  'a rival at the gate plays a private match that no cup counts'() {
    const s = G.fresh(303); s.rank = 2; G.addHole(s, [21, 8], [21, 25], true); assert.equal(G.takeDare(s).ok, false); s.rivals.Pryce = { played: 3, wins: 2, beat: 2 }; s.dare = { name: 'Pryce', m: 0 }; const money = s.money, hearts = s.hearts, e = G.takeDare(s); assert.ok(e.ok && e.dare); assert.equal(s.dare, undefined); assert.equal(e.field.length, 1); assert.equal(e.holes.length, Math.min(3, s.holes.length)); assert.ok(e.holes.every(Boolean));
    const r = G.settleDare(s, e, 'Percy', e.holes.map(() => 1), 1); assert.ok(r.won); assert.equal(s.money, money); assert.equal(s.hearts, hearts + 8); assert.equal(s.honours.length, 0); assert.equal(G.champions(s).length, 0); assert.match(e.holes.at(-1).tales[0][1], /Percy beat Pryce/); assert.match(G.feeling(s, G.RIVALS[3]), /Percy/);
    const t = G.fresh(304); t.rank = 1; t.rivals.Pryce = { played: 9, wins: 5, beat: 5, sore: { who: 'Percy', c: 'x', m: 0, done: 1 } }; let came = []; for (t.month = 1; t.month < 60; t.month++) { G.rivalsMonth(t); if (t.dare) came.push(t.month); } assert.ok(came.length > 2); assert.ok(came.every((m, i) => !i || m - came[i - 1] >= 7), 'not too often');
  },
  'a grander contest costs more and pleases more people, win or lose'() {
    const run = (n) => { const s = G.fresh(305); s.sandbox = true; for (const [a, b] of [[[19, 19], [9, 19]], [[18, 9], [18, 17]]]) assert.ok(G.addHole(s, a, b).ok); s.sandbox = false; s.money = 50000; s.hosting = n; const c = G.CONTESTS[0], m = s.money, e = G.enterContest(s, c); assert.ok(e.ok, e.why); const spent = m - s.money, joy = s.guests[0].joy, hearts = s.hearts, r = G.settleContest(s, e, 'Percy', e.holes.map(() => 99)); return { spent, joy: s.guests[0].joy - joy, hearts: s.hearts - hearts, r, c, left: s }; }, a = run(0), b = run(2);
    assert.equal(a.spent, a.c.entry); assert.equal(b.spent, b.c.entry + G.hostCost(b.left, b.c)); assert.ok(b.spent > a.spent); assert.ok(b.joy > a.joy); assert.ok(b.hearts > a.hearts); const s = G.fresh(306); s.sandbox = true; for (const [a, b] of [[[19, 19], [9, 19]], [[18, 9], [18, 17]]]) assert.ok(G.addHole(s, a, b).ok); s.sandbox = false; s.hosting = 2; s.money = G.CONTESTS[0].entry; assert.equal(G.enterContest(s, G.CONTESTS[0]).ok, false); assert.equal(s.contests || 0, 0, 'nothing is taken');
  },
  'only champions stand in bronze, and a statue can be moved and sold'() {
    const s = G.fresh(307); s.money = 50000; const free = []; for (let y = 2; y < 34; y++) for (let x = 2; x < 34; x++) if (G.owned(s, x, y) && !G.pinned(s, x, y) && G.kind(s, x, y) === 'rough') free.push([x, y]); assert.equal(G.raise(s, 1, ...free[0]).ok, false); s.guests[1].cups = 1; const m = s.money, c = G.statueCost(s); assert.ok(G.raise(s, 1, ...free[0]).ok); assert.equal(s.money, m - c); assert.ok(G.statueCost(s) > c); assert.match(G.raise(s, 1, ...free[3]).why, /Already/);
    assert.ok(G.relocate(s, free[0], free[9]).ok); assert.deepEqual(G.statues(s), [[...free[9], 1]]); const back = G.restore(JSON.stringify(s)); assert.deepEqual(G.statues(back), G.statues(s)); back.bronze = {}; assert.equal(G.restore(JSON.stringify(back)).grid.includes('monument'), false, 'nobody stands there unnamed'); assert.ok(G.paint(s, ...free[9], 'rough').ok); assert.equal(G.statues(s).length, 0); assert.ok(G.raise(s, 1, ...free[0]).ok, 'and can be raised again');
  },
  'the year ends on a front page with awards'() {
    const s = G.fresh(308); s.month = 12; s.azalea = { won: 1, rounds: [{ y: 0, who: 'Percy', art: 1, total: 68, place: 1, champ: '' }] }; s.guests[2].carry += 7; G.yearEnd(s, 12345); const p = s.papers[0]; assert.equal(p.y, 1); assert.equal(p.title, `${G.GUESTS[1].name} conquers Azalea Hollow`); assert.deepEqual(p.awards.map((a) => a[0]).slice(0, 2), ['Golfer of the year', 'Most improved']); assert.equal(p.awards[0][1], 1); assert.equal(p.awards[1][1], 2); assert.equal(new Set(p.awards.map((a) => a[1])).size, p.awards.length, 'nobody takes two'); assert.ok(s.gazette); assert.equal(s.guests[1].years.length, 1);
    s.month = 24; G.yearEnd(s, 20000); assert.equal(s.papers.length, 2); assert.doesNotMatch(s.papers[1].title, /Azalea/, 'last year is old news'); assert.ok(s.papers[1].items.some((t) => /up 62%/.test(t))); const back = G.restore(JSON.stringify(s)); assert.deepEqual(back.papers, s.papers); back.papers = [{ i: 999 }]; assert.equal(G.restore(JSON.stringify(back)).papers.length, 0);
  },
  'the twelve-month profit adds up, month by month'() {
    const s = G.fresh(309); s.log = Array.from({ length: 12 }, (_, i) => ({ m: i, sales: 3000 + i * 10, costs: 500 })); s.month = 12; const q = G.profit(s, 31000), now = G.thrift(s); assert.equal(q.now, now); assert.equal(q.leaving, 2500); assert.equal(q.need, 31000 - now + 2500); s.log.push({ m: 12, sales: q.need, costs: 0 }); assert.equal(G.thrift(s), 31000, 'making exactly that reaches the goal');
    assert.equal(G.profit(G.fresh(1), 100).need, 100); assert.equal(G.profit(s, 10).need, 0);
  },
  'planning a hole says what it would do to the others, and it comes true'() {
    const s = G.fresh(310); s.sandbox = true; G.addHole(s, [21, 8], [21, 25], true); G.addHole(s, [19, 19], [9, 19], true); let seen = 0; for (const [a, b] of [[[24, 9], [24, 24]], [[10, 22], [20, 22]], [[18, 9], [18, 17]]]) { const t = G.restore(JSON.stringify(s)); t.sandbox = true; const p = G.preview(t, a, b); if (!p.ok) continue; const was = t.holes.map((h) => G.design(t, h).score); G.addHole(t, a, b); for (const q of p.hits) { const h = t.holes.find((z) => z.id === q.h.id); assert.equal(G.design(t, h).score, q.now.score); assert.equal(q.was.score, was[t.holes.indexOf(h)]); seen++; } } assert.ok(seen > 0);
  },
  'a member for life asks for a better hole, and is thanked when it comes'() {
    const s = G.fresh(311); s.guests[0].life = 1; let n = 0; while (!s.idea && n++ < 40) { s.month++; G.ideasMonth(s); } assert.ok(s.idea); const q = s.idea, h = s.holes.find((z) => z.id === q.h), hearts = s.hearts; assert.equal(G.ideasMonth(s).length, 0); q.by = -q.was; const news = G.ideasMonth(s); assert.match(news[0].title, /idea worked/); assert.equal(s.hearts, hearts + 6); assert.equal(s.idea, undefined); assert.match(h.tales.at(-1)[1], /advice/); s.idea = { ...q, by: 99, m: s.month - 8 }; G.ideasMonth(s); assert.equal(s.idea, undefined, 'it is forgotten in time');
  },
  'Azalea Hollow climbs and falls where the real course does, at its true length'() {
    const t = G.AZALEA.course(G.fresh(401)); G.fit(t); const fall = (n) => { const h = t.holes[n - 1]; return G.lift(t, ...G.mid(h.cup)) - G.lift(t, ...G.mid(h.tee)); }; assert.ok(fall(6) < -1, '6 drops'); assert.ok(fall(10) < -4, '10 plunges'); assert.ok(fall(11) < -2, '11 goes down'); assert.ok(fall(12) < 0, '12 goes down'); assert.ok(fall(18) > 2, '18 climbs'); assert.ok(t.holes.every((h, i) => i === 9 || fall(i + 1) > fall(10)), 'nothing falls like the tenth');
    assert.equal(t.holes.reduce((n, h) => n + G.rate(t, h).yards, 0), 7565); assert.equal(G.rate(t, t.holes[10]).yards, 520); const W = G.N; for (let y = 0; y < W - 1; y++) for (let x = 0; x < W - 1; x++) for (const [a, b] of [[1, 0], [0, 1]]) assert.ok(Math.abs(t.high[y * W + x] - t.high[(y + b) * W + x + a]) < 1.01, 'no cliffs');
    for (const n of [12, 13, 15]) { const h = t.holes[n - 1]; let wet = false; for (let i = 0; i <= 60; i++) { const k = G.kindAt(t, ...G.pointOn(h, i / 60)); assert.notEqual(k, 'bridge', `no bridge saves a short shot on ${n}`); wet = wet || k === 'pond'; } assert.ok(wet, `${n} is played over water`); }
  },
  'the greens have their own shape, and the flags move every day'() {
    const t = G.AZALEA.course(G.fresh(402)); G.fit(t); const key = () => t.holes.map((h) => h.cup.join()).join('|'), seen = new Set(); for (let d = 0; d < 4; d++) { G.AZALEA.pin(t, d); seen.add(key()); for (const h of t.holes) assert.equal(G.kind(t, ...h.cup), 'green', h.name); } assert.equal(seen.size, 4);
    const shapes = new Set(t.holes.map((h) => [[0.5, 0], [-1, 0], [0, 1]].map(([a, b]) => G.slope(h, t, G.mid(h.pins[2])[0] + a, G.mid(h.pins[2])[1] + b).map((v) => v.toFixed(2))).join())); assert.ok(shapes.size > 15);
    const h = t.holes[15], q = h.contour, spot = [q.at[0] + q.cos * q.funnel[0] - q.sin * q.funnel[1], q.at[1] + q.sin * q.funnel[0] + q.cos * q.funnel[1]], from = [q.at[0] - q.sin * 0.2, q.at[1] + q.cos * 0.2], pull = G.slope(h, t, ...from); assert.ok(pull[0] * (spot[0] - from[0]) + pull[1] * (spot[1] - from[1]) > 0, 'the sixteenth gathers a ball towards the Sunday flag');
    G.fit({}); const own = G.fresh(403), g = own.holes[0]; assert.deepEqual(G.slope(g, own, 1, 1), G.slope(g, own, 9, 9), 'greens at home tilt one way, as before');
  },
  'a side slope turns the ball there, and the wind swirls in the corner'() {
    const t = G.AZALEA.course(G.fresh(404)), h = t.holes[12]; G.fit(t); let most = 0; for (let y = 38; y < 44; y++) for (let x = 38; x < 49; x++) if (G.kind(t, x, y) === 'fairway') most = Math.max(most, G.lean(t, [x + 0.5, y + 0.5], Math.atan2(h.cup[1] - y, h.cup[0] - x))); assert.ok(most > 0.04, 'the ball sits above the feet on thirteen'); assert.equal(G.lean(G.fresh(1), [10, 10], 0), 0, 'never at home');
    assert.deepEqual(t.holes.filter((z) => z.swirl).map((z) => z.id), [11, 12, 13]); const a = G.swirl([4, 0], 0, 0.5), b = G.swirl([4, 0], 1, 0.5); assert.ok(a[1] * b[1] < 0, 'it can come from either side'); assert.ok(Math.abs(Math.hypot(...a) - 4) < 1e-9);
    const g = { carry: 80, control: 80, putting: 80 }; let n = 0; for (let r = 0; r < 12; r++) for (const z of t.holes) n += G.simHole(t, z, g, G.gust(t)).score; n /= 12; assert.ok(n > 66 && n < 78, `a fine golfer goes round near par, not in ${n.toFixed(0)}`);
  },
  'the Azalea Invitational is four rounds, and can be left between them'() {
    const s = G.fresh(405), A = G.AZALEA; s.month = 1; s.rank = 3; const t = A.course(s), e = A.enter(s, t), me = G.player(s, 1, true); A.keep(s, t, e, 1, false); const first = e.field.map((q) => q.scores); assert.deepEqual(A.resume(s, A.course(s)).field.map((q) => q.scores), first, 'the same Thursday when we come back');
    A.endDay(e, Array(18).fill(4)); A.startDay(t, e); A.keep(s, t, e, 1, false); assert.equal(e.before, 72); const back = G.restore(JSON.stringify(s)), u = A.course(back, back.azalea.live.day), f = A.resume(back, u); assert.equal(f.day, 1); assert.equal(f.before, 72); assert.deepEqual(f.field.map((q) => [q.before, ...q.scores]), e.field.map((q) => [q.before, ...q.scores])); assert.deepEqual(u.holes.map((h) => h.cup), t.holes.map((h) => h.cup));
    const last = A.playOut(t, e, me), r = A.settle(s, e, G.GUESTS[1].name, last, 1); assert.equal(e.day, 3); for (const q of r.table) { assert.equal(q.days.length, 4); assert.equal(q.total, q.days.reduce((a, b) => a + b, 0)); } assert.equal(s.azalea.live, undefined); assert.ok(s.azalea.blazer.i === r.table[0].art); assert.equal(s.azalea.rounds[0].days[0], 72);
    const rounds = back.azalea.rounds.length, money = back.money; const news = A.close(back); assert.equal(news.length, 1); assert.equal(back.azalea.rounds.length, rounds + 1); assert.equal(back.azalea.rounds.at(-1).days[0], 72); assert.ok(back.money >= money); assert.equal(A.close(back).length, 0);
  },
  'Azalea Hollow has a bigger map of its own, and every hole its own way through the pines'() {
    const s = G.fresh(407); s.month = 1; const t = G.AZALEA.course(s); assert.equal(t.wide, 60); assert.equal(t.grid.length, 3600); assert.equal(t.high.length, 3600); G.fit(t); assert.equal(G.N, 60);
    const own = t.holes.map((h) => new Set([...G.cover(h.fair, false), ...G.cover(h.green, true)].map(String))); own.forEach((a, i) => a.forEach((k) => { const [x, y] = k.split(',').map(Number); assert.ok(G.inside(x, y)); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) own.forEach((b, j) => assert.ok(j === i || !b.has(`${x + u},${y + v}`), `${i + 1} runs into ${j + 1}`)); }));
    assert.ok(t.holes.every((h) => G.span(h.tee, h.cup) > 0.75 * G.line(h).len), 'no corner so sharp that a drive over the trees skips the hole'); const per = t.holes.map((h) => G.per(h)); assert.ok(Math.max(...per) / Math.min(...per) < 1.35, 'one scale, near enough, for all eighteen');
  },
  'Pacific Bluffs keeps the blue tees, the drop at seven and the carry at eight'() {
    const t = G.PACIFIC.course(G.fresh(408)), holes = t.holes, card = require('../../shared/courses/pebble-beach.json');
    G.fit(t);
    assert.deepEqual(holes.map((h) => G.rate(t, h).par), card.nines.flatMap((q) => q.par));
    assert.equal(holes.reduce((n, h) => n + G.rate(t, h).yards, 0), 6817);
    const used = new Map();
    for (const h of holes) {
      for (const p of [h.tee, ...G.cover(h.fair), ...G.cover(h.green, true)]) {
        assert.ok(G.inside(...p)); assert.equal(used.get(String(p)) || h.name, h.name); used.set(String(p), h.name);
      }
      assert.equal(new Set(h.pins.map(String)).size, 4, h.name);
      for (const p of h.pins) assert.equal(G.lieAt(t, ...mid(p)), 'green', h.name);
    }
    const climb = (h) => G.lift(t, ...mid(h.cup)) - G.lift(t, ...mid(h.tee));
    assert.ok(climb(holes[5]) > 2 && climb(holes[6]) < -2);
    assert.equal(G.lieAt(t, ...G.pointOn(holes[7], 0.65)), 'pond');
    const target = G.aimAt(holes[7], mid(holes[7].tee), 14);
    assert.equal(G.lieAt(t, ...target), 'fairway'); assert.ok(G.offHole(holes[7], ...target).t < 0.55);
    const [x, y] = G.pointOn(holes[17], 0.5);
    assert.equal(G.lieAt(t, x, y + 4), 'pond'); assert.equal(G.lieAt(t, x, y), 'fairway');
    assert.equal(G.lieAt(t, x, t.wide - 0.1), 'pond', 'the sea continues to the edge of the map');
  },
  'the Pacific Open resumes and settles in June without touching the April record'() {
    const s = G.fresh(409), A = G.PACIFIC;
    s.month = 1; s.azalea = { year: 0, won: 1, rounds: [{ y: 0, who: 'You', total: 280, place: 1 }] };
    assert.ok(A.shut(s)); s.sandbox = true; assert.equal(A.shut(s), ''); s.sandbox = false;
    s.month = 3; assert.ok(G.todo(s).some((q) => q.act === 'tab:pacific'));
    const t = A.course(s), e = A.enter(s, t), low = Array(18).fill(2);
    A.endDay(e, low); A.startDay(t, e); A.keep(s, t, e, s.you, true);
    const back = G.restore(JSON.stringify(s)), resumed = A.resume(back, A.course(back));
    assert.deepEqual(resumed.winds, e.winds); assert.deepEqual(resumed.days, [low]);
    G.endMonth(back); assert.equal(back.pacific.live, undefined); assert.equal(back.pacific.rounds[0].days.length, 4);
    assert.deepEqual(back.azalea, s.azalea);
    while (e.day < 3) { A.endDay(e, low); A.startDay(t, e); }
    A.settle(s, e, 'You', low, s.you, true);
    assert.ok(A.shut(s)); assert.equal(s.pacific.cup.i, s.you);
    const [june, april] = G.champions(s); assert.equal(june.what, 'Pacific Open'); assert.equal(april.what, 'Azalea Invitational');
    assert.deepEqual(G.cardOf(s, june).names, t.holes.map((h) => h.name));
  },
  'World Tour venues keep their own invitations, flags and four-round scorecards'() {
    const s = G.fresh(413);
    for (const [a, month, yards] of [[G.HERON, 2, 7352], [G.LINKS, 4, 6721], [G.PINES, 5, 6966]]) {
      assert.ok(a.shut(s)); s.month = month;
      assert.deepEqual(G.TOUR.filter((q) => q.open(s)), [a]);
      const t = a.course(s), e = a.enter(s, t);
      assert.ok(e.ok); assert.equal(t.holes.length, 18);
      assert.equal(t.holes.reduce((n, h) => n + h.par, 0), 72);
      assert.equal(t.holes.reduce((n, h) => n + h.yards, 0), yards);
      for (const h of t.holes) {
        assert.equal(new Set(h.pins.map(String)).size, 4, h.name);
        for (const p of h.pins) assert.equal(G.lieAt(t, ...mid(p)), 'green', h.name);
      }
      const low = Array(18).fill(2);
      while (e.day < 3) { a.endDay(e, low); a.startDay(t, e); }
      a.settle(s, e, 'You', low, s.you, true);
      assert.ok(a.shut(s)); assert.equal(s[a.site].cup.i, s.you);
    }
    const saved = G.restore(JSON.stringify(s)), wins = G.champions(saved);
    assert.equal(wins.length, 3);
    for (const q of wins) {
      const card = G.cardOf(saved, q), a = G.TOUR.find((a) => a.month === q.m);
      assert.deepEqual(card.names, a.HOLES.map((h) => h.name)); assert.deepEqual(card.days, [36, 36, 36, 36]);
    }
  },
  'the island asks for a carry, not a roll through the lake'() {
    const s = G.HERON.course(G.fresh(414)), h = s.holes[16], tee = mid(h.tee);
    G.gauge(h);
    for (let day = 0; day < 4; day++) {
      G.HERON.pin(s, day);
      const target = G.aimAt(h, tee, 14), angle = Math.atan2(target[1] - tee[1], target[0] - tee[0]), d = G.span(tee, target) + G.uphill(s, tee, target);
      const club = G.pickClub(d, 'tee', 'fairway', 1), power = G.powerFor(G.CLUBS[club], d, 'tee', 'green', 1);
      const full = G.strike(s, h, tee, angle, club, power);
      assert.equal(G.lieAt(s, full.x, full.y), 'green'); assert.equal(G.strike(s, h, tee, angle, club, power * 0.75).end, 'water');
    }
  },
  'double greens share the same breaks but keep distinct flags, and pine crowns fall away'() {
    const t = G.LINKS.course(G.fresh(415));
    for (let day = 0; day < 4; day++) {
      G.LINKS.pin(t, day);
      for (let i = 2; i <= 8; i++) {
        const a = t.holes[i - 1], b = t.holes[17 - i], [x, y] = mid(a.cup), [u, v] = mid(b.cup);
        assert.ok(G.span(a.cup, b.cup) >= 2);
        for (let j = 0; j <= 10; j++) {
          const p = [x + (u - x) * j / 10, y + (v - y) * j / 10];
          assert.equal(G.lieAt(t, ...p), 'green'); assert.deepEqual(G.slope(a, t, ...p), G.slope(b, t, ...p));
        }
      }
    }
    const pines = G.PINES.course(G.fresh(416)), h = pines.holes[0], [x, y] = mid(h.green.at);
    assert.ok(G.slope(h, pines, x - 1, y)[0] < 0 && G.slope(h, pines, x + 1, y)[0] > 0);
    assert.ok(G.sky(t).soil > G.sky(pines).soil, 'the links run faster');
  },
  'a trip to the range, a smaller field, leaves our land just as it was'() {
    const s = G.fresh(408), look = () => JSON.stringify([s.holes.map((h) => G.rate(s, h)), G.cover(s.holes[0].green, true), Array.from({ length: 200 }, (_, i) => { const q = G.soil(s, (i * 7.3) % 60, (i * 3.1) % 60); return [q.level, q.edge]; }), G.spots(s)]), before = look();
    const t = G.RANGE.field(s); assert.equal(t.wide, 36); assert.equal(t.grid.length, 1296); assert.equal(G.N, 60); const here = JSON.stringify(G.rate(t, t.holes[0])); G.fit(t); assert.equal(G.N, 36); t.rev++; assert.equal(JSON.stringify(G.rate(t, t.holes[0])), here, 'the same ratings read from home as from there'); G.soil(t, 30, 30); G.fit(s); s.rev++; assert.equal(look(), before);
    assert.throws(() => G.sized(t, () => { assert.equal(G.N, 36); throw Error('x'); })); assert.equal(G.N, 60, 'back to ours even when something goes wrong'); G.fit(t); assert.equal(G.restore(JSON.stringify(s)).grid.length, 3600, 'a club opens at its own size from anywhere');
  },
  'an older club keeps everything where it was, with new land beyond'() {
    for (const site of ['harbour', 'highland', 'dunes']) {
      const s = G.fresh(412, site), cut = (list) => list.filter((_, i) => i % 60 < 36 && Math.floor(i / 60) < 36); s.grid[G.at(30, 20)] = 'flowers'; const old = JSON.parse(JSON.stringify(s)); old.grid = cut(s.grid); for (const k of Object.keys(old.heat)) old.heat[k] = cut(old.heat[k]); old.heat.walk[20 * 36 + 30] = 7; if (old.high) { old.high = cut(old.high).map((n, i) => Math.min(n, 35 - (i % 36), 35 - Math.floor(i / 36))); } old.plots = [1, 1, 1, 1, 1, 0, 0, 1, 0];
      const q = G.restore(JSON.stringify(old)); assert.ok(q, site); assert.equal(q.grid.length, 3600); assert.deepEqual(cut(q.grid), old.grid); if (old.high) assert.deepEqual(cut(q.high), old.high); assert.equal(q.heat.walk[G.at(30, 20)], 7); assert.deepEqual(q.holes, s.holes);
      assert.deepEqual(q.plots.map((v, p) => (v ? p : -1)).filter((p) => p >= 0), [0, 1, 2, 5, 6, 11]); assert.ok(q.grid.some((k, i) => i % 60 > 36 && k !== 'rough'), 'something grows out there'); assert.equal(G.upkeep(q) >= 0, true);
      if (q.high) for (let y = 0; y < 59; y++) for (let x = 0; x < 59; x++) for (const [a, b] of [[1, 0], [0, 1]]) assert.ok(Math.abs(q.high[G.at(x, y)] - q.high[G.at(x + a, y + b)]) <= 1, `${site}: no cliffs at ${x},${y}`);
      assert.deepEqual(G.restore(JSON.stringify(q)), q, 'and it is only done once');
    }
  },
  'there are twenty-five plots, bought one beside another, and wild land costs nothing to keep'() {
    const s = G.fresh(413); assert.equal(s.plots.length, 25); assert.equal(s.plots.filter(Boolean).length, 4); s.money = 1e6; assert.equal(G.buyPlot(s, 24).ok, false); assert.ok(G.beside(s, 2)); assert.equal(G.beside(s, 3), false); assert.ok(G.buyPlot(s, 2).ok); assert.ok(G.buyPlot(s, 3).ok); const was = G.upkeep(s), i = s.grid.findIndex((k, n) => n % 60 > 48 && Math.floor(n / 60) > 48 && k === 'rough'); s.grid[i] = 'pine'; s.rev++; assert.equal(G.upkeep(s), was);
    for (const site of ['harbour', 'highland', 'dunes']) assert.ok(G.spots(G.fresh(3, site)).every((q) => q.x < 36 && q.y < 36), 'no ready-made combos in the woods'); s.sandbox = true; s.plots.fill(1); s.holes = []; assert.ok(G.planHole(s, [40, 50], [56, 50]).ok);
  },
  'the iOS app finds what it relies on'() {
    const read = (f) => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8'), app = read('app.js'), page = read('index.html');
    assert.match(app, /globalThis\.App = \{[^}]*\bsave\b/); assert.match(app, /messageHandlers\?\.bellwickExport/); assert.match(app, /classList\.add\('club-app'\)/);
    assert.match(page, /href="phone\.css"/); assert.match(page, /viewport-fit=cover/); assert.match(read('phone.css'), /:root\.club-app/);
  },
  'every season and site has colours for what grows in 3D'() {
    require('./look.js'); const plants = [...G.LEAFY].filter((k) => k !== 'bloom'); assert.ok(plants.length > 5);
    for (const site of [...Object.keys(G.SITES), ...G.TOUR.map((a) => a.site)]) for (let month = 0; month < 12; month++) { const c = G.coatOf({ site, month }); for (const k of plants) assert.match(c.leaf[k] || '', /^#[0-9a-f]{6}$/, `${k}, ${site}, month ${month}`); for (const k of ['r1', 'r2', 'r3', 'fair', 'green']) assert.ok(c[k]?.every(Number.isFinite), `${k}, ${site}`); }
    for (const cover of [0, 0.5, 1]) for (const hour of [undefined, 0, 0.2, 1 / 3, 2 / 3, 0.9, 1]) { assert.ok(Object.values(G.moodOf(cover, hour)).flat().every(Number.isFinite)); assert.ok(G.sunOf(hour)[1] > 0.25, 'the sun is never so low that shade covers a whole green'); }
  },
  'petals and snow drift the way the wind blows, however light it is'() {
    require('./look.js'); for (const wind of [[-0.75, 0], [0.5, -0.5], [0, 8], [-12, 3]]) { const [x, y, z] = G.adrift(wind, 0.03); assert.ok(y < 0); assert.ok(Math.abs(x * wind[1] - z * wind[0]) < 1e-9 && x * wind[0] + z * wind[1] > 0, String(wind)); } assert.equal(Math.hypot(...G.adrift([0, 0], 0)), 0);
  },
  'the light moves from morning to evening through a round'() {
    require('./look.js'); const day = (n) => Array.from({ length: n }, (_, i) => G.hourOf('midday', n, i)); for (const n of [3, 6, 9, 18]) { const d = day(n); assert.equal(d[0], 0); assert.equal(d.at(-1), 1); assert.ok(d.every((h, i) => !i || h > d[i - 1])); } assert.deepEqual(day(2), [2 / 3, 1]);
    assert.equal(G.hourOf('midday', 1, 0), 1 / 3); assert.equal(G.hourOf('nonsense', 1, 0), 2 / 3, 'an unknown choice is the afternoon'); assert.equal(G.hourOf('morning', 1, 0, true), 1, 'a playoff ends the day');
  },
  'the 3D stage steps aside where the browser cannot draw it'() {
    require('./buildings.js'); require('./stage.js'); assert.equal(G.stage({ getContext: () => null }), null);
  },
  'rough and sand take distance, direction and shape away from a shot'() {
    const wood = G.CLUBS[1], chip = G.CLUBS[3], putter = G.CLUBS[4]; for (const k of ['tee', 'fairway', 'green']) assert.equal(G.grip(k, wood), null, k); assert.equal(G.grip('bunker', putter), null); const r = G.grip('rough', wood), b = G.grip('bunker', wood); for (const k of ['far', 'side', 'turn']) { assert.ok(b[k] > r[k], k); assert.ok(r[k] > G.grip('rough', chip)[k], 'long clubs suffer most'); }
    assert.deepEqual(G.scuff('fairway', wood, [1, 1, 1]), { far: 0, side: 0, hold: 1 }); const q = G.scuff('bunker', wood, [-1, 1, 1]); assert.ok(q.far < -0.1 && q.side > 0.4 && q.hold < 0.3);
    const s = G.fresh(414), h = s.holes[0], land = (hold) => G.strike(s, h, [3.5, 20.5], 0, 1, 0.8, 0, [0, 0], 1, hold), full = land(1), lost = land(0.2); assert.ok(Math.abs(full.y - lost.y) > 0.5, 'a fade that does not turn ends up elsewhere');
  },
  'a playoff being shown never tells how it ends'() {
    const s = G.fresh(406), h = s.holes[0]; s.month = 9; h.tales = [[2, 'We won the Meadow Cup here'], [9, 'Percy beat Wren in the Garden party playoff here']]; assert.equal(G.told(s, h).length, 2); s.duel = { m: 9, id: 'garden', hole: h.id, rounds: [] }; assert.deepEqual(G.told(s, h), [h.tales[0]]); s.duel.m = 21; assert.equal(G.told(s, h).length, 2, 'old stories are free to tell');
  },
  'a shorter walk home has to be shorter'() {
    const s = G.fresh(407); s.sandbox = true; G.addHole(s, [30, 10], [30, 30], true); const h = s.holes.at(-1); s.guests[1].life = 1; s.idea = { i: 1, h: h.id, part: 'routing', text: '', was: 0, by: 40, m: s.month }; const q = G.idea(s), walk = q.now; assert.ok(q.home && !q.done && q.goal < walk - 2);
    G.addHole(s, [33, 31], [33, 34], true); const far = G.idea(s); if (s.holes.length > 2 || s.holes.at(-1) !== h) { assert.ok(far.now > walk); assert.equal(far.done, false, 'a longer walk earns nothing'); assert.equal(G.ideasMonth(s).length, 0); s.holes.pop(); s.rev++; } h.cup = [6, 5]; s.rev++; assert.ok(G.idea(s).done); assert.match(G.ideasMonth(s)[0].title, /idea worked/);
  },
  'one grand occasion is a treat, and four in a year are not'() {
    const s = G.fresh(408), entry = { host: 2, contest: { hearts: 20 } }, got = []; for (let i = 0; i < 4; i++) { got.push(G.hosted(s, entry)); s.month++; } assert.ok(got[0] > got[1] && got[1] > got[2] && got[2] > got[3], got.join()); s.month += 12; assert.equal(G.treat(s), 1); assert.equal(G.hosted(s, entry), got[0]);
  },
  'a private match tires a golfer for a month'() {
    const s = G.fresh(409); s.rivals.Marlow = { played: 2, wins: 1, beat: 1 }; s.dare = { name: 'Marlow', m: s.month }; const e = G.takeDare(s), r = G.settleDare(s, e, G.GUESTS[1].name, e.holes.map(() => 1), 1, false); assert.ok(r.won); assert.equal(s.guests[1].rest, s.month + 1);
  },
  'a hole with three stories gets a name, and draws people who like such stories'() {
    const s = G.fresh(410), h = s.holes[0]; assert.equal(G.renown(s, h), null); h.tales = [[1, 'Percy beat Wren in the Garden party playoff here'], [2, 'We won the Meadow Cup here, in a playoff']]; assert.equal(G.renown(s, h), null); const junior = G.GROUPS.findIndex((g) => g.id === 'junior'), was = G.interest(s, junior); G.plaque(s, h, 'Wren beat Percy in the Lantern night playoff here'); const q = G.renown(s, h); assert.equal(q.id, 'playoff'); assert.equal(G.interest(s, junior), Math.min(100, was + q.adds)); assert.match(G.rivalsMonth(s).map((n) => n.title).join(), /Decider/); assert.doesNotMatch(G.rivalsMonth(s).map((n) => n.title).join(), /Decider/, 'told once');
  },
  'a photograph leads to the card, and the hole that decided it'() {
    assert.equal(G.decider([4, 4, 3], [4, 4, 5]), 2); assert.equal(G.decider([3, 5, 4, 4], [4, 4, 5, 4]), 2, 'ahead for good'); assert.equal(G.decider([4, 4], [4, 4], 1), 1, 'a playoff'); assert.equal(G.decider([4, 3, 4], [4, 5, 4], 0, 3), 1, 'always ahead: where it got away');
    const s = G.fresh(411); s.sandbox = true; G.addHole(s, [19, 19], [9, 19], true); G.addHole(s, [18, 9], [18, 17], true); const c = G.CONTESTS[0], e = G.enterContest(s, c); assert.ok(e.ok, e.why); G.settleContest(s, e, 'You', e.holes.map(() => 1)); const q = G.champions(s)[0], k = G.cardOf(s, q); assert.deepEqual(k.scores, e.holes.map(() => 1)); assert.ok(k.foe.name); assert.deepEqual(k.ids, e.holes.map((h) => h.id)); assert.ok(k.at >= 0 && k.at < k.scores.length); s.cards = []; assert.equal(G.cardOf(s, q), null, 'older wins have no card');
  },
  'home lists what is going wrong first, and only while it is'() {
    const s = G.fresh(501), ids = (...a) => G.todo(s, ...a).map((q) => q.id); assert.equal(ids()[0], 'first', 'a new club is told to build'); for (const [a, b] of [[[7, 20], [14, 20]], [[7, 30], [14, 30]]]) G.addHole(s, a, b, true); assert.ok(!ids().includes('first'));
    const shop = G.shelves(s)[0]; s.stock[`${shop.x},${shop.y}`] = 0; s.holes.forEach((h) => { h.wear = 40; }); const bad = ids(true); assert.deepEqual(bad, ['stock', 'wear']); assert.deepEqual(G.todo(s).filter((q) => q.level === 0).map((q) => q.id), bad, 'brief is the urgent part of the whole list');
    assert.ok(G.todo(s).every((q, i, all) => !i || all[i - 1].level <= q.level), 'most pressing first'); const was = JSON.stringify(s); G.todo(s); G.nextStar(s); assert.equal(JSON.stringify(s), was, 'looking changes nothing');
    G.restock(s, shop); s.holes.forEach((h) => { h.wear = 0; }); assert.deepEqual(ids(true), []); s.money = -5; assert.deepEqual(ids(true), ['debt']);
  },
  'home never spends most of the money on one tap'() {
    const s = G.fresh(502); G.addHole(s, [7, 20], [14, 20], true); s.holes.forEach((h) => { h.wear = 60; }); const mend = () => G.todo(s).find((q) => q.id === 'wear'), cost = s.holes.reduce((n, h) => n + G.mendCost(s, h), 0);
    s.money = cost * 2; assert.equal(mend().act, 'mendall'); assert.ok(mend().go); s.money = cost * 2 - 1; assert.equal(mend().act, 'tab:staff'); assert.ok(!mend().go);
  },
  'every unmet goal leads somewhere, at every star'() {
    for (let rank = 0; rank <= 5; rank++) { const s = G.fresh(503); s.rank = rank; const q = G.nextStar(s), all = G.goals(s); assert.equal(q.met + q.left.length, all.length); for (const g of q.left) assert.match(g.way[0], /^(tab|build):\w+$/, g.text); }
  },
  'every rival has a voice, and five defeats make a friend'() {
    const s = G.fresh(412), said = new Set(); for (const q of G.RIVALS) { s.rivals[q.name] = { played: 1, wins: 0, beat: 0 }; for (const k of ['dare', 'lost', 'won']) { const t = G.speak(s, q.name, k); assert.ok(t, `${q.name} ${k}`); said.add(t); } } assert.equal(said.size, 15); const hearts = s.hearts; s.rivals.Odell.fell = 4; assert.doesNotMatch(G.rivalsMonth(s).map((n) => n.title).join(), /letter/); s.rivals.Odell.fell = 5; assert.match(G.rivalsMonth(s).map((n) => n.title).join(), /A letter from Odell/); assert.equal(s.hearts, hearts + 8); assert.doesNotMatch(G.rivalsMonth(s).map((n) => n.title).join(), /letter/); s.rivals.Odell.fell = 6; assert.match(G.speak(s, 'Odell', 'lost'), /6 times now/);
  },
  'every golfer is whole, and every club meets the ball'() {
    require('./golfers.js'); require('./figure.js'); require('./cast.js'); const F = G.figure, whole = (q) => Object.values(q).every((v) => typeof v === 'string' || (typeof v === 'number' ? [v] : [...v]).every(Number.isFinite)), solid = (m, text) => { assert.ok(m.v.length && m.v.every(Number.isFinite), text); assert.equal(m.v.length % F.FLOATS, 0, text); assert.ok(m.idx.reduce((a, b) => Math.max(a, b), 0) < m.v.length / F.FLOATS, text); };
    for (const far of [false, true]) { const g = F.gear(far); solid(g, 'gear'); assert.equal(g.heads.length, G.CLUBS.length + 1); assert.equal(g.heads.at(-1), g.idx.length); }
    for (const who of Object.keys(G.CAST).map((k) => (G.BODIES[k] ? k : k + '0'))) {
      const size = F.size(who); assert.ok(size > 0, who); for (const far of [false, true]) solid(F.body(who, far), who);
      for (let club = 0; club < G.CLUBS.length; club++) for (const ballY of [-0.3, 0, 0.3]) {
        const near = (q, text) => { const [f, y, l] = F.pose({ who, clock: 1, club, ballY, ...q }).tip; assert.ok(Math.abs(f - F.reach(who, club) / size) < 0.12 && Math.abs(y - ballY) < 0.12 && l < 0 && l > -0.2, `${who} club ${club} ${text}: ${[f, y, l]}`); };
        if (club === G.PUTTER) near({ putt: 0 }, 'putting'); else { near({}, 'to the ball'); near({ swing: { after: 0 } }, 'at the strike'); }
      }
      for (let t = 0; t < 12; t += 0.74) { for (const mood of ['cheer', 'sad', 'wait']) assert.ok(whole(F.pose({ who, clock: t, mood })), `${who} ${mood}`); assert.ok(whole(F.pose({ who, clock: t, club: G.PUTTER, putt: Math.sin(t) * 0.65 })), who); for (const swing of [{ back: t / 10 }, { back: 0.9, down: t / 12 }, { after: t, power: t / 12 }]) assert.ok(whole(F.pose({ who, clock: t, swing })), `${who} ${JSON.stringify(swing)}`); }
      // No sudden moves: the club head travels smoothly up, down and through
      for (const power of [0.2, 0.6, 1]) { let was = null; const steps = [...Array.from({ length: 41 }, (_, i) => ({ back: (power * i) / 40 })), ...Array.from({ length: 40 }, (_, i) => ({ back: power, down: (i + 1) / 41 })), ...Array.from({ length: 80 }, (_, i) => ({ after: i / 160, power }))]; for (const swing of steps) { const p = F.pose({ who, clock: 0, swing }).tip; if (was) assert.ok(Math.hypot(...p.map((n, k) => n - was[k])) < 0.5, `${who} ${power} ${JSON.stringify(swing)}`); was = p; } }
    }
  },
  'the big calls in 3D come one at a time, and a swing clears them'() {
    require('./controls.js'); const next = G.calls(), q = { hole: 'a', stroke: 1, intro: ['First Light', 'Par 4'], say: null, moving: false, done: false, togo: '120 yards to go' }, text = (more, time) => next(Object.assign(q, more), time)?.text;
    assert.equal(text({}, 0), 'First Light'); assert.equal(text({}, 2), 'First Light'); assert.equal(text({}, 2.5), undefined, 'the first stroke needs no call of its own');
    assert.equal(text({ moving: true }, 3), undefined); assert.equal(text({ say: { text: 'Bites!', good: true } }, 3.5), 'Bites!', 'a call during the flight shows');
    const landed = next(Object.assign(q, { moving: false, stroke: 2, say: { text: 'Pure strike. On the fairway', good: true } }), 4); assert.equal(landed.text, 'Pure strike'); assert.equal(landed.more, 'On the fairway · 120 yards to go');
    assert.equal(text({ say: null }, 5), 'Pure strike', 'it stays for its own time'); assert.equal(text({}, 6), 'Stroke 2'); assert.equal(text({ moving: true }, 6.1), undefined, 'a swing clears it');
    const bad = next(Object.assign(q, { moving: false, stroke: 4, say: { text: 'Splash! One-stroke penalty', good: false } }), 7); assert.deepEqual([bad.text, bad.more, bad.kind], ['Splash!', 'One-stroke penalty', 'bad']);
    const end = next(Object.assign(q, { done: true, say: { text: 'Birdie!', good: true } }), 8); assert.equal(end.kind, 'big'); assert.equal(text({ say: null }, 30), 'Birdie!', 'what you made stays up'); assert.equal(text({ hole: 'b', stroke: 1, done: false, intro: ['Hole 2', 'Par 3'] }, 31), 'Hole 2');
    const quiet = G.calls(); quiet({ hole: 'r', stroke: 1, quiet: true }, 0); assert.equal(quiet({ hole: 'r', stroke: 2, quiet: true }, 1), null, 'nobody counts on the range');
  },
  'the 3D picture rests while nothing moves and wakes at a touch'() {
    require('./controls.js'); const rest = (q) => G.restOf({ covered: false, waiting: false, since: 9, moving: false, ...q });
    assert.equal(rest({}), 0, 'a swing or a ball in the air is drawn as often as the screen allows'); assert.equal(rest({ waiting: true }), 1 / 30); assert.equal(rest({ waiting: true, covered: true }), 1 / 15);
    assert.equal(rest({ waiting: true, since: 0.1 }), 0, 'a touch wakes it'); assert.equal(rest({ waiting: true, moving: true }), 0, 'so does a camera on its way');
  },
  'only what the camera can see is drawn, and nothing is lost on the way'() {
    require('./look.js'); const t = 0.5, n = 0.02, f = 420, cam = new Float32Array([1 / t, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); // at the middle, looking along -z
    const box = (x, y, z, r = 1) => [x - r, y - r, z - r, x + r, y + r, z + r]; assert.ok(G.sees(cam, box(0, 0, -10))); assert.ok(!G.sees(cam, box(0, 0, 10)), 'behind'); assert.ok(!G.sees(cam, box(20, 0, -10)), 'off to the side'); assert.ok(G.sees(cam, box(5.5, 0, -10)), 'half in counts'); assert.ok(G.sees(cam, box(0, 0, 0, 5)), 'so does standing inside it');
    const W = 10, H = 7, v = new Float32Array((W + 1) * (H + 1) * 6); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) v.set([i, (i * j) % 3, j], (j * (W + 1) + i) * 6);
    const { idx, pieces } = G.patches(v, W, H, 4, 3, (i, j) => { const q = j * (W + 1) + i; return [q, q + W + 1, q + 1, q + 1, q + W + 1, q + W + 2]; }), three = new Set(); for (let i = 0; i < idx.length; i += 3) three.add(idx.slice(i, i + 3).join());
    assert.equal(three.size, W * H * 2, 'every triangle is there once'); assert.equal(pieces.reduce((s, q) => s + q.n, 0), idx.length); for (const q of pieces) for (let i = q.at; i < q.at + q.n; i++) for (let m = 0; m < 3; m++) { const k = v[idx[i] * 6 + m]; assert.ok(k >= q.box[m] && k <= q.box[m + 3]); }
    const all = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]); assert.deepEqual(G.inView(all, pieces), [[0, idx.length]], 'neighbours are drawn together');
  },
  'the power bar fills, leans with the shot and shows the red mark only for Timing'() {
    require('./controls.js'); const at = (q) => G.meter({ long: 100, reach: 200, u: 1, want: 0.5, ...q }), rest = at({});
    assert.ok(!rest.gauge.includes('fill') && !rest.gauge.includes('sweet') && !rest.gauge.includes('needle')); assert.deepEqual(rest.ball, [0, 0]); assert.equal((rest.gauge.match(/<circle/g) || []).length, 4); assert.equal((rest.track.match(/<circle/g) || []).length, 4);
    const half = at({ value: 0.5, curl: 1 }); assert.ok(half.gauge.includes('class="fill"')); assert.ok(half.ball[0] < 0 && half.ball[1] === 100, 'the ball goes down, and away from the side it will bend to');
    assert.ok(at({ tap: true, value: 0.7, needle: 0.2 }).gauge.includes('needle')); assert.ok(at({ tap: true }).gauge.includes('sweet')); assert.ok(!/NaN|undefined/.test(JSON.stringify([rest, half, at({ want: null, value: 1.1 })]))); assert.equal(G.CLUB_ART.length, G.CLUBS.length);
    assert.deepEqual([0, 7, 8, 14, 15, 30].map(G.breeze), ['light', 'light', 'brisk', 'brisk', 'strong', 'strong']);
  },
  'camera cuts come in order, keep out of the trees and can be turned off'() {
    require('./cameras.js'); const { pick, EARLY } = G.cameras, open = { ground: () => 0, field: 0.47, wide: 1.6, clear: () => true }, path = Array.from({ length: 80 }, (_, i) => [Math.min(5, i * 0.09), 0, i < 50 ? Math.sin((i / 50) * Math.PI) : 0]), shot = (more = {}) => ({ path, events: [[50, 'land']], end: 'rest', ...more });
    const e = (at, more) => { const q = { cuts: true, scale: 0.16, angle: 0, from: [0, 0], cup: [5.4, 0.2], player: null, club: 1, shot: shot(), at, ...more }; q.ball = q.shot && q.shot.path[Math.max(0, Math.min(79, at))]; return q; }, seen = []; for (let at = -6; at < 90; at++) { const id = pick(e(at), open).id; if (seen.at(-1) !== id) seen.push(id); } assert.deepEqual(seen, ['strike', 'chase', 'green']);
    assert.equal(pick(e(-1), open).id, 'strike');
    assert.equal(pick(e(0), open).id, 'chase', 'track the ball from impact');
    assert.equal(pick(e(50 - EARLY), open).id, 'green');
    for (let at = 0; at < 80; at++) { const q = pick(e(at), open), run = Math.hypot(q.at[0] - q.eye[0], q.at[2] - q.eye[2]); if (q.id === 'chase') assert.ok((q.at[1] - q.eye[1]) / run > -0.25, 'the horizon stays in the picture'); if (q.id === 'green') assert.ok(q.eye[1] < 0.5, 'low beside the green'); }
    { const bed = (a) => a[1] < 0, free = pick(e(50 - EARLY, { shot: shot() }), { ...open, bare: (a) => !bed(a) }); assert.ok(free.hard && free.eye[2] > 0, 'not from behind a flower bed'); assert.equal(pick(e(50 - EARLY, { shot: shot() }), { ...open, bare: () => false }).id, 'green', 'but rather that than no view at all'); }
    for (const at of [-3, 20, 60]) {
      for (const q of [e(at, { cuts: false }), e(at, { putt: true }), e(at, { eyes: { at: 'ball' } }), e(at, { shot: shot({ events: [[12, 'knock'], [50, 'land']] }) }), e(at, { shot: null })]) assert.equal(pick(q, open), null);
      assert.notEqual(pick(e(at, { shot: shot() }), { ...open, clear: () => false })?.hard, true, 'no cut to a place behind a tree');
    }
    for (const end of ['water', 'out']) assert.equal(pick(e(60, { shot: shot({ end }) }), open).id, 'chase'); assert.equal(pick(e(60, { cup: [20, 0], shot: shot() }), open).id, 'chase', 'far from the flag we stay with the ball'); assert.equal(pick(e(9999, { mood: 'cheer' }), open).id, 'face'); for (const at of [-6, 0, 9, 10, 40, 79]) { const q = pick(e(at), open); assert.ok([...q.eye, ...q.at, ...q.about, q.lens, q.pace].every(Number.isFinite)); }
  },
  'every course has its own land beyond it, with landmarks that stand on solid ground'() {
    require('./scenery.js'); class Shape { constructor() { this.v = []; } face(a, b, c, k) { for (const p of [a, b, c]) this.v.push(...p, 0, 1, 0, ...k.slice(0, 3), k[3] ?? 1); } } for (const k of ['tube', 'box', 'ball', 'roof']) Shape.prototype[k] = function (...a) { assert.ok(a.flat(3).every((n) => n === undefined || Number.isFinite(n)), `${k} ${JSON.stringify(a)}`); this.v.push(...Array(30).fill(0.5)); return this; }; const shapes = G.landmarks(Shape, () => [0.5, 0.5, 0.5]); for (const [id, make] of Object.entries(shapes)) { const { v } = make(); assert.ok(v.length && v.length % 10 === 0 && v.every(Number.isFinite), id); }
    for (const id of ['harbour', 'highland', 'dunes', 'azalea', 'pacific', 'links', 'heron', 'pines']) { const sea = id === 'pacific' ? -0.77 : -0.11, box = id === 'pacific' ? [0, -10, 60, 60] : G.PLACES[id].gap ? [-2, -12, 62, 62] : [-14, -24, 74, 74], make = () => G.beyond(id, box, 0.1, sea), q = make(); assert.ok(q.v.every(Number.isFinite) && q.trees.length > 500 && q.idx.every((i) => i < q.v.length / 6), id); assert.deepEqual(make().marks, q.marks, `${id} looks the same each time`);
      for (const [what, , , , many = 1] of G.PLACES[id].marks) { const list = q.marks[what]; assert.ok(shapes[what] && list?.length >= Math.min(many, 2), `${id} has no ${what}`); for (const m of list) { assert.ok([m.x, m.y, m.z, m.turn, m.size, ...m.dye].every(Number.isFinite)); assert.ok(m.x < box[0] || m.x > box[2] || m.z < box[1] || m.z > box[3], `${what} stands on the course`); if (['boat', 'stack', 'jetty'].includes(what)) assert.equal(m.y, sea); else assert.ok(m.y > sea, `${id} ${what} stands in the sea`); } }
      for (let i = 0; i < q.trees.length; i += 5) assert.ok(q.trees[i + 1] > sea, 'no tree in the sea'); }
  },
  'water mirrors what stands above it, and only ponds in view'() {
    require('./finish.js'); const m = new Float32Array([1, 0, 0, 0, 0, 1.6, 0, 0, 0, 0, -1, -1, 0, -1.6, -0.04, 0]), level = 0.2, o = G.mirrored(m, level), at = (q, [x, y, z]) => [0, 1, 2, 3].map((r) => q[r] * x + q[4 + r] * y + q[8 + r] * z + q[12 + r]), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ${b}`);
    for (const [x, y, z] of [[0.4, 0.9, -3], [-2, 0.5, -8], [1, 3, -20]]) { const a = at(o, [x, y, z]), b = at(m, [x, 2 * level - y, z]); near(a[0], b[0]); near(a[1], b[1]); near(a[3], b[3]); assert.ok(a[2] > -a[3] && a[2] < a[3], 'what stands above the water is seen'); } for (const y of [0.2, 0.1, -1]) { const a = at(o, [0, y, -4]); assert.ok(a[2] < -a[3], 'the surface and what lies under it are not'); }
    const ray = [2, 4, 9].map((t) => at(o, [0, 2 * level - 1 + t * 0.5, -t])).filter((q) => q[2] > -q[3]).map((q) => q[2] / q[3]); assert.ok(ray.length > 1 && ray.every((d, i) => !i || d > ray[i - 1]), 'nearer things hide further ones');
    const pond = (x, level = 0) => ({ level, at: [[x, 0], [x, 1], [x, -1]] }), ahead = pond(5), behind = pond(-5), eye = [0, 1, 0]; assert.equal(G.pondIn([behind, ahead], eye, [1, 0, 0], 0.8), ahead); assert.equal(G.pondIn([behind], eye, [1, 0, 0], 0.8), null); assert.equal(G.pondIn([pond(5, 2)], eye, [1, 0, 0], 0.8), null, 'not from under it'); assert.equal(G.pondIn([pond(60), ahead], eye, [1, 0, 0], 0.8), ahead); assert.equal(G.pondIn([], eye, [1, 0, 0], 0.8), null);
  },
  'everyone who can appear in 3D has a body of their own'() {
    require('./golfers.js'); require('./cast.js'); const plain = G.castOf('Caddie').who; for (const k of Object.keys(G.BODIES)) { const q = G.castOf(k).who; assert.ok(q, k); if (k !== 'Caddie') assert.notEqual(q, plain, k); } assert.equal(G.castOf('nobody').who, plain);
  },
};
let failed = 0;
const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number), mine = Object.entries(tests).filter((_, i) => i % parts === part - 1); // test.cjs 2/4 runs the second quarter
for (const [name, run] of mine) { G.fit({}); try { run(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } }
console.log(`${mine.length - failed} of ${mine.length} passed`); process.exitCode = failed ? 1 : 0;
