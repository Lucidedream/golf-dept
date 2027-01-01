// Checks the rules without a browser: node test.cjs
const assert = require('node:assert/strict');
for (const f of ['rules', 'hall', 'ball', 'live']) require(`./${f}.js`);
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
    for (let y = 5; y <= 9; y++) for (let x = 15; x <= 19; x++) if (G.kind(s, x, y) !== 'green') G.paint(s, x, y, 'pond');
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
        if (shot.end === 'rest') { from = [shot.x, shot.y]; assert.notEqual(G.kindAt(s, ...from), 'pond'); } else if (shot.end === 'water') wet++;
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
  'saves come back whole and damaged ones are refused'() {
    const s = G.fresh(9); G.paint(s, 2, 15, 'pond'); assert.deepEqual(G.restore(JSON.stringify(s)), s);
    assert.equal(G.restore(''), null); assert.equal(G.restore('{"v":1}'), null); assert.equal(G.restore(JSON.stringify({ ...s, grid: s.grid.map(() => 'lava') })), null);
  },
};
let failed = 0;
for (const [name, run] of Object.entries(tests)) { try { run(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } }
console.log(`${Object.keys(tests).length - failed} of ${Object.keys(tests).length} passed`); process.exitCode = failed ? 1 : 0;
