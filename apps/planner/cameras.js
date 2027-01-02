// Where the camera goes during a shot in 3D. It only looks: the shot itself was settled in ball.js. Sizes are in tiles of 30 yards.
(() => {
  const G = globalThis.G, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const EARLY = 20, LONG = 1.2, NEAR = 1.6, TALL = 1.12, DIP = 0.2; // EARLY: frames before the ball comes down. LONG: shots worth a cut. NEAR: how close to the flag an ending is worth watching from the green. TALL: a golfer's height for each unit of scale. DIP: the steepest we look down, so that hills and sky stay in the picture
  const spots = new WeakMap();

  /** Whether the ground itself leaves the view from eye to a spot on it free. */
  const over = (eye, q, w) => [0.3, 0.5, 0.7, 0.85].every((t) => w.ground(lerp(eye[0], q[0], t), lerp(eye[2], q[1], t)) < lerp(eye[1], w.ground(...q) + 0.03, t));
  /** A place beside the green that sees the ball come down, where it stops and the flag, with nothing in the way. Null when there's no such place. */
  function beside(e, down, w) {
    const kept = spots.get(e.shot); if (kept && kept.wide === w.wide) return kept.spot;
    const p = e.shot.path, a = p[0], b = p.at(-1), d = p[Math.min(down, p.length - 1)], way = Math.atan2(b[1] - a[1], b[0] - a[0]), mid = [(b[0] + e.cup[0]) / 2, (b[1] + e.cup[1]) / 2], lens = 0.86;
    const back = Math.max(0.85, span(b, e.cup) / 2 / (0.72 * w.field * lens * Math.min(1.2, w.wide)) + 0.45); let spot = null;
    for (const tidy of [true, false]) for (const turn of spot ? [] : [0.6, -0.6, 1.1, -1.1, 0.15, 1.7, -1.7, 2.4, -2.4]) { const x = mid[0] + Math.cos(way + turn) * back, y = mid[1] + Math.sin(way + turn) * back; if (![b, d, e.cup].every((q) => w.clear([x, y], q)) || p.slice(down).some((q) => span(q, mid) > back * 1.5) || (tidy && w.bare && !w.bare([x, y], mid))) continue; spot = { mid, lens, eye: [x, Math.max(w.ground(x, y) + 0.12, w.ground(...mid) + 0.1 + back * 0.18), y] }; if (![b, e.cup].every((q) => over(spot.eye, q, w))) { spot.eye[1] = w.ground(...mid) + 0.14 + back * 0.3; } break; }
    spots.set(e.shot, { wide: w.wide, spot }); return spot;
  }
  /**
   * The shot to show now, or null for the usual view. e: the moment of play, see `solidScene` in app.js.
   * w: ground(x, y), field: half the height of the picture at a distance of 1, wide: its shape, clear(a, b): whether nothing tall stands between two places, bare(a, b): whether nothing at all grows just in front of a, looking to b.
   * Gives eye and at, and hard: whether we cut to it. about: what it's a picture of. lens: under 1 is closer.
   */
  function pick(e, w) {
    if (!e.cuts || e.eyes) return null; const K = e.scale, H = K * TALL, tall = w.wide < 0.8 ? 1.5 : 1, F = [Math.cos(e.angle), Math.sin(e.angle)], reach = K * (e.player && G.figure ? G.figure.reach(e.player, e.club) : 0.75), feet = [e.from[0] + F[1] * reach, e.from[1] - F[0] * reach], low = w.ground(...feet);
    if (e.mood) { // glad or sorry, face to face
      const front = e.angle + Math.PI / 2 + 1.2; for (const turn of [0.25, -0.35, 0.8, -0.9]) { const x = feet[0] + Math.cos(front + turn) * H * 2.5 * (w.wide < 0.8 ? 1.15 : 1), y = feet[1] + Math.sin(front + turn) * H * 2.5 * (w.wide < 0.8 ? 1.15 : 1); if (w.clear([x, y], feet)) return { id: 'face', hard: true, eye: [x, Math.max(w.ground(x, y) + 0.05, low + H * 0.7), y], at: [feet[0], low + H * 0.6, feet[1]], about: feet, lens: 0.9, pace: 12 }; } return null;
    }
    if (!e.shot || e.putt || !e.ball) return null; const p = e.shot.path, far = span(p[0], p.at(-1)); if (far < LONG || e.shot.events.some(([f, what]) => f < 16 && ['knock', 'tree'].includes(what))) return null; // a tree in the way: stay, and see it
    if (e.at < 0) { // The front view sees the downswing, but the ball flies past it at impact.
      const k = ease((e.at + 6) / 6), slim = w.wide < 0.8, out = H * (slim ? 1.3 : 1), on = out * (1.5 + k * 0.2), off = out * (1.15 + k * 0.15), x = e.from[0] + F[0] * on - F[1] * off, y = e.from[1] + F[1] * on + F[0] * off, mid = [0, 1].map((i) => lerp(feet[i], e.from[i], slim ? 0.42 : 0.3));
      if (w.clear([x, y], feet)) return { id: 'strike', hard: true, eye: [x, Math.max(w.ground(x, y) + 0.05, low + H * (0.3 + k * 0.06)), y], at: [mid[0], low + H * (0.56 + k * 0.05), mid[1]], about: feet, lens: 1, pace: 12 };
    }
    const down = e.shot.events.find(([, what]) => ['land', 'sand', 'holed'].includes(what))?.[0], [x, y, z] = e.ball, g = w.ground(x, y) + z;
    if (down !== undefined && down - EARLY > 18 && e.at >= down - EARLY && ['rest', 'holed'].includes(e.shot.end) && span(p.at(-1), e.cup) < NEAR) { const q = beside(e, down, w); if (q) { const t = ease((e.at - down + EARLY) / (EARLY + (w.wide < 0.8 ? Math.max(8, (p.length - down) * 0.9) : 8))), still = [q.mid[0], Math.max(w.ground(...q.mid) + 0.06, q.eye[1] - span([q.eye[0], q.eye[2]], q.mid) * DIP * 0.85), q.mid[1]]; return { id: 'green', hard: true, eye: q.eye, at: [x, g, y].map((n, i) => lerp(n, still[i], t)), about: [lerp(x, q.mid[0], t), lerp(y, q.mid[1], t)], lens: q.lens, pace: 14 }; } }
    return chase(e, [x, y, g], far, tall, w);
  }
  /** After the ball, drifting from one side of its path to the other. */
  function chase(e, [x, y, g], far, tall, w) {
    const p = e.shot.path, a = p[0], b = p.at(-1), U = [(b[0] - a[0]) / far, (b[1] - a[1]) / far], end = clamp((e.at - p.length * 0.55) / (p.length * 0.45), 0, 1), back = 1.15 * (e.near || 1) * tall * (1 - end * 0.35), side = lerp(-0.2, 0.22, ease(e.at / p.length)) * (w.wide < 0.8 ? 0.6 : 1), X = x - U[0] * back + U[1] * side, Y = y - U[1] * back - U[0] * side, turf = w.ground(x, y), Z = Math.max(w.ground(X, Y) + 0.16, lerp(g + 0.24, turf + 0.42, end)), ahead = [x + U[0] * 0.5, y + U[1] * 0.5], gap = span([X, Y], ahead), goal = (w.ground(b[0], b[1]) - Z) / Math.max(1, span([X, Y], b));
    return { id: 'chase', eye: [X, Z, Y], at: [ahead[0], Z + gap * Math.max(goal * 0.8, -DIP), ahead[1]], about: [x, y], lens: lerp(1.08, 0.98, end), pace: 4.5 };
  }
  G.cameras = { pick, EARLY };
})();
