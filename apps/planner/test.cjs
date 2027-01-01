// Checks the rules without a browser: node test.cjs
const assert = require('node:assert/strict');
for (const f of ['rules', 'ball', 'live']) require(`./${f}.js`);
const G = globalThis.G, { mid } = G;
const tests = {
  'the starter course is playable'() {
    const s = G.fresh(1), r = G.rate(s, s.holes[0]);
    assert.equal(s.holes.length, 1); assert.equal(r.par, 4); assert.ok(r.fee > 0); assert.equal(s.money, 4000);
  },
  'building charges the quoted price and refuses bad ground'() {
    const s = G.fresh(1), plan = G.planHole(s, [7, 12], [16, 14]);
    assert.ok(plan.ok); G.addHole(s, [7, 12], [16, 14]); assert.equal(s.money, 4000 - plan.cost);
    assert.equal(G.addHole(s, [1, 1], [12, 12]).ok, false, 'the clubhouse is in the way');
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
  'saves come back whole and damaged ones are refused'() {
    const s = G.fresh(9); G.paint(s, 2, 15, 'pond'); assert.deepEqual(G.restore(JSON.stringify(s)), s);
    assert.equal(G.restore(''), null); assert.equal(G.restore('{"v":1}'), null); assert.equal(G.restore(JSON.stringify({ ...s, grid: s.grid.map(() => 'lava') })), null);
  },
};
let failed = 0;
for (const [name, run] of Object.entries(tests)) { try { run(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } }
console.log(`${Object.keys(tests).length - failed} of ${Object.keys(tests).length} passed`); process.exitCode = failed ? 1 : 0;
