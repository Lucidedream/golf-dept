// The clubhouse: an open-topped hall on its own strip of land behind the course. World rows -10 to -1 belong to it.
(() => {
  const G = globalThis.G, { KINDS, COMBOS, N } = G;
  const DEEP = 10, WIDE = 16, SIZES = [[8, 6], [10, 7], [12, 8], [14, 9], [16, 10]], GROW = [0, 3000, 8000, 20000, 45000];
  // size runs along x then y. charm makes nearby stalls dearer and the whole hall nicer. hearts and rank unlock a piece.
  // seats: x, y inside the piece, and whether the guest sits in front of it.
  const FURNITURE = {
    soda: { name: 'Drinks machine', group: 'Stalls', cost: 300, up: 8, shop: 1, serves: ['drink'], price: 9, line: 'Ice cold', hint: 'For thirsty golfers' },
    cone: { name: 'Ice cream bar', group: 'Stalls', cost: 500, up: 14, shop: 1, serves: ['food'], price: 14, line: 'Two scoops!', hint: 'A quick treat' },
    bakery: { name: 'Bakery', group: 'Stalls', cost: 800, up: 20, shop: 1, serves: ['food'], price: 19, line: 'Still warm', hearts: 6, hint: 'Bread and buns' },
    florist: { name: 'Florist', group: 'Stalls', cost: 900, up: 22, shop: 1, serves: ['gear'], price: 24, charm: 2, line: 'For my room', hearts: 8, hint: 'Sells well and looks lovely' },
    books: { name: 'Bookstall', group: 'Stalls', cost: 1100, up: 24, shop: 1, serves: ['gear'], price: 28, line: 'A good read', hearts: 8, hint: 'Swing manuals and sea stories' },
    noodles: { name: 'Noodle bar', group: 'Stalls', cost: 1500, up: 34, shop: 1, serves: ['food'], price: 34, line: 'Slurp!', hearts: 10, rank: 1, hint: 'A proper hot lunch' },
    outfit: { name: 'Outfitter', group: 'Stalls', size: [2, 1], cost: 2200, up: 46, shop: 1, serves: ['gear'], price: 62, line: 'A new cap', hearts: 12, rank: 1, hint: 'Caps, shirts and shoes' },
    clubs: { name: 'Club maker', group: 'Stalls', size: [2, 1], cost: 3200, up: 60, shop: 1, serves: ['gear'], price: 90, line: 'Hand made', hearts: 18, rank: 2, hint: 'The dearest thing in the hall' },
    plant: { name: 'Potted palm', group: 'Lounge', cost: 120, up: 2, charm: 3, hint: 'Nearby stalls charge more' },
    table2: { name: 'Table for two', group: 'Lounge', size: [2, 1], cost: 250, up: 4, charm: 1, floor: 'wood', eat: true, seats: [[0.22, 0.5, 1], [1.78, 0.5, 1]], hint: 'Diners stay and tip' },
    sofa: { name: 'Sofa', group: 'Lounge', size: [2, 1], cost: 300, up: 4, charm: 2, serves: ['rest'], price: 0, line: 'Much better', floor: 'rug', seats: [[0.6, 0.55, 1], [1.4, 0.55, 1]], hint: 'A free rest' },
    trophy: { name: 'Trophy cabinet', group: 'Lounge', size: [2, 1], cost: 3000, up: 6, charm: 8, floor: 'rug', hearts: 30, hint: 'Shows every cup the club has won' },
    aquarium: { name: 'Aquarium', group: 'Lounge', size: [2, 1], cost: 7500, up: 40, charm: 13, floor: 'stone', hearts: 60, rank: 2, hint: 'Rare fish, and a crowd around them' },
    table4: { name: 'Table for four', group: 'Lounge', size: [2, 2], cost: 600, up: 8, charm: 2, floor: 'wood', eat: true, seats: [[0.6, 0.2, 0], [1.4, 0.2, 0], [0.6, 1.8, 1], [1.4, 1.8, 1]], hearts: 5, hint: 'Room for a fourball' },
    statue: { name: 'Hound statue', group: 'Lounge', cost: 900, charm: 5, floor: 'stone', hearts: 8, hint: 'The club’s first caddie, in bronze' },
    piano: { name: 'Piano', group: 'Lounge', size: [2, 1], cost: 1800, up: 10, charm: 6, floor: 'rug', hearts: 12, hint: 'Slightly out of tune' },
    fountain: { name: 'Fountain', group: 'Lounge', size: [2, 2], cost: 2600, up: 16, charm: 9, floor: 'stone', hearts: 16, rank: 1, hint: 'The heart of a grand hall' },
    mat: { name: 'Putting mat', group: 'Practice', size: [2, 1], cost: 900, up: 8, trains: 'putting', price: 6, line: 'Putting up', hearts: 6, hint: 'Golfers get better at putting' },
    net: { name: 'Driving net', group: 'Practice', size: [2, 1], cost: 1300, up: 12, trains: 'carry', price: 8, line: 'Carry up', hearts: 8, hint: 'Golfers hit it further' },
    sim: { name: 'Golf simulator', group: 'Practice', size: [2, 2], cost: 2800, up: 30, trains: 'control', price: 14, line: 'Control up', hearts: 14, rank: 1, hint: 'Golfers hit it straighter' },
  };
  for (const [k, f] of Object.entries(FURNITURE)) KINDS[k] = { hall: true, size: [1, 1], ...f };
  const HALL_FIRST = ['soda', 'cone', 'plant', 'table2', 'sofa'];
  const serving = (list, want) => list.filter((i) => KINDS[i.k].serves?.includes(want)).length, many = (list, ...ks) => list.filter((i) => ks.includes(i.k)).length;
  // by: the piece a hall combo is measured from. test: what must stand within three tiles of it.
  COMBOS.push(
    { id: 'court', name: 'Food Court', hint: 'Clubhouse: three food stalls around a table', by: ['table2', 'table4'], test: (q) => serving(q, 'food') >= 3, boost: 1.3 },
    { id: 'arcade', name: 'Shopping Row', hint: 'Clubhouse: three stalls for browsers, side by side', by: ['florist', 'books', 'outfit', 'clubs'], test: (q) => serving(q, 'gear') >= 3, boost: 1.3 },
    { id: 'palms', name: 'Palm Court', hint: 'Clubhouse: water, with three palms', by: ['fountain'], test: (q) => many(q, 'plant') >= 3, boost: 1.25 },
    { id: 'recital', name: 'Recital Corner', hint: 'Clubhouse: music, and somewhere soft to hear it', by: ['piano'], test: (q) => many(q, 'sofa') >= 1, boost: 1.2 },
    { id: 'academy', name: 'Golf Academy', hint: 'Clubhouse: every practice area together', by: ['sim'], test: (q) => many(q, 'mat') && many(q, 'net'), boost: 1.5 },
  );

  const no = (why) => ({ ok: false, why });
  const start = () => ({ level: 0, items: [{ k: 'soda', x: 1, y: -6 }, { k: 'plant', x: 0, y: -6 }, { k: 'sofa', x: 3, y: -6 }, { k: 'plant', x: 0, y: -1 }, { k: 'plant', x: 7, y: -6 }] });
  const hallSize = (s) => SIZES[s.hall.level];
  const sizeOf = (i) => (i.flip ? [KINDS[i.k].size[1], KINDS[i.k].size[0]] : KINDS[i.k].size);
  const middle = (i) => { const [w, h] = sizeOf(i); return [i.x + w / 2, i.y + h / 2]; };
  const inHall = (s, x, y) => { const [w, d] = hallSize(s); return y < 0 && y >= -d && x >= 0 && x < w; };
  const covers = (i, x, y) => { const [w, h] = sizeOf(i); return x >= i.x && x < i.x + w && y >= i.y && y < i.y + h; };
  const itemAt = (s, x, y) => s.hall.items.find((i) => covers(i, x, y));
  // Doors: two tiles onto the course, and two onto the porch.
  const doorway = (s, x, y) => (y === -1 && (x === 3 || x === 4)) || (x === hallSize(s)[0] - 1 && (y === -4 || y === -3));
  const signpost = (s) => [hallSize(s)[0] + 1.9, -6.2];
  const porch = (s) => [hallSize(s)[0] + 1.3, -3];

  /** Which cells a guest can stand on, as a fast lookup, and everywhere reachable from the course door. */
  function plan(s, items = s.hall.items) {
    const [w, d] = hallSize(s), full = new Uint8Array(WIDE * DEEP), seen = new Uint8Array(WIDE * DEEP), at = (x, y) => (y + DEEP) * WIDE + x;
    for (const i of items) { const [a, b] = sizeOf(i); for (let y = i.y; y < i.y + b; y++) for (let x = i.x; x < i.x + a; x++) full[at(x, y)] = 1; }
    const todo = [[3, -1]]; seen[at(3, -1)] = 1;
    while (todo.length) { const [x, y] = todo.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= -d && a < w && b < 0 && !full[at(a, b)] && !seen[at(a, b)]) { seen[at(a, b)] = 1; todo.push([a, b]); } }
    return { full, can: (x, y) => x >= 0 && x < w && y >= -d && y < 0 && seen[at(x, y)] === 1 };
  }
  let kept = {};
  const floor = (s) => { if (kept.s !== s || kept.rev !== s.rev || kept.hall !== s.hall) kept = { s, rev: s.rev, hall: s.hall, plan: plan(s) }; return kept.plan; };
  /** The cells next to a piece, its front side first. */
  function sides(i) {
    const [w, h] = sizeOf(i), out = [], front = [], rest = [];
    for (let x = i.x; x < i.x + w; x++) { (i.flip ? rest : front).push([x, i.y + h]); out.push([x, i.y - 1]); }
    for (let y = i.y; y < i.y + h; y++) { (i.flip ? front : rest).push([i.x + w, y]); out.push([i.x - 1, y]); }
    return [...front, ...rest, ...out];
  }
  /** n: how many guests are there already, so a queue spreads out instead of standing in one spot. */
  const standBy = (s, i, n = 0) => { const { can } = floor(s), list = sides(i).filter(([x, y]) => can(x, y)), c = list[n % list.length]; return c ? [c[0] + 0.5, c[1] + 0.5] : null; };
  function fits(s, item, skip) {
    const [w, h] = sizeOf(item), others = s.hall.items.filter((i) => i !== skip);
    for (let y = item.y; y < item.y + h; y++) for (let x = item.x; x < item.x + w; x++) {
      if (!inHall(s, x, y)) return 'That goes inside the clubhouse';
      if (doorway(s, x, y)) return 'Keep the doorways clear';
      if (others.some((i) => covers(i, x, y))) return 'Something is already here';
    }
    const all = [...others, item], { can } = plan(s, all), [wide] = hallSize(s);
    if (!can(wide - 1, -3) || !can(wide - 1, -4) || !can(4, -1) || !all.every((i) => KINDS[i.k].charm && !KINDS[i.k].serves && !KINDS[i.k].seats || sides(i).some(([x, y]) => can(x, y)))) return 'Leave guests a way through';
    return '';
  }
  function furnish(s, k, x, y, flip) {
    const item = { k, x, y }; if (flip) item.flip = 1;
    if (!s.open.includes(k)) return no('Unlock it first');
    const why = fits(s, item); if (why) return no(why);
    if (!s.sandbox && s.money < KINDS[k].cost) return no(`${KINDS[k].name} costs ${KINDS[k].cost} G`);
    delete s.stock[`${x},${y}`]; s.hall.items.push(item); if (!s.sandbox) G.book(s, 'building', -KINDS[k].cost); s.rev++;
    return { ok: true, item };
  }
  function shift(s, item, x, y, flip) {
    const next = { k: item.k, x, y }; if (flip) next.flip = 1;
    const why = fits(s, next, item); if (why) return no(why);
    const shelf = s.stock[`${item.x},${item.y}`]; delete s.stock[`${item.x},${item.y}`]; if (shelf !== undefined) s.stock[`${x},${y}`] = shelf;
    s.hall.items[s.hall.items.indexOf(item)] = next; s.rev++;
    return { ok: true, item: next };
  }
  function takeAway(s, item) { const n = s.hall.items.indexOf(item); if (n < 0) return no(''); s.hall.items.splice(n, 1); s.rev++; return { ok: true }; }
  const locked = (s, k) => (s.open.includes(k) ? '' : s.rank < (KINDS[k].rank || 0) ? `Needs ${KINDS[k].rank} star${KINDS[k].rank > 1 ? 's' : ''}` : 'hearts');
  function unlock(s, k) {
    const why = locked(s, k); if (!why) return no(''); if (why !== 'hearts') return no(why);
    if (s.hearts < KINDS[k].hearts) return no(`${KINDS[k].name} needs ${KINDS[k].hearts} hearts`);
    s.hearts -= KINDS[k].hearts; s.open.push(k); return { ok: true };
  }
  /** What the next size costs, or why it has to wait. */
  function nextSize(s) {
    const n = s.hall.level + 1; if (n >= SIZES.length) return null;
    return { size: SIZES[n], cost: GROW[n], why: !s.sandbox && s.rank < n - 1 ? `Needs ${n - 1} star${n > 2 ? 's' : ''}` : !s.sandbox && s.money < GROW[n] ? `This needs ${GROW[n].toLocaleString('en-US')} G` : '' };
  }
  function expand(s) {
    const q = nextSize(s); if (!q) return no('The hall is as big as it gets'); if (q.why) return no(q.why);
    if (!s.sandbox) G.book(s, 'building', -q.cost); s.hall.level++; s.rev++;
    return { ok: true };
  }

  const near = (s, i) => { const [a, b] = middle(i); return s.hall.items.filter((q) => { const [c, d] = middle(q); return q !== i && Math.hypot(a - c, b - d) <= 3; }); };
  /** Every combo standing in the hall, with the pieces it lifts. */
  const hallSpots = (s) => COMBOS.filter((c) => c.by).flatMap((c) => s.hall.items.filter((i) => c.by.includes(i.k)).map((i) => ({ c, i, list: [i, ...near(s, i)] })).filter((q) => c.test(q.list)));
  function worth(s, i) {
    const charm = Math.min(10, near(s, i).reduce((n, q) => n + (KINDS[q.k].charm || 0), 0)), combo = Math.max(1, ...hallSpots(s).filter((q) => q.list.includes(i)).map((q) => q.c.boost));
    return { charm, combo, price: Math.round(KINDS[i.k].price * (1 + charm * 0.05) * combo * G.prestige(s)) };
  }
  /** 0 to 100: how pleasant the hall is for its size. */
  const comfort = (s) => { const [w, d] = hallSize(s); return Math.min(100, Math.round((s.hall.items.reduce((n, i) => n + (KINDS[i.k].charm || 0), 0) * 100) / (w * d * 0.45))); };
  /** The hall part of a save, or null if it cannot be used. */
  function mend(s) {
    if (!s.hall) { s.hall = start(); s.grid = s.grid.map((k) => (k === 'club' ? 'rough' : k)); for (const k of HALL_FIRST) if (!s.open.includes(k)) s.open.push(k); if (s.sandbox) for (const k in FURNITURE) if (!s.open.includes(k)) s.open.push(k); }
    return SIZES[s.hall.level] && Array.isArray(s.hall.items) && s.hall.items.every((i) => KINDS[i.k]?.hall && inHall(s, i.x, i.y)) ? s : null;
  }
  Object.assign(G, { DEEP, WIDE, HALL_FIRST, hallStart: start, hallSize, sizeOf, middle, inHall, itemAt, doorway, porch, signpost, floor, standBy, fits, furnish, shift, takeAway, locked, unlock, nextSize, expand, hallSpots, worth, comfort, mend });
})();
