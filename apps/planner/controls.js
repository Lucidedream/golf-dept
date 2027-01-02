// What lies over a 3D hole: the power bar, the pull track, the club pictures and the big calls. It only works out what to show. app.js puts it on the page and play.css dresses it.
(() => {
  const G = globalThis.G, n1 = (n) => +n.toFixed(1);
  const SHAFT = '<path d="M21.5 20L23 40" stroke="#1d2629" stroke-width="3.6"/><path d="M21.5 20L23 40" stroke="#b9c6c9" stroke-width="2"/>';
  /** Driver, wood, iron, wedge and putter, in a box of 40 by 40. */
  const CLUB_ART = [
    '<path d="M7 14C6 6 15 3 23 4s11 7 9 12-8 8-14 7S8 20 7 14z" fill="#26324f" stroke="#0d1526"/><path d="M10 12c1-5 7-7 13-6" stroke="#8fa7d8" stroke-width="2" stroke-linecap="round"/><path d="M12 20c4 3 12 3 17-1l-2 5c-4 2-10 2-13 0z" fill="#f3b530"/>',
    '<path d="M9 15C8 9 15 6 22 7s10 5 8 10-7 6-12 5-8-3-9-7z" fill="#2c5d55" stroke="#0d2622"/><path d="M12 13c1-3 6-5 11-4" stroke="#9be0d0" stroke-width="2" stroke-linecap="round"/><path d="M14 20c4 2 10 2 14-1l-2 4c-3 1-8 1-10 0z" fill="#dfe7e8"/>',
    '<path d="M10 8l13 7 1 9-5 1C13 23 8 16 8 10z" fill="#c9d3d6" stroke="#57656a"/><path d="M11 11l10 6M11 14l10 6M13 18l7 4" stroke="#7e8d92" stroke-width="1.2"/>',
    '<path d="M7 7l16 7 2 11-6 1C11 24 6 16 5 9z" fill="#dce4e6" stroke="#57656a"/><path d="M8 10l13 7M8 13l13 7M10 17l11 6" stroke="#8b999e" stroke-width="1.2"/>',
    '<path d="M7 11h21a3 3 0 0 1 3 3v6a2 2 0 0 1-2 2H9a4 4 0 0 1-4-4v-5a2 2 0 0 1 2-2z" fill="#e0b45a" stroke="#6d5018"/><path d="M8 14h20" stroke="#fff1c9" stroke-width="2" stroke-linecap="round"/><path d="M18 11v5" stroke="#fff" stroke-width="2"/>',
  ].map((head) => `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true">${SHAFT}${head}</svg>`);

  /** A bar of half-width w between powers a and b, where power 1 is `long` away. way: -1 goes up the screen, 1 down it. bend: how far its end leans over. */
  function bar(long, w, a, b, bend, way) {
    const left = [], right = [];
    for (let n = 0; n <= 14; n++) { const t = a + ((b - a) * n) / 14, x = bend * t * Math.abs(t), y = way * t * long; left.push(`${n1(x - w)} ${n1(y)}`); right.unshift(`${n1(x + w)} ${n1(y)}`); }
    return `M${left.join('L')}L${right.join('L')}Z`;
  }
  const LOW = -0.13; // how far under the mark a Timing swing can fall, see `golf` in app.js
  /**
   * The power bar beside the golfer and the track under the thumb, as SVG. Both have the same four dots as the map.
   * long, reach: a full swing in pixels on each. u: the size of everything. value: the power so far. want: the power the distance needs. curl: how the ball will bend.
   * tap: a Timing swing, which has a red mark to hit. needle: where its needle is, or null.
   */
  function meter({ long, reach, u, value = 0, want = null, curl = 0, tap = false, needle = null }) {
    const w = 7.5 * u, bend = curl * long * 0.3, lean = -curl * reach * 0.28, at = (t, k) => k * t * Math.abs(t), low = tap ? LOW : 0;
    const dots = (L, way, k) => [0.25, 0.5, 0.75, 1].map((t) => `<circle class="${t === 1 ? 'full' : ''}" cx="${n1(at(t, k))}" cy="${n1(way * t * L)}" r="${(t === 1 ? 4 : 2.5) * u}"/>`).join('');
    const mark = (x, y, size) => `<path d="M${n1(x)} ${n1(y)}l${-size * u} ${-size * 0.65 * u}v${size * 1.3 * u}z"/>`, back = (x, y, size) => `<path d="M${n1(x)} ${n1(y)}l${size * u} ${-size * 0.65 * u}v${size * 1.3 * u}z"/>`;
    const gauge = `<path class="back" d="${bar(long, w, low, 1, bend, -1)}"/>${value > 0.01 ? `<path class="fill" d="${bar(long, w, 0, Math.min(1, value), bend, -1)}"/>` : ''}${tap ? `<path class="sweet" d="${bar(long, w, -0.03, 0.03, 0, -1)}"/>` : ''}<path class="rim" d="${bar(long, w, low, 1, bend, -1)}"/>${dots(long, -1, bend)}${needle === null ? '' : `<path class="needle" d="M${-w - 4 * u} ${n1(-needle * long)}h${2 * w + 8 * u}"/>`}${want === null ? '' : `<g id="gwant">${mark(at(want, bend) - w - 2 * u, -want * long, 10)}</g>`}`;
    const track = `<path class="back" d="${bar(reach, 9 * u, 0, 1.1, lean, 1)}"/>${dots(reach, 1, lean)}${want === null ? '' : `<g class="want">${mark(at(want, lean) - 32 * u, want * reach, 14)}${back(at(want, lean) + 32 * u, want * reach, 14)}</g>`}`;
    return { gauge, track, ball: [n1(at(value, lean)), n1(value * reach)] };
  }

  /** What the big call says first, and what goes in small under it. */
  function split(text) {
    const q = /^(.+?[.!?])\s+(.+)$/.exec(text); return q ? [q[1].replace(/\.$/, ''), q[2]] : [text.replace(/\.$/, ''), ''];
  }
  /**
   * The big calls, one at a time: the hole, how the shot went, whose stroke it is, and what you made.
   * Give it the moment of play and the time in seconds, and it gives back the call to show, or null.
   * hole, stroke: what tells one from the next. intro: [text, more]. say: the game's own message. moving: a swing or a flight. done: the hole is over. quiet: don't count strokes.
   */
  function calls() {
    let hole = null, stroke = null, said = null, moving = false, now = null, end = 0, line = [];
    return (q, time) => {
      if (q.hole !== hole) { hole = q.hole; stroke = q.stroke; said = null; now = null; line = q.intro ? [{ text: q.intro[0], more: q.intro[1], kind: '', left: 2.4 }] : []; }
      if (q.moving && !moving) { now = null; line = []; } moving = q.moving;
      if (q.say !== said) {
        said = q.say;
        if (said) { const [text, more] = split(said.text), bad = said.good === false; now = null; line = [{ text, more: [more, bad || q.done || q.moving ? '' : q.togo].filter(Boolean).join(' · '), kind: [q.done && 'big', bad && 'bad'].filter(Boolean).join(' '), left: q.done ? Infinity : 1.9 }]; }
      }
      if (q.stroke !== stroke && !q.done && !q.moving) { stroke = q.stroke; if (!q.quiet) line.push({ text: `Stroke ${q.stroke}`, more: '', kind: '', left: 1.1 }); }
      if (now && (time >= end || (!q.done && now.left === Infinity))) now = null;
      if (!now && line.length) { now = line.shift(); end = time + now.left; }
      return now;
    };
  }
  /** Light, stronger and strong wind, for the colour of the arrow. */
  const breeze = (mph) => (mph < 8 ? 'light' : mph < 15 ? 'brisk' : 'strong');

  /**
   * How long to wait between 3D pictures, in seconds, 0 for as often as the screen allows. Drawing is most of what warms a phone, and
   * while nothing but grass and leaves moves, half as many look the same. covered: a window lies over the hole. waiting: nothing happens until you swing.
   * since: seconds since you last touched anything. moving: the camera is still on its way.
   */
  const restOf = ({ covered, waiting, since, moving }) => (since < 0.4 || moving ? 0 : covered ? 1 / 15 : waiting ? 1 / 30 : 0);
  Object.assign(G, { restOf, CLUB_ART, meter, calls, breeze });
})();
