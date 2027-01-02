// The new controls for 3D play. They read the real game (App.play) and press its real buttons; no game file is changed.
(() => {
  const G = globalThis.G, { scene, ui, size } = globalThis.MOCK, $ = (q) => document.querySelector(q), body = document.body, mid = G.mid, span = G.span, phone = size !== 'wide', AQUA = '#12e2bd';
  const icon = (d) => `<svg class="line" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, MOCKDIR = document.currentScript.src.replace(/[^/]*$/, '');
  // Five club heads, seen from above with the shaft coming down
  const SHAFT = '<path d="M21.5 20L23 40" stroke="#1d2629" stroke-width="3.6"/><path d="M21.5 20L23 40" stroke="#b9c6c9" stroke-width="2"/>';
  const HEADS = [
    `${SHAFT}<path d="M7 14C6 6 15 3 23 4s11 7 9 12-8 8-14 7S8 20 7 14z" fill="#26324f" stroke="#0d1526"/><path d="M10 12c1-5 7-7 13-6" stroke="#8fa7d8" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 20c4 3 12 3 17-1l-2 5c-4 2-10 2-13 0z" fill="#f3b530"/>`,
    `${SHAFT}<path d="M9 15C8 9 15 6 22 7s10 5 8 10-7 6-12 5-8-3-9-7z" fill="#2c5d55" stroke="#0d2622"/><path d="M12 13c1-3 6-5 11-4" stroke="#9be0d0" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M14 20c4 2 10 2 14-1l-2 4c-3 1-8 1-10 0z" fill="#dfe7e8"/>`,
    `${SHAFT}<path d="M10 8l13 7 1 9-5 1C13 23 8 16 8 10z" fill="#c9d3d6" stroke="#57656a"/><path d="M11 11l10 6M11 14l10 6M13 18l7 4" stroke="#7e8d92" stroke-width="1.2"/>`,
    `${SHAFT}<path d="M7 7l16 7 2 11-6 1C11 24 6 16 5 9z" fill="#dce4e6" stroke="#57656a"/><path d="M8 10l13 7M8 13l13 7M10 17l11 6" stroke="#8b999e" stroke-width="1.2"/>`,
    `${SHAFT}<path d="M7 11h21a3 3 0 0 1 3 3v6a2 2 0 0 1-2 2H9a4 4 0 0 1-4-4v-5a2 2 0 0 1 2-2z" fill="#e0b45a" stroke="#6d5018"/><path d="M8 14h20" stroke="#fff1c9" stroke-width="2" stroke-linecap="round"/><path d="M18 11v5" stroke="#fff" stroke-width="2"/>`];
  const club = (i) => `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true">${HEADS[i]}</svg>`, ARROW = '<svg viewBox="0 0 40 40"><path d="M20 1L35 17H26V39H14V17H5z"/></svg>';
  const nu = document.createElement('div'); nu.id = 'nu';
  nu.innerHTML = `
    <div id="top" class="fade"><div id="strip"><span></span><span></span></div><div id="who"><img src="${MOCKDIR}face.png" alt=""><b></b></div><div id="stand2"><div class="pill" id="nth"></div><div class="pill" id="togo"></div></div><button id="rank"></button></div>
    <div id="side2" class="fade"><div id="dial" role="img"><div id="plane"><i class="soil"></i><i class="turf"></i><div id="blow">${[0, 1, 2, 3, 4, 5].map((z) => ARROW.replace('<svg', `<svg style="transform:translateZ(calc(${3 + z * 1.3} * var(--u)))"`)).join('')}</div></div><span></span></div>
      <div id="above"><button class="tag" id="tilt">${icon('M3 19h18L3 8zM9 5l8 5M17 6v4.4h-4.4')}Terrain</button><button class="tag" id="grow">${icon('M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21M10.5 8v5M8 10.5h5')}<span>Zoom</span></button></div><div id="gap"></div></div>
    <div id="bag2" class="fade"><div id="heads" role="group" aria-label="Choose a club"></div><div class="pill" id="clubname"></div></div>
    <div id="low" class="fade"><button class="tag" id="see">${icon('M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z')}Look around</button><button class="tag" id="more">${icon('M4 7h16M4 12h16M4 17h16')}Menu</button></div>
    <svg id="bar2" aria-hidden="true"></svg><div id="swing2" aria-hidden="true"><div id="ring"><i id="chev"></i></div><svg id="track"></svg><div id="ball"></div></div>
    <div id="hint" class="fade"><p>Pull the ball down,<br>then flick up</p><svg viewBox="0 0 54 60" aria-hidden="true"><path d="M38 12v30M32 36l6 7 6-7" fill="none" stroke="#12c9a8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="12" r="8" fill="#fff" stroke="#4b5356" stroke-width="2"/><path d="M14 54c-5-5-8-10-7-13 2-2 5 0 7 3V25c0-5 7-5 7 0v11l8 3c3 1 4 4 3 8l-2 9" fill="#fff" stroke="#4b5356" stroke-width="2.4" stroke-linejoin="round"/></svg></div>
    <div class="pill fade" id="tip2"></div><div id="call" role="status" hidden></div><div class="pill" id="count" hidden></div><div id="veil" hidden></div><div id="sheet" hidden></div>`;
  $('#hud').append(nu);
  const text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, html = (e, t) => { if (e.was !== t) e.innerHTML = e.was = t; }, key = (k) => body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })), esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

  // ---- Buttons. Each one presses what the game already has
  const shut = () => { $('#sheet').hidden = $('#veil').hidden = true; };
  const ACTS = { map: () => { shut(); $('#dim').click(); }, save: () => { shut(); App.saveNow(); call('Saved'); }, leave: () => start(), back: shut };
  function sheet() {
    const q = $('#sheet'), contest = !!App.play?.entry;
    q.className = contest ? 'two' : ''; q.was = ''; html(q, `${contest ? '<div id="table"></div>' : ''}<button data-go="map">${icon('M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14')}Pixel map</button><button data-go="save">${icon('M12 3v11M7 10l5 5 5-5M4 20h16')}Save</button><button data-go="leave">${icon('M14 4H5v16h9M10 12h11M17 8l4 4-4 4')}Leave the hole</button><button data-go="back" class="back">Back to the shot</button>`);
    if (contest) { const t = $('#table'), from = $('#board'), h = document.createElement('h2'), s = document.createElement('small'); h.textContent = from.querySelector('b').textContent; s.textContent = from.querySelector('small').textContent; t.append(h, s, ...[...from.querySelectorAll(':scope > div')].map((d) => { const c = d.cloneNode(true), a = d.querySelector('canvas'), b = c.querySelector('canvas'); b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); return c; })); }
    q.hidden = $('#veil').hidden = false;
  }
  $('#more').onclick = $('#rank').onclick = sheet; $('#veil').onclick = shut; $('#sheet').onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) ACTS[b.dataset.go](); };
  $('#grow').onclick = () => { const big = body.classList.toggle('bigmap'); text($('#grow span'), big ? 'Close' : 'Zoom'); paper(); };
  $('#see').onclick = () => $('#look').click(); $('#tilt').onclick = () => $('#heat').click(); $('#heads').onclick = (e) => { const b = e.target.closest('[data-by]'); if (b) key(b.dataset.by); };
  addEventListener('pointerdown', (e) => { if (body.classList.contains('bigmap') && !e.target.closest('#over, #grow')) $('#grow').click(); }, true);

  // ---- The map: the game's own picture, with the line, dots and player drawn our way
  const face = new Image(); face.src = `${MOCKDIR}face.png`;
  const paper = () => { const c = $('#over'), big = body.classList.contains('bigmap'); c.width = big ? 420 : 228; c.height = big ? 560 : Math.round((228 * parseFloat(getComputedStyle(body).getPropertyValue('--mh'))) / parseFloat(getComputedStyle(body).getPropertyValue('--mw'))); };
  function dress(deck) {
    if (deck.dressed) return; deck.dressed = true; const plan = deck.plan;
    deck.plan = (c, s, e) => {
      if (!body.classList.contains('nu')) return plan(c, s, e);
      const back = plan(c, s, { ...e, dots: [], rings: [], lines: e.lines.map((l) => ({ ...l, colour: 'transparent' })) }), q = c.getContext('2d');
      const o = back(0, 0), i = back(1, 0), j = back(0, 1), a = i[0] - o[0], b = j[0] - o[0], d = i[1] - o[1], f = j[1] - o[1], det = a * f - b * d, to = (x, y) => [((x - o[0]) * f - (y - o[1]) * b) / det, ((y - o[1]) * a - (x - o[0]) * d) / det];
      q.save(); q.lineCap = q.lineJoin = 'round'; const line = e.lines[0];
      if (line) { q.beginPath(); line.points.forEach((p, n) => q[n ? 'lineTo' : 'moveTo'](...to(...p))); if (e.ball) q.lineTo(...to(...e.ball)); q.lineWidth = 7; q.strokeStyle = '#0b3b3266'; q.stroke(); q.lineWidth = 4; q.strokeStyle = AQUA; q.stroke(); }
      const dot = (p, r, colour) => { q.beginPath(); q.arc(...to(...p), r, 0, 7); q.fillStyle = colour; q.fill(); q.lineWidth = 1.5; q.strokeStyle = '#0b3b32aa'; q.stroke(); };
      (e.dots || []).forEach((p, n) => dot(p, n === 3 ? 6 : 4.5, n === 3 ? '#ffc91f' : '#fff'));
      for (const r of e.rings) { const [x, y] = to(r.x, r.y); q.beginPath(); q.arc(x, y, 10, 0, 7); q.lineWidth = 3; q.strokeStyle = '#fff'; q.stroke(); }
      const [cx, cy] = to(...e.cup); q.fillStyle = '#16241f'; q.beginPath(); q.ellipse(cx, cy, 7, 4, 0, 0, 7); q.fill(); q.fillRect(cx - 1.5, cy - 20, 3, 20); q.fillStyle = '#f5278d'; q.fillRect(cx, cy - 21, 16, 11);
      const [u, v] = to(...(e.ball || e.from)), R = e.ball ? 7 : 13; q.beginPath(); q.arc(u, v, R, 0, 7); q.fillStyle = '#fff'; q.fill(); if (!e.ball && face.complete && face.naturalWidth) { q.save(); q.beginPath(); q.arc(u, v, R - 1.5, 0, 7); q.clip(); q.drawImage(face, u - R, v - R, R * 2, R * 2); q.restore(); } q.lineWidth = 2; q.strokeStyle = e.ball ? '#16241f' : '#fff'; q.stroke();
      q.restore(); return back;
    };
  }

  // ---- The swing. The bar stands by the golfer; the ball runs down under your thumb, over the same dots
  let box = null;
  /** A tube of half-width w, from a to b of its length L (0 is the start), leaning over by bend at the far end. way: up the screen or down it. */
  const tube = (L, w, a, b, bend, way) => { const l = [], r = []; for (let n = 0; n <= 14; n++) { const t = a + ((b - a) * n) / 14, x = bend * t * t, y = way * t * L; l.push(`${(x - w).toFixed(1)} ${y.toFixed(1)}`); r.unshift(`${(x + w).toFixed(1)} ${y.toFixed(1)}`); } return `M${l.join('L')}L${r.join('L')}Z`; };
  function layout() {
    if (!body.classList.contains('nu')) return;
    const hud = nu.getBoundingClientRect(), W = hud.width, H = hud.height, tall = H > W, u = parseFloat(getComputedStyle(body).getPropertyValue('--u')) || 1, end = phone ? $('#hud').getBoundingClientRect().bottom - 4 : innerHeight - 16;
    const x = tall ? W - 64 * u : W - (phone ? 192 : 430), y = tall ? H * 0.66 : H * (phone ? 0.44 : 0.55), reach = Math.max(50, Math.min(230, (end - hud.top - y) / 1.1));
    body.style.setProperty('--padX', `${x - 52 * u}px`); body.style.setProperty('--padY', `${y - 52 * u}px`);
    for (const q of ['#ring', '#track', '#ball']) Object.assign($(q).style, { left: `${x}px`, top: `${y}px` });
    const L = tall ? Math.min(190, H * 0.25) : H * 0.37; Object.assign($('#bar2').style, { left: `${tall ? 24 : W * (phone ? 0.245 : 0.17)}px`, top: `${tall ? H * 0.765 : H * (phone ? 0.8 : 0.86)}px`, width: '1px', height: '1px' });
    box = { x, y, reach, L, w: 7.5 * u, u }; paper();
  }
  new ResizeObserver(layout).observe(nu);
  const dots = (L, way, bend, u) => [0.25, 0.5, 0.75].map((t) => `<circle cx="${bend * t * t}" cy="${way * t * L}" r="${2.5 * u}"/>`).join('') + `<circle class="full" cx="${bend}" cy="${way * L}" r="${4 * u}"/>`;
  function swing(p, aim, pull, air) {
    const { L, w, u, reach } = box, v = aim ? 0 : pull ? Math.max(0, p.needle) : air ? p.power || 0 : 0, top = Math.min(1, v), curl = pull || air ? p.curl || (air ? p.shot.curl : 0) || 0 : 0, bend = curl * L * 0.3, want = p.need || 0;
    html($('#bar2'), `<path class="back" d="${tube(L, w, 0, 1, bend, -1)}"/>${top > 0.01 ? `<path class="fill" d="${tube(L, w, 0, top, bend, -1)}"/>` : ''}<path class="rim" d="${tube(L, w, 0, 1, bend, -1)}"/>${dots(L, -1, bend, u)}${air ? '' : `<path class="want" d="M${bend * want * want - w - 2 * u} ${-want * L}l${-10 * u} ${-6.5 * u}v${13 * u}z"/>`}`);
    $('#bar2').classList.toggle('over', v > 1.005);
    const q = $('#swing2'), lean = -curl * reach * 0.28; q.className = `${pull ? 'held' : ''}${v > 1.005 ? ' over' : ''}${aim || pull ? '' : ' gone'}`;
    html($('#track'), `<path class="back" d="${tube(reach * 1.1, 9 * u, 0, 1, lean, 1)}"/>${dots(reach, 1, lean, u)}<path class="want" d="M${lean * want * want - 32 * u} ${want * reach}l${-14 * u} ${-9 * u}v${18 * u}zM${lean * want * want + 32 * u} ${want * reach}l${14 * u} ${-9 * u}v${18 * u}z"/>`);
    $('#ball').style.transform = `translate(${lean * v * v}px, ${(pull ? v : 0) * reach}px)`;
  }

  // ---- Every frame
  const calls = []; let now = null, known = '', lastSay = null, tried = false, stroke = '';
  function call(t, more = '', kind = '', left = 1.9) { calls.push({ t, more, kind, left }); }
  const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;
  let was = performance.now();
  function frame(time) {
    requestAnimationFrame(frame); const dt = Math.min(0.1, (time - was) / 1000); was = time; const p = App.play;
    if (!p) { if (ready) { ready = false; setTimeout(start, 900); } return; } if (!body.classList.contains('solid') || !body.classList.contains('nu') || !box) return;
    dress(App.deck); const s = App.s, per = G.per(p.h), cup = mid(p.h.cup), lie = G.lieAt(s, ...p.from), putt = lie === 'green', par = G.rate(s, p.h).par, aim = p.phase === 'aim', pull = p.phase === 'pull', air = p.phase === 'fly' && !!p.shot, done = p.phase === 'done';
    const dist = (d, green) => (green ? `${Math.max(1, Math.round(d * 20))} ft` : `${Math.round(d * per)} yd`);
    $('#bar2').style.visibility = aim || pull || air || p.phase === 'strike' || p.phase === 'power' ? '' : 'hidden'; nu.classList.toggle('busy', !aim); body.classList.toggle('swinging', !aim); if (!aim && body.classList.contains('bigmap')) $('#grow').click();
    const [a, b] = $('#strip').children; text(a, `Hole ${s.holes.indexOf(p.h) + 1}`); text(b, `Par ${par}`); text($('#who b'), G.GUESTS[s.you]?.name || 'You'); const n = p.strokes + (air || done ? 0 : 1); text($('#nth'), `Stroke ${n}`); text($('#togo'), `${dist(span(p.from, cup), putt)} to go`);
    const us = p.entry && $('#board .us'); $('#rank').hidden = !us; if (us) { const at = us.querySelector('i').textContent, on = /\d/.test(at); html($('#rank'), `${esc($('#board > b').textContent)}<b>${on ? `${nth(+at)}, ${esc(us.querySelector('b').textContent)}` : 'See scores'}</b>`); }
    const mph = Math.round(Math.hypot(...p.wind)), [lit, shade] = mph < 8 ? ['#2fe6dc', '#0a8f92'] : mph < 15 ? ['#ffd02b', '#b57c00'] : ['#f5278d', '#930a4f']; text($('#dial > span'), mph ? `${mph} mph` : 'Calm'); $('#blow').style.cssText = `--wind:${lit};--shade:${shade};visibility:${mph ? '' : 'hidden'};transform:${$('#wind svg').style.transform}`; $('#dial').ariaLabel = `Wind ${mph} mph`;
    const gap = $('#gap').getBoundingClientRect(), edge = nu.getBoundingClientRect(); body.style.setProperty('--ox', `${gap.left - (phone ? edge.left : 0)}px`); body.style.setProperty('--oy', `${gap.top - (phone ? edge.top : 0)}px`);
    const c = p.club, all = G.CLUBS.length; html($('#heads'), [(c + all - 1) % all, c, (c + 1) % all].map((i, k) => `<button ${k === 1 ? 'tabindex="-1"' : `data-by="${i + 1}"`} aria-label="${G.CLUBS[i].name}">${club(i)}</button>`).join('')); html($('#clubname'), `${G.CLUBS[c].name}<i>${dist(Math.min(p.far, p.max), putt)}</i>`);
    $('#tilt').hidden = !putt; $('#tilt').classList.toggle('on', $('#heat').classList.contains('on'));
    swing(p, aim, pull, air); if (air) tried = true; $('#hint').hidden = tried || !!now;
    const say = $('#flight').textContent, tip = aim && say && (!putt || $('#heat').classList.contains('on')) && (putt || !['tee', 'fairway'].includes(lie)) ? say.replace('give or take', 'lands within').replace(' yards', ' yd') : ''; text($('#tip2'), tip); $('#tip2').hidden = !tip;
    const k = air ? Math.max(0, Math.min(p.shot.path.length - 1, Math.floor(p.at))) : 0, up = air && p.at > 2; $('#count').hidden = !up; if (up) text($('#count'), dist(span(p.shot.path[k], p.shot.path[0]), G.CLUBS[p.shot.club].putt));
    // Banners, one after another: the hole, how the shot went, which stroke is next, and what you made
    const hole = `${p.h.id}|${p.n}`; if (hole !== known) { known = hole; stroke = `${hole}|${n}`; calls.length = 0; if (!p.strokes) call(p.h.name || `Hole ${s.holes.indexOf(p.h) + 1}`, `Par ${par}   ${Math.round(p.h.yards || span(mid(p.h.tee), cup) * per)} yd`, '', 2.4); }
    if (p.say && p.say !== lastSay) { lastSay = p.say; if (!done && ready) { const [head, ...rest] = p.say.text.split('. '), good = p.say.good !== false; call(head, [...rest, good ? `${dist(span(p.from, cup), putt)} to go` : ''].filter(Boolean).join('   '), good ? '' : 'bad'); } }
    if (aim && ready && `${hole}|${n}` !== stroke) { stroke = `${hole}|${n}`; call(`Stroke ${n}`, '', '', 1.1); }
    if (done && !now?.kind.startsWith('big')) { calls.length = 0; now = { t: G.scoreName(p.feat, par), more: `${p.feat} on a par ${par}`, kind: `big${p.feat > par ? ' bad' : ''}`, left: 99 }; }
    if (!done && now?.kind.startsWith('big')) now = null; if ((pull || air) && now) { now = null; calls.length = 0; } if (now && (now.left -= dt) <= 0) now = null; if (!now && calls.length) now = calls.shift();
    const q = $('#call'); q.hidden = !now; if (now) { q.className = now.kind; html(q, `<b>${esc(now.t)}</b>${now.more ? `<div class="pill">${esc(now.more).replaceAll('   ', '&ensp;')}</div>` : ''}`); } else q.was = '';
  }

  // ---- Scenes
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let ready = false;
  /** Puts the ball somewhere as if the last shot had just finished there. */
  function drop(x, y, strokes) { const p = App.play; p.strokes = strokes; p.shot = { path: [[x, y, 0], [x, y, 0]], events: [], end: 'rest', x, y, club: 2, shape: 0, miss: 0 }; p.at = 99; p.heard = 0; p.phase = 'fly'; }
  async function start() {
    ready = false; shut(); known = ''; now = null; calls.length = 0; const dialog = $('#box'); if (dialog.open) dialog.close();
    if (App.play) { $('#quit').click(); await wait(60); [...dialog.querySelectorAll('button')].find((b) => dialog.open && /leave|quit|walk/i.test(b.textContent))?.click(); if (dialog.open) dialog.close(); }
    delete App.s.welcome;
    if (scene === 'contest') { Object.assign(App.s, { money: 90000, rank: 5, hearts: 500, sandbox: false, month: 2, played: {} }); App.s.plots.fill(1); for (let y = 24; y < 58 && App.s.holes.length < 9; y += 5) for (let x = 6; x < 50; x += 14) G.addHole(App.s, [x, y], [x + 9, y]); App.s.rev++; for (const q of G.CONTESTS) { App.act(`enter:${q.id}`); if (App.play) break; } }
    else { App.s.sandbox = true; App.act('tourday:0'); App.act('tourhole:P:3'); }
    if (dialog.open) dialog.close();
    const p = App.play; if (!p) return; const c = mid(p.h.cup), a = mid(p.h.tee), way = Math.atan2(c[1] - a[1], c[0] - a[0]);
    const find = (kind, near, far, strokes) => { for (let r = near; r < far; r += 0.1) for (let d = 0; d < 6.28; d += 0.15) { const q = [c[0] + Math.cos(way + Math.PI + d) * r, c[1] + Math.sin(way + Math.PI + d) * r]; if (G.lieAt(App.s, ...q) === kind) { drop(...q, strokes); return; } } };
    if (scene === 'sand') find('bunker', 0.8, 4, 1); if (scene === 'putt') find('green', 0.85, 1.6, 2);
    await wait(700); if (App.play && ['sand', 'putt'].includes(scene)) { App.play.say = null; now = null; calls.length = 0; } ready = true;
  }
  const show = (on) => { body.classList.toggle('nu', on); body.classList.remove('bigmap', 'swinging'); shut(); if (on) layout(); else { $('#over').width = 190; $('#over').height = 270; } };
  addEventListener('message', (e) => { if (e.data === 'new' || e.data === 'now') show(e.data === 'new'); });
  show(ui !== 'now'); start(); requestAnimationFrame(frame); globalThis.HUD = { start, show };
})();
