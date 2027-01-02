// The practice range: a field of its own, where you can try any shot without playing a round. Nothing here touches the club.
(() => {
  const G = globalThis.G, { YARDS, at, mid, span } = G, N = 36; // a field of its own size
  const SPOT = [18, 32], FLAGS = [60, 95, 150, 210, 240], SLIP = { 60: 0, 95: -1, 150: 1, 210: 0, 240: 0 };
  const LIES = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', bunker: 'Sand', green: 'Green' }, HILLS = { '-1': 'Downhill', 0: 'Level', 1: 'Uphill' };
  const WINDS = { none: ['Still', 0, 0], head: ['Against', 0, 1], tail: ['Behind', 0, -1], left: ['From the left', 1, 0], right: ['From the right', -1, 0] };
  const FREE = { lie: 'tee', hill: 0, tree: 0, wind: 'none', blow: 12, flag: 150 }, CORNER = [SPOT[0] + 3, SPOT[1] - 6];
  /** Where the flag stands for a distance in yards. Putts are in feet, twenty to a tile. */
  const flagAt = (set) => (set.lie === 'green' ? [SPOT[0] + 0.5, SPOT[1] + 0.5] : set.corner ? CORNER : [SPOT[0] + SLIP[set.flag], Math.round(SPOT[1] - set.flag / YARDS)]);
  /** A field with the same season and the same golfer, and nobody else. */
  function field(s) {
    const t = G.fresh(7); delete t.high; Object.assign(t, { range: true, wide: N, heat: G.sized({ wide: N }, G.heat), sandbox: true, site: s.site, month: s.month, clock: s.clock, guests: s.guests, you: s.you, plots: Array(G.PLOTS).fill(1), wind: [0, 0] }); return prepare(t, { ...FREE });
  }
  const prepare = (t, set) => G.sized({ wide: N }, () => lay(t, set));
  function lay(t, set) {
    const g = Array(N * N).fill('rough'), put = (x, y, w, h, k) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (G.inside(a, b)) g[at(a, b)] = k; }, [sx, sy] = SPOT;
    if (set.corner) { put(sx - 3, sy - 4, 5, 3, 'fairway'); put(sx - 1, sy - 9, 8, 5, 'fairway'); for (const [x, y] of [[1, -2], [2, -3], [2, -4], [3, -3], [3, -4], [4, -4]]) g[at(sx + x, sy + y)] = 'pine'; } else put(sx - 3, 20, 7, 11, 'fairway'); for (let y = 19; y < 34; y += 2) { g[at(sx - 6, y)] = 'pine'; g[at(sx + 6, y)] = y % 4 === 3 ? 'maple' : 'birch'; }
    { const [x, y] = flagAt(set); if (set.lie !== 'green') { put(x - 1, y - 1, 3, 2, 'green'); g[at(x + (set.flag === 95 ? -2 : 2), y)] = 'bunker'; } }
    if (set.lie === 'green') put(sx - 2, sy - 2, 5, 4, 'green'); else if (set.lie !== 'tee') put(sx - 1, sy - 1, 3, 3, set.lie); else put(sx - 1, sy, 3, 1, 'fairway'); if (set.tree) g[at(sx, sy - 2)] = 'pine';
    // Three steps up to the flag, or three down from the tee
    const top = (x, y) => { const edge = Math.min(x, y, N - 1 - x, N - 1 - y), far = set.flag / YARDS; return Math.max(0, Math.min(3, edge, set.hill > 0 ? sy - Math.max(2, Math.round(far) - 4) - y : 3 - (sy - 1 - y))); }; if (set.hill) t.high = Array.from({ length: N * N }, (_, i) => top(i % N, Math.floor(i / N))); else delete t.high;
    const cup = set.lie === 'green' ? [sx + (set.feet > 9 ? 1 : 0), sy - 1] : flagAt(set), tee = set.lie === 'tee' ? [...SPOT] : [sx, N - 2];
    t.grid = g; t.holes = [{ id: 1, tee, cup, best: 0, played: 0, strokes: 0, wear: 0, name: 'Practice range', rounds: 0, form: 0, laid: t.month }]; t.set = set; t.rev++; return t;
  }
  /** Where you hit from. */
  const ballAt = () => mid(SPOT);
  /** A compass for the wind. The range runs away from you, so "against" blows back towards the tee. */
  const windOf = (set) => { const [, x, y] = WINDS[set.wind]; return [x * set.blow, y * set.blow]; };
  /** What a practice shot did, measured the way a coach would. */
  function measure(t, shot, from = ballAt()) {
    const cup = mid(t.holes[0].cup), line = Math.atan2(cup[1] - from[1], cup[0] - from[0]), dx = shot.x - from[0], dy = shot.y - from[1], down = shot.path[shot.events ? G.landing(shot) : shot.path.length - 1], lie = shot.end === 'rest' ? G.lieAt(t, shot.x, shot.y) : shot.end;
    return { club: shot.club, shape: shot.shape, spin: shot.spin || 0, curl: shot.curl || 0, miss: shot.miss, end: shot.end, lie, total: Math.round(Math.hypot(dx, dy) * YARDS), carry: Math.round(span(down, from) * YARDS), side: Math.round((Math.cos(line) * dy - Math.sin(line) * dx) * YARDS), long: Math.round((Math.cos(line) * dx + Math.sin(line) * dy - span(from, cup)) * YARDS), left: shot.end === 'holed' ? 0 : Math.round(span([shot.x, shot.y], cup) * YARDS), high: Math.round(Math.max(...shot.path.map((p) => p[2])) * 30), green: shot.end === 'holed' || lie === 'green' };
  }

  // ---- Lessons: each asks for a few good shots out of your last five
  const DRILLS = [
    { id: 'drive', name: 'Find the fairway', text: 'Hit it 200 yards or more, within 15 yards of the line.', need: 3, set: { flag: 240 }, good: (r) => r.total >= 200 && Math.abs(r.side) <= 15 },
    { id: 'iron', name: 'Short iron', text: 'Stop it within 12 yards of the 95-yard flag.', need: 3, set: { lie: 'fairway', flag: 95 }, good: (r) => r.left <= 12 },
    { id: 'wind', name: 'Across the wind', text: 'The wind blows from the left. Aim off, and finish within 15 yards of the flag.', need: 2, set: { lie: 'fairway', flag: 150, wind: 'left', blow: 15 }, good: (r) => r.left <= 15 },
    { id: 'draw', name: 'Draw it round', text: 'There’s a tree in the way. Aim right of it and flick to the left. Finish within 25 yards of the flag.', need: 2, set: { flag: 210, tree: 1 }, good: (r) => r.curl < -0.15 && r.left <= 25 },
    { id: 'fade', name: 'Fade it round', text: 'Round the same tree from the other side: aim left of it and flick to the right.', need: 2, set: { flag: 210, tree: 1 }, good: (r) => r.curl > 0.15 && r.left <= 25 },
    { id: 'hill', name: 'Up the hill', text: 'The flag is three steps above you. Finish within 15 yards of it.', need: 2, set: { lie: 'fairway', flag: 150, hill: 1 }, good: (r) => r.left <= 15 },
    { id: 'sand', name: 'Out of the sand', text: 'From a bunker to within 12 yards of the flag.', need: 2, set: { lie: 'bunker', flag: 60 }, good: (r) => r.left <= 12 },
    { id: 'chip', name: 'Chip and run', text: 'Pull back a little and flick slowly. The ball stays low, lands short and rolls up. Finish within 8 yards of the flag.', need: 2, set: { lie: 'fairway', flag: 60 }, good: (r) => r.spin < -0.3 && r.left <= 8 },
    { id: 'bite', name: 'Stop it quickly', text: 'Flick fast for more backspin. Land it by the flag and stop it within 8 yards of where it lands.', need: 2, set: { lie: 'fairway', flag: 95 }, good: (r) => r.spin > 0.3 && r.left <= 15 && Math.abs(r.total - r.carry) <= 8 },
    { id: 'putt', name: 'Hole it', text: 'Twenty feet, and the green isn’t flat.', need: 2, set: { lie: 'green', flag: 60 }, good: (r) => r.end === 'holed' },
    { id: 'escape', hard: 1, name: 'The long bunker', text: 'Sand again, but the flag is 95 yards off. Finish within 12 yards of it.', need: 2, set: { lie: 'bunker', flag: 95 }, good: (r) => r.left <= 12 },
    { id: 'slope', hard: 1, name: 'Uneven lie', text: 'From the rough on a downhill slope, with the wind from the right. Finish within 15 yards.', need: 2, set: { lie: 'rough', flag: 150, hill: -1, wind: 'right', blow: 10 }, good: (r) => r.left <= 15 },
    { id: 'corner', hard: 1, name: 'Round the corner', text: 'Aim left and flick to the right, round the pines. Finish on short grass, within 20 yards of the flag.', need: 2, set: { flag: 200, corner: 1 }, good: (r) => r.left <= 20 && ['fairway', 'green', 'holed'].includes(r.lie) },
  ], LAST = 5, GAIN = 3;
  /** How a lesson is going: the good ones among the last five balls. */
  const going = (d, shots) => shots.slice(-LAST).filter((r) => d.good(r)).length;
  /** The first time through brings hearts to the club. Returns them, or 0. */
  function passed(s, d) { s.drills = s.drills || {}; if (s.drills[d.id]) return 0; s.drills[d.id] = 1; s.hearts += GAIN; if (DRILLS.every((q) => q.hard || s.drills[q.id])) G.moment(s, 'Every lesson on the practice range passed', 'drills'); if (DRILLS.every((q) => s.drills[q.id])) G.moment(s, 'The hardest lessons passed too', 'drills2'); return GAIN; }
  /** What a coach would say after three balls in a row that weren't good enough: the club or the shape first, then the aim, then the power. */
  function hint(t, set, d, shots) {
    const last = shots.slice(-3); if (last.length < 3 || set.lie === 'green' || last.some((r) => (d ? d.good(r) : r.left <= 15))) return null;
    const lie = G.lieAt(t, ...ballAt()), cup = mid(t.holes[0].cup), soil = G.sky(t).soil, land = G.lieAt(t, ...cup), want = d?.id === 'draw' ? -1 : d?.id === 'fade' || d?.id === 'corner' ? 1 : 0, now = last.at(-1), shape = 0;
    const far = span(ballAt(), cup) + G.uphill(t, ballAt(), cup), club = G.pickClub(far, lie, land, soil, shape), most = (c) => Math.round(G.reach(G.CLUBS[c], 1, lie, land, soil, shape) * YARDS), name = (c) => G.CLUBS[c].name.toLowerCase();
    if (want && !(now.curl * want > 0.15)) return { text: `A straight ball can’t get round. Aim ${want < 0 ? 'right' : 'left'} of the trees and flick up to the ${want < 0 ? 'left' : 'right'}.` };
    if (d?.id === 'chip' && now.spin >= -0.3) return { text: 'That was too quick. A slow, smooth flick keeps it low and lets it run.' };
    if (d?.id === 'bite' && now.spin <= 0.3) return { text: 'Flick faster. The quicker the flick, the more it spins and the sooner it stops.' };
    if (now.club > club && most(now.club) < far * YARDS) return { text: `The ${name(now.club)} goes ${most(now.club)} yards at most from here. Try the ${name(club)}.`, club };
    if (now.club < club - 1) return { text: `The ${name(now.club)} is more club than you need. Try the ${name(club)}.`, club };
    const mean = (k) => Math.round(last.reduce((n, r) => n + r[k], 0) / 3), side = mean('side'), long = mean('long');
    if (Math.abs(side) > 8 && Math.abs(side) >= Math.abs(long)) return { text: `You’re finishing about ${Math.abs(side)} yards ${side > 0 ? 'right' : 'left'}. ${set.wind === 'left' || set.wind === 'right' ? 'That’s the wind: aim the same distance the other side of the flag.' : 'Strike nearer the red mark or flick straighter, or aim a little the other way.'}` };
    if (Math.abs(long) > 8) return { text: `You’re about ${Math.abs(long)} yards ${long > 0 ? 'long. Stop the needle just before the gold mark.' : 'short. Let the needle reach the gold mark, or aim past the flag.'}` };
    return { text: 'Close. The same swing again, and wait for the red mark.' };
  }
  /** Keeps personal records, and says so when one falls. Distance only counts on level ground with no wind. */
  function mark(s, set, r, shots) {
    const m = (s.marks ||= { drive: 0, near: {}, putts: 0 }); if (set.lie === 'green') { let run = 0; for (let i = shots.length - 1; i >= 0 && shots[i].end === 'holed'; i--) run++; if (run > m.putts) { m.putts = run; return run > 1 ? `${run} putts in a row, your best` : ''; } return ''; }
    const safe = r.end === 'holed' || r.end === 'rest'; if (!safe) return ''; let say = ''; if (!set.corner && r.left <= 30 && (m.near[set.flag] === undefined || r.left < m.near[set.flag])) { if (m.near[set.flag] !== undefined) say = `Your closest yet to the ${set.flag}`; m.near[set.flag] = r.left; }
    if (set.lie === 'tee' && !set.hill && set.wind === 'none' && r.total > m.drive) { if (m.drive) say = 'Your longest yet'; m.drive = r.total; } return say;
  }
  /** Where the last ten finished around the flag: the average, and how widely they scatter. */
  function spread(shots) {
    const q = shots.filter((r) => r.end === 'rest' || r.end === 'holed').slice(-10); if (q.length < 2) return null; const mean = (k) => q.reduce((n, r) => n + r[k], 0) / q.length, side = mean('side'), long = mean('long');
    return { list: q, side: Math.round(side), long: Math.round(long), wide: Math.round(Math.sqrt(q.reduce((n, r) => n + (r.side - side) ** 2 + (r.long - long) ** 2, 0) / q.length)) };
  }
  Object.assign(G, { RANGE: { SPOT, FLAGS, LIES, HILLS, WINDS, FREE, flagAt, field, prepare, ballAt, windOf, measure }, DRILLS, going, passed, rangeHint: hint, rangeMark: mark, spread });
})();
