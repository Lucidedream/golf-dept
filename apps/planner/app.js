// Input, panels, saving and the playable golf. Press F5 after editing any file: your course is kept.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, iso, unIso, mid, span, heading, toView, fromView } = G;
  const $ = (q) => document.querySelector(q), SAVE = 'bellwick-planner';
  const view = $('#view'), ctx = view.getContext('2d'), box = $('#box');
  const phone = matchMedia($('#phone').media);
  if (window.webkit?.messageHandlers?.bellwickExport) {
    document.documentElement.classList.add('club-app');
    $('#hud').append($('#save')); // The management bar is hidden while playing a hole.
  }
  const gold = (n) => Math.round(n).toLocaleString('en-US');
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  let developerSpeeds = read(`${SAVE}-developer-speeds`) === 'on';

  // Three courses can be kept side by side. The first has always lived under the plain name.
  const slotKey = (n) => (n ? `${SAVE}-slot${n + 1}` : SAVE); let slot = Math.max(0, Math.min(2, +read(`${SAVE}-slot`) || 0));
  let s = G.restore(read(slotKey(slot)) || '') || G.fresh();
  if (location.hash === '#sandbox') sandbox(true);
  let w = G.world(s), speed = 1, tool = 'look', group = 'Course', tab = null, pick = null, play = null, undo = [], time = 0, turn = 0, area = false, stamp = null, lens = null, mapOn = innerHeight > 620, toMap = null, sketch = null, shelf = null, away = null; // away: the club, while we are out on the practice range
  let size = [0, 0, 1], hover = null, tee = null, moving = null, press = null, sound = read(`${SAVE}-sound`) !== 'off';
  let draft = null;
  const cam = { x: 0, y: 0, z: 1 }, want = { x: 0, y: 0, z: 1 }, keys = new Set();
  const ratio = () => devicePixelRatio || 1;
  function home() {
    if (phone.matches) {
      want.z = Math.max(1, Math.round(ratio() * 0.7)) / ratio();
      [want.x, want.y] = iso(10, 6);
      return;
    }
    want.z = Math.max(2, Math.round((innerWidth * ratio()) / 850)) / ratio();
    want.x = Math.max(80, Math.min(180, innerWidth * 0.125));
    want.y = innerHeight / 2 / want.z - G.hallSize(s)[1] * G.TH - 58;
  }
  const indoors = () => !!(KINDS[tool]?.hall || moving?.item);
  home(); Object.assign(cam, want);

  function sandbox(on) { s.sandbox = on; if (on) { s.open = Object.keys(KINDS).filter((k) => KINDS[k].group); s.plots.fill(1); s.rev++; } }
  const save = () => !sketch && !away && write(slotKey(slot), JSON.stringify(s));
  function saveNow() {
    if (draft) return grumble('Build or cancel the preview before saving');
    if (sketch) return grumble('Finish the sketch before saving');
    const saved = away ? keepClub() : save();
    if (!saved) return grumble('Couldn’t save this course. Check device storage.');
    $('#news .saved')?.remove();
    tell(`Course ${slot + 1} saved`, play || away ? 'Current shot not saved.' : '', 'saved');
    return true;
  }
  let saveFeedback;
  $('#save').onclick = () => {
    const icon = $('#save canvas');
    clearTimeout(saveFeedback);
    if (!saveNow()) return G.drawBadge(icon, 'save');
    G.drawBadge(icon, 'saved');
    saveFeedback = setTimeout(() => G.drawBadge(icon, 'save'), 1400);
  };
  /** Puts this course away and takes out another. */
  function swapSlot(n, next) { if (n === slot || sketch) return; const was = next || G.restore(read(slotKey(n)) || ''); if (!was) return places(`Course ${n + 1}: where will it be?`, (site) => swapSlot(n, G.fresh(undefined, site)), 'Cancel'); save(); slot = n; write(`${SAVE}-slot`, n); start(was); tab = 'home'; refresh(); }
  /** Asks which place to build in. */
  let site0 = 'harbour';
  const views = {}; // each place as it looks on the first day
  const cards = () => `<div class="places">${Object.entries(G.SITES).map(([k, q]) => `<button data-site="${k}" class="${k === site0 ? 'on' : ''}"><canvas data-place="${k}"></canvas><b>${q.name.replace('Bellwick ', '')}</b><small>${q.about}.</small></button>`).join('')}</div>`;
  function choosing() {
    for (const q of box.querySelectorAll('[data-place]')) { const k = q.dataset.place; G.miniature(q, (views[k] ||= G.picture(G.fresh(7, k), '')), k); }
    for (const b of box.querySelectorAll('[data-site]')) b.onclick = () => { site0 = b.dataset.site; for (const q of box.querySelectorAll('[data-site]')) q.classList.toggle('on', q === b); };
  }
  function places(title, done, back, note = '') { site0 = 'harbour'; ask(title, note + cards(), [[back, null], ['Start here', () => done(site0), 'go']]); choosing(); }
  /** A second club, paid for by this one. It takes the first empty course in the menu. */
  function sister() {
    const free = [0, 1, 2].find((n) => n !== slot && !read(slotKey(n))); if (free === undefined) return grumble('All three courses are in use. Save one as a file, then start it again');
    places('Found a sister club', (site) => { const r = G.foundSister(s, site, Date.now()); if (!r.ok) return grumble(r.why); swapSlot(free, r.next); tell(G.SITES[site].name, `A new club, with ${gold(G.SISTER.start)} G and ${G.SISTER.warm} hearts to begin.`, 'big'); }, 'Not yet', `<p>It costs ${gold(G.SISTER.money)} G and ${G.hearts(G.SISTER.hearts)}. The new club starts with ${gold(G.SISTER.start)} G and ${G.SISTER.warm} hearts, and is kept as course ${free + 1}. You can go back and forth in the Menu.</p>`);
  }
  function download() {
    const json = JSON.stringify(s), exporter = window.webkit?.messageHandlers?.bellwickExport;
    if (exporter) return exporter.postMessage(json);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = `bellwick-${s.holes.length}-holes.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function upload() { const q = document.createElement('input'); q.type = 'file'; q.accept = '.json,application/json'; q.onchange = async () => { const next = q.files[0] && G.receive(await q.files[0].text()); if (!next) return grumble('That isn’t a Bellwick course'); ask('Open this course?', `<p>${next.holes.length} holes, ${'★'.repeat(next.rank) || 'no stars yet'}, year ${Math.floor(next.month / 12) + 1}. It replaces course ${slot + 1}, the one you have open.</p>`, [['Cancel', null], ['Open it', () => { start(next); tell('Course opened', 'Have a good look round.', 'big'); }, 'go']]); }; q.click(); }
  function start(next) { if (draft) setTool('look'); sketch = null; away = null; shelf = null; s = next; G.fit(s); w = G.world(s); undo = []; pick = null; tee = null; moving = null; play = null; home(); refresh(); save(); }

  // ---- Fingers. A mouse can hover and a finger can't, so on touch a spot is chosen first and paid for second.
  let touch = matchMedia('(pointer: coarse)').matches, pinned = null; document.documentElement.classList.toggle('touch', touch);
  addEventListener('pointerdown', (e) => { if (touch !== (e.pointerType === 'touch')) { touch = !touch; document.documentElement.classList.toggle('touch', touch); } }, true);
  /** The same sentence for someone without a mouse or keys. */
  const words = (t) => (!touch ? t : t.replace(/ ?Right-click or R turns it\.| · R turns it/g, '').replace(/Esc (cancels|stops)/g, (_, k) => `Tap ${phone.matches ? 'Done' : 'Look around'} to ${k.slice(0, -1)}`).replace('Right-drag moves', 'Two fingers move').replace('scroll to zoom', 'pinch to zoom').replace('Aim with the mouse, then click', 'Drag to aim, then tap Swing').replace('Aim with the mouse', 'Drag to aim').replace('Click to start', 'Tap Swing to start').replace(/Click/g, 'Tap').replace(/\bclick\b/g, 'tap').replace(/ \((Space|[A-Z0-9+−-])\)$/, '').trim());
  /** Two fingers move and zoom. `change` gets how much wider apart they are than at the start, where their middle is and how far it moved. */
  function pair(el, begin, change) {
    const on = new Map(); let was = null; const read = () => { const [a, b] = [...on.values()]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; if (e.isPrimary) { on.clear(); was = null; } on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 2) { was = read(); was.first = was.d; begin(); } if (on.size > 1) e.stopImmediatePropagation(); });
    el.addEventListener('pointermove', (e) => { if (!on.has(e.pointerId)) return; on.set(e.pointerId, [e.clientX, e.clientY]); if (!was) return; e.stopImmediatePropagation(); if (on.size < 2) return; const q = read(); change(q.d / was.first, q.x, q.y, q.x - was.x, q.y - was.y); was = { ...q, first: was.first }; });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => { if (!on.delete(e.pointerId) || !was) return; e.stopImmediatePropagation(); if (!on.size) was = null; });
  }
  addEventListener('gesturestart', (e) => e.preventDefault()); // Safari would zoom the page instead

  // ---- Sound
  let audio = null; const wake = () => { if (audio && audio.state !== 'running') audio.resume().catch(() => {}); }; // a phone stops the sound when you leave, and only a touch may start it again
  addEventListener('pointerup', wake, true);
  function beep(kind) {
    if (!sound) return;
    audio = audio || new AudioContext(); wake();
    const t = audio.currentTime, out = audio.createGain(); out.connect(audio.destination);
    const tone = (f, at, len, type = 'sine', v = 0.1, to = f) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + len); g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len); };
    // A crowd is noise through a filter: high and long for a roar, low and short for a groan
    const crowd = (len, v, from, to) => { const n = Math.floor(audio.sampleRate * len), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0), q = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1.8 : 0.7); q.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.linearRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.2); g.gain.linearRampToValueAtTime(0.0001, t + len); q.connect(f).connect(g).connect(out); q.start(t); };
    if (kind === 'roar') crowd(2.4, 0.22, 900, 1500); else if (kind === 'clap') crowd(1, 0.1, 1400, 1700); else if (kind === 'groan') crowd(0.9, 0.16, 520, 260);
    if (kind === 'hit') tone(900, 0, 0.07, 'square', 0.06, 200); else if (kind === 'putt') tone(500, 0, 0.05, 'triangle', 0.12, 300);
    else if (kind === 'water') tone(420, 0, 0.35, 'sine', 0.14, 90); else if (kind === 'tree') tone(180, 0, 0.1, 'square', 0.06, 90);
    else if (kind === 'holed') { tone(520, 0, 0.12); tone(660, 0.1, 0.12); tone(880, 0.2, 0.3); } else if (kind === 'news') { tone(660, 0, 0.1, 'triangle', 0.07); tone(880, 0.09, 0.18, 'triangle', 0.07); } else if (kind === 'place') tone(260, 0, 0.05, 'triangle', 0.07, 200);
  }

  // ---- News and the top bar
  function tell(title, text = '', look = '') {
    const d = document.createElement('div'), b = document.createElement('b'); d.className = look; b.textContent = title; d.append(b, text); $('#news').append(d);
    while ($('#news').children.length > 3) $('#news').firstChild.remove();
    overlay.place = true;
    setTimeout(() => { d.remove(); overlay.place = true; }, look === 'bad' || look === 'saved' ? 2600 : 5500);
  }
  const grumble = (why) => { if (why && $('#news').lastChild?.firstChild?.textContent !== why) tell(why, '', 'bad'); };
  const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
  let seasonShown = '';
  function bar() {
    $('#stars').textContent = '★'.repeat(s.rank) + '☆'.repeat(5 - s.rank);
    const month = MONTHS[s.month % 12], year = Math.floor(s.month / 12) + 1, week = Math.min(4, 1 + Math.floor(s.clock * 4));
    $('#date').textContent = phone.matches ? `${month.slice(0, 3)} · Y${year}` : `${month}, year ${year}`;
    $('#week').textContent = `Week ${week}`;
    $('#calendar').title = `${month}, year ${year} · Week ${week} of 4`;
    $('#sandTop').style.transform = `scaleY(${1 - s.clock})`;
    $('#sandBottom').style.transform = `scaleY(${s.clock})`;
    $('#money').textContent = s.sandbox ? 'Free build' : `${gold(purse())} G`; $('#money').classList.toggle('low', purse() < 0 && !s.sandbox); sketchBar();
    $('#hearts').textContent = gold(s.hearts); if (seasonShown !== G.season(s)) { seasonShown = G.season(s); G.drawBadge($('#season'), seasonShown); buildBar(); } $('#guests').textContent = `${w.on.length}/${s.guests.filter((g) => g.known).length}`;
    const now = G.skyId(s), soon = G.upNext(s), said = `${now}|${soon}|${G.season(s)}`; if (bar.sky !== said) { bar.sky = said; G.drawSky($('#sky canvas'), now); $('#sky b').textContent = G.SKIES[now].name; $('#sky small').textContent = soon === now ? 'and staying' : `then ${G.SKIES[soon].name.toLowerCase()}`; $('#sky').title = `Next month: ${G.forecast(s, s.month + 1).map((k) => G.SKIES[k].name.toLowerCase()).join(', ')}`; }
    for (const b of document.querySelectorAll('#speed button')) {
      b.hidden = +b.dataset.speed > 2 && !developerSpeeds;
      b.classList.toggle('on', +b.dataset.speed === speed);
    }
    // The count waits while a finger is down, so painting stays smooth
    const due = away ? 0 : held ? bar.due : G.todo(s, true).length; if (bar.due !== due) { bar.due = due; $('#due').textContent = due; $('#due').hidden = !due; $('#due').title = `${due} thing${due === 1 ? '' : 's'} to see to`; }
  }

  // ---- Sketching: build freely with time stopped, then pay for it or throw it away
  const LOAN = 1e8, purse = () => s.money - (sketch && !s.sandbox ? LOAN : 0), SAFE = new Set(['hole', 'guest', 'tab', 'page', 'cut', 'wide', 'greens', 'bend', 'bend2', 'straight', 'tee', 'cup', 'name', 'order', 'carry', 'close', 'tidy', 'see', 'furnish', 'shift', 'turn', 'drop', 'sketch', 'album', 'wayto', 'build', 'more']);
  const copyOf = () => ({ bronze: { ...s.bronze }, grid: [...s.grid], high: s.high && [...s.high], hall: JSON.stringify(s.hall), holes: JSON.stringify(s.holes), stock: JSON.stringify(s.stock), money: s.money, building: s.books.building, year: s.year.building, nextId: s.nextId });
  function sketching(what) {
    if (what === 'start') { if (play || sketch) return; sketch = { was: copyOf(), undo, base: G.appraise(s), spent: new Map() }; undo = []; if (!s.sandbox) s.money += LOAN; pick = null; tab = 'plan'; }
    else if (!sketch) return; else if (what === 'plan') { pick = null; tab = tab === 'plan' ? null : 'plan'; } else if (what === 'keep') { if (!s.sandbox && purse() < 0) return grumble(`You need ${gold(-purse())} G more to build all this`); if (!s.sandbox) s.money -= LOAN; undo = [...sketch.undo, sketch.was].slice(-40); sketch = null; if (tab === 'plan') tab = null; beep('holed'); tell('Built', 'Undo takes the whole sketch back.'); }
    else { const u = sketch.was; undo = sketch.undo; sketch = null; if (tab === 'plan') tab = null; Object.assign(s, { bronze: u.bronze, grid: u.grid, holes: JSON.parse(u.holes), hall: JSON.parse(u.hall), stock: JSON.parse(u.stock), money: u.money, nextId: u.nextId }); if (u.high) s.high = u.high; else delete s.high; s.books.building = u.building; s.year.building = u.year; s.rev++; pick = null; tee = null; moving = null; tool = 'look'; beep('place'); }
    refresh(); save();
  }
  function sketchBar() {
    const q = $('#sketch'), cost = sketch ? sketch.was.building - s.books.building : 0, html = !sketch ? '<button data-do="sketch:start" title="Stop the clock and try things out. Nothing is paid until you keep it">Sketch</button>' : `<b class="${purse() < 0 && !s.sandbox ? 'down' : ''}">${s.sandbox ? 'Sketch' : `Sketch: ${gold(cost)} G`}</b><button data-do="sketch:plan" title="Everything this sketch would cost and change">Summary</button><button data-do="sketch:keep" class="go">Build it</button><button data-do="sketch:drop">Throw away</button>`;
    q.classList.toggle('on', !!sketch); if (sketchBar.was !== html) q.innerHTML = sketchBar.was = html;
  }

  const tot = (rows, k, n) => rows.set(k, (rows.get(k) || 0) + n);
  /** Where the money in this sketch has gone. Steps too old to undo were added up in sketch.spent as they left the history. */
  function ledger() {
    const rows = new Map(sketch.spent); undo.forEach((u, i) => tot(rows, u.what, u.building - (undo[i + 1] ? undo[i + 1].building : s.books.building))); const all = [...rows].filter(([, n]) => Math.abs(n) > 0.5).sort((a, b) => b[1] - a[1]), top = all.slice(0, 12), rest = all.slice(12).reduce((n, q) => n + q[1], 0); return Math.abs(rest) > 0.5 ? [...top, ['Everything else', rest]] : top;
  }

  // ---- Build bar
  const helper = (row) => [`<button id="area" class="${area ? 'on' : ''}" title="Drag out a whole patch. Click again for another shape: natural, round or square">${area ? FORMS[area] : 'Area'}</button>`, `<button data-tool="copy" class="${tool === 'copy' || tool === 'stamp' ? 'on' : ''}" title="Copy landscaping, then stamp it elsewhere">Copy</button>`, `<button data-tool="carry" class="${tool === 'carry' || (moving && !moving.part) ? 'on' : ''}" title="Move a shop, bench, bell or piece of furniture">Move</button>`][row];
  function buildBar() {
    const canvasFor = (k) => `<canvas data-icon="${k}"></canvas>`;
    $('#groups').innerHTML = `${[['look', 'Look around', 'Course', 'Stalls'], ['hole', 'New hole', 'Nature', 'Lounge'], ['undo', 'Undo', 'Shops', 'Practice']].map(([t, n, ...list], row) => `<button data-tool="${t}" class="${tool === t ? 'on' : ''}" ${t !== 'undo' || undo.length ? '' : 'disabled'}>${n}</button>${helper(row)}${list.map((g, i) => `<button data-group="${g}" class="${i ? 'in ' : ''}${group === g ? 'on' : ''}" title="${i ? 'For the clubhouse' : 'For the course'}">${g}</button>`).join('')}`).join('')}`;
    $('#items').innerHTML = Object.entries(KINDS).filter(([, k]) => k.group === group).map(([id, k]) => k.hall && !s.open.includes(id) ? `<button data-unlock="${id}" class="shut" title="${G.locked(s, id) === 'hearts' ? 'Click to unlock' : G.locked(s, id)}">${canvasFor(id)}${k.name}<small>${G.locked(s, id) === 'hearts' ? `${G.hearts(k.hearts)}` : G.locked(s, id)}</small></button>` : `<button data-tool="${id}" class="${tool === id ? 'on' : ''}" ${s.open.includes(id) ? '' : 'disabled title="Locked: grant a wish or earn a star"'}>${canvasFor(id)}${k.name}<small>${s.open.includes(id) ? `${k.cost} G` : 'Locked'}</small></button>`).join('');
    for (const c of document.querySelectorAll('[data-icon]')) G.icon(c, c.dataset.icon, s);
    tip();
  }
  function tip() {
    const k = KINDS[tool]; let t = 'Click a hole, a guest, a shop or the clubhouse. Drag to move, scroll to zoom.';
    if (tool === 'copy') t = press?.area ? `${boxOf().length} tiles. Let go to copy them.` : 'Drag over the landscaping you want to copy. Esc cancels.';
    else if (tool === 'stamp' && stamp) { const q = hover && G.quote(s, G.placed(stamp, hover)); t = `${q && q.cells.length ? `${q.cells.length} tiles, ${gold(q.cost)} G` : 'Nothing can change here'}. Click to stamp. Right-click or R turns it. Esc stops.`; }
    else if (tool === 'carry') t = 'Click the shop, bench, bell or furniture you want to move.';
    else if (moving?.statue !== undefined) t = `Click where the statue of ${GUESTS[moving.statue].name} should stand. ${gold(G.statueCost(s))} G. It adds scenery to any hole within three tiles. Esc cancels.`;
    else if (moving?.tile) t = `Click where the ${KINDS[G.kind(s, ...moving.tile)].name.toLowerCase()} should go. ${G.moveCost(G.kind(s, ...moving.tile))} G. Esc cancels.`;
    else if (moving?.item) t = `Click where the ${KINDS[moving.item.k].name.toLowerCase()} should go. Right-click or R turns it. Esc cancels.`;
    else if (moving?.part === 'bend' || moving?.part === 'bend2') { const h = s.holes.find((q) => q.id === moving.id), p = hover && h && G.planBend(s, h, hover, moving.part === 'bend2'); t = p ? (p.ok ? `Par ${p.par}, ${p.yards} yards, ${gold(p.cost)} G. Click to bend it through here.` : `${p.why}.`) : 'Click a spot to one side for the hole to curve through. Esc cancels.'; }
    else if (moving) t = `Click where the ${moving.part === 'tee' ? 'tee' : 'flag'} should go. Esc cancels.`;
    else if (tool === 'hole') {
      t = tee ? 'Now click where the flag goes. Esc cancels.' : 'Click where the tee goes. Right-drag moves the view.';
      if (tee && hover) { const p = planned(); t = p.ok ? `Par ${p.par}, ${p.yards} yards, ${gold(p.cost)} G. Click to build.` : `${p.yards} yards. ${p.why}.`; }
    } else if (k) t = [k.name, `${k.cost} G`, k.up && `${k.up} G a month`, k.shape && hover && G.inside(...hover) && `height ${G.high(s, ...hover)} here`, k.price && `${k.trains ? 'costs guests' : 'sells at'} ${Math.round(k.price * G.prestige(s))} G`, k.charm && `charm ${k.charm}`, k.hint, k.hall && k.size[0] !== k.size[1] && 'R turns it'].filter(Boolean).join(' · ');
    if (pinned && !choosy()) pinned = hover = null; if (pinned) t = t.split('. ').filter((q) => !/^(Click|Right-click|Esc)/.test(q)).join('. '); else t = words(t);
    $('#place').hidden = !pinned || !!play; $('#place').textContent = tool === 'hole' ? 'Build it' : moving ? 'Put it here' : tool === 'stamp' ? 'Stamp it' : 'Place it'; $('#spin').textContent = touch ? 'Turn it' : 'Turn it (R)';
    if (phone.matches) {
      const busy = tool !== 'look' || moving;
      const label = busy || toolsOpen() ? 'Done' : 'Build';
      if ($('#buildToggle').textContent !== label) $('#buildToggle').textContent = label;
      if (!busy) t = '';
      else if (pinned) { /* say all of it: this is what it costs */ }
      else if (tool === 'hole') t = tee ? 'Tap to place the flag.' : 'Tap to place the tee.';
      else if (tool === 'stamp') t = 'Tap to place the copy.';
      else if (k && !press?.area) t = `${k.name} · ${k.cost} G`;
      else t = t.split('. ')[0].replace('Click', 'Tap');
    }
    $('#spin').hidden = !(indoors() || tool === 'stamp') || !!play; bubble(); if ($('#tip').textContent !== t) $('#tip').textContent = t;
  }
  const boxOf = () => (press?.area && hover ? G.box(press.area, hover) : []), paintable = () => ['Course', 'Nature'].includes(KINDS[tool]?.group);
  /** Single placements such as buildings still use tap-to-confirm. */
  const choosy = () => touch && !!(moving || (tool === 'hole' && tee) || (tool === 'stamp' && stamp) || (KINDS[tool] && !paintable()));
  /** Goes ahead with the spot that was chosen. */
  function settle() {
    const [x, y] = pinned, rev = s.rev, hall = JSON.stringify(s.hall); if (!moving && KINDS[tool]) { remember(); press = { paint: true }; paintTo(x, y); if (!press.painted) undo.pop(); press = null; buildBar(); panel(true); save(); } else click([x, y], [x + 0.5, y + 0.5]);
    if (s.rev !== rev || JSON.stringify(s.hall) !== hall) pinned = hover = null; tip();
  }
  const FORMS = { natural: 'Natural', round: 'Round', square: 'Square' }, nextForm = () => ({ false: 'natural', natural: 'round', round: 'square', square: false })[area];
  function beginDraft() {
    draft = { marks: new Map(), erase: false, plan: null };
    pick = tab = null; mapOn = false; panel(true); map();
    document.body.classList.add('drafting'); $('#draft').hidden = false;
    G.icon($('#estimate canvas'), tool, s);
    $('#material').textContent = KINDS[tool].name;
    showDraft();
  }
  function showDraft() {
    const q = draft.plan, count = q?.cells.length || 0, extra = q?.filled.size || 0;
    const short = count > 0 && !s.sandbox && q.cost > s.money;
    $('#selection').textContent = count ? `${count} tile${count === 1 ? '' : 's'}${extra ? ` (incl. ${extra} auto)` : ''}` : q?.why || (draft.erase ? 'Erase from the preview' : 'Tap or drag to draw');
    $('#price').textContent = !count ? '' : s.sandbox ? 'Free' : `${gold(q.cost)} G`;
    $('#confirm').disabled = !count || short;
    $('#draftNote').textContent = short ? `Need ${gold(q.cost - s.money)} G more` : '';
    $('#confirm').textContent = sketch ? 'Add' : 'Build';
    $('#brushForm').textContent = FORMS[area] || 'Brush';
    $('#erase').classList.toggle('on', draft.erase);
    $('#erase').ariaPressed = String(draft.erase);
    $('#erase').textContent = draft.erase ? 'Draw' : 'Erase';
  }
  function editDraft(point) {
    if (press.last && press.last[0] === point[0] && press.last[1] === point[1]) return;
    const form = !draft.erase && press.form, marks = new Map(form ? press.before.marks : draft.marks);
    const mark = (x, y) => {
      const i = G.at(x, y);
      if (G.inside(x, y) && (!draft.erase || marks.has(i) || draft.plan?.filled.has(i))) marks.set(i, !draft.erase);
    };
    if (form) {
      for (const [x, y] of G.patch(G.box(press.at, point), form)) mark(x, y);
    } else {
      const [x, y] = press.last || point, dx = point[0] - x, dy = point[1] - y, n = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let i = 0; i <= n; i++) mark(x + Math.round(dx * i / n), y + Math.round(dy * i / n));
    }
    press.last = point;
    draft = { ...draft, marks, plan: G.landscape(s, tool, marks) };
    showDraft();
  }
  function draftImpact() {
    const q = draft.plan;
    if (!q?.cells.length || $('#confirm').disabled || q.cells.length > 400) return;
    const blocked = G.blocks(s, q.cells);
    if (blocked.length) $('#draftNote').textContent = `In the way of ${blocked.map((h) => G.called(s, h)).join(', ')}`;
    else if (!KINDS[tool].shape) {
      const changes = G.whatIf(s, q.cells);
      $('#draftNote').textContent = changes.map(({ n, was, now }) => `Hole ${n}: ${was.score} → ${now.score}`).join(' · ');
    }
  }
  function clearDraft() {
    draft = press = hover = null;
    document.body.classList.remove('drafting'); $('#draft').hidden = true;
  }
  $('#brushForm').onclick = () => { area = nextForm(); draft.erase = false; showDraft(); draftImpact(); };
  $('#erase').onclick = () => { draft.erase = !draft.erase; showDraft(); draftImpact(); };
  $('#discard').onclick = () => setTool('look');
  $('#confirm').onclick = () => {
    if (!draft?.plan || press) return;
    remember();
    if (tool === 'rough') {
      const stock = undo.at(-1).clearedStock = {};
      for (const [x, y] of draft.plan.cells) {
        const key = `${x},${y}`;
        if (s.stock[key] !== undefined) stock[key] = s.stock[key];
      }
    }
    const result = G.buildLandscape(s, draft.plan);
    if (!result.ok) { undo.pop(); return grumble(result.why); }
    setTool('look'); beep('place'); refresh(); save();
  };
  let plan = { key: '' };
  /** The hole being laid out, priced and graded. Worked out once per tile. */
  function planned() { const key = `${tee}|${hover}|${s.rev}|${s.money > plan.cost}`; if (plan.key !== key) plan = { ...G.preview(s, tee, hover), key }; return plan; }
  /** What moving a tee, a flag or a bend here would do, to this hole and the others. Worked out once per tile. */
  let tried = {};
  function trying() {
    const key = `${moving.id}|${moving.part}|${hover}|${s.rev}`; if (tried.key === key) return tried; const t = G.trial(s), bend = moving.part.startsWith('bend'), r = bend ? G.bendHole(t, moving.id, hover, moving.part === 'bend2') : G.moveHole(t, moving.id, moving.part, hover), a = s.holes.find((h) => h.id === moving.id), b = t.holes.find((h) => h.id === moving.id);
    return (tried = { key, ok: r.ok && a && b, hits: r.ok && b ? G.ripples(s, t, moving.id) : [], ...(r.ok && a && b ? { was: G.design(s, a), now: G.design(t, b) } : {}) });
  }
  /** What the tool in hand would do here, shown beside the pointer before you pay. */
  let bubbled = '';
  function bubble() {
    const q = $('#what'); let html = '', key = '';
    if (draft) { q.hidden = true; return; }
    if (!play && hover && !box.open && (!press || press.area)) {
      const line = (a, b) => (a === b ? `${b}` : `${a} → <b class="${b > a ? 'up' : 'down'}">${b}</b>`), mark = (g) => `<i class="grade ${g}">${g}</i>`, moved = (a, b) => `${a.grade === b.grade ? mark(b.grade) : `${mark(a.grade)} → ${mark(b.grade)}`} ${line(a.score, b.score)}`, blame = (q) => { const k = Object.keys(G.PARTS).sort((a, b) => q.now.parts[a].score - q.was.parts[a].score - (q.now.parts[b].score - q.was.parts[b].score))[0]; return q.now.score < q.was.score ? ` <small>${G.PARTS[k][0].toLowerCase()}</small>` : ''; }, others = (hits, quiet) => (hits.length ? `<div class="hits"><small>And nearby</small>${hits.slice(0, 4).map((q) => `<div><b>${G.called(s, q.h)}</b> ${moved(q.was, q.now)}${blame(q)}</div>`).join('')}${hits.length > 4 ? `<small>and ${hits.length - 4} more</small>` : ''}</div>` : quiet && s.holes.length > 1 ? '<div><small>No other hole’s grade changes</small></div>' : '');
      if (tool === 'hole' && tee) { const p = planned(); if (p.ok) html = `<div>${mark(p.design.grade)} <b>${p.design.score} of 100</b> · fee ${p.fee} G</div><div>A guess: ${p.plays.low} to ${p.plays.high} plays a month, ${gold(p.low)} to ${gold(p.high)} G</div><div>${p.pays && !s.sandbox ? `At best it pays for itself in ${p.pays[0]} month${p.pays[0] > 1 ? 's' : ''}` : s.sandbox ? '' : 'Won’t pay for itself on green fees alone'}</div>${others(p.hits, true)}`; }
      else if (moving?.part && G.inside(...hover)) { const q = trying(); if (q.ok) html = `<div><b>${G.called(s, s.holes.find((h) => h.id === moving.id))}</b> ${moved(q.was, q.now)}</div>${others(q.hits, true)}`; }
      else if (tool === 'stamp' && stamp) {
        const cells = G.placed(stamp, hover); key = `${tool}|${cells[0]}|${cells.length}|${hover}|${s.rev}|${s.holes.length}`; if (key === bubble.key) return place(q);
        const list = cells.length > 400 ? [] : G.whatIf(s, G.quote({ ...s, sandbox: true }, cells).cells);
        html = list.map((h) => `<div><b>${G.called(s, s.holes[h.n - 1])}</b> ${h.was.grade === h.now.grade ? mark(h.now.grade) : `${mark(h.was.grade)} → ${mark(h.now.grade)}`} ${line(h.was.score, h.now.score)}</div><div>Scenery ${line(h.was.scenery, h.now.scenery)} · challenge ${line(h.was.challenge, h.now.challenge)} · fee ${line(h.was.fee, h.now.fee)} G</div>`).join('');
      } else if (KINDS[tool]?.shop && !KINDS[tool].hall && G.owned(s, ...hover)) { const pass = passing(hover), rival = G.shopTiles(s).find((z) => KINDS[z.k].serves.some((n) => KINDS[tool].serves.includes(n)) && span([z.x, z.y], hover) < 9); html = `<div><b>${pass > 0.66 ? 'Busy spot' : pass > 0.25 ? 'Some golfers pass here' : 'Few golfers pass here'}</b></div><div>${Math.round(KINDS[tool].price * G.prestige(s))} G a sale${rival ? ` · a ${KINDS[rival.k].name.toLowerCase()} is close by` : ''}</div>`; }
    }
    if (!play && hover && !box.open && KINDS[tool] && !KINDS[tool].hall && !press) { const bad = G.blocks(s, [[...hover, tool]]); if (bad.length) html += `<div class="down">In the way of ${bad.map((h) => G.called(s, h)).join(' and ')}</div>`; }
    if (!play && hover && moving?.statue !== undefined) { const bad = G.blocks(s, [[...hover, 'monument']]); if (bad.length) html += `<div class="down">In the way of ${bad.map((h) => G.called(s, h)).join(' and ')}</div>`; }
    if (!play && hover && moving?.tile) { const bad = G.blocks(s, [[...hover, G.kind(s, ...moving.tile)]]); if (bad.length) html += `<div class="down">In the way of ${bad.map((h) => G.called(s, h)).join(' and ')}</div>`; }
    bubble.key = key; if (html !== bubbled) q.innerHTML = bubbled = html; q.hidden = !html; place(q);
  }
  const place = (q) => { if (!q.hidden) { if (pinned) mouse = App.toScreen(pinned[0] + 0.5, pinned[1] + 0.5); const r = q.getBoundingClientRect(); q.style.left = `${Math.max(6, Math.min(innerWidth - r.width - 8, mouse[0] + 26))}px`; q.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 200, mouse[1] - r.height - 18))}px`; } };
  let mouse = [0, 0];
  /** How busy the ground around a tile is, from 0 to 1. */
  function passing([x, y]) { let n = 0, most = 1; const sum = (a, b) => { let t = 0; for (let v = b - 2; v <= b + 2; v++) for (let u = a - 2; u <= a + 2; u++) if (G.inside(u, v)) t += s.heat.walk[G.at(u, v)]; return t; }; n = sum(x, y); for (const h of s.holes) most = Math.max(most, sum(...h.tee)); return n / most; }
  function setTool(t) {
    if (draft) clearDraft();
    if (t === 'undo') return undoLast();
    if (phone.matches) $('#buildToggle').ariaExpanded = 'false';
    if (t === 'copy') stamp = null;
    tool = t; tee = null; moving = null; turn = 0; if (pinned) pinned = hover = null; buildBar();
    if (paintable()) beginDraft();
  }
  const remember = (what = KINDS[tool]?.name || 'Other') => { undo.push({ what, bronze: { ...s.bronze }, grid: [...s.grid], high: s.high && [...s.high], hall: JSON.stringify(s.hall), holes: JSON.stringify(s.holes), money: s.money, building: s.books.building, year: s.year.building }); if (undo.length > 40) { const u = undo.shift(); if (sketch) tot(sketch.spent, u.what, u.building - undo[0].building); } };
  function undoLast() {
    const u = undo.pop(); if (!u) return;
    if (u.clearedStock) Object.assign(s.stock, u.clearedStock);
    // Give back only what was spent on building, so income earned since then stays.
    const spent = u.building - s.books.building; if (spent > 0) { s.money += spent; s.books.building = u.building; s.year.building = u.year; }
    const played = new Map(s.holes.map((h) => [h.id, h]));
    s.grid = u.grid; s.bronze = u.bronze || s.bronze; if (u.high) s.high = u.high; else delete s.high; s.hall = JSON.parse(u.hall); s.holes = JSON.parse(u.holes).map((h) => { const now = played.get(h.id); return now && `${now.tee}|${now.bend || ''}|${now.bend2 || ''}|${now.cup}` === `${h.tee}|${h.bend || ''}|${h.bend2 || ''}|${h.cup}` ? Object.assign(now, { green: h.green, fair: h.fair }) : now?.tales ? { ...h, tales: now.tales } : h; }); s.rev++; refresh();
  }
  function paintTo(x, y) {
    if (KINDS[tool].hall) {
      if (press.last && (`${press.last}` === `${[x, y]}` || KINDS[tool].size[0] > 1)) return;
      press.last = [x, y]; const r = G.furnish(s, tool, x, y, turn); if (r.ok) { press.painted = true; beep('place'); } else if (!press.painted) grumble(r.why); return;
    }
    const from = press.last || [x, y], n = Math.max(1, Math.abs(x - from[0]), Math.abs(y - from[1]));
    let done = false, why = '';
    for (let i = press.last ? 1 : 0; i <= n; i++) { const a = Math.round(from[0] + ((x - from[0]) * i) / n), b = Math.round(from[1] + ((y - from[1]) * i) / n); const r = G.paint(s, a, b, tool); if (r.ok) done = true; else if (r.why) why = r.why; }
    press.last = [x, y]; if (done) { press.painted = true; beep('place'); } else if (why && !press.painted) grumble(why);
  }

  // ---- Panels
  const nums = (...pairs) => `<div class="nums">${pairs.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`;
  const gauge = (n, of = 100) => `<div class="gauge ${n >= of ? 'done' : ''}"><i style="width:${Math.min(100, (n / of) * 100)}%"></i></div>`;
  const face = (i) => `<canvas class="face" data-face="${i}"></canvas>`;
  /** A framed photograph. tier: which cup they hold, if any. */
  const photo = (i, tier, m) => `<canvas class="photo" data-photo="${i}|${tier ?? ''}|${m}"></canvas>`;
  const faces = (root) => { for (const q of root.querySelectorAll('[data-photo]')) { const [i, t, m] = q.dataset.photo.split('|'); G.photo(q, { i: +i, tier: t === '' ? undefined : +t, m: +m }); } for (const q of root.querySelectorAll('[data-far]')) { const t = preview(tour(q.dataset.far)); G.miniature(q, G.picture(t, ''), t.site); } for (const q of root.querySelectorAll('[data-pic]')) G.miniature(q, +q.dataset.pic < 0 ? G.picture(s, 'Today') : s.album[+q.dataset.pic], s.site); for (const q of root.querySelectorAll('[data-sprite]')) { const [k, n] = q.dataset.sprite.split('/'), sp = G[k](+n); q.width = sp.im.width; q.height = sp.im.height; q.getContext('2d').drawImage(sp.im, 0, 0); } for (const q of root.querySelectorAll('[data-face]')) G.face(q, isNaN(q.dataset.face) ? q.dataset.face : +q.dataset.face); for (const q of root.querySelectorAll('[data-shape-of]')) G.outline(q, ...q.dataset.shapeOf.split('/')); for (const q of root.querySelectorAll('[data-thing]')) G.icon(q, q.dataset.thing, s); for (const q of root.querySelectorAll('[data-badge]')) G.drawBadge(q, q.dataset.badge); };
  const button = (act, label, cls = '', off = '') => `<button data-do="${act}" class="${cls}" ${off ? `disabled title="${off}"` : ''}>${label}</button>`;
  const refill = (q) => { const k = G.kind(s, q.x, q.y), need = G.SHELF - G.stockOf(s, q), kind = q.k || k; return button(`fill:${q.x}:${q.y}:${kind}`, `Restock, ${gold(need * G.unit(s, kind))} G`, '', need < 1 ? 'The shelves are full' : ''); };
  const mark = (g) => `<i class="grade ${g}">${g}</i>`, bars = (parts) => `<div class="parts">${Object.entries(G.PARTS).map(([k, [n, , why]]) => { const v = parts[k].score ?? parts[k]; return `<span title="${why}">${n}</span><div class="gauge ${v >= 80 ? 'done' : v < 50 ? 'worn' : ''}"><i style="width:${v}%"></i></div><small>${v}</small>`; }).join('')}</div>`;
  /** The classic outlines to choose from. The one in use can be flipped over. */
  const shapes = (h, part) => { const set = part === 'green' ? G.GREENS : G.FAIRWAYS, now = h[part], plan = (k, flip) => (part === 'green' ? G.planGreen(s, h, k, flip) : G.planFairway(s, h, k, flip)); return `<h3>${part === 'green' ? 'Green' : 'Fairway'}${now ? `: ${set[now.k].name.toLowerCase()}` : ''}</h3>${now ? `<p>${set[now.k].does}.</p>` : ''}<div class="acts shapes">${Object.entries(set).map(([k, v]) => { const mine = now?.k === k, flip = mine && !v.even ? 1 - now.flip : now?.flip || 0, p = plan(k, flip); return `<button data-do="cut:${h.id}:${part}/${k}/${flip}" class="${mine ? 'go' : ''}" title="${v.does}" ${p.ok ? '' : `disabled data-why="${p.why}"`}><canvas data-shape-of="${part}/${k}/${now?.flip || 0}"></canvas>${mine ? (v.even ? 'In use' : 'Flip') : v.name}<small>${mine && v.even ? '✓' : `${p.cost} G`}</small></button>`; }).join('')}</div>`; };
  const greensRow = () => { const q = G.unshaped(s), cost = q.reduce((n, p) => n + p.cost, 0); return q.length ? `<div class="row"><div><b>Classic shapes</b><small>${q.length} hole${q.length > 1 ? 's' : ''} could have a proper green and fairway, each different, for ${gold(cost)} G. Sand, water and flowers stay. Trees on the fairway go.</small></div>${button('greens', 'Shape them', 'go')}</div>` : ''; };
  /** The twelve-month profit taken apart, under the goal that asks for it. */
  const sums = (need) => { const q = G.profit(s, need), to = q.need - q.sofar + q.bills; return `<table class="sums"><tr><td>Last twelve months</td><td>${gold(q.now)} G</td></tr><tr><td>Target</td><td>${gold(q.target)} G</td></tr>${q.out === undefined ? `<tr><td>Months counted so far</td><td>${s.log.length} of 12</td></tr>` : `<tr><td>${MONTHS[q.out % 12]} last year drops out</td><td>−${gold(q.leaving).replace('-', '')} G</td></tr>`.replace('−', q.leaving < 0 ? '+' : '−')}<tr class="ours"><td>${MONTHS[s.month % 12]} must make</td><td>${q.need ? `${gold(q.need)} G` : 'Nothing: you’re there'}</td></tr><tr><td>${MONTHS[s.month % 12]} so far, less bills due</td><td class="${q.sofar - q.bills < 0 ? 'down' : ''}">${gold(q.sofar - q.bills)} G</td></tr></table><small>${q.need && to > 0 ? `${gold(to)} G more by the end of the month would do it. ` : ''}Counts fees, shops and dues, less running costs${q.relaid ? `, with ${gold(q.relaid)} G spent relaying turf` : ''}. Tournament prizes and building are left out.</small>`; };
  const orderRow = () => { if (s.holes.length < 4) return ''; const q = G.bestOrder(s); return q.gain < 1 ? '<p>The holes are in a good order.</p>' : `<div class="row"><div><b>A better order</b><small>Shorter walks, and a change of par between holes. Design ${q.was} → <span class="up">${q.score}</span>${q.s > 0 ? `, and ${q.s} more S grade${q.s > 1 ? 's' : ''}` : ''}. It’s free</small></div>${button('tidy', 'Use it', 'go')}</div>`; };
  const list = (q) => (q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q.at(-1)}` : q[0]);
  /** One line for a customer. */
  const person = (i) => { const g = s.guests[i], who = GUESTS[i]; return `<div class="row">${face(i)}<div><b>${who.name}${g.joy >= 70 ? ' ★' : ''}</b><small>${G.isTown(i) ? G.GROUPS[who.group].name : G.TALENTS[who.talent][0]} · joy ${Math.round(g.joy)}${g.life ? ' · member for life' : ''}</small>${gauge(g.joy, 100)}</div>${button(`guest:${i}`, 'Details')}</div>`; };
  /** The last months of joy, so a broken streak explains itself. */
  const run = (least) => `<div class="run">${s.moods.slice(-8).map((n, i, q) => `<i class="${n >= least ? 'ok' : ''}" title="${monthOf(s.month - q.length + i)}">${n}</i>`).join('')}<i class="now ${G.mood(s) >= least ? 'ok' : ''}" title="So far this month">${G.mood(s)}</i></div><small>Joy at the end of each month, newest last. The outlined one is this month so far.</small>`;
  const monthOf = (m) => `${MONTHS[((m % 12) + 12) % 12]}, year ${Math.floor(m / 12) + 1}`;
  /** One measure, one bar a month. Point at a bar or tap it for the figure. top lets two charts share a scale. */
  function chart(title, list, { fmt = gold, top, line } = {}) {
    const q = list.slice(-24), most = top || Math.max(1, ...q.map((n) => n[1])), last = q.at(-1);
    return `<div class="chart"><div><b>${title}</b><span data-said="${fmt(last[1])}">${fmt(last[1])}</span></div><div class="plot">${q.map(([m, n]) => `<i data-say="${monthOf(m)}: ${fmt(n)}"><i style="height:${Math.max(3, (Math.max(0, n) / most) * 100)}%"></i></i>`).join('')}${line ? `<u style="bottom:${(line / most) * 100}%"></u>` : ''}</div></div>`;
  }
  /** What this club will be remembered for. Used by the Story tab and by the fifth star. */
  function chronicle() {
    const a = G.annals(s), champ = s.guests.reduce((b, g, i) => ((g.cups || 0) > (s.guests[b].cups || 0) ? i : b), 0), old = [...s.crew].sort((p, q) => p.since - q.since)[0], best = s.holes.reduce((p, h) => (G.design(s, h).score > G.design(s, p).score ? h : p)), par = (n) => `${Math.abs(n).toFixed(1)} ${n < 0 ? 'under' : 'over'} par`;
    const marks = [...s.tale, ...s.awards.map((q) => [q.month, `First ${q.id}-grade hole: ${q.name}`])].sort((p, q) => p[0] - q[0]), row = (left, head, text) => `<div class="row">${left}<div><b>${head}</b><small>${text}</small></div></div>`;
    return { marks, html: `${nums(['Rounds', gold(a.rounds)], ['Holes played', gold(a.holes)], ['Customers', G.people(s)])}${s.guests[champ].cups ? row(face(champ), `${GUESTS[champ].name}, club champion`, `${s.guests[champ].cups} cup${s.guests[champ].cups > 1 ? 's' : ''} brought home`) : ''}${a.regular !== undefined ? row(face(a.regular), `${GUESTS[a.regular].name}, most faithful`, `${s.guests[a.regular].visits} visits`) : ''}${old ? row(face(G.person(old).art), `${G.person(old).name}, longest-serving`, `Joined in ${monthOf(old.since)}`) : ''}${row(mark(G.design(s, best).grade), `${G.called(s, best)}, the finest hole`, `Scores ${G.design(s, best).score} of 100`)}${a.hard ? row(mark(G.design(s, a.hard[0]).grade), `${G.called(s, a.hard[0])}, the hardest`, `Golfers average ${par(a.hard[1])}`) + row(mark(G.design(s, a.easy[0]).grade), `${G.called(s, a.easy[0])}, the kindest`, `Golfers average ${par(a.easy[1])}`) : ''}${a.shop ? row(`<canvas class="face" data-thing="${a.shop.k}"></canvas>`, `${KINDS[a.shop.k].name}, the favourite shop`, `${gold(a.shop.n)} sales`) : ''}` };
  }
  const timeline = (marks) => `<ul class="story">${marks.map(([m, t]) => `<li><small>${monthOf(m)}</small><br>${t}</li>`).join('')}</ul>`;
  const sprite = (k, n) => `<canvas data-sprite="${k}/${n}"></canvas>`, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  // Five places and the menu. Each opens on its first page, and keeps the rest along the top of the panel
  const AREAS = { home: [['home', 'To do'], ['goals', 'Goals']], course: [['holes', 'Holes'], ['combos', 'Combos'], ['projects', 'Projects']], club: [['club', 'Clubhouse'], ['staff', 'Staff'], ['books', 'Books'], ['story', 'Story']], people: [['members', 'Customers'], ['promote', 'Promote'], ['fairs', 'Festivals']], play: [['rounds', 'Your holes'], ['contests', 'Contests'], ['tour', 'World Tour']], menu: [['menu', 'Menu']] };
  /** Pages opened from another page, or by choosing something on the course, and where they belong. */
  const UNDER = { hole: 'holes', plot: 'course', shop: 'course', place: 'projects', piece: 'club', jobs: 'staff', museum: 'story', guest: 'members', send: 'contests' };
  for (const a of G.TOUR) UNDER[a.site] = 'tour';
  const areaOf = (name) => { const at = UNDER[name] || name; return Object.hasOwn(AREAS, at) && !AREAS[at].some(([k]) => k === at) ? at : Object.keys(AREAS).find((a) => AREAS[a].some(([k]) => k === at)); };
  let allJobs = false; const TAGS = ['Now', 'This month', 'Idea'];
  const PAGES = {
    home() {
      const jobs = G.todo(s), top = allJobs ? jobs : jobs.slice(0, 3), star = G.nextStar(s), asks = s.guests.filter((g) => g.request === 1).length, ch = G.chapter(s), b = s.books, made = Object.values(b).reduce((n, v) => n + v, 0);
      const row = (q, i) => `<div class="row todo l${q.level}"><div>${i && top[i - 1].level === q.level && top[i - 1].id !== 'first' ? '' : `<em>${q.id === 'first' ? 'Start here' : TAGS[q.level]}</em>`}<b>${q.head}</b><small>${q.why}</small></div>${button(q.act, q.label, q.go ? 'go' : '')}</div>`;
      return `<h2 class="plain">${jobs[0]?.id === 'first' ? 'First steps' : jobs[0] && !jobs[0].level ? 'Needs doing' : 'What next?'}</h2>${top.map(row).join('') || '<p>All is well. Let the month run, build something, or play a round.</p>'}${jobs.length > 3 ? button('more', allJobs ? 'Show fewer' : `Show ${jobs.length - 3} more`) : ''}
        <h3>${s.rank < 5 ? `Road to ${'★'.repeat(s.rank + 1)}` : star.of ? `Laurel ${s.laurels.length + 1}` : 'A laurel year'}</h3>${star.of ? `<b>${star.met} of ${star.of} done</b>${gauge(star.met, star.of)}${star.left.slice(0, 3).map((g) => `<div class="row"><div>${g.text}<small>${g.need === 1 ? 'Still to do' : `${gold(g.have)} of ${gold(g.need)}`}</small></div>${button(...g.way)}</div>`).join('')}` : '<p>This year’s laurel is won.</p>'}
        ${ch ? `<p>Chapter ${ch.n + 1}, ${ch.name}: ${ch.goals.filter((g) => g.have >= g.need).length} of ${ch.goals.length} done.</p>` : ''}${asks || star.left.length > 3 || ch ? `<div class="acts">${button('tab:goals', asks ? `Goals and ${asks} guest wish${asks > 1 ? 'es' : ''}` : 'All goals')}</div>` : ''}
        <h3>${MONTHS[s.month % 12]} so far</h3>${nums(['Money', `<span class="${made < 0 ? 'down' : ''}">${made < 0 ? '−' : '+'}${gold(Math.abs(made))}</span>`], ['Joy', G.mood(s)], ['Here now', w.on.length])}`;
    },
    rounds: () => `<h2>Play your course</h2><p>Every hole you build can be played, in 3D or on the map.</p><div class="acts">${button('round', s.holes.length > 1 ? `Play all ${s.holes.length}` : 'Play it', 'go')}${button('range', 'Practice range')}</div>${s.holes.map((h) => { const r = G.rate(s, h); return `<div class="row">${mark(G.design(s, h).grade)}<div><b>${G.called(s, h)}</b><small>Par ${r.par}, ${r.yards} yards${h.best ? ` · best ${h.best}` : ''}</small></div>${button(`play:${h.id}`, 'Play', 'go')}</div>`; }).join('')}`,
    fairs() {
      const now = Math.floor((s.month % 12) / 3), year = Math.floor(s.month / 12); return `<h2>Festival calendar</h2>${G.duelHole(s) && !s.fairEnd ? `<div class="row"><div><b>The last playoff</b><small>${G.FAIRS.find((f) => f.id === s.duel.id)?.name}, ${monthOf(s.duel.m)}</small></div>${button('replay', 'Watch it again')}</div>` : ''}<div class="year">${SEASONS.map((n, k) => `<div class="${k === now ? 'now' : ''}"><b>${n}</b>${G.FAIRS.filter((f) => f.season === k).map((f) => `<small>${f.name}${s.fairs[f.id] === year ? ' ✓' : ''}</small>`).join('')}</div>`).join('')}</div><p>${gold(G.fairCost(s))} G and ${G.hearts(G.FAIR_HEARTS)} each. A festival lasts to the end of the month, lifts its group’s joy and ends with a winner. The first of each leaves the club something for good.</p>${[0, 1, 2, 3].map((k) => (now + k) % 4).map((k) => G.FAIRS.map((f, n) => [f, n]).filter(([f]) => f.season === k).map(([f, n]) => { const off = G.fairOff(s, n), past = s.fairLog.filter((q) => q.id === f.id).at(-1); return `<div class="row"><div><b>${f.name}${G.gift(s, f.id) ? ' ★' : ''}</b><small>${SEASONS[k]} · ${G.GROUPS[n].name} · ${f.text}</small><small>${G.gift(s, f.id) ? `${f.gift}: ` : 'First time: '}${f.does}</small>${past ? `<small>Last won by ${GUESTS[past.win].name}, ${monthOf(past.m)}</small>` : ''}</div>${button(`fair:${n}`, off || 'Hold it', 'go', off)}</div>`; }).join('')).join('')}`;
    },
    museum() {
      const all = s.album.length, i = Math.max(-1, Math.min(all - 1, shelf ?? -1)), q = i < 0 ? { ...G.picture(s, 'Today') } : s.album[i], wins = G.CONTESTS.filter((c) => s.won[c.id]), keep = G.FAIRS.map((f, n) => [f, n, s.fairLog.filter((z) => z.id === f.id)]).filter(([, , z]) => z.length);
      return `<h2>Club museum</h2><h3>The course through the years</h3><canvas class="album" data-pic="${i}" title="${q.m}|${s.rev}"></canvas><b>${q.label}</b><p>${monthOf(q.m)} · ${q.holes.length} hole${q.holes.length > 1 ? 's' : ''} · ${'★'.repeat(q.rank) || 'no stars'} · design ${q.score} · ${q.people} customers</p><div class="acts">${button(`album:${i < 0 ? all - 1 : i - 1}`, 'Earlier', '', all && i !== 0 ? '' : 'This is the oldest')}${button(`album:${i + 1 >= all ? -1 : i + 1}`, 'Later', '', i < 0 ? 'This is today' : '')}</div>
        ${all > 1 ? `<div class="reel">${s.album.map((z, n) => `<button class="bare ${n === i ? 'on' : ''}" data-do="album:${n}" title="${z.label}"><canvas data-pic="${n}"></canvas><small>${z.m ? `${MONTHS[z.m % 12].slice(0, 3)}, yr ${Math.floor(z.m / 12) + 1}` : 'Start'}</small></button>`).join('')}</div>` : ''}
        <h3>Wall of champions</h3>${(() => { const q = G.champions(s); return q.length ? `<div class="wall">${q.slice(0, 12).map((c) => `<button data-do="photo:${q.indexOf(c)}" title="See how it was won">${photo(c.i, c.cup ?? c.tier, c.m)}<b>${GUESTS[c.i].name}</b><small>${c.what}</small><small>${c.total} strokes, ${monthOf(c.m)}</small></button>`).join('')}</div>${q.length > 12 ? `<p>And ${q.length - 12} more before them.</p>` : ''}` : '<p>Win a cup, and the winner’s photograph hangs here.</p>'; })()}
        ${s.papers.length ? `<h3>The Bellwick Post</h3>${[...s.papers].reverse().map((p, n) => `<div class="row"><div><b>${p.title}</b><small>Year ${p.y}${p.awards[0] ? ` · golfer of the year: ${GUESTS[p.awards[0][1]].name}` : ''}</small></div>${button(`paper:${s.papers.length - 1 - n}`, 'Read')}</div>`).join('')}` : ''}
        <h3>Trophies</h3>${wins.length ? `<div class="shelf">${wins.map((c) => { const k = G.CONTESTS.indexOf(c), first = s.cards.find((z) => z.c === c.id) || s.honours.find((z) => z.ours && z.contest === c.name); return `<div>${sprite('cup', Math.min(2, Math.floor(k / 2)))}<b>${c.name}</b><small>Won ${s.won[c.id] === 1 ? 'once' : s.won[c.id] === 2 ? 'twice' : `${s.won[c.id]} times`}</small>${first ? `<small>${first.who}, ${monthOf(first.m ?? first.month)}</small>` : ''}</div>`; }).join('')}</div>` : '<p>The cabinet is empty. Win a cup to fill it.</p>'}
        ${s.chapters ? `<h3>Plaques</h3>${G.CHAPTERS.slice(0, s.chapters).map((c) => `<div class="row"><div><b>${c.name}</b><small>${c.end}</small></div></div>`).join('')}` : ''}
        ${keep.length ? `<h3>Festival keepsakes</h3><div class="shelf">${keep.map(([f, n, z]) => `<div>${sprite('festive', n)}<b>${f.name}</b><small>Held ${z.length === 1 ? 'once' : z.length === 2 ? 'twice' : `${z.length} times`}</small><small>${GUESTS[z.at(-1).win].name}, ${monthOf(z.at(-1).m)}</small></div>`).join('')}</div>` : ''}
        <h3>Winning scorecards</h3>${s.cards.length ? [...s.cards].reverse().map((z) => `<div class="cards"><b>${G.CONTESTS.find((c) => c.id === z.c)?.name || ''}</b><small> ${z.who}, ${monthOf(z.m)}${z.extra ? ', after a playoff' : ''}</small><table><tr><th>Hole</th>${z.holes.map((n) => `<th>${n}</th>`).join('')}<th></th></tr><tr><td>Par</td>${z.pars.map((n) => `<td>${n}</td>`).join('')}<td>${sum(z.pars)}</td></tr><tr class="ours"><td>Score</td>${z.scores.map((n) => `<td>${n}</td>`).join('')}<td>${sum(z.scores)}</td></tr></table></div>`).join('') : '<p>The card of every cup you win is framed here.</p>'}
        ${s.alumni.length ? `<h3>They worked here</h3>${[...s.alumni].reverse().map((c) => { const p = G.POOL[c.job][c.n]; return `<div class="row">${face(p.art)}<div><b>${p.name}</b><small>${G.STAFF[c.job].name}, ${monthOf(c.since)} to ${monthOf(c.left)}</small></div></div>`; }).join('')}` : ''}`;
    },
    story() {
      const q = chronicle(); return `<h2>The story so far</h2><div class="acts">${button('page:museum', 'Visit the museum', 'go')}</div>${q.html}<h3>Moments</h3>${q.marks.length ? timeline([...q.marks].reverse()) : '<p>Nothing to tell yet. First cups, first friends and new holes will be written down here.</p>'}`;
    },
    projects() {
      const now = G.underWay(s); return `<h2>Projects</h2><p>Big works for an established club. Each is paid for at the start, takes a few months, and lasts for good. Buildings go up beside the drive.</p>${now ? `<div class="row"><div><b>${now.name}</b><small>${s.projects[now.id]} month${s.projects[now.id] > 1 ? 's' : ''} to go</small>${gauge(now.months - s.projects[now.id], now.months)}</div>${G.LOTS[now.id] ? button(`wayto:${now.id}`, 'See it') : ''}</div>` : ''}${G.PROJECTS.map((p) => { const off = G.projectOff(s, p), won = G.done(s, p.id); return p === now ? '' : `<div class="row"><div><b>${p.name}${won ? ' ★' : ''}</b><small>${p.does}</small><small>${won ? `${gold(p.up)} G a month` : `${gold(p.cost)} G and ${G.hearts(p.hearts)} · ${p.months} months · then ${gold(p.up)} G a month`}</small></div>${won ? (p.id === 'drains' ? '' : button(`wayto:${p.id}`, 'See it')) : button(`project:${p.id}`, off && off.length < 15 ? off : 'Start', 'go', off)}</div>${!won && off.length >= 15 ? `<p class="why">${off}</p>` : ''}`; }).join('')}`;
    },
    goals() {
      const list = G.goals(s), asks = s.guests.map((g, i) => [g, i]).filter(([g]) => g.request === 1);
      const ch = G.chapter(s), bar5 = (g) => `<div class="row"><div><b>${g.text}</b><small>${gold(Math.min(g.have, g.need))} of ${gold(g.need)}</small>${gauge(g.have, g.need)}</div></div>`;
      return `${ch ? `<h2>Chapter ${ch.n + 1}: ${ch.name}</h2><p>${ch.text} Take as long as you like. It brings ${G.PRIZE.hearts} hearts, ${gold(G.PRIZE.money)} G and a plaque in the museum.</p>${ch.goals.map(bar5).join('')}` : s.rank >= 5 ? '<p>All five chapters are complete. There is nothing left to prove.</p>' : ''}<h2>${s.rank >= 5 ? (list.length ? `Laurel ${s.laurels.length + 1}` : 'A laurel year') : `Road to ${'★'.repeat(s.rank + 1)}`}</h2><p>${s.rank >= 5 ? (list.length ? `Bellwick is a legendary golf resort${s.laurels.length ? ` with ${s.laurels.length} laurel${s.laurels.length > 1 ? 's' : ''}` : ''}. Do all of this in one year to earn the next laurel.` : 'This year’s laurel is won. The next one can be earned from March.') : `${G.TITLES[s.rank]}. Next: ${G.TITLES[s.rank + 1].toLowerCase()}.`}</p>${list.map((g) => `<div class="row"><div><b>${g.text}</b><small>${gold(g.have)} of ${gold(g.need)}</small>${gauge(g.have, g.need)}${g.profit ? sums(g.need) : ''}${g.joy ? run(g.joy) : ''}${g.or ? `<b class="or"><i>or</i> ${g.or.text}</b><small>${gold(g.or.have)} of ${gold(g.or.need)}. Either one will do</small>${gauge(g.or.have, g.or.need)}` : ''}</div></div>`).join('')}
        ${s.idea ? (() => { const q = s.idea, h = s.holes.find((z) => z.id === q.h); if (!h) return ''; const k = G.idea(s), { now } = k, name = G.PARTS[q.part][0].toLowerCase(), far = (d) => `${gold(Math.round(d * G.YARDS))} yards`; return `<h3>An idea from ${GUESTS[q.i].name}</h3><div class="row">${face(q.i)}<div>“${G.called(s, h)} could be better. ${q.text}”<small>${k.walk ? `The walk ${k.home ? 'home from the last flag' : 'to the next tee'}: ${now === null ? 'gone, now that this hole is the last' : `${far(now)}, to be ${far(k.goal)} or less. It was ${far(k.was)}`}` : `Its ${name}: ${now} of the ${k.goal} hoped for`}</small>${k.walk ? gauge(Math.max(0, k.was - (now ?? k.was)), k.was - k.goal) : gauge(Math.max(0, now - q.was), Math.min(100 - q.was, q.by))}</div>${button(`hole:${h.id}`, 'See it')}</div>`; })() : ''}<h3>Guest wishes</h3>${asks.length ? asks.map(([, i]) => `<div class="row">${face(i)}<div><b>${GUESTS[i].name}</b>${G.wish(s, i).text}${G.wish(s, i).hint ? `<small>${G.wish(s, i).hint(s)}</small>` : ''}</div></div>`).join('') : '<p>Golfers share a wish once their joy reaches 30, and again at 50 and 75.</p>'}`;
    },
    club() {
      const [a, b] = G.hallSize(s), next = G.nextSize(s), stalls = s.hall.items.filter((i) => KINDS[i.k].shop).length, here = w.on.filter((p) => p.inside).length;
      return `<h2>Clubhouse</h2>${nums(['Floor', `${a} × ${b}`], ['Stalls', stalls], ['Inside now', here])}<b>Comfort ${G.comfort(s)}</b>${gauge(G.comfort(s))}<p>Golfers come back after their round to eat, shop, rest and practise. Comfort sends them home happier.</p>
        <p>Plants and ornaments make the stalls within three tiles charge up to 50% more.</p>${next ? `<div class="row"><div><b>Extend to ${next.size[0]} × ${next.size[1]}</b><small>${next.why || `${gold(next.cost)} G · everything stays in place`}</small></div>${button('expand', 'Extend', 'go', next.why)}</div>` : '<p>The hall is as big as it gets.</p>'}
        <div class="acts">${button('see', 'Show me')}${button('furnish', 'Add furniture', 'go')}${button('range', 'Practice range')}</div>`;
    },
    piece() {
      const i = pick.item; if (!s.hall.items.includes(i)) return PAGES.club(); const k = KINDS[i.k], q = G.worth(s, i), at = s.hall.items.indexOf(i);
      return `<h2>${k.name}</h2>${k.shop ? `<b>In stock ${Math.max(0, G.stockOf(s, i))} of ${G.SHELF}</b>${gauge(Math.max(0, G.stockOf(s, i)), G.SHELF)}` : ''}${k.price ? nums(['Price', `${q.price} G`], ['Charm nearby', `+${q.charm * 5}%`], ['Combo', q.combo > 1 ? `+${Math.round((q.combo - 1) * 100)}%` : '–']) : nums(['Charm', k.charm || 0], ['Seats', k.seats?.length || 0], ['Upkeep', `${k.up || 0} G`])}<p>${k.hint}.${k.price ? ` Upkeep is ${k.up} G a month.` : ''}</p>
        <div class="acts">${k.shop ? refill(i) : ''}${button(`shift:${at}`, 'Move', 'go')}${button(`turn:${at}`, 'Turn')}${button(`drop:${at}`, 'Remove')}</div>`;
    },
    staff() {
      const bare = G.shelves(s).filter((q) => G.stockOf(s, q) < 5), worn = s.holes.filter((h) => h.wear > 15), fix = s.holes.reduce((n, h) => n + G.mendCost(s, h), 0), fill = G.shelves(s).reduce((n, q) => n + (G.SHELF - G.stockOf(s, q)) * G.unit(s, q.k), 0);
      return `<h2>Staff</h2>${s.crew.length ? s.crew.map((c) => { const p = G.person(c), at = w.crew?.find((q) => q.c === c), now = at && ({ walk: at.then === 'rest' ? 'heading back' : at.load ? 'carrying stock' : 'on the way', mow: 'mowing', stock: 'filling shelves', load: 'loading up', teach: 'coaching' }[at.mode] || 'waiting for work'); return `<div class="row">${face(p.art)}<div><b>${p.name}</b><small>${c.senior ? `Head ${G.STAFF[c.job].name.toLowerCase()}` : G.STAFF[c.job].name} · ${p.trait.toLowerCase()}</small><small>${c.job === 'coach' ? 'Gives lessons' : `${c.since === s.month ? 'New this month' : `Busy ${Math.round(c.load * 100)}%`}${c.mood < 40 ? ' · <span class="down">worn out</span>' : c.load > 0.93 ? ' · stretched' : ''}`} · ${now || 'arriving'}</small>${c.job !== 'coach' && c.days?.length ? ((three) => ((walked) => `<span class="days" title="Work each month, newest last. The pale part is walking">${c.days.map(([a, b]) => `<i style="height:${Math.max(2, a * 0.22)}px"><i style="height:${b * 0.22}px"></i></i>`).join('')}</span><small>${walked}% of that is walking${s.month - c.since >= 12 ? ` · ${Math.floor((s.month - c.since) / 12)} yr here` : ''}</small>`)(Math.round((100 * sum(three.map((q) => q[1]))) / Math.max(1, sum(three.map((q) => q[0]))))))(c.days.slice(-3)) : ''}</div><div style="flex:none;display:grid;gap:4px">${G.ripe(s, c) ? button(`raise:${c.job}:${c.n}`, 'Promote', 'go') : ''}${button(`dismiss:${c.job}:${c.n}`, 'Let go')}</div></div>`; }).join('') : '<p>Nobody works here yet. Turf wears and shelves empty until someone looks after them.</p>'}
        <p>Someone busy all month tires, and in the end leaves. Long walks count as work, so keep shops close to the clubhouse. “Busy” and the walking share are both averages of the last three months. After a year someone can be promoted: faster work, for a quarter more pay.</p>${button('jobs', 'See who’s looking for work', 'go')}
        <p>Wages are ${gold(G.payroll(s))} G and upkeep ${gold(G.upkeep(s))} G a month. Both rise with each star.</p>
        <h3>To do</h3><div class="row"><div><b>${worn.length ? `${worn.length} worn hole${worn.length > 1 ? 's' : ''}` : 'The turf is in good shape'}</b><small>Golfers pay less for bare patches</small></div>${button('mendall', `Mend, ${gold(fix)} G`, '', fix < 1 ? 'Nothing to mend' : '')}</div>
        <div class="row"><div><b>${bare.length ? `${bare.length} shop${bare.length > 1 ? 's' : ''} running low` : 'The shelves look fine'}</b><small>Empty shops sell nothing</small></div>${button('fillall', `Restock, ${gold(fill)} G`, '', fill < 1 ? 'The shelves are full' : '')}</div>`;
    },
    jobs: () => `<h2>Looking for work</h2>${Object.entries(G.STAFF).map(([k, q]) => { const list = G.seeking(s, k); return `<h3>${q.name}s</h3><p>${q.does}.</p>${k === 'coach' && s.staff.coach ? '<p>You have a coach already.</p>' : list.map((n) => { const p = G.POOL[k][n]; return `<div class="row">${face(p.art)}<div><b>${p.name}</b><small>${p.trait}. ${p.does}</small><small>${gold(G.wageOf(s, k, n))} G a month</small></div>${button(`hire:${k}:${n}`, 'Hire', 'go')}</div>`; }).join('') || '<p>Nobody at the moment.</p>'}`; }).join('')}`,
    tour() {
      return `<h2>World Tour</h2><p>${s.sandbox ? 'Free build: every course is open all year.' : 'One invitation a month, April to August. Choose a course to see its holes and prizes.'}</p>${G.TOUR.map((a) => {
        const record = s[a.site], off = a.shut(s), live = record?.live;
        const status = live ? `${G.DAYS[live.day]} waiting` : off || 'Open now';
        return `<div class="row${live ? ' dare' : ''}">${sprite('cup', a.cup)}<div><b>${a.venue}${record?.won ? ' ★' : ''}</b><small>${a.name}</small><small>${gold(sum(a.HOLES.map((h) => h.yards)))} yards · ${a.open(s) ? `${a.when} · ` : ''}${status}</small></div>${button(`page:${a.site}`, 'Visit', a.open(s) ? 'go' : '')}</div>`;
      }).join('')}`;
    },
    ...Object.fromEntries(G.TOUR.map((a) => [a.site, () => PAGES.destination(a)])),
    destination(A) {
      const c = A.terms(s), off = A.shut(s), open = A.open(s), a = s[A.site], holder = a?.[A.holder], t = preview(A), pars = sum(t.holes.map((h) => G.rate(t, h).par)), look = open ? '' : `The course opens in ${A.when}`;
      return `<h2>${c.name}</h2><canvas class="far" data-far="${A.id}"></canvas><p><b>${A.venue} · ${A.when}</b><br>18 holes · Par ${pars} · ${gold(sum(A.HOLES.map((h) => h.yards)))} yards</p><p>${A.intro}</p>
        ${nums(['First prize', `${gold(c.prize)}&nbsp;G`], ['Hearts', `+${c.hearts}`], ['Rivals', `${c.skill + (a?.won || 0) * 2}`])}<p>${off ? `<b>${a?.live ? 'Round in progress' : off}${off === 'Played this year' && open && !a?.live ? '. You can still practise here until the month ends' : ''}.</b>` : 'Four rounds, Thursday to Sunday, and entry is free. Play it yourself, or send your best golfer. You can go home between rounds, and skip ahead to Sunday.'} The prize and the rivals both grow with your stars.</p>
        ${a?.live ? `<div class="row dare"><div><b>${A.DAYS[a.live.day]} is still to play</b><small>${a.live.byYou ? 'You are' : `${GUESTS[a.live.i].name} is`} in the field. Unfinished rounds are played without you at the end of ${A.when}</small></div>${button(`tourback:${A.id}`, 'Go back', 'go')}</div>` : ''}<div class="acts">${button(`tourplay:${A.id}`, 'Play it', 'go', off)}${button(`send:${A.id}`, 'Send a golfer', '', off)}${button(`tourhole:${A.id}:all`, 'Practice round', '', look)}</div>
        ${a?.rounds.length ? `<h3>Our record</h3>${a.best ? `<p>Lowest round ${a.best.total}, by ${a.best.who}. ${a.won ? `Won ${a.won} time${a.won > 1 ? 's' : ''}.` : ''}</p>` : ''}<table>${[...a.rounds].reverse().map((r) => `<tr class="${r.place === 1 ? 'ours' : ''}"><td>Year ${r.y + 1}<br><small>${r.who}</small></td><td>${r.total} (${toPar(r.total - pars * (r.days?.length || 1))})${r.days ? `<br><small>${r.days.join(' · ')}</small>` : ''}</td><td>${r.place === 1 ? 'Champion' : `Place ${r.place}<br><small>${r.champ} won</small>`}</td></tr>`).join('')}</table>` : ''}
        ${holder ? `<p>The ${A.trophy} belongs to <b>${typeof holder.i === 'string' ? G.RIVALS.find((r) => r.art === holder.i)?.name : GUESTS[holder.i]?.name}</b>, until next ${A.when}.</p>` : ''}<h3>The holes</h3><p>Practise any of them${open ? '' : ` in ${A.when}`}, with the flags where they stand on:</p><div class="opts">${A.DAYS.map((d, n) => button(`tourday:${n}`, d, n === flags ? 'on' : '')).join('')}</div>${t.holes.map((h, i) => { const r = G.rate(t, h); return `<div class="row"><div><b>${i + 1}. ${h.name}</b><small>Par ${r.par}, ${r.yards} yards</small><small>${A.HOLES[i].about}</small></div>${button(`tourhole:${A.id}:${i}`, 'Practise', '', look)}</div>`; }).join('')}<p><small>${A.credit || ''}A tribute: not connected with any real club or tournament.</small></p>`;
    },
    send() {
      const c = contest(pick.id), event = tour(c.id), off = offFor(c), list = s.guests.map((g, i) => [G.player(s, i, true, event?.weather), i, g]).filter((q) => q[2].known && !q[2].out).sort((a, b) => b[0].rating - a[0].rating).slice(0, 16);
      return `<h2>${c.title || c.name}</h2><p>Who should play? ${c.id === 'R' ? 'The rival is' : 'Rivals are'} rated about ${Math.min(99, c.skill + (event ? (s[event.site]?.won || 0) * 2 : (s.won[c.id] || 0) * 3))}. A golfer ${c.id === 'R' ? 'is tired for a month after a private match' : 'needs three months to recover afterwards, and a workhorse only one'}. It’s ${event ? `${event.conditions.name.toLowerCase()} at ${event.venue}` : `${G.sky(s).name.toLowerCase()} today`}.</p>${off ? `<p><b>${off}</b></p>` : ''}${list.map(([p, i]) => `<div class="row">${face(i)}<div><b>${GUESTS[i].name} · ${p.rating}</b><small>${G.TALENTS[GUESTS[i].talent][0]}${p.keen ? ' · <span class="up">loves this weather</span>' : ''}${p.tired ? ' · tired, plays worse' : ''}${s.guests[i].nemesis ? ` · out to beat ${s.guests[i].nemesis}` : ''}</small></div>${button(`sendas:${c.id}:${i}`, 'Send', p.tired ? '' : 'go', off)}</div>`).join('')}`;
    },
    holes: () => { const c = G.course(s); return `<h2>Your ${s.holes.length} hole${s.holes.length > 1 ? 's' : ''}</h2><div class="row report">${mark(c.grade)}<div><b>Course design ${c.score} of 100</b>${bars(c.parts)}</div></div>${orderRow()}${greensRow()}${s.holes.map((h, i) => { const r = G.rate(s, h); return `<div class="row">${mark(G.design(s, h).grade)}<div><b>${G.called(s, h)}</b><small>Par ${r.par}, ${r.yards} yards · ${G.styleOf(s, h).name.toLowerCase()}</small><small>${G.fee(s, h)} G${h.wear > 15 ? ` · turf ${Math.round(100 - h.wear)}%` : ''}${h.best ? ` · best ${h.best}` : ''}</small></div>${button(`hole:${h.id}`, 'Details')}${button(`play:${h.id}`, 'Play', 'go')}</div>`; }).join('')}<div class="acts">${button('round', `Play all ${s.holes.length}`, 'go')}</div>${s.awards.length ? `<h3>Design awards</h3><ul class="story">${[...s.awards].reverse().map((a) => `<li><small>${MONTHS[a.month % 12]}, year ${Math.floor(a.month / 12) + 1}</small><br>First ${a.id}-grade hole: ${a.name}</li>`).join('')}</ul>` : ''}`; },
    members() {
      const need = G.talkNeed(s), has = Math.min(need, s.word || 0), month = G.talk(s), full = G.room(s) <= 0;
      return `<h2>Customers</h2>${nums(['Customers', `${G.people(s)}<small>of ${GUESTS.length}</small>`], ['Members', G.members(s)], ['Here now', w.on.length])}<p>Anyone with 70 joy or more is a member, and pays dues each month.</p>
        <b>Word of mouth</b>${gauge(has, need)}<p>${full ? `With ${s.rank ? `${s.rank} star${s.rank > 1 ? 's' : ''}` : 'no stars'}, ${G.townsfolk(s)} townsfolk is as many as Bellwick can draw.${s.rank < 5 ? ` The next star makes room for ${G.CROWD[s.rank + 1] - G.FAME[s.rank + 1]}.` : ''}${G.people(s) - G.townsfolk(s) < G.FAME[s.rank] ? ' A campaign can still bring more club golfers.' : ''}` : month > 0 ? `Happy golfers talk. At this rate someone new comes along ${need - has <= month ? 'next month' : `in about ${Math.ceil((need - has) / month)} months`}.` : 'Once golfers reach 50 joy they start telling their friends.'}</p>
        <h3>Who might come</h3>${G.GROUPS.map((q, n) => { const like = G.interest(s, n), all = GUESTS.map((g, i) => i).filter((i) => GUESTS[i].group === n), here = all.filter((i) => s.guests[i].known), next = G.NEEDS.find((v, k) => v > like && !s.guests[all[k]].known); return `<div class="row"><div><b>${q.name}</b><small>Come for ${q.wants}</small><div class="crowd">${all.map((i) => `<canvas class="face ${s.guests[i].known ? '' : 'unmet'}" data-face="${i}" title="${s.guests[i].known ? GUESTS[i].name : GUESTS[i].need <= like ? 'Would come if invited' : `Comes at ${GUESTS[i].need} interest`}"></canvas>`).join('')}</div><small>Interest ${like}${here.length === 5 ? ' · all five come' : next ? ` · the next comes at ${next}` : ' · ready for an invitation'}</small>${gauge(like)}</div></div>`; }).join('')}
        <div class="acts">${button('tab:promote', 'Invite people', 'go')}</div><h3>Club golfers</h3>${s.guests.map((g, i) => (g.known && !G.isTown(i) ? person(i) : '')).join('')}${s.guests.some((g, i) => g.known && G.isTown(i)) ? `<h3>From the town</h3>${s.guests.map((g, i) => (g.known && G.isTown(i) ? person(i) : '')).join('')}` : ''}`;
    },
    promote() {
      const met = s.guests.slice(0, G.CLUB).filter((g) => g.known).length, busy = s.adMonth === s.month && !s.sandbox ? 'Next month' : '', cost = G.inviteCost(s);
      return `<h2>Promote</h2><p>One campaign a month. ${G.people(s)} people come to Bellwick, and ${s.rank < 5 ? `with ${s.rank || 'no'} star${s.rank === 1 ? '' : 's'} it can draw ${G.CROWD[s.rank]}` : 'the whole town has heard of it'}.</p>${G.CAMPAIGNS.map((c) => { const off = s.rank < (c.rank || 0) ? `Needs ${'★'.repeat(c.rank)}` : busy; return `<div class="row"><div><b>${c.name}</b><small>${c.cost} G and ${G.hearts(c.hearts)} · everyone visits more for ${c.months} month${c.months > 1 ? 's' : ''}</small><small>${met < G.FAME[s.rank] ? `Up to ${Math.min(c.brings, G.FAME[s.rank] - met)} club golfer${Math.min(c.brings, G.FAME[s.rank] - met) > 1 ? 's' : ''} and ` : 'Up to '}${c.brings} from the town</small></div>${button(`campaign:${c.id}`, off || 'Run', 'go', off)}</div>`; }).join('')}${s.buzz ? `<p>The town is talking for ${s.buzz} more month${s.buzz > 1 ? 's' : ''}.</p>` : ''}
        <div class="row"><div><b>Festivals</b><small>${s.fair ? `The ${G.FAIRS[s.fair.n].name} is on` : (() => { const q = G.FAIRS.filter((f, n) => !G.fairOff(s, n)); return q.length ? `Ready now: ${list(q.map((f) => f.name))}` : 'One for each group, in its own season'; })()}</small></div>${button('page:fairs', 'Calendar', 'go')}</div>
        <h3>Invite one group</h3><p>${cost} G and ${G.hearts(G.INVITE.hearts)} brings up to ${G.INVITE.brings} people from a group that already likes the course.</p>${G.GROUPS.map((q, n) => { const can = G.ready(s, n).length, off = busy || (G.room(s) <= 0 ? 'Needs a star' : !can ? (GUESTS.some((g, i) => g.group === n && !s.guests[i].known) ? 'Not yet' : 'All here') : ''); return `<div class="row"><div><b>${q.bring}</b><small>${q.name} · come for ${q.wants}</small><small>${can ? `${can} ready to come` : `Interest ${G.interest(s, n)}`}</small></div>${button(`invite:${n}`, off || 'Invite', 'go', off)}</div>`; }).join('')}`;
    },
    contests: () => `<h2>Contests</h2><p>Five rivals play your holes. Play the round yourself, or choose a golfer to send. Each win makes the next defence harder.</p><div class="acts">${button('range', 'Warm up on the practice range')}</div>${s.dare ? (() => { const q = G.RIVALS.find((r) => r.name === s.dare.name); return `<div class="row dare">${face(q.art)}<div><b>${q.name} is at the gate</b><small>A private match over three holes, this month only. Win for 8 hearts</small></div><div style="flex:none;display:grid;gap:4px">${button('dareplay', 'Play it', 'go')}${button('send:R', 'Send…')}</div></div>`; })() : ''}${button('tab:tour', 'Visiting championships')}<p><b>${G.sky(s).name} now.</b> Next month: ${G.forecast(s, s.month + 1).map((k) => G.SKIES[k].name.toLowerCase()).join(', ')}.</p>${s.shut ? '<p><b>A tour has the course. No contests until it leaves.</b></p>' : ''}${G.CONTESTS.map((c) => { const off = G.barred(s, c); return `<div class="row"><div><b>${c.name}${s.won[c.id] ? ' ★' : ''}</b><small>${c.holes} holes · entry ${gold(c.entry)}&nbsp;G${G.hostCost(s, c) ? ` and ${gold(G.hostCost(s, c))}&nbsp;G to host` : ''} · ${s.won[c.id] ? `defence pays ${gold(c.prize / 4)}` : `first prize ${gold(c.prize)}`}&nbsp;G${s.records[c.id] ? `<br>Record ${s.records[c.id].total}, ${s.records[c.id].who}` : ''}${off ? `<br>${off}` : ''}</small></div><div style="flex:none;display:grid;gap:4px">${button(`enter:${c.id}`, 'Play it', 'go', off)}${button(`send:${c.id}`, 'Send…', '', off)}</div></div>`; }).join('')}<div class="row"><div><b>How we host</b><small>${G.hosting(s).does}. ${G.hosting(s).share ? `Costs ${Math.round(G.hosting(s).share * 100)}% of the first prize each time, and counts as a running cost. Everyone goes home happier, word spreads, and up to ${Math.round(G.hosting(s).hearts * 100)}% of the cup’s hearts come on top, win or lose` : 'Costs nothing. A grander day costs part of the prize, and makes friends whoever wins'}.${(() => { const k = G.treat(s); return k < 1 ? ` <b>The town had a big occasion ${(s.feasts || []).filter((m) => s.month - m < 12).length === 1 ? 'less than a year ago' : 'several times this year'}, so the next is worth ${k === 0.5 ? 'half' : k === 0.25 ? 'a quarter' : 'a tenth'} as much.</b>` : ''; })()}</small><div class="opts">${G.HOSTING.map((q, n) => button(`host:${n}`, q.name, n === s.hosting ? 'on' : '')).join('')}</div></div></div><h3>The rivals</h3>${G.RIVALS.map((q) => { const r = s.rivals[q.name]; return `<div class="row">${face(q.art)}<div><b>${q.name}</b><small>${q.about}</small><small>${r ? `${r.wins} win${r.wins === 1 ? '' : 's'} in ${r.played} here · finished ahead of us ${r.beat} time${r.beat === 1 ? '' : 's'}` : 'Hasn’t played here yet'}</small>${r ? `<small>${G.feeling(s, q)}</small>` : ''}</div></div>`; }).join('')}${s.honours.length ? `<h3>Roll of honour</h3><table>${[...s.honours].reverse().slice(0, 12).map((h) => `<tr class="${h.ours ? 'ours' : ''}"><td>${h.contest}<br><small>${MONTHS[h.month % 12]}, year ${Math.floor(h.month / 12) + 1}</small></td><td>${h.who}</td></tr>`).join('')}</table>` : ''}`,
    combos: () => `<h2>Combos ${Object.keys(s.combos).length} of ${G.COMBOS.length}</h2><p>Features that sit together in a 3 × 3 block make a combo. Put one beside a hole to raise its fee. Clubhouse pieces combine within three tiles.</p>${G.COMBOS.map((c) => `<div class="row"><div><b>${s.combos[c.id] ? c.name : '???'}</b><small>${c.hint}</small>${s.combos[c.id] ? `<small>${[c.by && 'Clubhouse', c.near && Object.entries(c.near).map(([k, n]) => `${KINDS[k].name}${n > 1 ? ` ×${n}` : ''}`).join(' + '), c.fee ? `+${Math.round(c.fee * 1.5)} G a round` : `sales +${Math.round((c.boost - 1) * 100)}%`].filter(Boolean).join(' · ')}</small>` : ''}</div></div>`).join('')}`,
    books() {
      const names = { fees: 'Green fees', shops: 'Shops', dues: 'Member dues', prizes: 'Prizes and gifts', upkeep: 'Upkeep', wages: 'Wages', stock: 'Shop stock', repairs: 'Repairs', events: 'Events', building: 'Building', promotion: 'Promotion and entries' }, sum = (b) => Object.keys(names).reduce((n, k) => n + (b[k] || 0), 0);
      const o = G.outlook(s), due = s.holes.filter((h) => G.tired(s, h) > 0), soon = o ? o.reduce((n, q) => [n[0] + q.relay.length, n[1] + q.relayCost], [0, 0]) : [0, 0], about = (n) => gold(Math.round(n / 100) * 100);
      const ahead = `<h3>The next six months</h3>${o ? `<table class="ahead"><tr><th></th><th>Sales</th><th>Costs</th><th>Cash</th><th>After turf</th></tr>${o.map((q) => `<tr><td>${MONTHS[q.m % 12]}<small>${q.sky.map((k) => G.SKIES[k].name.toLowerCase()).join(', ')}</small></td><td>${about(q.sales)}</td><td>${about(q.costs)}</td><td class="${q.money < 0 ? 'down' : ''}">${about(q.money)}</td><td class="${q.after < 0 ? 'down' : ''}"><b>${about(q.after)}</b>${q.turf ? `<small>−${about(q.turf)}</small>` : ''}</td></tr>`).join('')}</table><p>An estimate from your last four months and the weather, usually right to within a quarter. It leaves out building and prizes. <b>After turf</b> is what’s left once ${s.autoRelay ? 'the crew has relaid each tired hole, as you asked' : 'each hole is relaid as it begins to tire'}.${o.at(-1).wait ? ` ${o.at(-1).wait} more ${o.at(-1).wait > 1 ? 'holes need' : 'hole needs'} it, but there won’t be the money.` : ''}</p>` : '<p>A forecast appears here after two months.</p>'}<div class="row"><div><b>Turf</b><small>${due.length ? `${due.length} hole${due.length > 1 ? 's have' : ' has'} begun to tire. ` : ''}${soon[0] ? `Relaying all that need it by ${MONTHS[(s.month + 5) % 12]}: ${soon[0]} hole${soon[0] > 1 ? 's' : ''}, ${gold(soon[1])} G` : 'Nothing needs relaying in the next six months'}</small></div><div style="flex:none;display:grid;gap:4px">${button('relaydue', 'Relay now', 'go', due.length ? '' : 'No turf has begun to tire')}</div></div><small>Who decides what to relay</small><div class="opts">${[['off', 'By hand'], ...Object.entries(G.TURF).map(([k, v]) => [k, v[0]])].map(([k, n]) => button(`turfby:${k}`, n, k === (s.autoRelay ? G.turfBy(s) : 'off') ? 'on' : '')).join('')}</div>${s.autoRelay ? `<small>Always leave in hand</small><div class="opts">${G.KEEPS.map((n) => button(`turfkeep:${n}`, n ? `${gold(n)} G` : 'Nothing', n === G.turfKeep(s) ? 'on' : '')).join('')}</div><p>The crew relays tired turf at the end of each month. ${G.TURF[G.turfBy(s)][1]}</p>` : '<p>Nothing is relaid until you ask. Pick an order, and the crew sees to it each month.</p>'}`;
      return `<h2>Books</h2><table><tr><th></th><th>Now</th><th>Last month</th><th>Year</th></tr>${Object.entries(names).map(([k, n]) => `<tr><td>${n}</td><td>${gold(s.books[k])}</td><td>${s.last ? gold(s.last[k] || 0) : '–'}</td><td>${gold(s.year[k])}</td></tr>`).join('')}<tr class="ours"><td>Total</td><td>${gold(sum(s.books))}</td><td>${s.last ? gold(sum(s.last)) : '–'}</td><td>${gold(sum(s.year))}</td></tr></table><p>Upkeep is ${gold(G.upkeep(s))} G a month.</p>${ahead}${s.log.length > 1 ? (() => { const top = Math.max(1, ...s.log.slice(-24).flatMap((q) => [q.sales, q.costs])), col = (k) => s.log.map((q) => [q.m, q[k]]), least = G.RANKS[s.rank]?.happy?.[0]; return `<h3>Month by month</h3>${chart('Sales', col('sales'), { top })}${chart('Running costs', col('costs'), { top })}${chart(`Joy${least ? `, with the ${least} you need` : ''}`, col('joy'), { top: 100, line: least })}${chart('Customers', col('people'), { top: GUESTS.length })}${chart('Course design', col('course'), { top: 100 })}<p>Up to two years. Point at a bar for its month.</p>`; })() : '<p>Charts of sales, joy and customers appear here after two months.</p>'}
        <h3>Club ranking</h3><table>${G.ranking(s).map((c, i) => `<tr class="${c.ours ? 'ours' : ''}"><td>${i + 1}. ${c.name}</td><td>${c.score}</td></tr>`).join('')}</table><p>Results are announced at the end of each February.</p>`;
    },
    menu: () => `<h2>Menu</h2>${window.webkit?.messageHandlers?.bellwickExit ? `<div class="row"><div><b>Return to Clubhouse</b><small>Save course ${slot + 1} and leave Bellwick.</small></div>${button('exit', 'Exit')}</div>` : ''}
      <h3>Settings</h3><div class="row"><div><b>Sound</b></div>${button('sound', sound ? 'Turn off' : 'Turn on')}</div>
      <div class="row"><div><b>Timing swing</b><small>Use three taps instead of pulling back and flicking the ball.</small></div>${button('timing', how === 'tap' ? 'Turn off' : 'Turn on')}</div>
      <div class="row"><div><b>Camera cuts</b><small>See the strike, the landing and the golfer’s face. Turn off to stay behind the ball.</small></div>${button('cuts', cuts ? 'Turn off' : 'Turn on')}</div>
      <div class="row"><div><b>Reflections and glow</b><small>${rich ? 'With soft backgrounds and leaves on the wind. Used when this device is fast enough.' : 'Off, for a steadier picture and a longer battery.'}</small></div>${button('rich', rich ? 'Turn off' : 'Turn on')}</div>
      <div class="row"><div><b>Light on single holes</b><small>Also used on the practice range. Rounds and contests go from morning to evening.</small><div class="opts">${['Morning', 'Midday', 'Afternoon', 'Evening'].map((n) => button(`light:${n.toLowerCase()}`, n, light === n.toLowerCase() ? 'on' : '')).join('')}</div></div></div>
      <div class="row"><div><b>Developer speeds</b><small>Add 3x and 8x to the time controls.</small></div>${button('devspeed', developerSpeeds ? 'Turn off' : 'Turn on')}</div>
      <div class="row"><div><b>Free build</b><small>Everything unlocked, no costs, all land. Turning it off keeps the land and unlocks.</small></div>${button('sandbox', s.sandbox ? 'Turn off' : 'Turn on')}</div><div class="row"><div><b>Start again</b><small>Deletes course ${slot + 1}.</small></div>${button('fresh', 'New course')}</div>
      <h3>Your courses</h3>${[0, 1, 2].map((n) => { const q = n === slot ? s : G.restore(read(slotKey(n)) || ''); return `<div class="row"><div><b>Course ${n + 1}</b><small>${q ? `${G.siteOf(q).name} · ${q.holes.length} hole${q.holes.length > 1 ? 's' : ''} · ${'★'.repeat(q.rank) || 'no stars'} · year ${Math.floor(q.month / 12) + 1}` : 'Empty'}</small></div>${n === slot ? '<small>Open now</small>' : button(`slot:${n}`, q ? 'Open' : 'Start here', 'go')}</div>`; }).join('')}<div class="row"><div><b>Found a sister club</b><small>A new club in another place, paid for by this one: ${gold(G.SISTER.money)} G and ${G.hearts(G.SISTER.hearts)}</small></div>${button('sister', s.rank < 5 ? 'Needs ★★★★★' : 'Choose a place', 'go', s.sandbox ? 'Turn off free build first' : G.sisterOff(s))}</div><div class="row"><div><b>Share</b><small>Save this course as a file, or open one from a friend.</small></div><div style="flex:none;display:grid;gap:4px">${button('download', 'Save file')}${button('upload', 'Open file')}</div></div>
      <h3>Landscaping</h3><p>Draw a preview with a Course or Nature tool. Choose Brush to change the shape. Gold plus signs show extra tiles included in the price. Erase edits the preview. Build pays for it, Cancel discards it.</p>
      ${phone.matches || touch ? '<h3>Touch controls</h3><p>Drag to look around. Pinch to zoom, or use + and −. Swipe the building tools sideways for more. Tap Done to put a tool down.</p><p>While you build, one finger draws and two fingers move the map. For a hole, a shop or furniture, tap a spot to see what it costs and changes, then tap it again or press the button. Hold a button to read what it does.</p><p>Drag to aim, then pull the ball back to the gold mark and flick up. Tap the centre club to see the whole bag. With Timing on, tap to start, then tap at the gold mark for power and the red mark for accuracy.</p><p>Your courses save automatically on this device.</p>' :
      '<h3>Keys</h3><p>Space pauses. 1 and 2 set the speed. Developer speeds also enable 3 and 8. WASD moves the view. Right-drag moves it while you build. Hold Shift and drag to preview a square area.</p><p>Playing golf: 1 to 5 choose a club, or A and D for the next one. V looks around, G shows the green, and H colours its slopes. Q and E walk round the course. M shows the map. R turns furniture and copies. Ctrl+Z undoes building. Esc puts a tool down.</p><p>The course saves itself in this browser.</p>'}`,
    /** A building beside the drive, and who is using it. */
    place() {
      const id = pick.id, p = G.PROJECTS.find((q) => q.id === id), now = s.tally || {}, was = s.tallied || {}, going = s.projects[id], foot = `<div class="acts">${button('tab:projects', 'All projects')}</div>`, times = (n, one, many = `${one}s`) => `${gold(n || 0)} ${n === 1 ? one : many}`, faced = (q) => `<div class="crowd">${q.map((i) => `<button class="bare" data-do="guest:${i}" title="${GUESTS[i].name}">${face(i)}</button>`).join('')}</div>`;
      if (going) return `<h2>${p.name}</h2><p>Being built. ${going} month${going > 1 ? 's' : ''} to go.</p>${gauge(p.months - going, p.months)}<p>${p.does}.</p>${foot}`; const up = `<p>Upkeep is ${gold(p.up)} G a month.</p>`;
      if (id === 'museum') return `<h2>${p.name}</h2>${nums(['Exhibits', G.exhibits(s)], ['Ticket', `${G.ticket(s)} G`], ['Visitors', now.visitors || 0])}<p>Golfers look in on their way home. Every cup you win stands on its own plinth; cards, keepsakes and pictures of the course hang on the walls. Each one makes a ticket worth more.</p>${(() => { const g = s.gate, net = (was.tickets || 0) - p.up, glad = s.guests.filter((q) => q.known && !q.out && q.joy >= 70).length, plus = (n) => `+${(Math.round((n || 0) * 10) / 10).toFixed(1)}`; return `<h3>What it’s worth</h3><table><tr><th></th><th>Last month</th>${g ? '<th>So far</th>' : ''}</tr><tr><td>Visitors</td><td>${was.visitors || 0}</td>${g ? `<td>${gold(g.visitors)}</td>` : ''}</tr><tr><td>Tickets</td><td>${gold(was.tickets || 0)} G</td>${g ? `<td>${gold(g.tickets)} G</td>` : ''}</tr><tr><td>Upkeep</td><td>−${gold(p.up)} G</td>${g ? `<td>−${gold(p.up * g.months)} G</td>` : ''}</tr><tr class="ours"><td>Joy given</td><td>${plus(was.joy)}</td>${g ? `<td>${plus(g.joy)}</td>` : ''}</tr></table><p>${net < 0 ? `Tickets fell ${gold(-net)} G short of its upkeep. What you buy with that is joy: ` : 'Tickets cover its upkeep, and it gives joy as well: '}${was.visitors ? `each visitor left about ${((was.joy || 0) / was.visitors).toFixed(1)} happier` : 'a visitor leaves happier, and more so with every exhibit'}. Golfers above 70 joy tell their friends, and ${glad} of your ${G.people(s)} do.</p>`; })()}<div class="acts">${button('page:museum', 'See the collection', 'go')}</div>${foot}`;
      if (id === 'rooms') { const q = w.inn || []; return `<h2>${p.name}</h2>${nums(['Beds', G.BEDS], ['Taken', q.length], ['Nights', now.nights || 0])}<p>${q.length ? 'A lit window is somebody staying. They start from here next time they play.' : 'Nobody is staying just now. Townsfolk check in after a round.'}</p>${q.length ? faced(q) : ''}<p>${p.does}. Last month: ${times(was.nights, 'night')}.</p>${up}${foot}`; }
      if (id === 'school') { const q = (s.class || []).filter((i) => s.guests[i].known); return `<h2>${p.name}</h2><p>${p.does}. When they aren’t out on the course, this month’s class is at the nets by the drive.</p>${q.map((i) => { const k = G.weakest(s, i); return `<div class="row">${face(i)}<div><b>${GUESTS[i].name}</b><small>${k ? `Working on ${k}: ${Math.floor(s.guests[i][k])} of ${GUESTS[i].caps[k]}` : 'Nothing left to learn'}</small></div>${button(`guest:${i}`, 'Details')}</div>`; }).join('') || '<p>The first class starts next month.</p>'}<h3>Your own game</h3><p>${Object.keys(s.drills || {}).length} of ${G.DRILLS.length} lessons passed.</p><div class="acts">${button('range', 'Practice range', 'go')}</div>${up}${foot}`; }
      if (id === 'stand') { const f = s.honours.filter((q) => q.ours).at(-1); return `<h2>${p.name}</h2><p>${p.does}. It fills up for festivals and prize-givings, and golfers rest here on the way home.</p>${s.fair ? `<p><b>The ${G.FAIRS[s.fair.n].name} is on.</b></p>` : ''}${f ? `<p>Last cup won here: the ${f.contest}, by ${f.who}, ${monthOf(f.month)}.</p>` : ''}${up}<div class="acts">${button('tab:contests', 'Contests', 'go')}${button('page:fairs', 'Festivals')}</div>${foot}`; }
      if (id === 'masters') { const q = s.honours.filter((z) => z.contest === G.CONTESTS.find((c) => c.id === 'M').name).slice(-5).reverse(); return `<h2>${p.name}</h2><p>${p.does}.</p>${q.length ? `<table>${q.map((z) => `<tr class="${z.ours ? 'ours' : ''}"><td>${monthOf(z.month)}</td><td>${z.who}</td><td>${z.total}</td></tr>`).join('')}</table>` : '<p>The board is waiting for its first name.</p>'}${up}<div class="acts">${button('tab:contests', 'Contests', 'go')}</div>${foot}`; }
      return `<h2>${p.name}</h2><p>${p.does}.</p>${up}${foot}`;
    },
    /** Everything a sketch would cost and change, before you pay for it. */
    plan() {
      if (!sketch) return PAGES.goals(); const now = G.appraise(s), was = sketch.base, cost = sketch.was.building - s.books.building, q = G.returns(was, now, cost), { more, net } = q, rows = ledger(), to = (a, b, good = 1) => (a === b ? `${gold(b)}` : `${gold(a)} → <b class="${(b - a) * good > 0 ? 'up' : 'down'}">${gold(b)}</b>`), signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${gold(Math.abs(Math.round(n / 10) * 10))}`;
      return `<h2>This sketch</h2>${undo.length ? '' : '<p>The clock has stopped. Build what you like: this page adds up what it would cost and change. Nothing is paid until you press Build it.</p>'}${s.sandbox ? '' : nums(['Cost', `${gold(cost)}<small> G</small>`], ['You have', `${gold(sketch.was.money)}<small> G</small>`], ['Left over', `<span class="${purse() < 0 ? 'down' : ''}">${gold(purse())}</span><small> G</small>`])}
        ${rows.length && !s.sandbox ? `<h3>What it costs</h3><table>${rows.map(([k, n]) => `<tr><td>${k}</td><td>${n < 0 ? `${gold(-n)} G back` : `${gold(n)} G`}</td></tr>`).join('')}<tr class="ours"><td>Total</td><td>${gold(cost)} G</td></tr></table>` : ''}<h3>What it changes</h3><table><tr><td>Course design</td><td>${was.grade === now.grade ? mark(now.grade) : `${mark(was.grade)} → ${mark(now.grade)}`} ${to(was.score, now.score)}</td></tr><tr><td>Upkeep a month</td><td>${to(was.upkeep, now.upkeep, -1)} G</td></tr>${was.comfort !== now.comfort ? `<tr><td>Clubhouse comfort</td><td>${to(was.comfort, now.comfort)}</td></tr>` : ''}${q.added.length || q.fees ? `<tr><td>Green fees a month</td><td>${q.added.length ? `${signed(more[0])} to ${signed(more[1])}` : signed(more[0])} G</td></tr>` : ''}</table>
        ${q.added.length || q.changed.length || q.gone.length ? `<h3>Hole by hole</h3><table>${q.added.map((h) => `<tr><td>${h.name}<small> new</small></td><td>${mark(h.grade)} ${h.score}</td><td>fee ${h.fee}</td></tr>`).join('')}${q.changed.slice(0, 8).map(([a, b]) => `<tr><td>${b.name}</td><td>${mark(b.grade)} ${to(a.score, b.score)}</td><td>fee ${to(a.fee, b.fee)}</td></tr>`).join('')}${q.gone.map((h) => `<tr><td>${h.name}<small> closed</small></td><td></td><td></td></tr>`).join('')}</table>` : ''}
        ${!s.sandbox && cost > 0 && (q.added.length || q.fees) ? `<p>${net[1] > 0 ? `After upkeep that is ${q.added.length ? 'at best ' : 'about '}${signed(net[1])} G a month, so it pays for itself in ${q.added.length ? 'no less than' : 'about'} ${q.pays[0]} month${q.pays[0] > 1 ? 's' : ''}.` : 'Green fees alone won’t pay for this. Happier golfers and a better course may.'} ${q.added.length ? 'A new hole shares golfers with the others until more customers come, so count on the lower figure.' : 'It’s a guess from how often each hole is played.'}</p>` : ''}<div class="acts">${button('sketch:keep', 'Build it', 'go', purse() < 0 && !s.sandbox ? `You need ${gold(-purse())} G more` : '')}${button('sketch:drop', 'Throw away')}</div>`;
    },
    hole() {
      const h = s.holes.find((q) => q.id === pick.id); if (!h) return PAGES.holes();
      const i = s.holes.indexOf(h), r = G.rate(s, h), d = G.design(s, h);
      return `<h2>${h.name || `Hole ${i + 1}`}</h2><div class="row report">${mark(d.grade)}<div><b>Design ${d.score} of 100</b><small>${d.next ? `${d.next.need} more for ${d.next.id}` : 'As good as it gets'}${h.name ? ` · hole ${i + 1}` : ''}</small></div></div>${bars(d.parts)}${d.tips.length ? `<h3>To improve it</h3>${d.tips.map((t) => `<p class="hint"><b>+${t.gain}</b><span>${t.text}</span></p>`).join('')}` : ''}${nums(['Par', r.par], ['Yards', r.climb ? `${r.yards}<small>plays ${r.plays}</small>` : r.yards], ['Fee', `${G.fee(s, h)} G`], ['Scenery', r.scenery], ['Challenge', r.challenge], ['Guest average', h.played ? (h.strokes / h.played).toFixed(1) : '–'])}
        <b>Turf ${Math.round(100 - h.wear)}%</b><div class="gauge ${h.wear > 40 ? 'worn' : 'done'}"><i style="width:${100 - h.wear}%"></i></div>${r.same ? `<p>Too much like ${list(r.twins.map((id) => G.called(s, s.holes.find((q) => q.id === id))))}, so the fee is ${r.same * 20}% lower.</p>` : ''}<p>${(() => { const q = G.styleOf(s, h), fans = G.GROUPS.find((g) => g.style && g.style === q.id); return q.id ? `<b>${q.name} style.</b> ${fans ? `${fans.name} come for holes like this.` : ''}` : `<b>${q.name} style.</b> ${q.lean ? `Add ${G.STYLES[q.lean].add} to give it a look of its own` : 'Pick one look and build on it'}. Each style draws its own customers.`; })()}</p>${r.climb ? `<p>The flag is ${Math.abs(r.climb)} step${Math.abs(r.climb) > 1 ? 's' : ''} ${r.climb > 0 ? 'above' : 'below'} the tee.</p>` : ''}<p>Laid ${G.age(s, h) < 1 ? 'this month' : `${G.age(s, h)} month${G.age(s, h) === 1 ? '' : 's'} ago`}.${G.tired(s, h) ? ` The turf is ageing: the fee is ${Math.round(G.tired(s, h) * 15)}% lower and it wears ${Math.round(G.tired(s, h) * 100)}% faster until you relay it.` : ''}</p>${h.lies?.n > 15 ? `<p>Lately ${(() => { const q = h.lies, pc = (n) => Math.round((n / q.n) * 100), bad = [['in sand or thick growth', pc(q.sand)], ['among trees', pc(q.wood)], ['against rocks or hedges', pc(q.rock || 0)], ['beside a building', pc(q.shop || 0)], ['lost', pc(q.lost)]].filter(([, n]) => n > 1); return bad.length ? `${list(bad.map(([t, n]) => `${n}% of full shots finish ${t}`.replace('finish lost', 'are lost'))).replace(/ of full shots/g, (m, i, all) => (all.indexOf(m) === i ? m : ''))}. See <b>Landings</b> on the map.` : 'almost every shot finds a good lie.'; })()}</p>` : ''}<p>${(() => { const q = G.plays(s, h), n = G.rounds(s, h), f = G.fee(s, h); return q.sure && !n ? 'Hardly anyone has played it in the last few months. A better grade, or a shorter walk from the hole before, would bring them.' : q.sure ? `Played about ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`} a month, worth ${gold(n * f)} G.` : `Too new to have figures. Going by your other holes, expect ${q.low} to ${q.high} plays a month, or ${gold(q.low * f)} to ${gold(q.high * f)} G, and fewer in the first month. Some will be golfers who would have played elsewhere on the course.`; })()}</p>
        <p>${r.combos.length ? `Combos: ${r.combos.map((c) => c.name).join(', ')}` : 'No combos yet. Add features within three tiles of the line from tee to flag.'}</p>${h.record ? `<p>Course record: ${h.record.score}, ${h.record.who}.</p>` : ''}${h.past ? `<p>Before it was changed: ${h.past.score}, ${h.past.who}, when it was a ${h.past.yards}-yard par ${h.past.par}.</p>` : ''}${((q) => (q ? `<p>People call this <b>${q.name}</b>. ${q.why}. ${q.draw}: ${G.GROUPS.find((g) => g.id === q.group).name} like the course ${q.adds} more.</p>` : ''))(G.renown(s, h))}${h.tales?.length ? `<h3>What happened here</h3><ul class="story">${[...h.tales].reverse().map(([m, t]) => `<li><small>${monthOf(m)}</small><br>${t}</li>`).join('')}</ul>` : ''}<p>${h.best ? `Your best is ${h.best}, ${G.scoreName(h.best, r.par).toLowerCase()}.` : 'You haven’t played this hole yet.'}</p>
        ${shapes(h, 'green')}${r.par > 3 ? shapes(h, 'fair') : ''}${h.fair ? `<h3>Fairway width</h3><div class="acts">${['Narrow', 'Normal', 'Wide'].map((n, i) => { const w = i - 1, mine = (h.fair.wide || 0) === w, p = G.planFairway(s, h, h.fair.k, h.fair.flip, h, w); return button(`wide:${h.id}:${w}`, mine ? `${n} ✓` : `${n}, ${p.cost} G`, mine ? 'go' : '', mine ? 'Mown this way now' : p.ok ? '' : p.why); }).join('')}</div>` : ''}
        <div class="acts">${button(`play:${h.id}`, 'Play this hole', 'go')}${button(`name:${h.id}`, 'Name it')}${button(`order:${h.id}:-1`, 'Play earlier', '', i ? '' : 'It’s already first')}${button(`order:${h.id}:1`, 'Play later', '', i < s.holes.length - 1 ? '' : 'It’s already last')}${button(`tee:${h.id}`, 'Move tee, 40 G')}${button(`cup:${h.id}`, 'Move flag, 40 G')}${r.yards > 200 ? button(`bend:${h.id}`, h.bend ? 'Bend it again' : 'Bend it') : ''}${h.bend && r.yards > 420 ? button(`bend2:${h.id}`, h.bend2 ? 'Move the second bend' : 'Add a second bend') : ''}${h.bend ? button(`straight:${h.id}`, 'Straighten') : ''}${G.age(s, h) >= 12 ? button(`relay:${h.id}`, `Relay turf, ${gold(G.relayCost(s, h))} G`) : ''}${s.staff.green && h.wear > 5 ? button(`rush:${h.id}`, s.urgent === h.id ? 'Crew on the way' : 'Send the crew here', '', s.urgent === h.id ? 'Already asked' : '') : ''}${button(`mend:${h.id}`, `Mend turf, ${gold(G.mendCost(s, h))} G`, '', h.wear < 1 ? 'In perfect shape' : '')}${button(`close:${h.id}`, 'Close hole')}</div>`;
    },
    guest() {
      const i = pick.i, g = s.guests[i], at = w.on.find((p) => p.i === i), who = GUESTS[i], stat = (k, n) => { const q = G.lesson(s, i, k); return `<div class="row"><div><b>${n} ${Math.floor(g[k])}</b><small>${g[k] > q.cap ? 'Trained past their usual limit' : `Best possible ${q.cap}`}</small>${gauge(g[k], q.cap)}</div>${button(`train:${i}:${k}`, q.why || `Train: ${G.hearts(q.hearts)}`, '', q.why)}</div>`; };
      return `<div class="row" style="border:0">${face(i)}<div><h2 style="margin:0">${GUESTS[i].name}</h2><small>${g.visits} visit${g.visits === 1 ? '' : 's'}${at ? ` · ${at.inside || !at.hole ? 'in the clubhouse' : `on hole ${s.holes.findIndex((h) => h.id === at.hole) + 1}`}, ${gold(at.spent)} G spent` : ' · at home'}</small></div></div><p>${who.about}</p><b>Joy ${Math.round(g.joy)}${g.life ? ', a member for life' : ''}</b>${gauge(g.joy)}
        <div class="trait"><b>Talent</b><span>${G.TALENTS[who.talent][0]}. ${G.TALENTS[who.talent][1]}.</span><b>Shots</b><span>${['Turn left: a natural draw', 'Fly straight', 'Turn right: a natural fade'][G.natural(i) + 1]}.</span><b>Enjoys</b><span>${G.TASTES[who.taste][0]}. ${G.TASTES[who.taste][1]}.</span><b>Favourite</b><span>${KINDS[who.fav].name}</span><b>Weather</b><span>Loves ${{ sun: 'sunshine', cloud: 'a cloudy day', heat: 'the heat', rain: 'the rain', wind: 'the wind', frost: 'a frost', storm: 'a storm' }[G.LIKES[i]]}</span>${[['Friends', G.friends(s, i)], ['Rivals', G.rivalsOf(s, i)]].map(([n, l]) => (l.length ? `<b>${n}</b><span>${l.map((j) => GUESTS[j].name).join(', ')}</span>` : '')).join('')}${g.nemesis ? `<b>Must beat</b><span>${g.nemesis}, who has won in front of them twice</span>` : ''}${g.life ? `<b>Role</b><span>${G.ROLES[i][1]}. ${G.ROLES[i][2]}.</span>` : ''}</div>${G.isTown(i) ? `<p>One of the ${G.GROUPS[who.group].name.toLowerCase()}, who come for ${G.GROUPS[who.group].wants}. Plays a few holes at a time, at the visitor’s price.</p>` : g.life ? '' : `<p>As a member for life: ${G.ROLES[i][1].toLowerCase()}. ${G.ROLES[i][2]}.</p>`}${g.out ? `<p><b>Away at the academy for ${g.out} more month${g.out > 1 ? 's' : ''}.</b></p>` : ''}
        ${g.request === 1 ? `<h3>Wish ${g.chapter + 1} of ${G.WISHES[i].length}</h3><p>“${G.wish(s, i).text}”</p>${G.wish(s, i).hint ? `<p>${G.wish(s, i).hint(s)}.</p>` : ''}` : g.chapter < G.WISHES[i].length ? `<p>Shares wish ${g.chapter + 1} of ${G.WISHES[i].length} at ${G.OPENS[g.chapter]} joy.</p>` : ''}${stat('carry', 'Carry')}${stat('control', 'Control')}${stat('putting', 'Putting')}<div class="acts">${button(`you:${i}`, s.you === i ? 'You play as this golfer' : 'Play as this golfer', '', s.you === i ? 'Already chosen' : '')}${G.medals(s, i) ? button(`statue:${i}`, `Raise a statue, ${gold(G.statueCost(s))} G`, '', G.statueOff(s, i)) : ''}</div>${g.years?.length ? `<h3>Year by year</h3><table><tr><th>Year</th><th>Carry</th><th>Control</th><th>Putting</th></tr>${[...g.years, ['Now', Math.floor(g.carry), Math.floor(g.control), Math.floor(g.putting)]].slice(-6).map((q, n, all) => `<tr class="${n === all.length - 1 ? 'ours' : ''}"><td>${q[0]}</td>${[1, 2, 3].map((k) => `<td>${q[k]}${n && q[k] !== all[n - 1][k] ? ` <small class="${q[k] > all[n - 1][k] ? 'up' : 'down'}">${q[k] > all[n - 1][k] ? '+' : '−'}${Math.abs(q[k] - all[n - 1][k])}</small>` : ''}</td>`).join('')}</tr>`).join('')}</table>` : ''}${g.story.length ? `<h3>Story so far</h3><ul class="story">${[...g.story].reverse().slice(0, 6).map(([m, t]) => `<li><small>${MONTHS[m % 12]}, year ${Math.floor(m / 12) + 1}</small><br>${t}</li>`).join('')}</ul>` : ''}`;
    },
    shop() { const id = G.kind(s, pick.x, pick.y), k = KINDS[id]; if (!G.building(id)) return PAGES.goals(); const shift = button(`carry:${pick.x}:${pick.y}`, `Move, ${G.moveCost(id)} G`, 'go'); if (id === 'monument') { const who = s.bronze[`${pick.x},${pick.y}`]; return `<h2>${GUESTS[who].name}</h2>${photo(who, undefined, s.month)}<p>A champion of Bellwick, in bronze. Worth ${k.scenery} scenery to any hole within three tiles. Upkeep is ${k.up} G a month.</p><div class="acts">${shift}${button(`guest:${who}`, 'Meet them')}</div>`; } if (!k.serves) return `<h2>${k.name}</h2><p>${k.hint}. Worth ${k.scenery} scenery to any hole within three tiles.</p><div class="acts">${shift}</div>`; const b = G.boost(s, pick.x, pick.y); return `<h2>${k.name}</h2>${nums(['Price', `${Math.round(k.price * b * G.prestige(s))} G`], k.shop ? ['In stock', `${Math.max(0, G.stockOf(s, pick))}/${G.SHELF}`] : ['Upkeep', `${k.up} G`], ['Combo', b > 1 ? `+${Math.round((b - 1) * 100)}%` : '–'])}<p>${k.hint}. Guests look within 16 tiles between holes. Upkeep is ${k.up} G a month.</p><div class="acts">${k.shop ? refill(pick) : ''}${shift}</div>`; },
    plot() { const no = s.plots[pick.p]; return no ? PAGES.goals() : `<h2>Land for sale</h2><p>12 × 12 tiles, enough for two or three more holes.</p>${G.beside(s, pick.p) ? `<div class="acts">${button(`buy:${pick.p}`, `Buy for ${gold(G.plotPrice(s))} G`, 'go')}</div>` : '<p class="note">It doesn’t touch our land yet. Buy the plots between first.</p>'}`; },
  };
  let shown = '', held = false, turnedTo = '', subsNow = '';
  function panel(force) {
    const name = pick ? pick.type : tab; $('#panel').hidden = !name || !!play;
    const area = name && areaOf(name), subs = (AREAS[area] || []).length > 1 ? AREAS[area].map(([k, n]) => `<button data-tab="${k}" class="${k === (UNDER[name] || name) ? 'on' : ''}">${n}</button>`).join('') : ''; if (subsNow !== subs) $('#subs').innerHTML = subsNow = subs;
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.area === area);
    if (!name || (held && !force)) return;
    const html = PAGES[name](), page = pick ? Object.values(pick).join() : tab; if (page !== turnedTo) { turnedTo = page; $('#page').scrollTop = 0; } if (html === shown) return;
    const focus = document.activeElement?.dataset?.do; $('#page').innerHTML = shown = html; faces($('#page')); if (focus) document.querySelector(`#page [data-do="${focus}"]`)?.focus();
  }
  function refresh() { shown = ''; buildBar(); bar(); panel(true); document.body.classList.toggle('playing', !!play); document.body.classList.toggle('fete', !!play?.fete); for (const q of ['#bar', '#purse', '#tabs', '#build', '#tip']) $(q).hidden = !!play; map(); tip(); $('#play').hidden = !play; }
  const open = (next) => { pick = next; tab = null; panel(true); };

  function act(line) {
    const [name, a, b, c3] = line.split(':'), id = +a; let r = null; if (sketch && !SAFE.has(name)) return grumble('Finish the sketch first: build it, or throw it away'); if (name === 'sketch') return sketching(a);
    if (name === 'hole') { open({ type: 'hole', id }); const h = s.holes.find((q) => q.id === id), [x, y] = iso(...G.pointOn(h, 0.5)); want.x = x; want.y = y; }
    else if (name === 'guest') open({ type: 'guest', i: id });
    else if (name === 'tab') { pick = null; tab = a; } else if (name === 'more') allJobs = !allJobs; else if (name === 'offer') return offer(a);
    else if (name === 'build') {
      pick = null; tab = null;
      if (a === 'hole') { group = 'Course'; setTool('hole'); }
      else { group = a; tool = 'look'; setTimeout(() => $(`#groups [data-group="${a}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' })); }
      if (phone.matches) tools(true);
    }
    else if (name === 'play') return beginRound([s.holes.find((h) => h.id === id)]);
    else if (name === 'round') return beginRound([...s.holes]);
    else if (name === 'cut') { const [part, k, flip] = b.split('/'); remember('Green and fairway shapes'); r = G.cut(s, id, part, k, +flip); if (!r.ok) undo.pop(); }
    else if (name === 'greens') {
      if (tab === 'home' && !G.todo(s).some((q) => q.act === 'greens')) return act('tab:holes');
      remember('Green and fairway shapes'); r = G.shapeAll(s); if (!r.ok) undo.pop(); else tell('Classic shapes', `${r.count} hole${r.count > 1 ? 's' : ''} for ${gold(r.cost)} G. Undo puts them back.`);
    }
    else if (name === 'wide') { const h = s.holes.find((q) => q.id === id); remember('Green and fairway shapes'); r = G.cut(s, id, 'fair', h.fair.k, h.fair.flip, +b); if (!r.ok) undo.pop(); } else if (name === 'page') open({ type: a }); else if (name === 'album') { shelf = id; } else if (name === 'relaydue') { r = G.relayDue(s); if (r.ok) tell('Fresh turf', `${r.count} hole${r.count > 1 ? 's' : ''} relaid for ${gold(r.cost)} G.`); } else if (name === 'autorelay') { s.autoRelay = s.autoRelay ? 0 : 1; } else if (name === 'turfby') { s.autoRelay = a === 'off' ? 0 : 1; if (s.autoRelay) s.turfBy = a; } else if (name === 'turfkeep') { s.turfKeep = id; } else if (name === 'replay') return replay(); else if (name === 'sister') return sister();
    else if (name === 'bend' || name === 'bend2') { tool = 'look'; tee = null; moving = { id, part: name }; buildBar(); } else if (name === 'straight') { remember('Bends'); r = G.bendHole(s, id, null); if (!r.ok) undo.pop(); } else if (name === 'relay') { r = G.relay(s, id); if (r.ok) tell('Fresh turf', 'Good for another fifteen months.'); }
    else if (name === 'project') { r = G.startProject(s, a); if (r.ok) tell(r.project.name, s.projects[a] ? `Work begins. ${s.projects[a]} months to go.` : 'Finished.', 'big'); } else if (name === 'fair') { r = G.holdFair(s, id); if (r.ok) { if (!G.gift(s, r.fair.id)) { save(); return fairOpen(id); } tell(`The ${r.fair.name} is on`, `${r.fair.text}. It ends with the month.`, 'big'); } }
    else if (name === 'slot') return swapSlot(id); else if (name === 'download') return download(); else if (name === 'upload') return upload();
    else if (name === 'tee' || name === 'cup') { tool = 'look'; tee = null; moving = { id, part: name }; buildBar(); }
    else if (name === 'name') return naming(s.holes.find((h) => h.id === id));
    else if (name === 'order') { remember('Hole order'); r = G.reorder(s, id, +b); if (!r.ok) undo.pop(); }
    else if (name === 'carry') { tool = 'look'; tee = null; moving = { tile: [+a, +b] }; pick = null; tab = null; buildBar(); }
    else if (name === 'close') { remember('Closed holes'); r = G.removeHole(s, id); if (r.ok) { pick = null; tab = 'holes'; } else undo.pop(); }
    else if (name === 'buy') { r = G.buyPlot(s, id); if (r.ok) { undo = []; pick = null; tell('New land', 'Room to build.'); } }
    else if (name === 'campaign') { r = G.campaign(s, a); if (r.ok) tell('The word is out', r.met.length ? `${list(r.met)} ${r.met.length > 1 ? 'are' : 'is'} on the way.` : 'Regulars will visit more often.'); }
    else if (name === 'invite') { r = G.invite(s, id); if (r.ok) tell(G.GROUPS[id].bring, `${list(r.met)} ${r.met.length > 1 ? 'are' : 'is'} on the way.`); }
    else if (name === 'tidy') { remember('Hole order'); r = G.tidy(s); if (r.ok) tell('A better walk round', `Course design is up from ${r.was} to ${r.score}.`); else undo.pop(); }
    else if (name === 'expand') { r = G.expand(s); if (r.ok) { undo = []; see(); tell('A bigger clubhouse', `${G.hallSize(s).join(' × ')} tiles to fill.`, 'big'); } }
    else if (name === 'see') {
      if (phone.matches) { pick = null; tab = null; panel(true); }
      return see();
    } else if (name === 'range') return practise(); else if (name === 'wayto') { const [x, y] = iso(...G.lotOf(a)); want.x = x; want.y = y; want.z = Math.max(want.z, 2 / ratio()); open({ type: 'place', id: a }); }
    else if (name === 'furnish') { group = 'Lounge'; pick = null; tab = null; see(); if (phone.matches) tools(true); }
    else if (name === 'shift') { tool = 'look'; tee = null; moving = { item: s.hall.items[id] }; turn = moving.item.flip || 0; pick = null; tab = null; buildBar(); }
    else if (name === 'turn') { moving = null; remember('Moves'); const i = s.hall.items[id]; r = G.shift(s, i, i.x, i.y, !i.flip); if (r.ok) pick = { type: 'piece', item: r.item }; else undo.pop(); }
    else if (name === 'drop') { moving = null; remember('Furniture sold'); r = G.takeAway(s, s.hall.items[id]); pick = null; }
    else if (name === 'train') r = G.train(s, id, b);
    else if (name === 'you') s.you = id;
    else if (name === 'hire') { r = G.hire(s, a, b); if (r.ok) { pick = null; tab = 'staff'; } } else if (name === 'dismiss') r = G.dismiss(s, a, b); else if (name === 'raise') r = G.promoteCrew(s, a, b); else if (name === 'jobs') open({ type: 'jobs' }); else if (name === 'rush') { s.urgent = id; r = { ok: true }; } else if (name === 'mend') r = G.mendHole(s, id); else if (name === 'fill') r = G.restock(s, { x: +a, y: +b, k: c3 });
    else if (name === 'mendall') for (const h of [...s.holes].sort((p, q) => q.wear - p.wear)) { const q = G.mendHole(s, h.id); if (q.ok) r = q; else if (!r && h.wear >= 1) r = q; }
    else if (name === 'fillall') for (const q of G.shelves(s)) { const t = G.restock(s, q); if (t.ok) r = t; else if (!r && G.stockOf(s, q) < G.SHELF) r = t; }
    else if (name === 'photo') return trophy(id); else if (name === 'tourday') { flags = id; }
    else if (name === 'tourplay') { const e = invited(tour(a), s.you, true); return e.ok ? beginRound(e.holes, e) : grumble(e.why); } else if (name === 'tourback') return goBack(tour(a));
    else if (name === 'tourhole') { const A = tour(a); if (!A.open(s) || play) return grumble(`The course opens in ${A.when}`); travel(A, flags); return beginRound(b === 'all' ? [...s.holes] : [s.holes[+b]]); }
    else if (name === 'send') open({ type: 'send', id: a });
    else if (name === 'dareplay') { if (play) return; const e = G.takeDare(s); if (e.ok) { pick = null; return beginRound(e.holes, e); } r = e; } else if (name === 'host') s.hosting = id; else if (name === 'paper') return paper(id); else if (name === 'statue') { const why = G.statueOff(s, id); if (why) return grumble(why); tool = 'look'; tee = null; moving = { statue: id }; pick = null; tab = null; buildBar(); }
    else if (name === 'enter' || name === 'sendas') {
      const c = contest(a); if (name === 'sendas' && !offFor(c)) return briefing(c, +b); if (tour(a) || a === 'R') return grumble(offFor(c)); r = G.enterContest(s, c);
      if (r.ok && name === 'enter') return beginRound(r.holes, r);
    } else if (name === 'sandbox') sandbox(!s.sandbox);
    else if (name === 'sound') { sound = !sound; write(`${SAVE}-sound`, sound ? 'on' : 'off'); }
    else if (name === 'cuts') { cuts = !cuts; write(`${SAVE}-cuts`, cuts ? 'on' : 'off'); }
    else if (name === 'rich') { rich = !rich; write(`${SAVE}-rich`, rich ? 'on' : 'off'); }
    else if (name === 'light') { light = a; write(`${SAVE}-light`, light); }
    else if (name === 'timing') { how = how === 'tap' ? 'flick' : 'tap'; write(`${SAVE}-swing`, how); }
    else if (name === 'devspeed') {
      developerSpeeds = !developerSpeeds;
      write(`${SAVE}-developer-speeds`, developerSpeeds ? 'on' : 'off');
      if (!developerSpeeds && speed > 2) setSpeed(1);
    } else if (name === 'exit') {
      if (saveNow()) window.webkit?.messageHandlers?.bellwickExit?.postMessage('exit');
      return;
    }
    else if (name === 'fresh') places('Start a new course?', (site) => start(G.fresh(undefined, site)), 'Keep this course', `<p><b>This deletes course ${slot + 1}, the one you have open.</b> There is no way back. The Menu also has room for two more courses.</p>`);
    if (phone.matches && moving) { pick = null; tab = null; }
    if (r && !r.ok) grumble(r.why); else if (r) beep('place');
    refresh(); save();
  }
  function naming(h) {
    ask('Name this hole', `<input id="title" maxlength="22" aria-label="Hole name" value="${h.name || ''}" placeholder="Hole ${s.holes.indexOf(h) + 1}">`, [['Suggest one', null], ['Save', () => { G.rename(s, h.id, $('#title').value); refresh(); save(); }, 'go']]);
    const field = $('#title'), [idea, keep] = box.querySelectorAll('.acts button'); idea.onclick = () => { field.value = G.suggest(s, h); field.focus(); }; field.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); keep.click(); } }; field.focus(); field.select();
  }
  /** Something has happened that only you can settle. The club waits for an answer. */
  function event() {
    const v = G.eventView(s); beep('news');
    ask(v.title, `<p>${v.text}</p>`, v.choices.map((c, n) => [`${c.label}${c.cost > 0 ? ` · ${gold(c.cost)} G` : c.cost < 0 ? ` · you get ${gold(-c.cost)} G` : ''}${c.hearts ? ` · ${G.hearts(c.hearts)}` : ''}`, () => { const r = G.choose(s, n); if (r.ok) tell(v.title, r.after); refresh(); save(); }, n ? '' : 'go', c.off]));
    box.oncancel = (e) => e.preventDefault(); box.querySelector('.acts').classList.add('list');
  }
  function welcome() {
    delete s.welcome; save(); ask('Bellwick has grown up', `<p>Running the club now takes people. You start with ${s.staff.green} greenkeeper${s.staff.green === 1 ? '' : 's'} and ${s.staff.hand} stall hand${s.staff.hand === 1 ? '' : 's'}; see <b>Staff</b>, under Club.</p><p>Turf wears, shelves empty, and now and then something happens that needs your answer.</p><p>Every golfer has a talent, a taste and limits of their own. Choose one to get to know them.</p>`, [['Carry on', null, 'go']]);
  }
  /** Brings the clubhouse into view. */
  function see() { const [a, b] = G.hallSize(s); [want.x, want.y] = iso(a / 2, -b / 2); want.x += 40; want.y += 20; }
  function offer(k) {
    if (sketch) return grumble('Finish the sketch first: build it, or throw it away');
    const f = KINDS[k], why = G.locked(s, k); if (why !== 'hearts') return grumble(`${f.name}: ${why.toLowerCase()}`); if (s.hearts < f.hearts) return grumble(`${f.name} needs ${G.hearts(f.hearts)}`);
    ask(`Unlock the ${f.name.toLowerCase()}?`, `<p>${f.hint}. It takes ${f.hearts} of your ${s.hearts} hearts, then ${gold(f.cost)} G for each one you place.</p>`, [['Not now', null], [`Unlock for ${G.hearts(f.hearts)}`, () => { G.unlock(s, k); beep('news'); setTool(k); refresh(); save(); }, 'go']]);
  }
  function ask(title, html, actions) {
    if (box.open) box.close();
    box.className = ''; box.innerHTML = `<h2></h2>${html}<div class="acts"></div>`; box.querySelector('h2').textContent = title;
    for (const [label, run, cls, off] of actions) { const b = document.createElement('button'); b.textContent = label; b.disabled = !!off; b.className = cls || ''; b.onclick = () => { box.close(); run?.(); }; box.querySelector('.acts').append(b); }
    box.oncancel = (e) => { if (play || actions.length === 1) e.preventDefault(); }; faces(box); if (!box.open) box.showModal(); box.querySelector('.acts .go')?.focus();
  }
  // ---- Visiting championships
  const tour = (id) => G.TOUR.find((a) => a.id === id);
  const offFor = (c) => (tour(c.id) ? tour(c.id).shut(s) : c.id === 'R' ? (s.dare ? '' : 'They’ve gone home') : G.barred(s, c));
  const contest = (id) => (id === 'R' ? { id, name: 'private match', title: s.dare ? `${s.dare.name}’s challenge` : 'Private match', holes: Math.min(3, s.holes.length), skill: 34 + s.rank * 11 } : tour(id) ? tour(id).terms(s) : G.CONTESTS.find((q) => q.id === id));
  const previews = new Map();
  function preview(A) { if (!previews.has(A)) previews.set(A, A.course(s)); return previews.get(A); }
  /** Travel keeps the club and its save separate from the tournament map. */
  let flags = 3; // where the flags stand when we practise
  function travel(A, day = 0) { save(); away = { s, w, event: A, landing: true }; s = A.course(s, day); G.fit(s); w = G.world(s); pick = { type: A.site }; tab = null; undo = []; }
  /** Takes up this year's invitation. */
  function invited(A, i, byYou) { const why = play || sketch ? 'Finish what you’re doing first' : A.shut(s); if (why) return { ok: false, why }; travel(A); const e = A.enter(away.s, s); if (e.ok) { A.keep(away.s, s, e, i, byYou); keepClub(); } return e; }
  const keepClub = () => write(slotKey(slot), JSON.stringify(away.s));
  /** Takes up a tournament where it was left. */
  function goBack(A) {
    if (play || sketch || !s[A.site]?.live) return grumble('No round is waiting'); travel(A, s[A.site].live.day); const e = A.resume(away.s, s), name = e.byYou ? 'You' : GUESTS[e.i].name, b = e.byYou ? null : { i: e.i, mode: 'best', who: G.player(away.s, e.i, true, A.weather), plan: plan0 }; nextDay(e, name, b);
  }
  /** The big board: every round so far, and today hole by hole. Each hole shows how far under or over par that golfer stood when they left it. */
  function leaders(e, mine, name, i) {
    const pars = e.holes.map((h) => G.rate(s, h).par), par = sum(pars), n = mine.length, day = e.day || 0, tint = (v) => `<td class="${v < 0 ? 'r' : v > 0 ? 'g' : ''}">${v < 0 ? -v : v}</td>`, rows = [{ name, art: i, ours: true, scores: mine, before: e.before || 0, days: e.days || [] }, ...e.field].map((q) => ({ ...q, now: (q.before || 0) - par * day + sum(q.scores.slice(0, n)) - sum(pars.slice(0, n)) })).sort((a, b) => a.now - b.now || (b.ours ? 1 : 0) - (a.ours ? 1 : 0));
    return `<div class="leaders"><table><caption>LEADERS · ${G.DAYS[day].toUpperCase()}</caption><tr><th>Hole</th>${G.DAYS.slice(0, day).map((d) => `<th>${d.slice(0, 3)}</th>`).join('')}${pars.map((_, k) => `<th class="${k ? '' : 'sum'}">${k + 1}</th>`).join('')}<th class="sum">Total</th></tr><tr class="par"><td>Par</td>${Array(day).fill(`<td>${par}</td>`).join('')}${pars.map((p, k) => `<td class="${k ? '' : 'sum'}">${p}</td>`).join('')}<td class="sum"></td></tr>${rows.map((q) => { let at = (q.before || 0) - par * day; return `<tr class="${q.ours ? 'ours' : ''}"><td>${q.name}</td>${(q.days || []).map((d) => `<td>${Array.isArray(d) ? sum(d) : d}</td>`).join('')}${pars.map((p, k) => (k < n ? tint((at += q.scores[k] - p)) : '<td></td>')).join('')}<td class="sum ${q.now < 0 ? 'r' : q.now > 0 ? 'g' : ''}"><b>${toPar(q.now)}</b></td></tr>`; }).join('')}</table></div><p><small>Red is under par, green is over.</small></p>`;
  }
  const bigBoard = () => { const e = play?.entry; if (e?.away) ask('The scoreboard', leaders(e, play.extra ? e.ours : play.scores, play.bot ? GUESTS[play.bot.i].name : 'You', play.bot?.i ?? away.s.you), [['Back to the round', null, 'go']]); };
  /** A round is in and there are more to come: the board goes up, and the flags move overnight. */
  function dayOver(e, scores, b) {
    const A = away.event, club = away.s, i = b?.i ?? club.you, name = b ? GUESTS[b.i].name : 'You', html = leaders(e, scores, name, i), was = A.DAYS[e.day]; A.endDay(e, scores); A.startDay(s, e); A.keep(club, s, e, i, !b); keepClub(); beep('news'); nextDay(e, name, b, `${was}’s play is done`, html);
  }
  function nextDay(e, name, b, title, html) {
    const A = away.event, club = away.s, i = b?.i ?? club.you, day = A.DAYS[e.day], low = Math.min(...e.field.map((q) => q.before)), gap = e.before - low, top = e.field.filter((q) => q.before === low).map((q) => q.name), who = b || { i, who: G.player(club, i, true, A.weather), plan: 'even' };
    const rest = (to) => () => { while (e.day < to) { A.endDay(e, A.round(s, e, who.who, who.plan)); A.startDay(s, e); } A.keep(club, s, e, i, !b); keepClub(); nextDay(e, name, b); }, go = () => beginRound(e.holes, e, b ? { ...b } : null), quick = () => { const last = A.playOut(s, e, who.who, who.plan); results(e, name, last, b?.i); };
    ask(title || `${day} at ${A.venue}`, `${html || (e.day ? leaders({ ...e, day: e.day }, [], name, i) : '')}<p>${!e.day ? 'The first round is still to play.' : gap < 0 ? `${name === 'You' ? 'You lead' : `${name} leads`} by ${-gap}.` : gap ? `${list(top)} lead${top.length > 1 ? '' : 's'}, ${gap} ahead of ${name === 'You' ? 'you' : name}.` : `${name === 'You' ? 'You are' : `${name} is`} level with ${list(top)} at the top.`} ${e.day === 3 ? `<b>Sunday.</b> The final flags are out and the ${A.trophy} is waiting.` : `The flags move for ${day}.`}</p>`, [[`Play ${day}`, go, 'go'], ...(e.day < 3 ? [['Skip to Sunday', rest(3)]] : []), ['Just the result', quick], ['Go home for now', leave]]);
  }
  /** The prize-giving, out there on their lawn. */
  function finale(e, name, scores, sent) {
    const A = away.event, club = away.s, i = sent ?? club.you, r = A.settle(club, e, name, scores, i, sent === undefined), first = r.place === 1, champ = r.table[0], days = r.table[0].days.length, par = sum(e.holes.map((h) => G.rate(s, h).par)) * days, prior = r.prior && r.prior.i !== champ.art ? (typeof r.prior.i === 'string' ? G.RIVALS.find((q) => q.art === r.prior.i)?.name : GUESTS[r.prior.i]?.name) : '', dress = A.ceremony ? `${A.ceremony} ` : `${prior ? `${prior}, last year’s champion, holds out the blazer.` : r.prior ? 'The blazer goes back on the shoulders that wore it all year.' : 'The first azalea blazer of our time comes out of its box.'} `, board2 = leaders({ ...e, day: days - 1 }, scores, name, i); write(slotKey(slot), JSON.stringify(club)); beep(first ? 'holed' : 'news');
    gather(first ? `${GUESTS[i].name} wins the ${e.contest.name}!` : `${champ.name} wins the ${e.contest.name}`, dress + (first ? (e.extra ? 'It took a playoff. They’ll talk about it all year.' : A.cheer || 'The pines have never been so loud.') : `${GUESTS[i].name} finished ${r.place}${['', 'st', 'nd', 'rd'][r.place] || 'th'}. There’s always next ${A.when}.`), { coat: A.holder === 'blazer', first: r.table.slice(0, 3).map((q) => q.art), cup: A.cup, fans: club.guests.map((g, k) => k).filter((k) => club.guests[k].known && !club.guests[k].out && k !== i).slice(0, 26) });
    ask(first ? 'Champion!' : `Place ${r.place}`, `<table><tr><th></th>${G.DAYS.slice(0, days).map((d) => `<th>${d.slice(0, 3)}</th>`).join('')}<th>Total</th><th>Par</th></tr>${r.table.map((q) => `<tr class="${q.ours ? 'ours' : ''}"><td>${q.name}</td>${q.days.map((d) => `<td>${d}</td>`).join('')}<td><b>${q.total}</b></td><td>${toPar(q.total - par)}</td></tr>`).join('')}</table>${e.extra ? `<p><b>${e.lost ? `${e.lost} won it in a playoff.` : `${name} won it in a playoff!`}</b></p>` : ''}<p>${r.prize ? `+${gold(r.prize)} G and ${G.hearts(r.hearts)}.` : 'No prize this time.'}</p>${r.fresh.map((t) => `<p>${t}.</p>`).join('')}<p><i>${quote(club, e, r)}</i></p>`, [['Back to the club', leave], ['The last round', () => ask('The last round', board2, [['To the ceremony', null, 'go']])], [first ? 'To the ceremony' : 'Stay for the ceremony', null, 'go']]);
  }
  /** One invitation per season, even if the player leaves it for later. */
  function letter() {
    const A = G.TOUR.find((a) => !a.shut(s) && s[a.site]?.asked !== Math.floor(s.month / 12));
    if (!A) return;
    A.log(s).asked = Math.floor(s.month / 12); const c = A.terms(s); beep('news');
    ask('An invitation!', `<canvas class="far" data-far="${A.id}"></canvas><p>It’s ${A.when}. <b>${A.venue}</b> would like a golfer from Bellwick at this year’s <b>${c.name}</b>: four rounds over eighteen holes, a ${A.trophy} for the champion, and ${gold(c.prize)} G for the winner.</p><p>Entry is free. You have until the end of the month.</p>`, [['Maybe later', null], ['See the course', () => open({ type: A.site }), 'go']]); save();
  }
  /** How the golfer should play, and how you want to follow it. */
  let plan0 = 'even';
  function briefing(c, i) {
    const event = tour(c.id), p = G.player(s, i, true, event?.weather), name = GUESTS[i].name, worn = event ? 0 : s.holes.slice(0, c.holes).filter((h) => h.wear > 35).length, sky = event ? event.conditions : G.sky(s);
    const begin = (mode) => () => { const e = event ? invited(event, i) : c.id === 'R' ? G.takeDare(s) : G.enterContest(s, c); if (!e.ok) return grumble(e.why); if (!event) { pick = null; tab = 'contests'; } if (mode) return beginRound(e.holes, e, { i, mode, who: p, plan: plan0 }); const plan = plan0; if (event) return results(e, name, event.playOut(s, e, p, plan), i); const scores = e.holes.map((h, n) => G.simHole(s, h, p, e.winds[n], plan).score), quick = () => { playoffs(e, scores, () => G.simHole(s, e.holes.at(-1), p, e.winds.at(-1), plan).score); results(e, name, scores, i); }; if (!G.level(e, scores).length) return quick();
      ask('Level at the top!', `<p>${name} and ${G.level(e, scores).map((q) => q.name).join(' and ')} are tied after ${e.holes.length} holes. It goes to a playoff.</p>`, [['Watch the playoff', () => { beginRound(e.holes, e, { i, mode: 'watch', who: p, plan }); play.scores = scores; play.n = e.holes.length - 1; wrap(); }, 'go'], ['Just the result', quick]]); };
    ask(`${name} at the ${c.name}`, `<canvas class="face" data-face="${i}"></canvas><p>${event ? 'Four rounds of ' : ''}${c.holes} hole${c.holes > 1 ? 's' : ''} against ${c.id === 'R' ? s.dare.name : 'five rivals'}. ${sky.name} today${sky.wet ? ', so the ball won’t run' : sky.soil > 1 ? ', so the ball will run' : ''}. ${p.keen ? `${name} loves it. ` : ''}${p.tired ? `${name} is still tired from the last one. ` : ''}${worn ? `${worn} of the holes ${worn > 1 ? 'are' : 'is'} badly worn.` : ''}</p><p><b>How should ${name} play?</b></p><div class="pick">${Object.entries(G.PLANS).map(([k, q]) => `<button data-plan="${k}" class="${k === plan0 ? 'on' : ''}">${q.name}</button>`).join('')}</div><p id="plan">${G.PLANS[plan0].does}.</p>`, [['Highlights', begin('best'), 'go'], ['Watch it all', begin('watch'), 'go'], ['Coach each shot', begin('coach'), 'go'], ['Just the result', begin('')], ['Not now', null]]);
    for (const b of box.querySelectorAll('[data-plan]')) b.onclick = () => { plan0 = b.dataset.plan; for (const q of box.querySelectorAll('[data-plan]')) q.classList.toggle('on', q === b); $('#plan').textContent = `${G.PLANS[plan0].does}.`; };
  }
  /** Settles a tie at the top when nobody is watching. */
  function playoffs(e, scores, again) { e.ours = scores; let won = G.level(e, scores).length ? null : true; while (won === null) won = G.sudden(s, e, again()); }
  function results(entry, name, scores, sent) {
    if (entry.away) return finale(entry, name, scores, sent); if (entry.dare) return matched(entry, name, scores, sent);
    const r = G.settleContest(s, entry, name, scores); const says = [...r.fresh.slice(0, 2), ...(G.playedFor(s, sent ?? s.you, entry.contest, r, sent === undefined) || [])]; beep(r.place === 1 ? 'holed' : 'news');
    w.on.forEach((p) => { if (r.place === 1) { const g = s.guests[p.i]; g.joy = Math.min(100, g.joy + 3); p.say = { text: `Well played, ${name}!`, good: true, left: 4 }; } });
    const first = r.place === 1, toast = entry.extra ? `<p><b>${entry.lost ? `${entry.lost} won it in a playoff.` : `${name} won it in a playoff!`}</b></p>` : '';
    const head = `<tr><th></th>${entry.holes.map((h) => `<th>${s.holes.indexOf(h) + 1}</th>`).join('')}<th>Total</th></tr>`;
    ask(r.place === 1 ? `${entry.contest.name}: champion!` : `${entry.contest.name}: place ${r.place}`, `<table>${head}${r.table.map((q) => `<tr class="${q.ours ? 'ours' : ''}"><td>${q.name}</td>${q.scores.map((n) => `<td>${n}</td>`).join('')}<td><b>${q.total}</b></td></tr>`).join('')}</table>${toast}<p>${r.prize ? `+${gold(r.prize)} G and ${G.hearts(r.hearts)}.` : 'No prize this time.'}${r.joined ? ` ${G.HOSTING[entry.host].does} brought +${G.hearts(r.joined)}.` : ''}</p><p><i>${quote(s, entry, r)}</i></p>${says.map((t) => `<p>${t}.</p>`.replace(/([.!])\.<\/p>$/, '$1</p>')).join('')}`, [...(first ? [['To the ceremony', () => ceremony(entry, r, sent ?? s.you), 'go']] : []), ['Back to the club', () => { refresh(); save(); }, first ? '' : 'go']]);
  }

  /** The best of the rivals has something to say about it. */
  function quote(club, e, r) { const q = r.table.find((z) => !z.ours); return q ? `${q.name}: “${G.speak(club, q.name, r.place === 1 ? 'lost' : 'won')}”` : ''; }
  /** The story behind a photograph: the card, the runner-up’s, and the hole that settled it. */
  function trophy(n) {
    const q = G.champions(s)[n]; if (!q) return; const c = G.cardOf(s, q), name = GUESTS[q.i].name, back = ['Back to the museum', () => open({ type: 'museum' }), 'go'], pic = `<canvas class="photo big" data-photo="${q.i}|${q.cup ?? q.tier}|${q.m}"></canvas><p class="by"><b>${name}</b>, ${q.what}, ${monthOf(q.m)}</p>`;
    if (!c) return ask(q.what, `${pic}<p>${q.total} strokes. Nobody kept the card in those days.</p>`, [back]); const k = c.at, h = s.holes.find((z) => z.id === c.ids[k]), us = c.scores[k], them = c.foe?.scores[k], mark = (i) => (i === k ? 'key' : '');
    ask(q.what, `${pic}<div class="leaders"><table>${c.days ? '<caption>THE LAST ROUND</caption>' : ''}<tr><th>Hole</th>${c.nos.map((v, i) => `<th class="${mark(i)}">${v}</th>`).join('')}<th class="sum"></th></tr><tr class="par"><td>Par</td>${c.pars.map((v) => `<td>${v}</td>`).join('')}<td class="sum">${sum(c.pars)}</td></tr>${[[c.who, c.scores, 'ours'], ...(c.foe ? [[c.foe.name, c.foe.scores, '']] : [])].map(([who, z, cls]) => `<tr class="${cls}"><td>${who}</td>${z.map((v, i) => `<td class="${mark(i)} ${v < c.pars[i] ? 'r' : v > c.pars[i] ? 'g' : ''}">${v}</td>`).join('')}<td class="sum"><b>${sum(z)}</b></td></tr>`).join('')}</table></div>${c.days ? `<p>Rounds of ${c.days.join(', ')}: ${q.total} in all.</p>` : ''}<p><b>Decided at ${c.names[k]}.</b> ${c.extra ? 'Level after the last hole, and settled there in a playoff.' : c.foe ? `${c.who === 'You' ? 'You' : c.who} took ${us}; ${c.foe.name} took ${them}.` : `${c.who === 'You' ? 'You' : c.who} took ${us} there.`}</p>`, [back, ...(h ? [[`See ${G.called(s, h)}`, () => { open({ type: 'hole', id: h.id }); const [x, y] = iso(...mid(h.cup)); want.x = x; want.y = y - G.rise(s, ...mid(h.cup)); refresh(); }]] : [])]);
  }

  /** A private match is over. Nobody else was in it, so the two of them shake hands and it is written on the hole. */
  function matched(entry, name, scores, sent) {
    const i = sent ?? s.you, r = G.settleDare(s, entry, name, scores, i, sent === undefined), foe = entry.field[0], h = entry.holes.at(-1); beep(r.won ? 'roar' : 'groan');
    ask(r.won ? `${foe.name} is beaten!` : `${foe.name} wins this one`, `<div class="crowd">${face(i)}${face(foe.art)}</div><table><tr><th></th>${entry.holes.map((q) => `<th>${s.holes.indexOf(q) + 1}</th>`).join('')}<th>Total</th></tr>${r.table.map((q) => `<tr class="${q.ours ? 'ours' : ''}"><td>${q.name}</td>${q.scores.map((n) => `<td>${n}</td>`).join('')}<td><b>${q.total}</b></td></tr>`).join('')}</table>${entry.extra ? '<p><b>It went to extra holes.</b></p>' : ''}<p>${r.won ? `+${G.hearts(r.hearts)}. ` : ''}${foe.name}: <i>“${G.speak(s, foe.name, r.won ? 'lost' : 'won')}”</i></p>${r.says.map((t) => `<p>${t}${/[.!]$/.test(t) ? '' : '.'}</p>`).join('')}<p>There’s a plaque for it at ${G.called(s, h)}.</p>`, [['See the plaque', () => { open({ type: 'hole', id: h.id }); refresh(); save(); }], ['Back to the club', () => { refresh(); save(); }, 'go']]); save();
  }
  /** A rival has come to settle something. */
  function dared() {
    s.dare.asked = 1; save(); const q = G.RIVALS.find((r) => r.name === s.dare.name), foe = s.guests.findIndex((g) => g.nemesis === q.name && g.known && !g.out), sore = s.rivals[q.name]?.sore; beep('news');
    ask(`${q.name} is at the gate`, `<canvas class="face" data-face="${q.art}"></canvas><p>${sore ? `“I haven’t forgotten losing to ${sore.who} at the ${sore.c}. ${G.speak(s, q.name, 'dare')}”` : foe >= 0 ? `“I hear ${GUESTS[foe].name} wants a word with me. Three holes will settle it.”` : `“${G.speak(s, q.name, 'dare')} Three holes?”`}</p><p>A private match: no entry, no prize money, 8 hearts if we win. ${q.name} leaves at the end of the month.</p>`, [['Not now', null], ['Send someone', () => { open({ type: 'send', id: 'R' }); }], ['Play it myself', () => act('dareplay'), 'go']]);
  }
  /** The year on one page. The newest is read out before the awards. */
  function paper(n, fresh) {
    const p = s.papers[n]; if (!p) return; if (fresh) beep('news'); const star = p.awards[0];
    ask('The Bellwick Post', `<div class="post"><small>Year ${p.y} · ${G.siteOf(s).name} · One acorn</small><h3>${p.title}</h3><p><b>${p.sub}</b></p>${photo(p.i, p.tier, p.y * 12 - 7)}<small class="said">${GUESTS[p.i].name}, year ${p.y}</small><div class="cols">${p.items.map((t) => `<p>${t}</p>`).join('')}<p><b>Hole of the year:</b> ${p.best}.</p></div>${p.awards.length ? `<h3>The year’s awards</h3>${p.awards.map(([t, i, why]) => `<div class="row">${face(i)}<div><b>${t}: ${GUESTS[i].name}</b><small>${why}</small></div></div>`).join('')}` : ''}</div>`, [[fresh ? 'Carry on' : 'Put it back', () => { refresh(); }, fresh && star ? '' : 'go'], ...(fresh && star ? [['To the awards evening', () => gather(`${GUESTS[star[1]].name} is golfer of the year!`, `${star[2]}.${p.awards.slice(1).map(([t, i]) => ` ${t}: ${GUESTS[i].name}.`).join('')}`, { first: p.awards.map((q) => q[1]), cup: 2, fans: folk(-1), gala: true }), 'go']] : [])]); box.scrollTop = 0;
  }

  // ---- Playing golf
  /** bot: a golfer playing for us while we watch or coach. */
  function beginRound(holes, entry = null, bot = null) { play = { holes, n: 0, scores: [], entry, bot, pace: bot?.mode === 'best' ? 1.7 : 1, news: '', crowd: {} }; tee = null; moving = null; teeOff(); refresh(); clearCard(); }
  const toPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`), sum = (q) => q.reduce((a, b) => a + b, 0);
  /** The leaderboard. Rivals ahead on the course have finished as many holes as we have. */
  function board() {
    const q = $('#board'), e = play?.entry, d = play?.duel; if (d) { const html = `<b>Playoff</b><small>Extra hole ${d.skip + d.r + 1} at ${G.called(s, play.h)}</small>${d.rounds[d.r].map((z, i) => `<div class="${i === d.k ? 'us' : ''}"><i></i><canvas class="face" data-face="${z.i}"></canvas><span>${GUESTS[z.i].name}</span><b>${d.done[i] ?? (i === d.k && play.phase === 'done' ? z.n : '–')}</b></div>`).join('')}<p>${play.news}</p>${said()}`; q.hidden = false; if (html !== board.was) { q.innerHTML = board.was = html; faces(q); } return; } q.hidden = !e || !!play.fete; if (q.hidden) return; const n = play.scores.length, day = e.away ? e.day : 0, sofar = n || day, par = sum(play.holes.slice(0, n).map((h) => G.rate(s, h).par)) + (day ? day * sum(play.holes.map((h) => G.rate(s, h).par)) : 0), me = play.bot ? GUESTS[play.bot.i].name : 'You';
    const rows = play.extra ? [[me, play.bot?.i ?? s.you, 0, true], ...e.duel.map((r) => [r.name, r.art, 0])] : [[me, play.bot?.i ?? (away ? away.s.you : s.you), sum(play.scores) + (e.before || 0), true], ...e.field.map((r) => [r.name, r.art, sum(r.scores.slice(0, n)) + (r.before || 0)])].sort((a, b) => a[2] - b[2] || (b[3] ? 1 : 0) - (a[3] ? 1 : 0)); let at = 0;
    const html = `<b>${play.extra ? 'Playoff' : e.contest.title || e.contest.name}</b><small>${play.extra ? 'Lowest score on this hole wins' : `${e.away ? `${G.DAYS[day]} · ` : ''}${n ? `After ${n} of ${play.holes.length}` : 'About to start'}`}</small>${rows.map(([name, art, t, us], i) => { if (!i || t !== rows[i - 1][2]) at = i + 1; return `<div class="${us ? 'us' : ''}"><i>${play.extra ? '' : sofar ? at : '–'}</i><canvas class="face" data-face="${art}"></canvas><span>${name}</span><b>${play.extra ? '' : sofar ? toPar(t - par) : 'E'}</b></div>`; }).join('')}${e.away ? '<button data-big="1">Scoreboard</button>' : ''}${play.news ? `<p>${play.news}</p>` : ''}${said()}`;
    if (html !== board.was) { q.innerHTML = board.was = html; faces(q); }
  }
  const said = () => (play.call ? `<p class="call">“${play.call}”</p>` : ''), any = (q) => q[Math.floor(Math.random() * q.length)];
  const tense = () => !!(play?.duel || play?.extra || (play?.entry && !(play.entry.away && play.entry.day < 3) && play.n === play.holes.length - 1));
  /** The commentator, when it matters: a word on where the ball finished, and the gallery’s answer to it. */
  function comment(shot, was) {
    if (!tense()) return; const k = lieOf(), gap = span(play.from, mid(play.h.cup)), putt = G.CLUBS[shot.club].putt; let good = 0, text = '';
    if (shot.end === 'water') { good = -1; text = any(['Oh no. That’s in the water', 'Splash! You could hear the whole gallery breathe in']); } else if (shot.end !== 'rest') { good = -1; text = any(['That one is gone, out of bounds', 'They’ll never find that']); }
    else if (putt) { good = gap < 0.35 ? -0.5 : -1; text = gap < 0.12 ? any(['It looked in the cup and changed its mind!', 'Oh, so close!']) : gap < 0.35 ? any(['Just past. There’s work left', 'It slides by']) : any(['Never on line, and there’s a long one coming back', 'That one got away']); }
    else if (k === 'green') { good = gap < 0.5 ? 1 : gap < 1.1 ? 0.5 : 0; text = gap < 0.5 ? any([`${feet(gap)} away. What a shot!`, `Listen to them! That’s ${feet(gap)} from the flag`]) : gap < 1.1 ? any([`On the green, ${feet(gap)} away. There’s a chance here`, `${feet(gap)}. You’d take that under pressure`]) : `On the green, but ${feet(gap)} from home`; }
    else if (k === 'bunker') { good = -1; text = any(['In the sand. That changes things', 'Bunker! Nobody wanted that']); } else if (k === 'fairway') text = any(['Right down the middle', 'Safe and sound on the fairway']); else if (KINDS[k].tall) { good = -1; text = `Among the ${KINDS[k].name.toLowerCase()}. That’s trouble`; } else text = any(['Off the fairway, but there’s a shot from there', 'Not where they were looking']);
    play.call = text; if (good) { play.mood = { kind: good > 0 ? 'cheer' : 'gasp', left: 1.6 }; beep(good > 0 ? 'clap' : 'groan'); }
  }
  /** What a hole has seen before, for the start of a playoff there. */
  const recall = (h) => { const q = (play?.duel ? G.told(s, h) : h.tales || []).at(-1); return q ? ` This hole has seen some things: ${q[1]}, ${monthOf(q[0])}.` : ''; };
  /** The end of a playoff: one golfer in the arms of the crowd, the others with nothing left to play for. */
  function crown(win, out, text, then) { const name = typeof win === 'number' ? GUESTS[win].name : G.RIVALS.find((r) => r.art === win).name; play.phase = 'done'; play.say = null; play.shot = null; play.after = { win, out, t: 0, then }; play.news = text; play.call = any([`${name}! Would you believe it?`, `It’s over, and it’s ${name}!`, `They’ll be talking about this one in the bar`]); beep('roar'); beep('holed'); [want.x, want.y] = iso(...mid(play.h.cup)); want.y -= G.rise(s, ...mid(play.h.cup)); want.z = Math.max(want.z, 3); hud(); }
  /** What a rival did on the hole just played, if it was worth a murmur. */
  function murmur() {
    const e = play.entry, n = play.scores.length - 1, par = G.rate(s, play.holes[n]).par, hole = G.called(s, play.holes[n]), list = e.field.map((r) => [r, r.scores[n] - par]).sort((a, b) => a[1] - b[1]), [best, low] = list[0], [worst, high] = list.at(-1);
    play.news = low < 0 ? `${best.name}: ${G.scoreName(best.scores[n], par).toLowerCase()} at ${hole}. ${best.about || 'The crowd murmurs'}.` : high > 2 ? `${worst.name} drops ${high} shots at ${hole}.` : play.scores[n] < par ? 'The rivals look across at the scoreboard.' : high <= 0 ? 'Pars all round. Nobody blinks.' : `${worst.name} drops ${high === 1 ? 'a shot' : `${high} shots`} at ${hole}.`;
  }
  /** The bar under a round you are watching. */
  function desk() {
    const q = $('#show'), b = play?.bot; q.hidden = !play || (!b && !play.fete); if (q.hidden) return; let html;
    if (play.after) html = '<div class="acts"><button class="go" data-show="skip">Carry on</button></div>'; else if (play.fete) html = `<b>${play.fete.title}</b><p>${play.fete.text}</p><div class="acts"><button class="go" data-show="home">Back to the club</button></div>`;
    else { const ready = play.phase === 'aim' && b.mode === 'coach' && lieOf() !== 'green' && !play.extraWait, last = play.n === play.holes.length - 1; if (play.duel) html = `<b>${GUESTS[b.i].name}, extra hole ${play.duel.skip + play.duel.r + 1}</b><div class="acts"><button data-show="pace">${play.pace > 2 ? 'Normal speed' : 'Faster'}</button><button data-show="skip">Skip this turn</button><button data-show="home">Straight to the result</button></div>`; else html = `<b>${GUESTS[b.i].name}${b.mode === 'coach' ? '' : `${b.mode === 'best' ? ' highlights' : ''}, playing ${G.PLANS[b.plan].name.toLowerCase()}`}</b>${b.mode === 'coach' ? `<p>${ready ? play.tip ? `${G.CLUBS[play.club].name}. Your caddie says <b>${G.PLANS[play.tip.plan].name.toLowerCase()}</b>. ${play.tip.why}` : `${G.CLUBS[play.club].name}. What’s the plan?` : lieOf() === 'green' ? 'On the green. The read is up to them.' : ''}</p><div class="acts">${Object.entries(G.PLANS).map(([k, v]) => `<button data-show="${k}" title="${v.does}" class="${ready ? (play.tip && play.tip.plan !== k ? '' : 'go') : ''}" ${ready ? '' : 'disabled'}>${v.name}${ready && play.tip ? `<small>about ${play.tip.scores[k].toFixed(1)}</small>` : ''}</button>`).join('')}</div>` : ''}<div class="acts"><button data-show="pace">${play.pace > 2 ? 'Normal speed' : 'Faster'}</button><button data-show="skip">Skip hole</button>${last ? '' : '<button data-show="last">Skip to the last hole</button>'}</div>`; }
    if (html !== desk.was) q.innerHTML = desk.was = html;
  }
  function show(what) {
    if (!play) return; if (play.after && (what === 'skip' || what === 'pace')) { play.after.t = 99; return; } if (what === 'home') return leave(); const b = play.bot; if (!b) return;
    if (what === 'pace') play.pace = play.pace > 2 ? 1 : 3;
    else if (what === 'skip') { if (play.phase !== 'done') through(); } else if (what === 'last') { if (play.phase !== 'done') through(); while (play && play.n < play.holes.length - 2) { play.n++; play.h = play.holes[play.n]; play.scores.push(G.simHole(s, play.h, b.who, play.entry?.winds[play.n], b.plan).score); murmur(); } }
    else if (G.PLANS[what] && play.phase === 'aim') { b.plan = what; windUp(); } desk(); board();
  }
  /** Plays out the rest of this hole at once. */
  function through() { const b = play.bot, most = G.limit(s, play.h); let n = play.shot ? play.strokes + (play.shot.end === 'rest' || play.shot.end === 'holed' ? 0 : 1) : play.strokes, wet = play.wet || 0, holed = play.shot?.end === 'holed'; if (play.shot?.end === 'rest') play.from = [play.shot.x, play.shot.y]; play.shot = null; while (!holed && n < most) { const t = play.script?.shift() || G.guestShot(s, play.h, play.from, b.who, wet, play.wind, b.plan); n++; if (t.end === 'holed') holed = true; else if (t.end === 'rest') { play.from = [t.x, t.y]; wet = 0; } else { n++; wet++; } } play.from = mid(play.h.cup); frame(); play.strokes = Math.min(n, most); holeOut(play.strokes, holed); }
  /** The golfer picks a line, then swings. */
  function windUp() { const b = play.bot, t = play.script?.shift() || G.guestShot(s, play.h, play.from, b.who, play.wet || 0, play.wind, b.plan), p = t.path[Math.min(6, t.path.length - 1)]; play.next = t; play.shape = t.shape || 0; play.angle = play.shape ? Math.atan2(t.y - play.from[1], t.x - play.from[0]) : Math.atan2(p[1] - play.from[1], p[0] - play.from[0]); play.far = Math.max(0.2, span(play.from, [t.x, t.y])); play.club = t.club; play.max = Math.max(play.far, 0.2); play.phase = 'wind'; play.hold = 0.45; hud(); desk(); }
  /** Open ground beside a flag, for golfers who are not playing just now: the nearest place with nothing tall on it. */
  function beside(c, n) {
    const [a, b] = toView(...c); let best = null; for (const r of [0.95, 1.2, 1.5, 1.8]) for (let k = 0; k < 10; k++) { const t = -Math.PI / 4 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45, [x, y] = fromView(a + Math.cos(t) * r, b + Math.sin(t) * r), g = G.kindAt(s, x, y); if (G.inside(Math.floor(x), Math.floor(y)) && !KINDS[g].tall && !['pond', 'rock', 'bunker', 'reeds'].includes(g)) { best = [x, y]; if (n-- <= 0) return best; } } return best || fromView(a + 1, b - 1);
  }
  /** Members and rivals round the green. Worked out once for each hole. */
  function gallery() {
    const h = play.h; if (play.crowd.id === h.id) return play.crowd.list; const c = mid(h.cup), t = mid(h.tee), back = Math.atan2(c[1] - t[1], c[0] - t[0]), list = [], stand = G.done(s, 'stand'), who = [...(play.duel ? [] : G.RIVALS.slice(0, 3).map((r) => r.art).filter((q) => !(play.extra && play.entry.duel?.some((z) => z.art === q)))), ...s.guests.map((g, i) => i).filter((i) => s.guests[i].known && !s.guests[i].out && i !== (play.bot ? play.bot.i : s.you) && !play.duel?.rounds[0].some((q) => q.i === i))].slice(0, stand ? 26 : 13);
    who.forEach((i, n) => { for (let k = 0; k < 4; k++) { const a = back + (((n + k * 0.5) / (who.length - 1 || 1)) - 0.5) * 4.2, r = 2.35 + (n % (stand ? 3 : 2)) * 0.55 + k * 0.3, x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r, g = G.kindAt(s, x, y); if (G.inside(Math.floor(x), Math.floor(y)) && !KINDS[g].tall && g !== 'pond') { list.push({ i, x, y, stride: 0, pose: 'idle', lefty: heading(c[0] - x, c[1] - y)[0] < 0, n }); break; } } });
    // Whoever else is in the playoff waits beside the green
    const wait = play.duel ? play.duel.rounds[play.duel.r].map((q) => q.i) : play.extra ? [...(play.entry.duel || []).map((q) => q.art)] : []; wait.forEach((i, n) => { const [a, b] = toView(...c), [x, y] = beside(c, n); list.push({ i, x, y, stride: 0, pose: 'idle', lefty: true, n: n + 40, foe: true }); });
    play.crowd = { id: h.id, list }; return list;
  }
  /** Where the crowd gathers. From behind, the grandstand would hide the winners, so the view turns to face it and turns back afterwards. */
  let swung = 0;
  function stage() {
    const faces = () => { const [a, b] = toView(0, 1), [c, d] = toView(0, 0); return b > d || (b === d && a > c); }; if (G.done(s, 'stand') && !faces()) { const r = G.facing(); G.face4(r + 1); swung = -1; if (!faces()) { G.face4(r - 1); swung = 1; } }
    return G.stageAt(s);
  }
  function ceremony(entry, r, i) {
    const [x, y] = stage(), others = r.table.filter((q) => !q.ours).slice(0, 2), tier = Math.floor(G.CONTESTS.indexOf(entry.contest) / 2), side = (o) => { const [a, b] = toView(x, y); return fromView(a + o, b - o); }, people = [{ i, x, y, step: 1, cup: tier, stride: 0, pose: 'cheer1' }];
    others.forEach((q, n) => { const [a, b] = side(n ? 1.05 : -1.05); people.push({ i: q.art, x: a, y: b, step: n + 2, stride: 0, pose: n ? 'idle' : 'sad', lefty: !n ? false : true }); });
    const fans = s.guests.map((g, k) => k).filter((k) => s.guests[k].known && !s.guests[k].out && k !== i), [vx, vy] = toView(x, y); [...fans, ...s.crew.map((c) => G.person(c).art)].slice(0, 16).forEach((k, n, all) => { const a = ((n + 0.5) / all.length) * Math.PI * 1.5 - Math.PI * 0.5, d = 2.3 + (n % 2) * 0.6, [px, py] = fromView(vx + Math.cos(a) * d, vy + Math.sin(a) * d); people.push({ i: k, x: px, y: py, stride: 0, pose: 'idle', fan: n, lefty: Math.cos(a) - Math.sin(a) > 0 }); });
    play = { fete: { title: `${GUESTS[i].name} lifts the ${entry.contest.name}!`, text: entry.extra ? `It took a playoff. Nobody here will forget it, and there’s a plaque at ${G.called(s, entry.holes.at(-1))}.` : s.won[entry.contest.id] > 1 ? `Champion again: that’s ${s.won[entry.contest.id]} for Bellwick.` : 'The first time this cup has come to Bellwick.', people: seats(people), at: [x, y], t: 0 }, holes: [], scores: [] };
    [want.x, want.y] = iso(x, y); want.z = 3; want.y -= 6; cam.x = want.x; cam.y = want.y; beep('holed'); refresh(); hud();
  }
  /** A crowd round a stage by the clubhouse. first: who stands on the steps, if anyone. */
  function gather(title, text, { first = [], fans, cup, gala = false, fair, coat = false, then = null }) {
    const [x, y] = stage(), [vx, vy] = toView(x, y), people = first.map((i, n) => { const [a, b] = fromView(vx + [0, -1.05, 1.05][n], vy - [0, -1.05, 1.05][n]); return { i, x: a, y: b, step: n + 1, stride: 0, ...(n ? { pose: 'idle', fan: n } : { cup, pose: 'cheer1', ...(cup === undefined ? { fan: 0 } : {}) }), lefty: n === 2 }; });
    fans.filter((k) => !first.includes(k)).slice(0, 40).forEach((k, j, all) => { const row = Math.floor(j / 13), size = Math.min(13, all.length - row * 13), a = ((j % 13 + 0.5) / size) * Math.PI * 1.5 - Math.PI * 0.5, d = (first.length ? 2.3 : 1.5) + row * 0.95 + (j % 2) * 0.35, [px, py] = fromView(vx + Math.cos(a) * d, vy + Math.sin(a) * d); people.push({ i: k, x: px, y: py, stride: 0, pose: 'idle', fan: j, lefty: Math.cos(a) - Math.sin(a) > 0 }); });
    play = { fete: { coat: coat && people[0], gala, fair, title, text, people: seats(people), at: [x, y], t: 0, then }, holes: [], scores: [] }; [want.x, want.y] = iso(x, y); want.z = 3; want.y -= 10; cam.x = want.x; cam.y = want.y; beep('holed'); refresh(); hud();
  }
  /** With a grandstand, whoever would be standing where it is takes a seat, and more people come to fill the rows. */
  function seats(people) {
    if (!G.done(s, 'stand')) return people; let n = 0; const sit = (p) => { if (n < 18) Object.assign(p, G.seat((n++ * 7 + 3) % 18), { row: true }); return p; }, here = new Set(people.map((p) => p.i)), out = people.filter((p) => p.fan === undefined || p.step || p.y > -5 || p.x < 19.5 || n < 18 && sit(p));
    s.guests.forEach((g, i) => { if (g.known && !g.out && !here.has(i) && n < 15) out.push(sit({ i, stride: 0, pose: 'idle', fan: n })); }); return out;
  }
  const folk = (n) => s.guests.map((g, i) => i).filter((i) => s.guests[i].known && !s.guests[i].out).sort((a, b) => (GUESTS[b].group === n) - (GUESTS[a].group === n));
  function fairOpen(n) { const f = G.FAIRS[n]; gather(`The first ${f.name} is open!`, `${f.text}. It lasts to the end of the month, and ends with a winner.`, { fans: folk(n).slice(0, 26), fair: n, gala: n === 3 }); }
  /** The last day of a festival: a prize-giving, then the board. */
  function fairEnd() {
    const q = s.fairLog[s.fairEnd - 1]; if (!q) { delete s.fairEnd; return save(); } const n = G.FAIRS.findIndex((f) => f.id === q.id), f = G.FAIRS[n], name = GUESTS[q.win].name;
    if (q.duel && G.duelHole(s) && s.duel.m === q.m && s.duel.id === q.id) return ask('Level after the last hole!', `<div class="crowd">${q.duel[0].map(([i]) => face(i)).join('')}</div><p>${list(q.duel[0].map(([i]) => `<b>${GUESTS[i].name}</b>`))} all took ${q.low} at the ${f.name}. They go back to ${q.holes.at(-1)} and play it until one of them is left.</p>`.replace(' all took', q.duel[0].length > 2 ? ' all took' : ' both took'), [['Just the result', () => prizes(q, n, f, name)], ['Watch the playoff', () => replay(() => prizes(q, n, f, name)), 'go']]);
    prizes(q, n, f, name);
  }
  function prizes(q, n, f, name) {
    delete s.fairEnd; gather(`${name} wins the ${f.name}!`, q.say, { first: q.table.slice(0, 3).map(([i]) => i), cup: 1, fans: folk(n).slice(0, 26), fair: n, gala: n === 3, then: () => {
      ask(f.name, `<table><tr><th></th>${q.holes.map((h) => `<th>${h}</th>`).join('')}<th>Total</th></tr><tr><td>Par</td>${q.pars.map((v) => `<td>${v}</td>`).join('')}<td>${sum(q.pars)}</td></tr>${q.table.map(([i, v], k) => `<tr class="${k ? '' : 'ours'}"><td>${k && sum(v) === sum(q.table[0][1]) ? 2 : 1 + q.table.filter(([, z]) => sum(z) < sum(v)).length}. ${GUESTS[i].name}</td>${v.map((z) => `<td>${z}</td>`).join('')}<td><b>${sum(v)}</b></td></tr>`).join('')}</table>${q.duel ? `<p><b>Playoff at ${q.holes.at(-1)}.</b> ${q.duel.map((z) => z.map(([i, v]) => `${GUESTS[i].name} ${v}`).join(', ')).join('. Again: ')}.</p>` : ''}<p>${q.say}</p><p>+6 hearts, and everyone is a little happier.${q.first ? ` <b>${f.gift}</b> from now on: ${f.does}.` : ''} There is a keepsake in the museum.</p>`, [['See the museum', () => { open({ type: 'museum' }); }], ['Back to the club', null, 'go']]);
    } });
  }
  /** A chapter of the long career has ended. */
  function feast() { const n = s.feast, c = G.CHAPTERS[n - 1]; delete s.feast; save(); if (!c) return; const top = s.guests.map((g, i) => i).filter((i) => s.guests[i].known).sort((a, b) => (s.guests[b].cups || 0) - (s.guests[a].cups || 0)).slice(0, 3); gather(`Chapter ${n} complete: ${c.name}`, `${c.end}.${G.CHAPTERS[n] ? ` Next: ${G.CHAPTERS[n].name.toLowerCase()}.` : ' That was the last of them.'}`, { first: top, cup: 2, fans: folk(-1), gala: true, then: () => { tab = 'goals'; pick = null; refresh(); } }); }
  /** A star has been won. The fifth gets the whole town out. */
  function party() {
    const n = s.party, r = G.RANKS[n - 1], cup = G.CONTESTS.find((c) => c.stars === n); delete s.party; save(); beep('holed'); if (n > 4) return gala(n);
    ask(`${'★'.repeat(n)} ${G.TITLES[n]}`, `<p>Bellwick has earned ${n === 1 ? 'its first star' : `${n} stars`}.</p><ul class="new"><li>${gold(r.money)} G and 10 hearts</li><li>Room for ${G.CROWD[n]} customers, up from ${G.CROWD[n - 1]}</li>${cup ? `<li>The ${cup.name} opens</li>` : ''}${r.unlock.map((k) => `<li>${KINDS[k].name} unlocked</li>`).join('')}<li>Higher fees, higher wages, and golfers who expect more</li></ul>`, [['Throw a party', () => gala(n), 'go'], ['Carry on', null]]);
  }
  function gala(n) {
    const [x, y] = stage(), [vx, vy] = toView(x, y), side = (o) => fromView(vx + o, vy - o), champ = s.guests.reduce((b, g, i) => ((g.cups || 0) > (s.guests[b].cups || 0) ? i : b), 0), people = [{ i: champ, x, y, step: 1, cup: Math.min(2, Math.floor(n / 2)), stride: 0, pose: 'cheer1' }];
    [...s.crew].sort((a, b) => a.since - b.since).slice(0, 2).forEach((c, k) => { const [a, b] = side(k ? 1.05 : -1.05); people.push({ i: G.person(c).art, x: a, y: b, step: k + 2, stride: 0, pose: 'idle', fan: k, lefty: !!k }); });
    const fans = s.guests.map((g, k) => k).filter((k) => s.guests[k].known && !s.guests[k].out && k !== champ).slice(0, n > 4 ? 44 : 24); fans.forEach((k, j) => { const row = Math.floor(j / 13), size = Math.min(13, fans.length - row * 13), a = ((j % 13 + 0.5) / size) * Math.PI * 1.5 - Math.PI * 0.5, d = 2.3 + row * 0.95 + (j % 2) * 0.35, [px, py] = fromView(vx + Math.cos(a) * d, vy + Math.sin(a) * d); people.push({ i: k, x: px, y: py, stride: 0, pose: 'idle', fan: j, lefty: Math.cos(a) - Math.sin(a) > 0 }); });
    play = { fete: { gala: true, title: n > 4 ? 'Five stars for Bellwick!' : `${'★'.repeat(n)} ${G.TITLES[n]}`, text: n > 4 ? 'One plain hole and four golfers. Look at it now.' : 'The whole club turned out, and the lights stayed on late.', people: seats(people), at: [x, y], t: 0, then: n > 4 ? tale : null }, holes: [], scores: [] };
    [want.x, want.y] = iso(x, y); want.z = n > 4 ? 2 : 3; want.y -= n > 4 ? 30 : 12; cam.x = want.x; cam.y = want.y; beep('holed'); refresh(); hud();
  }
  /** Plays back a festival playoff just as it happened: each golfer in turn, again and again until one is left. */
  function replay(then = null) {
    const d = s.duel, h = G.duelHole(s); if (!h || play || sketch) return then?.(); const i = d.rounds[0][0].i;
    play = { holes: [h], h, n: 0, scores: [], entry: null, bot: { i, mode: 'watch', who: G.player(s, i), plan: 'even' }, duel: { name: G.FAIRS.find((f) => f.id === d.id)?.name || 'Festival', rounds: d.rounds, r: 0, k: 0, skip: d.skip, done: [], then }, pace: 1, news: '', crowd: {} }; play.news = `Lowest score goes through.${recall(h)}`; tee = null; moving = null; stepUp(); refresh(); hud();
  }
  function stepUp() {
    const d = play.duel, q = d.rounds[d.r][d.k]; play.call = ''; play.mood = null; play.bot.i = q.i; play.bot.who = G.player(s, q.i); Object.assign(play, { from: mid(play.h.tee), strokes: 0, wet: 0, hold: 1.3, wind: [0, 0], phase: 'aim', say: null, shot: null, script: q.shots.map(G.unpack) }); address();
  }
  /** One golfer has finished: the next steps up, or they all go back to the tee, or it is over. */
  function nextUp() {
    const d = play.duel, round = d.rounds[d.r]; d.done.push(round[d.k].n); if (++d.k < round.length) { const low = Math.min(...d.done); play.news = `${GUESTS[round[d.k].i].name} needs ${low > 1 ? `${low - 1} to go ahead, ` : ""}${low} to stay in.`; return stepUp(); }
    const next = d.rounds[d.r + 1]; if (!next) { const low = Math.min(...d.done), best = round.filter((q) => q.n === low)[0], rest = round.filter((q) => q !== best); return crown(best.i, rest.map((q) => q.i), `${GUESTS[best.i].name} wins it with ${low === 1 ? 'an ace' : low}. ${list(rest.map((q) => `${GUESTS[q.i].name} took ${q.n}`))}.`, leave); } const out = round.filter((q) => !next.some((z) => z.i === q.i)); play.news = `${out.length ? `${list(out.map((q) => GUESTS[q.i].name))} ${out.length > 1 ? 'are' : 'is'} out. ` : ''}Still level on ${Math.min(...d.done)}. Back to the tee!`; d.r++; play.crowd = {}; d.k = 0; d.done = []; beep('news'); stepUp();
  }
  /** How the club got here, told once the fireworks are over. */
  function tale() {
    const q = chronicle(); ask('The story of Bellwick', `${q.html}${timeline(q.marks)}<p>It is all kept in <b>Story</b>, under Club. Five stars is where the long career begins: five chapters, starting with a Masters of our own. See <b>Goals</b>, under Home.</p>`, [['Keep playing', () => { tab = 'goals'; refresh(); }, 'go']]); box.querySelector('.story').classList.add('long'); box.scrollTop = 0;
  }
  function teeOff() {
    play.mood = null; if (!play.extra) play.call = '';
    if (play.bot?.mode === 'best' && !play.extra) return reel();
    const h = play.holes[play.n];
    Object.assign(play, { h, from: mid(h.tee), strokes: 0, wet: 0, hold: 1.3, wind: blow(), phase: 'aim', say: null, shot: null, script: null }); address();
  }
  const blow = () => play.entry?.winds[play.n] || G.gust(s, Math.random);
  /** Highlights: plays each hole in secret, and only shows the end of the ones worth seeing. The last hole always is. */
  function reel() {
    const b = play.bot; for (;; play.n++) {
      const h = play.holes[play.n], sim = G.simHole(s, h, b.who, blow(), b.plan), par = G.rate(s, h).par, end = play.n === play.holes.length - 1;
      if (!end && sim.score >= par && sim.score < par + 3) { play.scores.push(sim.score); murmur(); continue; }
      const k = Math.max(0, sim.shots.length - (end ? 3 : 2)), lost = (q) => q.end !== 'rest' && q.end !== 'holed'; let wet = 0; for (let i = k - 1; i >= 0 && lost(sim.shots[i]); i--) wet++;
      Object.assign(play, { h, from: sim.shots[k].path[0].slice(0, 2), strokes: sim.shots.slice(0, k).reduce((n, q) => n + (lost(q) ? 2 : 1), 0), wet, hold: 1.5, wind: blow(), phase: 'aim', say: null, shot: null, script: sim.shots.slice(k) });
      play.news = end ? 'The last hole.' : sim.score < par ? `Something special at ${G.called(s, h)}.` : `Trouble at ${G.called(s, h)}.`; return address();
    }
  }
  /** What the next putt on the last hole would mean. */
  function stake() {
    if (!play.bot || !play.entry || play.extra || play.n < play.holes.length - 1 || lieOf() !== 'green' || (play.entry.away && play.entry.day < 3)) return; const us = sum(play.scores) + play.strokes + 1 + (play.entry.before || 0), low = Math.min(...play.entry.field.map((q) => sum(q.scores) + (q.before || 0)));
    if (us <= low) { play.news = us < low ? 'This putt wins it!' : 'This putt forces a playoff!'; play.pace = 1; play.hold = 1.6; }
  }
  const lieOf = () => G.lieAt(s, ...play.from);
  /** Points at the flag with the club the distance calls for. */
  function address() {
    G.gauge(play.h); const cup = mid(play.h.cup), lie = lieOf(); to = lie === 'green' ? cup : G.aimAt(play.h, play.from, G.reach(G.CLUBS[lie === 'tee' || lie === 'fairway' ? 0 : 1], 1, lie, 'fairway', G.sky(s).soil)); play.angle = Math.atan2(to[1] - play.from[1], to[0] - play.from[0]); play.far = Math.max(0.2, span(play.from, to) + (lie === 'green' ? 0.15 : 0));
    if (play.h.swirl && !play.bot) { play.base = play.strokes ? play.base || play.wind : play.wind; play.wind = G.swirl(play.base, Math.random(), Math.random()); }
    play.shape = 0; play.curl = 0; play.own = false; play.phase = 'aim'; gaze(null); play.hold = Math.max(play.hold || 0, lie === 'green' ? 0.5 : 0.9); play.tip = play.bot?.mode === 'coach' && lie !== 'green' ? G.advise(s, play.h, play.from, play.bot.who, play.wet || 0, play.wind, play.strokes) : null; stake(); choose(); frame();
  }
  function choose() {
    G.gauge(play.h);
    const lie = lieOf(), t = targetPoint(), under = (d) => { const k = G.lieAt(s, ...targetPoint(d)); return ['pond', 'tee'].includes(k) || KINDS[k].tall ? 'fairway' : k; }; play.land = 'fairway'; play.climb = lie === 'green' ? 0 : G.uphill(s, play.from, t);
    const soil = G.sky(s).soil; if (!play.own) play.club = G.pickClub(play.far + play.climb, lie, play.land, soil, play.shape);
    const c = G.CLUBS[play.club]; if (!c.putt) play.land = under(G.flight(c, G.powerFor(c, Math.max(0.1, play.far + play.climb), lie, 'fairway', soil, bent()), lie, bent()) + 0.1); // the ground it comes down on decides how far it runs
    play.max = G.reach(c, 1, lie, play.land, soil, bent()); if (play.own && !play.bot) play.far = Math.max(leastOf(c, play.max), Math.min(play.far, play.max - play.climb)); // a club you chose yourself is aimed within its own distances
    play.need = G.powerFor(c, Math.max(0.1, Math.min(play.far + play.climb, play.max)), lie, play.land, soil, bent()); play.marks = [0.25, 0.5, 0.75, 1].map((p) => G.reach(c, p, lie, play.land, soil, bent()));
    play.stop = play.bot || lie === 'green' ? null : G.blocked(s, play.from, play.angle, c, play.need, 0, soil); hud();
  }
  /** The shortest shot a club is meant for, in tiles here. From a bad lie everything is shorter. */
  const leastOf = (c, max) => (c.putt ? 0.1 : Math.min(G.flight(c, c.least / c.carry, 'fairway'), max * 0.7));
  /** Guests and rivals choose a shape before they swing. You bend the ball with the flick itself. */
  const bent = () => (play.bot && G.bends(G.CLUBS[play.club]) ? play.shape || 0 : 0);
  const targetPoint = (far = play.far) => [play.from[0] + Math.cos(play.angle) * far, play.from[1] + Math.sin(play.angle) * far];
  let closer = 0; // how much nearer or further than usual you like to watch
  function zoom(by) { if (!play || play.fete || play.after) return; if (eyes) { eyes.far = Math.max(0.35, Math.min(1.8, eyes.far * 0.85 ** by)); return; } if (solid()) { closer = Math.max(-3, Math.min(4, closer + by)); return; } const was = want.z; closer += by; frame(); if (want.z === was) closer -= by; }
  // ---- Playing in 3D. The stage only draws: every shot still comes from the same rules as on the map
  const glass = $('#stage'); let deck = null, deep = read(`${SAVE}-flat`) !== 'on', how = read(`${SAVE}-swing`) === 'tap' ? 'tap' : 'flick', pull = null, turnBy = null, overAt = null, floor = 0, newsTop = 0, measured = -1;
  // A phone may take the graphics away while the game is in the background. Play goes on on the map until they are back.
  let lost = false; const regain = (gone) => { lost = gone; if (!gone) deck = null; if (play?.phase === 'pull') { pull = null; play.phase = 'aim'; play.needle = 0; } if (play) hud(); };
  glass.addEventListener('webglcontextlost', (e) => { e.preventDefault(); regain(true); }); glass.addEventListener('webglcontextrestored', () => regain(false));
  const solid = () => { if (lost || !play || !deep || play.fete || play.after || !play.h) return false; if (deck === null) { try { deck = G.stage(glass) || false; } catch (e) { console.warn(e); deck = false; } } return !!deck; };
  const figureOf = (i) => (typeof i === 'string' ? i : GUESTS[i].art);
  // Only stretch the roll. The strike, cup drop and pause after the shot run at their usual pace.
  function advanceShot(shot, dt) {
    const frames = dt * 30, at = play.at;
    if (at < 0 && at + frames >= 0) beep(G.CLUBS[shot.club].putt ? 'putt' : 'hit');
    play.strokeAt += frames;
    const end = shot.path.length - (shot.end === 'holed' ? 2 : 1);
    if (shot.club !== G.PUTTER || at >= end || play.strokeAt <= 0) { play.at += frames; return; }
    const stretch = 2.1 + Math.min(1.5, 10 / Math.max(1, end));
    play.at = play.strokeAt < end * stretch ? play.strokeAt / stretch : end + (play.strokeAt - end * stretch);
  }
  function puttSwing() {
    if (play.phase === 'power' || play.phase === 'pull') return 0.65 * Math.sqrt(Math.max(0, play.needle));
    const arc = 0.65 * Math.sqrt(play.bot ? 0.3 : play.power || 0);
    if (play.phase === 'strike') return arc;
    if (play.phase === 'wind') return arc * Math.sin(Math.PI * play.hold / 0.45);
    if (play.phase !== 'fly') return 0;
    // A pendulum through contact, a brief finish, then relax the arms.
    const at = play.strokeAt, finish = Math.max(0, Math.min(1, (at - 12) / 16));
    return -arc * Math.sin(Math.min(6, at) * Math.PI / 12) * (1 - finish * finish * (3 - 2 * finish));
  }
  function solidScene(e) {
    const shot = play.shot || (play.phase === 'done' ? play.ended : null), putt = shot ? !!G.CLUBS[shot.club].putt : lieOf() === 'green', cup = mid(play.h.cup), tee2 = mid(play.h.tee), a = Math.atan2(cup[1] - tee2[1], cup[0] - tee2[0]), q = { time: e.time, labels: e.labels, h: play.h, hole: play.h.id, from: play.from, angle: play.angle, cup, tee: tee2, putt, scale: putt ? G.PUTT_SCALE : 0.16, far: play.far, wind: play.wind, closer, shot, at: play.shot ? play.at : 9999, mow: [Math.cos(a), Math.sin(a)], slope: e.slope?.at, floor };
    q.cover = { cloud: 0.55, rain: 0.85, storm: 1, wind: 0.3, frost: 0.3 }[G.skyId(s)] || 0.1; q.player = figureOf(play.bot ? play.bot.i : s.you); q.club = shot ? shot.club : play.club; q.eyes = eyes; q.heat = heat && (putt || eyes?.at === 'green'); q.elev = (x, y) => G.elev(s, play.h, x, y); q.people = e.people.slice(0, -1).filter((p) => span([p.x, p.y], play.from) > 0.6).map((p) => ({ x: p.x, y: p.y, art: figureOf(p.i), mood: p.pose.startsWith('cheer') ? 'cheer' : ['gasp', 'sad'].includes(p.pose) ? 'sad' : '' }));
    if (q.club === G.PUTTER && !eyes && (!shot || q.at < 0)) q.puttAim = Math.min(play.far, play.max);
    if (shot) {
      const lip = shot.path.length - 2;
      q.strokeAt = play.strokeAt;
      q.fixedPutt = putt && span(shot.path[0], cup) * FEET_PER_TILE <= 10;
      q.sunk = shot.end === 'holed' && q.at > lip;
      const path = q.sunk ? G.sink(shot, cup, q.scale) : shot.path, k = Math.max(0, Math.min(path.length - 1, q.sunk ? q.at - lip : q.at)), i = Math.floor(k);
      const a = path[i], b = path[i + 1] || a;
      q.ball = a.map((v, m) => v + (b[m] - v) * (k - i)); q.noFlag = putt;
      if (play.shot && !putt && !q.sunk && k > 0) {
        q.trail = []; q.over = play.power > 1;
        for (let j = Math.max(0, i - 69); j < k; j += 2) q.trail.push(path[j]);
        q.trail.push(q.ball);
      }
    }
    const wind = play.at < 0 ? 1 - (1 + play.at / 6) ** 2 : 0;
    q.swing = putt ? puttSwing() : ['power', 'pull', 'strike'].includes(play.phase) ? Math.max(0, play.needle) * 2.2 : play.phase === 'wind' ? 1.76 * (1 - Math.max(0, play.hold) / 0.45) : play.phase === 'fly' ? (play.at < 0 ? (play.power || 0.8) * 2.2 * wind : -Math.min(2.2, play.at * 0.3)) : 0;
    // The same swing in more detail: how far up, how far down again, and how long since the strike
    { const h = Math.max(0, play.hold || 0), t = play.phase, power = play.power || 0.8; q.full = ['power', 'pull', 'strike'].includes(t) ? { back: Math.max(0, play.needle) } : t === 'wind' ? { back: 0.95 * Math.min(1, (0.45 - h) / 0.28), down: Math.max(0, 1 - h / 0.15) } : t === 'fly' ? (play.at < 0 ? { back: power, down: Math.min(1, 1 + play.at / 6) } : { after: play.at / 30, power: play.bot ? 1 : power }) : {}; }
    q.cuts = cutting(); q.rich = rich; q.hour = G.hourOf(light, play.holes.length, play.n, play.duel || play.extra);
    q.mood = play.phase === 'done' ? (play.feat <= G.rate(s, play.h).par ? 'cheer' : 'sad') : ''; return q;
  }
  const call = G.calls(); let swung3 = read(`${SAVE}-swung`) === 'yes';
  /** The player's face for the name badge and the map: a picture of the golfer in 3D, taken once behind the scenes. Until there's a clear view of them it's the pixel one. */
  const portraits = new Map();
  function portrait(q) {
    const c = $('#who canvas'), kept = portraits.get(q.player); if (c.dataset.of === q.player && (kept || time - portrait.tried < 4)) return; const g = c.getContext('2d');
    if (!kept) {
      portrait.tried = time; deck.draw(s, { ...q, scale: 0.16, putt: false, fixedPutt: false, heat: false, slope: null, puttAim: 0, shot: null, ball: null, trail: null, at: 9999, club: 2, people: [], eyes: null, cuts: true, mood: 'cheer', swing: 0, full: {} }, 0.001);
      const cut = deck.view.cut, [x, y] = cut?.about || [], tall = (G.figure.size(q.player) / G.figure.SIZE) * 0.18, land = cut && deck.ground(x, y), top = cut?.id === 'face' && deck.spot(x, land + tall * 1.02, y), chin = top && deck.spot(x, land + tall * 0.56, y); deck.cut();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      if (chin) { const k = glass.width / innerWidth, r = (chin[1] - top[1]) * 0.56, my = (top[1] + chin[1]) / 2; g.drawImage(glass, (top[0] - r) * k, (my - r) * k, r * 2 * k, r * 2 * k, 0, 0, c.width, c.height); const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height; copy.getContext('2d').drawImage(c, 0, 0); portraits.set(q.player, copy); }
      else { const pixel = document.createElement('canvas'); pixel.dataset.face = play.bot ? play.bot.i : s.you; const hold = document.createElement('div'); hold.append(pixel); faces(hold); g.imageSmoothingEnabled = false; g.drawImage(pixel, 0, 0, c.width, c.height); }
    } else g.drawImage(kept, 0, 0);
    c.dataset.of = q.player;
  }
  /** Everything that lies over the 3D picture: the calls, the wind, the power bar and the map from above. play.css says where it all goes. */
  function overlay(q, map) {
    const body = document.body, phase = play.phase, still = phase === 'aim' || (!!play.bot && phase !== 'fly' && phase !== 'done'), over = $('#over');
    if (!still && body.classList.contains('bigmap')) enlarge(false);
    body.classList.toggle('busy', !still);
    if (time - measured > 0.2 || measured > time || overlay.phase !== phase || overlay.width !== innerWidth || overlay.height !== innerHeight) {
      measured = time;
      overlay.width = innerWidth; overlay.height = innerHeight; overlay.phase = phase;
      overlay.inset = phone.matches ? $('#hud').getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      floor = play.bot ? 0 : overlay.inset.bottom - 80;
      newsTop = Math.max(...['#head', '#rank', '#talk'].map((id) => $(id).getBoundingClientRect().bottom));
      overlay.u = parseFloat(getComputedStyle(body).getPropertyValue('--u')) || 1; overlay.long = $('#gauge').clientHeight; { const r = $('#pad').getBoundingClientRect(); overlay.reach = reachOf(r.top + r.height / 2); }
      overlay.controls = [];
      for (const el of document.querySelectorAll(still ? '#head, #rank, #talk, #range, #spread, #show, #wind, #over, #look, #heat, #grow, #more, #details, #bag, #clubs, #ask, #pad, #gauge, #hint' : '#gauge, #count, #show')) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && getComputedStyle(el).visibility !== 'hidden') overlay.controls.push(r);
      }
      const big = body.classList.contains('bigmap'), w = over.clientWidth * 2, h = over.clientHeight * 2; if (w && (over.width !== w || over.height !== h)) { over.width = w; over.height = h; } overlay.k = overlay.u * (big ? 1.4 : 1.1);
      overlay.place = true;
    }
    const tags = []; for (const l of q.labels || []) { const [x, y] = l.at, p = !l.big && deck.spot(x, deck.ground(x, y) + 0.1, y); if (p && p[0] > -40 && p[0] < innerWidth + 40 && p[1] > 0) tags.push(`<b style="left:${Math.round(p[0])}px;top:${Math.max(30, Math.round(p[1]))}px">${l.text}</b>`); }
    const html = tags.join(''); if (html !== overlay.was) $('#tags').innerHTML = overlay.was = html;
    $('#blow').style.transform = `rotate(${Math.atan2(play.wind[1], play.wind[0]) - play.angle}rad)`; // from where you stand: up is away from you
    const pull3 = phase === 'pull', fly = phase === 'fly' && !!play.shot, tapping = phase === 'power' || phase === 'strike', gap = span(play.from, q.cup);
    const now = call({ hole: `${play.h.id}|${play.n}|${play.duel ? play.duel.r * 10 + play.duel.k : ''}`, stroke: play.strokes + (fly ? 0 : 1), intro: play.strokes || play.range || fly ? null : [G.called(s, play.h), `Par ${G.rate(s, play.h).par} · ${Math.round(play.h.yards || span(q.tee, q.cup) * G.per(play.h))} yd`], say: play.say, moving: pull3 || fly || tapping, done: phase === 'done', quiet: !!play.range || !!play.bot, togo: play.range ? '' : `${q.putt ? feet(gap) : yards(gap)} to go` }, time), cheer = $('#cheer');
    if (now !== overlay.call) { overlay.call = now; overlay.place = true; cheer.className = ''; cheer.replaceChildren(); if (now) { const b = document.createElement('b'), more = document.createElement('span'); b.textContent = short(now.text); more.textContent = short(now.more); more.className = 'pill'; cheer.append(b); if (now.more) cheer.append(more); cheer.className = `on fresh ${now.kind}${now.text.length > 17 ? ' long' : ''}`; } }
    const text = play.bot || now ? '' : tapping ? $('#ask').textContent : phase === 'aim' ? hint() : ''; $('#hint').hidden = !text; if (text && $('#hint p').textContent !== text) { $('#hint p').textContent = text; $('#hint').classList.toggle('plain', text !== PULL); }
    if (fly && !swung3) { swung3 = true; write(`${SAVE}-swung`, 'yes'); }
    if (overlay.place) makeRoom();
    const far = fly && play.at > 2 && !play.bot; $('#count').hidden = !far; if (far) { const d = span(q.ball, play.shot.path[0]), went = short(q.putt ? feet(d) : yards(d)); if ($('#count').textContent !== went) $('#count').textContent = went; }
    const value = pull3 || phase === 'power' ? Math.max(0, play.needle) : phase === 'strike' || fly ? play.power || 0 : 0, m = G.meter({ long: overlay.long, reach: pull ? pull.reach : overlay.reach, u: overlay.u, value, want: fly ? null : Math.min(1, play.need || 0), curl: pull3 ? play.curl : fly ? play.shot.curl || 0 : 0, tap: how === 'tap', needle: phase === 'strike' ? play.needle : null });
    $('#gauge').classList.toggle('over', value > 1.005); $('#pad').classList.toggle('over', value > 1.005); if (m.gauge !== overlay.gauge) $('#gauge svg').innerHTML = overlay.gauge = m.gauge; if (m.track !== overlay.track) $('#track').innerHTML = overlay.track = m.track;
    $('#orb').style.transform = pull3 ? `translate(${m.ball[0]}px, ${m.ball[1]}px)` : '';
    const map2 = { k: overlay.k, face: $('#who canvas'), near: q.putt || eyes?.at === 'green', heat: q.heat, dots: q.shot || play.bot ? [] : (play.marks || []).map((d) => targetPoint(d)), tee: q.tee, cup: q.cup, from: play.from, ball: q.ball, lines: map.lines, rings: map.rings, wide: play.h.bend ? Math.max(0.8, ...G.line(play.h).pts.map((p) => G.offLine(p[0], p[1], q.tee, q.cup).off)) : 0 };
    // The map from above is only drawn again when something on it has changed
    const shows = JSON.stringify([over.width, over.height, s.rev, s.month, play.h.id, map2.face.dataset.of, portraits.size, { ...map2, face: 0 }]); if (shows !== overlay.shows || overlay.of !== s) { overlay.shows = shows; overlay.of = s; overAt = deck.plan(over, s, map2); }
  }
  const short = (text) => text.replace(/ yards?\b/g, ' yd');
  /** One thing to read before you swing: today's lesson on the range, or how to swing at all. */
  const hint = () => (play.range?.drill && !play.range.shots.length ? play.range.drill.text : how === 'flick' && !swung3 ? PULL : ''), PULL = 'Pull the ball down, then flick up';
  function enlarge(on) { document.body.classList.toggle('bigmap', on); $('#grow span').textContent = on ? 'Close' : 'Zoom'; measured = -1; }
  const ICONS = { map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', save: 'M12 3v11M7 10l5 5 5-5M4 20h16', leave: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4' };
  /** What you seldom need in the middle of a hole: the scores, the pixel map, saving and leaving. */
  function playMenu() {
    if (!play || !solid() || box.open) return; const scores = $('#board').hidden ? '' : board.was, r = G.rate(s, play.h), total = sum(play.scores), told = play.range ? '' : [away && !play.range ? away.event.HOLES[play.h.id - 1]?.about : '', ((q) => (q ? `${q[1]}, ${monthOf(q[0])}.` : ''))((play.duel ? G.told(s, play.h) : play.h.tales || []).at(-1))].filter(Boolean).map((text) => `<p>${text}</p>`).join('');
    const title = scores ? $('#board > b').textContent : play.range ? 'Practice range' : G.called(s, play.h);
    const info = `<p>${play.range ? G.sky(s).name : `${scores ? `${G.called(s, play.h)}, par ${r.par}` : `Par ${r.par}`} · ${KINDS[lieOf()].name} · ${G.sky(s).name.toLowerCase()}${play.scores.length && !scores ? ` · total ${total}` : ''}`}</p>${told}`;
    ask(title, scores ? `<div class="standings">${info}<div class="table">${scores}</div></div>` : info,
      [['Pixel map', flip, 'map'], ['Save', saveNow, 'save'], [$('#quit').textContent, quit, 'leave'], ['Back to the shot', null, 'go']]);
    const scoreboard = box.querySelector('[data-big]'); if (scoreboard) box.querySelector('.acts').prepend(scoreboard);
    box.className = 'menu'; box.scrollTop = 0; for (const [k, d] of Object.entries(ICONS)) box.querySelector(`.acts .${k}`).insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`);
  }
  /** Changes between the 3D view and the pixel map. */
  function flip() { gaze(null); enlarge(false); deep = !deep; write(`${SAVE}-flat`, deep ? 'off' : 'on'); if (deck) deck.cut(); frame(); cam.x = want.x; cam.y = want.y; hud(); }
  addEventListener('pointerdown', (e) => { if (document.body.classList.contains('bigmap') && !e.target.closest?.('#over, #grow')) enlarge(false); }, true);
  /** Finds room for the news and the big calls, clear of every control. */
  function makeRoom() {
    overlay.place = false;
    const inset = overlay.inset, blocked = overlay.controls.slice();
    // The nearest free rectangle touches either the preferred position or an obstacle's edge.
    function space(w, h, x, y) {
      const clamp = (v, lo, hi) => Math.max(lo + 6, Math.min(hi - 6, v));
      let best, distance = Infinity;
      for (const top of [clamp(y, inset.top, inset.bottom - h), ...blocked.flatMap((r) => [r.bottom + 8, r.top - h - 8])]) {
        if (top < inset.top || top + h > inset.bottom || Math.abs(top - y) >= distance) continue;
        const row = blocked.filter((r) => r.bottom + 6 > top && r.top - 6 < top + h);
        for (const left of [clamp(x, inset.left, inset.right - w), ...row.flatMap((r) => [r.right + 8, r.left - w - 8])]) {
          if (left < inset.left || left + w > inset.right || row.some((r) => r.right + 6 > left && r.left - 6 < left + w)) continue;
          const d = Math.hypot(left - x, top - y);
          if (d < distance) { best = { left, top, right: left + w, bottom: top + h }; distance = d; }
          if (!d) return best;
        }
      }
      return best;
    }
    const news = $('#news'), cheer = $('#cheer');
    if (news.childElementCount) {
            const r = space(news.offsetWidth, news.offsetHeight, inset.left + 10, newsTop + 10);
      if (r) {
        news.style.setProperty('--news-left', `${r.left - inset.left}px`);
        news.style.setProperty('--under', `${r.top - inset.top}px`);
        blocked.push(r);
      }
    }
    if (!cheer.className || cheer.classList.contains('big')) return;
    const upright = innerHeight > innerWidth, from = inset.top + (inset.bottom - inset.top) * (upright ? 0.37 : 0.22);
    let spot;
    for (const width of [Math.min(560, inset.right - inset.left - 16), 230, 160]) {
      cheer.style.maxWidth = `${width}px`;
      const w = cheer.offsetWidth, r = space(w, cheer.offsetHeight, (innerWidth - w) / 2, from);
      const off = r ? Math.hypot(r.left - (innerWidth - w) / 2, r.top - from) : Infinity;
      if (r && (!spot || off < spot.off)) spot = { ...r, width, off };
      if (spot && spot.off < innerHeight * 0.2) break;
    }
    if (spot) {
      cheer.style.maxWidth = `${spot.width}px`;
      cheer.style.left = `${spot.left - inset.left}px`;
      cheer.style.top = `${spot.top - inset.top}px`;
    }
  }
  /** One finished swing, however it was made: on the meter, with a flick, or one day from a watch. power: 1 is a full swing. curl: -1 bends left, 1 bends right. spin: -1 a slow swing, 1 a very quick one. */
  function hit(power, curl, spin = 0) { if (!play || play.bot || box.open || !['aim', 'pull', 'strike'].includes(play.phase)) return false; play.power = Math.max(0.02, Math.min(1.12, power)); if (play.power > 1) curl += (Math.random() - 0.5) * (play.power - 1) * 9; swing(Math.max(-1, Math.min(1, curl)), Math.max(-1, Math.min(1, spin))); return true; }
  /** How far a slanted stroke bends the ball. side and rise: how far it went across and up. Nobody flicks dead straight, so a little slant doesn't count. */
  const curlOf = (side, rise) => { const q = side / Math.max(1, rise), m = Math.abs(q); return m < 0.12 ? 0 : Math.sign(q) * Math.min(1, (m - 0.12) / 0.5); };
  /** How quick a flick was, from -1 to 1, judged by its fastest moment. It's measured against the length of a full pull, so that a small screen asks for the same swing. */
  function tempo(trail, low, reach) {
    const from = trail.indexOf(low), on = trail.slice(from).map((q) => [q[0], q[2]]); if (on.length > 1) on[0][0] = Math.max(on[0][0], on[1][0] - 20); // the finger may have waited at the bottom: that's not part of the flick
    let best = 0; for (let i = 1, j = 0; i < on.length; i++) { while (j < i - 1 && on[i][0] - on[j + 1][0] >= 24) j++; best = Math.max(best, (on[j][1] - on[i][1]) / Math.max(20, on[i][0] - on[j][0])); }
    const q = Math.log2(Math.max(0.05, (best * 170) / reach) / 1.7) / 1.2; return Math.abs(q) < 0.15 ? 0 : Math.max(-1, Math.min(1, q));
  }
  /** How far down a full swing is, in pixels. There must be room for it, and a little over, between the finger and the bottom of the screen, or the home indicator on a phone. */
  const reachOf = (y) => { const r = $('#pad').getBoundingClientRect(), end = phone.matches ? $('#hud').getBoundingClientRect().bottom - 4 : innerHeight - 16, room = (from) => (end - from) / 1.1; return Math.max(50, Math.min(230, room(r.top + r.height / 2), room(y))); };
  /** A gap in the trail is a finger at rest, unless it was already on its way up: then the picture only stuttered. */
  const rested = (trail, i, still) => { const gap = trail[i + 1][0] - trail[i][0]; if (gap <= 70) return false; if (gap > 200) return true; let k = i; while (k > 0 && trail[i][0] - trail[k][0] < 40) k--; return (trail[k][2] - trail[i][2]) / Math.max(8, trail[i][0] - trail[k][0]) < still * 4; };
  /** The flick is the last stroke up without a stop. Walk back to where it began: that lowest point is the backswing, however fast it was made. */
  function stroke(trail, still) {
    const end = trail.at(-1); let low = end, j = trail.length - 1;
    for (let i = j; i >= 0; i--) { if (trail[i][2] > low[2]) low = trail[i]; if (i < trail.length - 1 && rested(trail, i, still)) break; while (j > i && trail[j - 1][0] - trail[i][0] >= 50) j--; const q = trail[j], t = q[0] - trail[i][0]; if (t >= 50 && (trail[i][2] - q[2]) / t < still) break; }
    let up = 0, took = 0; for (let i = trail.length - 1; i > 0 && trail[i] !== low && end[0] - trail[i][0] <= 90; i--) { up += trail[i - 1][2] - trail[i][2]; took += Math.min(32, trail[i][0] - trail[i - 1][0]); } // a long gap is a finger at rest, not a slow one
    return { low, rise: low[2] - end[2], side: end[1] - low[1], speed: up / Math.max(8, took) };
  }
  function pulling(e) {
    if (!pull) return; const all = e.getCoalescedEvents?.() || [], up = e.type === 'pointerup'; // every point the finger passed through, not one a frame
    for (const q of all.length ? all : [e]) { const last = pull.trail.at(-1); pull.trail.push([Math.max(last[0], q.timeStamp || e.timeStamp), up ? last[1] : q.clientX, up ? last[2] : q.clientY]); } while (pull.trail.length > 2 && e.timeStamp - pull.trail[1][0] > 700) pull.trail.shift();
    const putt = G.CLUBS[play.club].putt, powerAt = (y) => Math.max(0, Math.min(1.1, (y - pull.y) / pull.reach)), { low, rise, side, speed } = stroke(pull.trail, putt ? 0.03 : 0.1), power = powerAt(low[2]); pull.now = powerAt(pull.trail.at(-1)[2]); const start = pull.trail.at(-1), down = start[2] - pull.y; if (!putt && rise < 12) { const c = down > 20 ? curlOf(pull.x - start[1], down) : 0; if (Math.abs(c - play.curl) > 0.02) { play.curl = c; hud(); } } // pull back to one side, and the line shows how a flick through the ball will bend it
    const whole = putt || up || rise > Math.max(40, (low[2] - pull.y) * 0.75) || pull.trail.at(-1)[0] - low[0] > 170; // wait for the whole flick: its speed and its slant are what shape the shot
    if (whole && power > 0.02 && rise > (putt ? (up ? 6 : 14) : up ? 14 : 26) && speed > (putt ? (up ? 0.06 : 0.12) : 0.45)) { const slant = (Math.sign(side) * Math.max(0, Math.abs(side) - 2)) / rise, trail = pull.trail, reach = pull.reach; pull = null; if (putt) hit(power, Math.abs(slant) < 0.12 ? 0 : slant * 1.5); else hit(power, curlOf(side, rise), tempo(trail, low, reach)); }
  }
  $('#pad').addEventListener('pointerdown', (e) => { if (how !== 'flick' || !play || play.bot || play.phase !== 'aim' || box.open) return; $('#pad').setPointerCapture(e.pointerId); pull = { x: e.clientX, y: e.clientY, now: 0, reach: reachOf(e.clientY), trail: [[e.timeStamp, e.clientX, e.clientY]] }; play.phase = 'pull'; play.needle = 0; hud(); });
  $('#pad').addEventListener('pointermove', pulling); for (const k of ['pointerup', 'pointercancel']) $('#pad').addEventListener(k, (e) => { if (k === 'pointerup') pulling(e); if (pull) { pull = null; if (play?.phase === 'pull') { play.phase = 'aim'; play.needle = 0; play.curl = 0; hud(); } } });
  // ---- Looking about before a shot: from where you stand, or round the green. It changes nothing but the view
  let eyes = null, heat = read(`${SAVE}-slopes`) !== 'off', cuts = (read(`${SAVE}-cuts`) || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on')) !== 'off';
  let rich = read(`${SAVE}-rich`) !== 'off', light = read(`${SAVE}-light`) || 'afternoon';
  const cutting = () => cuts && solid() && !play.range && !(play.bot && play.pace > 2);
  function gaze(at) {
    if (at && (!play || play.bot || play.phase !== 'aim' || !solid())) return; const cup = play && mid(play.h.cup); eyes = !at ? null : at === 'green' ? { at, yaw: Math.atan2(cup[1] - play.from[1], cup[0] - play.from[0]), pitch: 0.42, far: 1 } : { at, yaw: play.angle, pitch: -0.04, far: 1 };
    document.body.classList.toggle('looking', !!eyes); if (at) hud();
  }
  let steps = 0; const spread = (k) => { const n = Math.round(Math.log(k) / Math.log(1.25)); while (steps < n) { steps++; zoom(1); } while (steps > n) { steps--; zoom(-1); } };
  pair(glass, () => { turnBy = null; steps = 0; }, spread);
  glass.addEventListener('contextmenu', (e) => e.preventDefault());
  glass.addEventListener('pointerdown', (e) => { if (!play || play.bot || (e.button !== 0 && e.button !== 2)) return; if (e.button === 2 && !eyes) gaze('ball'); if (eyes) { glass.setPointerCapture(e.pointerId); turnBy = { x: e.clientX, y: e.clientY, yaw: eyes.yaw, pitch: eyes.pitch, way: 'look' }; return; } if (play.phase !== 'aim') return tap(); glass.setPointerCapture(e.pointerId); turnBy = { x: e.clientX, y: e.clientY, angle: play.angle, far: play.far, way: '' }; });
  glass.addEventListener('pointermove', (e) => { const t = turnBy; if (!t || play?.phase !== 'aim') return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (t.way === 'look') { if (!eyes) return; const q = (2.2 / Math.max(innerWidth, innerHeight)) * (eyes.at === 'green' ? 1.6 : eyes.far); eyes.yaw = t.yaw - dx * q; eyes.pitch = eyes.at === 'green' ? Math.max(0.12, Math.min(1.35, t.pitch + dy * q)) : Math.max(-0.7, Math.min(0.6, t.pitch + dy * q)); return; } const putt = lieOf() === 'green'; if (!t.way) { if (Math.hypot(dx, dy) < 7) return; t.way = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'far'; } if (t.way === 'turn') play.angle = t.angle + dx * (putt ? 0.0012 : 0.002); else play.far = Math.max(0.1, Math.min(12, t.far - dy * (putt ? 0.006 : 0.018))); choose(); });
  for (const k of ['pointerup', 'pointercancel']) glass.addEventListener(k, () => { const t = turnBy; turnBy = null; if (k === 'pointerup' && t && !t.way && how === 'tap' && !eyes) tap(); });
  glass.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? -1 : 1); }, { passive: false });
  const pointAt = (e) => { if (!play || play.bot || play.phase !== 'aim' || !overAt) return; const r = $('#over').getBoundingClientRect(), p = overAt((e.clientX - r.left) * $('#over').width / r.width, (e.clientY - r.top) * $('#over').height / r.height), d = span(play.from, p); if (d < 0.1) return; play.angle = Math.atan2(p[1] - play.from[1], p[0] - play.from[0]); play.far = Math.min(12, d); choose(); };
  $('#over').addEventListener('pointerdown', (e) => { $('#over').setPointerCapture(e.pointerId); pointAt(e); }); $('#over').addEventListener('pointermove', (e) => { if (e.buttons) pointAt(e); });
  function slopes() { heat = !heat; write(`${SAVE}-slopes`, heat ? 'on' : 'off'); if (play) hud(); }
  function frame() {
    if (phone.matches) {
      // Leave the lower strip (portrait) or right half (landscape) for the swing controls.
      const side = innerWidth > innerHeight, width = side ? innerWidth / 2 : innerWidth;
      const z = Math.max(1, Math.min(4 * ratio(), Math.round(ratio() * 0.8) + closer)) / ratio();
      const t = targetPoint(Math.min(play.far, (width - 46) / (Math.SQRT2 * G.TW * z)));
      const [x, y] = iso(...play.from), [u, v] = iso(...t);
      want.x = (x + u) / 2 + (innerWidth - width) / (2 * z);
      want.y = (y + v - G.rise(s, ...play.from) - G.rise(s, ...t)) / 2 + (side ? 20 : 50) / z;
      want.z = z;
      return;
    }
    const fit = Math.max(1, Math.min(4, Math.floor(Math.min((innerWidth * 0.75) / (8 * G.TW + 90), (innerHeight * 0.5) / (8 * G.TH * 1.25 + 50))))), z = Math.max(1, Math.min(6, fit + closer)), t = targetPoint(Math.min(play.far, (8 * fit) / z)), [x, y] = iso((play.from[0] + t[0]) / 2, (play.from[1] + t[1]) / 2); // the same zoom for every shot, so nothing jumps on the green
    want.x = x - (play.range ? 110 / z : 0); want.y = y + 60 / z - G.rise(s, (play.from[0] + t[0]) / 2, (play.from[1] + t[1]) / 2); want.z = z;
  }
  const FEET_PER_TILE = 20;
  const feet = (d) => `${Math.max(1, Math.round(d * FEET_PER_TILE))} ft`, yards = (d) => `${Math.round(d * G.per(play?.h))} yards`;
  /** Keeps the leaderboard below the card, which has more to say on visiting courses. */
  const clearCard = () => { $('#board').style.top = s.away ? `${Math.max(178, $('#card').offsetTop + $('#card').offsetHeight + 8)}px` : ''; };
  function hud() {
    const field = play?.range; $('#range').hidden = !field; if (!field) $('#spread').hidden = true;
    $('#card').hidden = $('#wind').hidden = !!play?.fete; $('#swing').hidden = !!play && (!!play.bot || !!play.fete); board(); desk();
    if (!play) return; if (play.fete) { $('#quit').hidden = $('#pad').hidden = true; return; }
    const r = G.rate(s, play.h), lie = lieOf(), gap = span(play.from, mid(play.h.cup)), total = play.scores.reduce((a, b) => a + b, 0), dist = (d) => (lie === 'green' ? feet(d) : yards(d));
    const c0 = play.range; if (c0) ranging(); $('#quit').textContent = c0 ? 'Leave the range' : play.duel ? 'Leave the playoff' : 'Leave hole'; if (c0) $('#card').innerHTML = `<small>Practice range</small><b>${c0.drill ? c0.drill.name : 'Free practice'}</b>${c0.drill ? c0.drill.text : `${dist(gap)} to the flag · ${c0.shots.length} ball${c0.shots.length === 1 ? '' : 's'} hit`}`; else $('#card').innerHTML = `<small>${play.entry ? play.entry.contest.title || play.entry.contest.name : play.duel ? play.duel.name : away ? `${away.event.venue} practice` : 'Casual round'}${play.holes.length > 1 ? ` · ${play.n + 1} of ${play.holes.length}` : ''}</small><b>${G.called(s, play.h)}, par ${r.par}</b>Stroke ${play.strokes + (play.phase === 'fly' || play.phase === 'done' ? 0 : 1)} · ${dist(gap)} to the flag<br>Lie: ${KINDS[lie].name} · ${G.sky(s).name.toLowerCase()}${play.scores.length ? `<br>Total ${total}` : ''}${s.away && !play.strokes && play.phase !== 'fly' ? `<br><i>${away.event.HOLES[play.h.id - 1].about}</i>` : ''}${!play.strokes && play.phase !== 'fly' && (play.duel ? G.told(s, play.h) : play.h.tales || []).length ? ((q) => `<br><i class="brass">${q[1]}, ${monthOf(q[0])}</i>`)((play.duel ? G.told(s, play.h) : play.h.tales).at(-1)) : ''}${play.h.swirl ? '<br><i class="brass">Swirling wind: it may turn while the ball is in the air</i>' : ''}${(() => { const t = s.sidehill && play.phase !== 'fly' ? G.lean(s, play.from, play.angle) : 0; return Math.abs(t) > 0.02 ? `<br><i class="brass">The ground tips ${t > 0 ? 'left' : 'right'}: aim a little ${t > 0 ? 'right' : 'left'}</i>` : ''; })()}`;
    clearCard(); if (solid()) heading3(r, gap, dist);
    const c = G.CLUBS[play.club], [wx, wy] = play.wind, [a, b] = heading(wx, wy), mph = Math.round(Math.hypot(wx, wy)), showSlope = heat && lie === 'green';
    bag(c); $('#club').textContent = (solid() ? short : String)(dist(Math.min(play.far, play.max))); $('#reach').textContent = `${c.name}: ${c.putt ? `up to ${dist(play.max)}` : `${Math.round(leastOf(c, play.max) * G.per(play.h))} to ${dist(play.max)}`}${Math.abs(play.climb) > 0.1 ? ` · plays ${dist(Math.max(0, Math.min(play.far, play.max) + play.climb))} ${play.climb > 0 ? 'uphill' : 'downhill'}` : ''}`;
    if (c.putt) {
      const height = showSlope ? G.elev(s, play.h, ...play.from) : null;
      $('#flight').textContent = height === null ? '' : Math.abs(height) < 0.012 ? 'Level with the hole' : height > 0 ? 'Downhill: go gently' : 'Uphill: hit it firmer';
    } else {
      const soil = G.sky(s).soil, air = G.flight(c, play.need, lie, bent()), roll = Math.max(0, G.reach(c, play.need, lie, play.land, soil, bent()) - air), g = G.grip(lie, c);
      $('#flight').textContent = g ? `${lie === 'bunker' ? 'Sand' : G.TREES.has(lie) ? 'Under the trees' : KINDS[lie].name}: give or take ${yards(Math.min(play.far, play.max) * g.far)}, and it spins and bends less` : `Lands about ${yards(air)} out, then rolls ${Math.round(roll * G.per(play.h))}`;
    }
    $('#sweet').style.left = '9%'; $('#sweet').style.width = '6%'; $('#eyes').hidden = !solid() || !!play.bot || play.phase !== 'aim'; $('#heat').hidden = lie !== 'green' && eyes?.at !== 'green'; $('#heat').classList.toggle('on', heat); $('#gaze').hidden = !eyes; for (const b of document.querySelectorAll('[data-gaze]')) b.classList.toggle('on', b.dataset.gaze === eyes?.at);
    if (!solid()) $('#wind svg').style.transform = `rotate(${Math.atan2(b, a)}rad)`; $('#wind svg').style.opacity = mph ? 1 : 0.2; $('#wind b').textContent = solid() && !mph ? 'Calm' : `${mph} mph`; $('#vane').className = mph ? G.breeze(mph) : 'calm';
    $('#want').style.left = `${12 + 86 * play.need}%`;
    const d3 = solid(), inFlight = play.phase === 'fly' || play.phase === 'done';
    $('#dim').textContent = d3 ? 'Map view' : '3D view'; $('#dim').hidden = inFlight || deck === false;
    $('#quit').hidden = inFlight;
    $('#pad').hidden = how !== 'flick' || !!play.bot || inFlight;
    $('#pad').classList.toggle('held', play.phase === 'pull');
    $('#gauge').hidden = !!play.bot || play.phase === 'done';
    $('#hit').hidden = how !== 'tap' || d3;
    $('#hit').textContent = { aim: 'Swing', power: 'Power', strike: 'Strike' }[play.phase] || 'Swing';
    $('#hit').disabled = inFlight;
    $('#details span').textContent = play.range ? 'Range' : 'Scores';
    const tilt = s.sidehill ? G.lean(s, play.from, play.angle) : 0, flight = $('#flight').textContent, rough = !c.putt && G.grip(lie, c);
    // In 3D there's no card to read, so what matters for this shot is said here, the most useful first
    const advice = d3 ? [play.stop && `${KINDS[play.stop].name} in the way`, Math.abs(tilt) > 0.02 && `The ground tips ${tilt > 0 ? 'left' : 'right'}: aim a little ${tilt > 0 ? 'right' : 'left'}`, rough && short(flight).replace('give or take', 'lands within'), play.h.swirl && 'Swirling wind: it may turn', showSlope && `${flight}. Blue is low, red is high`].filter(Boolean).slice(0, 2).join('. ') : play.stop ? `${KINDS[play.stop].name} in the way` : showSlope ? 'Darts run downhill. Red is steep.' : '';
    $('#ask').textContent = play.phase === 'aim' && advice ? advice : how === 'tap' ? ({ aim: d3 ? 'Tap to swing' : 'Tap Swing to start', power: 'Tap at gold', strike: 'Tap at red' }[play.phase] || '') : '';
  }
  /** The strip, the name and the score at the top left in 3D. */
  function heading3(r, gap, dist) {
    const put = (e, text) => { if (e.textContent !== text) e.textContent = text; }, [a, b] = $('#strip').children, [c, d] = $('#stand').children, q = play.range, after = play.phase === 'fly' || play.phase === 'done', us = $('#board').hidden ? null : $('#board .us'), at = us?.querySelector('i').textContent || '';
    put(a, q ? 'Practice range' : `Hole ${s.holes.indexOf(play.h) + 1}`); put(b, q ? '' : `Par ${r.par}`); put($('#who b'), (GUESTS[play.bot ? play.bot.i : s.you] || {}).name || 'You');
    put(c, q ? (q.drill ? q.drill.name : `${q.shots.length} ball${q.shots.length === 1 ? '' : 's'} hit`) : `Stroke ${play.strokes + (after ? 0 : 1)}`); put(d, short(`${dist(gap)} to go`));
    $('#rank').hidden = !us; if (us) { put($('#rank span'), $('#board > b').textContent); put($('#rank b'), /\d/.test(at) ? `${ordinal(+at)}, ${us.querySelector('b').textContent}` : 'See scores'); }
    const talk = [play.call ? `“${play.call}”` : '', play.news].filter(Boolean)[0] || ''; $('#talk').hidden = !us || !talk; put($('#talk'), talk);
  }
  const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;
  const HEADS = ['M6 15a5 4 0 1 0 10 0v-3H11z', 'M7 15.5a4 3 0 1 0 8.5 0V13H11z', 'M9 18.5l6.5-1V12h-2z', 'M7.5 18.5l8-.5V11l-2.5 1z', 'M6 18.5h10V15H6z'];
  /** The five clubs. The one the distance calls for is chosen for you, until you take another. */
  function bag(c) {
    const now = play.club, off = play.phase !== 'aim', compact = solid(), count = G.CLUBS.length;
    const clubs = compact ? [(now + count - 1) % count, now, (now + 1) % count] : G.CLUBS.map((_, i) => i);
    $('#clubName').textContent = c.name;
    $('#clubs').classList.toggle('putt', !!c.putt);
    const html = clubs.map((i) => {
      const q = G.CLUBS[i], current = i === now, label = compact && current ? `${q.name}: open club bag` : q.name;
      return `<button data-club="${i}" class="${current ? 'on' : ''}" ${off ? 'disabled' : ''} aria-label="${label}" title="${label}">${compact ? G.CLUB_ART[i] : `<svg viewBox="0 0 22 22" aria-hidden="true"><path class="rod" d="M17 1L14.5 13"/><path d="${HEADS[i]}"/></svg>`}<span>${q.name}</span></button>`;
    }).join('');
    if (html !== bag.was) $('#bag').innerHTML = bag.was = html;
  }
  function pickClub(i) {
    if (!solid() || play.club !== i) return take(i);
    ask('Choose a club', `<p>${$('#reach').textContent}</p><p>${$('#flight').textContent}</p>`,
      G.CLUBS.map((q, n) => [q.name, () => take(n), n === i ? 'go' : '']).concat([['Back', null]]));
  }
  function take(i) { if (!play || play.bot || play.fete || play.phase !== 'aim') return; play.club = Math.max(0, Math.min(G.PUTTER, i)); play.own = true; choose(); frame(); }
  const swap = (by) => play && take(play.club + by);
  function tap() {
    if (play?.after) { if (play.after.t > 0.6) play.after.t = 99; return; } if (how !== 'tap' || !play || box.open || play.bot || play.fete) return;
    if (play.phase === 'aim') { play.phase = 'power'; play.needle = 0; play.up = true; hud(); }
    else if (play.phase === 'power') { play.power = Math.max(0.02, play.needle); play.phase = 'strike'; hud(); }
    else if (play.phase === 'strike') swing(Math.abs(play.needle) < 0.03 ? 0 : Math.max(-1, Math.min(1, play.needle / 0.15)));
  }
  /** Sends the ball off. off: with a putter, how far off line; with any other club, how much it bends. */
  function swing(off, spin = 0) {
    const club = G.CLUBS[play.club], rub = G.scuff(lieOf(), club, [0, 1, 2].map(() => Math.random() + Math.random() - 1)), curl = club.putt ? 0 : off, turned = Math.abs(curl) > 0.3 && rub.hold < 0.6;
    play.miss = off; play.curl = 0; play.shot = G.strike(s, play.h, play.from, play.angle, play.club, play.power * (1 + rub.far), (club.putt ? off : 0) + rub.side, play.h.swirl ? G.swirl(play.wind, 0.5 + (Math.random() - 0.5) * 0.5, 0.5 + (Math.random() - 0.5) * 0.4) : play.wind, 0, rub.hold, club.putt ? 0 : spin, curl); play.strokeAt = play.at = solid() ? -6 : 0; play.heard = 0; play.phase = 'fly'; play.strokes++; if (!play.at) beep(G.CLUBS[play.club].putt ? 'putt' : 'hit'); hud();
    play.note = club.putt ? (off === 0 ? 'Pure strike' : '') : turned ? 'It didn’t bend much from there' : rub.far > 0.07 ? 'A flyer' : rub.far < -0.07 ? 'Came out heavy' : rub.side && !curl && !spin ? 'Clean enough' : G.flickName(club, curl, spin);
  }
  function landed() {
    if (play.range) return practised(); const shot = play.shot, most = G.rate(s, play.h).par * 2, putted = G.CLUBS[shot.club].putt; play.shot = null; play.ended = shot;
    if (shot.end === 'holed') return holeOut(play.strokes, true);
    if (shot.end === 'rest') { play.wet = 0; play.from = [shot.x, shot.y]; const k = lieOf(), where = { green: 'On the green', bunker: 'In the sand', fairway: 'On the fairway' }[k] || KINDS[k].name; shout(play.note && !putted ? `${play.note}. ${where}` : play.note || where, !['bunker', 'heather'].includes(k)); } else { play.wet = (play.wet || 0) + 1; play.strokes++; shout(shot.end === 'water' ? 'Splash! One-stroke penalty' : 'Out of bounds. One-stroke penalty', false); }
    comment(shot); if (play.strokes >= most) return holeOut(most, false);
    address();
  }
  const shout = (text, good) => { play.say = { text, good, left: 2 }; };
  function holeOut(score, holed) {
    const h = play.h, r = G.rate(s, h), bot = play.bot; play.phase = 'done'; play.feat = score; if (tense()) { play.call = score < r.par ? any([`${G.scoreName(score, r.par)}! On this hole, now!`, 'Nerves? What nerves?']) : score === r.par ? any(['Steady as you like', 'A par will do nicely']) : any(['That will hurt', 'You can see what it meant']); play.mood = { kind: score <= r.par ? 'cheer' : 'gasp', left: 2 }; beep(score <= r.par ? 'clap' : 'groan'); }
    if (play.duel) { play.hold = 1.8; shout(holed ? G.scoreName(score, r.par) : 'Picked up', score <= r.par); return hud(); }
    if (play.extra) { play.hold = 1.8; if (bot) shout(holed ? G.scoreName(score, r.par) : 'Picked up', score <= r.par); hud(); if (!bot) setTimeout(duel, 900); return; }
    play.scores.push(score); if (play.entry) murmur(); hud();
    if (bot) { play.hold = 1.7; return shout(holed ? `${G.scoreName(score, r.par)}${score <= r.par ? '!' : ''}` : 'Picked up', score <= r.par); }
    let extra = '';
    if (away) { const a = away.event.HOLES[play.holes[play.n + 1]?.id - 1]; if (a) extra = `Next: ${a.name}. ${a.about}`; } else if (holed && (!h.best || score < h.best)) { const hearts = score <= r.par ? 2 + (r.par - score) * 2 : 0; extra = h.best ? 'A new best for this hole.' : 'Your first score here.'; if (hearts) { s.hearts += hearts; extra += ` +${G.hearts(hearts)}`; } h.best = score; }
    if (!play.entry && !away && G.record(s, h, score, 'You') && h.played > 20) extra += ' A new course record!';
    save();
    const last = play.n === play.holes.length - 1, lines = play.holes.length > 1 ? `<table><tr><th>Hole</th>${play.scores.map((_, i) => `<th>${s.holes.indexOf(play.holes[i]) + 1}</th>`).join('')}<th>Total</th></tr><tr><td>Par</td>${play.scores.map((_, i) => `<td>${G.rate(s, play.holes[i]).par}</td>`).join('')}<td>${play.scores.reduce((a, _, i) => a + G.rate(s, play.holes[i]).par, 0)}</td></tr><tr class="ours"><td>You</td>${play.scores.map((n) => `<td>${n}</td>`).join('')}<td>${play.scores.reduce((a, b) => a + b, 0)}</td></tr></table>` : '';
    const face = cutting(); if (face) shout(holed ? `${G.scoreName(score, r.par)}${score <= r.par ? '!' : ''}` : 'Picked up', score <= r.par); // a moment for the golfer first
    const next = []; const entry = play.entry, scores = play.scores;
    if (!last) next.push(['Next hole', () => { play.n++; teeOff(); }, 'go']);
    else if (entry) next.push([entry.away && entry.day < 3 ? 'To the scoreboard' : G.level(entry, scores).length ? 'To the playoff' : 'See the results', wrap, 'go']);
    else { if (play.holes.length === 1) next.push(['Play it again', () => beginRound(play.holes), 'go']); next.push(['Back to the club', leave, play.holes.length > 1 ? 'go' : '']); }
    setTimeout(() => play && ask(holed ? G.scoreName(score, r.par) + (score <= r.par ? '!' : '') : 'Picked up', `<p>${score} on a par ${r.par}. ${extra}</p>${lines}`, next), face ? 1700 : 700);
  }
  /** The round is over: a playoff if it’s level at the top, otherwise the results. */
  function wrap() {
    const { entry: e, scores, bot } = play; if (e.away && e.day < 3) return dayOver(e, scores, bot); e.ours = scores; if (!play.extra && G.level(e, scores).length) { e.duel = G.level(e, scores); play.extra = true; play.news = `${e.duel.map((q) => q.name).join(' and ')} ${e.duel.length > 1 ? 'are' : 'is'} level with us. One more hole, lowest score wins.${recall(play.holes.at(-1))}`; play.crowd = {}; beep('news'); teeOff(); return; }
    if (!e.away) leave(); results(e, bot ? GUESTS[bot.i].name : 'You', scores, bot ? bot.i : undefined);
  }
  function duel() {
    if (!play) return; const e = play.entry, foes = (e.duel || []).map((q) => q.art), us = play.bot?.i ?? s.you, won = G.sudden(s, e, play.feat), said = e.last.map(([n, k]) => `${n} makes ${k}`).join(', '); if (won === null) { play.news = `${said}. Still level. Again!`; play.call = ''; play.crowd = {}; return teeOff(); }
    const champ = won ? us : G.RIVALS.find((q) => q.name === e.lost).art; crown(champ, won ? foes : [us, ...foes.filter((q) => q !== champ)], `${said}. We made ${play.feat}.`, () => { tell(won ? 'The playoff is won!' : 'Beaten in the playoff', `${said}. We made ${e.feat}.`, won ? 'big' : 'bad'); wrap(); }); e.feat = play.feat;
  }
  function leave() {
    const then = play?.fete?.then || play?.duel?.then;
    play = null; gaze(null); enlarge(false); $('#details').ariaExpanded = 'false';
    if (swung) { look(swung); swung = 0; }
    if (away) { ({ s, w } = away); away = null; G.fit(s); }
    home(); refresh(); save(); then?.();
  }
  // ---- The practice range: the same swing, a field of its own, and nothing at stake
  function practise() {
    if (play || sketch) return; save(); away = { s, w }; s = G.RANGE.field(s); G.fit(s); w = G.world(s); play = { range: { set: s.set, drill: null, shots: [] }, holes: [s.holes[0]], n: 0, scores: [], entry: null, bot: null, pace: 1, news: '', crowd: {} }; tee = null; moving = null; teeUp(); refresh(); hud();
  }
  /** Another ball. After a shot the club and the line stay as they were, so you can try the same again. */
  function teeUp(again) {
    const was = again && { angle: play.angle, far: play.far, club: play.club, own: play.own }; Object.assign(play, { h: s.holes[0], from: G.RANGE.ballAt(), strokes: 0, wet: 0, wind: G.RANGE.windOf(play.range.set), phase: 'aim', shot: null, stop: null }); if (!again) play.say = null; address(); if (was) { Object.assign(play, was); choose(); }
  }
  /** Changes the ground, the weather or the lesson. */
  function setRange(what) {
    if (!play?.range || play.phase === 'fly') return; const q = play.range, [k, v] = what.split(':'); if (k === 'club') return take(+v);
    if (k === 'drill') { q.drill = G.DRILLS.find((d) => d.id === v) || null; q.set = { ...G.RANGE.FREE, ...(q.drill ? q.drill.set : {}) }; } else { q.drill = null; q.set = { ...q.set, [k]: isNaN(v) ? v : +v }; if (k === 'lie' && v === 'green') q.set.hill = q.set.tree = 0; }
    q.shots = []; G.RANGE.prepare(s, q.set); teeUp(); hud();
  }
  function practised() {
    const q = play.range, r = G.RANGE.measure(s, play.shot), d = q.drill, putted = lieOf() === 'green', where = { holed: 'In the hole!', out: 'Out of bounds', green: 'On the green', bunker: 'In the sand', fairway: 'On the fairway' }[r.lie] || KINDS[r.lie]?.name || '';
    r.trace = play.shot.path.filter((_, i, z) => i % 4 === 0 || i === z.length - 1).map((p) => [p[0], p[1]]); if (d) r.good = d.good(r); q.shots.push(r); if (q.shots.length > 20) q.shots.shift(); const before = JSON.stringify(away.s.marks), best = G.rangeMark(away.s, q.set, r, q.shots); if (JSON.stringify(away.s.marks) !== before) write(slotKey(slot), JSON.stringify(away.s)); const side = Math.abs(r.side) < 4 ? 'dead straight' : `${Math.abs(r.side)} ${r.side > 0 ? 'right' : 'left'}`;
    shout(putted ? (r.end === 'holed' ? where : `${feet(r.left / 30)} away`) + (putted && best ? ` ${best}!` : '') : `${play.note ? `${play.note}. ` : ''}${r.total} yards, ${side}${best ? `. ${best}!` : ''}`, best ? true : d ? r.good : r.end === 'holed' || Math.abs(r.side) < 12);
    if (d && r.good) beep('holed'); if (d && G.going(d, q.shots) >= d.need && !q.won) { q.won = true; const got = G.passed(away.s, d), next = G.DRILLS[G.DRILLS.indexOf(d) + 1]; if (got) write(slotKey(slot), JSON.stringify(away.s)); teeUp(true); return ask(`${d.name}: passed!`, `<p>${d.need} good ones out of ${Math.min(5, q.shots.length)}.${got ? ` +${G.hearts(got)} for the club.` : ''}</p>`, [['Keep practising', () => { q.won = false; q.shots = []; hud(); }], next ? ['Next lesson', () => { q.won = false; setRange(`drill:${next.id}`); }, 'go'] : ['Free practice', () => { q.won = false; setRange('drill:none'); }, 'go']]); }
    teeUp(true);
  }
  /** The board beside the range: what to practise, and how the last balls went. */
  function ranging() {
    const q = play.range, t = q.set, R = G.RANGE, pick2 = (k, list) => `<div class="opts">${list.map(([v, n]) => `<button data-range="${k}:${v}" class="${String(t[k]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`, last = q.shots.at(-1), putting = t.lie === 'green', done = away?.s.drills || {}, tip = G.rangeHint(s, t, q.drill, q.shots);
    const html = `<div class="opts tabs"><button data-range="drill:none" class="${q.drill ? '' : 'on'}">Free practice</button><button data-range="drill:${(G.DRILLS.find((d) => !done[d.id]) || G.DRILLS[0]).id}" class="${q.drill ? 'on' : ''}">Lessons</button></div>${q.drill ? `${[0, 1].map((hard) => `${hard ? '<small>Harder</small>' : ''}<div class="drills">${G.DRILLS.filter((d) => !!d.hard === !!hard).map((d) => `<button data-range="drill:${d.id}" class="${d === q.drill ? 'on' : ''}">${done[d.id] ? '✓ ' : ''}${d.name}</button>`).join('')}</div>`).join('')}<p>${[...Array(5)].map((_, i) => { const r = q.shots.slice(-5)[i]; return `<i class="ball ${r ? (r.good ? 'ok' : 'no') : ''}"></i>`; }).join('')} ${G.going(q.drill, q.shots)} of ${q.drill.need} good</p>${solid() ? `<p>${q.drill.text}</p>` : ''}` : `<small>From</small>${pick2('lie', Object.entries(R.LIES))}${putting ? '' : `<small>Flag, in yards</small>${pick2('flag', R.FLAGS.map((n) => [n, n]))}<small>Ground</small>${pick2('hill', [[-1, 'Down'], [0, 'Level'], [1, 'Up']])}<small>Wind</small>${pick2('wind', [['none', 'None'], ['head', 'Against'], ['tail', 'Behind'], ['left', 'Left'], ['right', 'Right']])}${t.wind === 'none' ? '' : pick2('blow', [[6, '6 mph'], [12, '12'], [18, '18']])}<small>In the way</small>${pick2('tree', [[0, 'Nothing'], [1, 'A tree']])}`}`}${tip ? `<p class="tip"><b>Coach:</b> ${tip.text}${tip.club !== undefined && tip.club !== play.club ? ` <button data-range="club:${tip.club}">Use the ${G.CLUBS[tip.club].name.toLowerCase()}</button>` : ''}</p>` : ''}
      ${last && !putting ? `<table><tr><th>Club</th><th>Carry</th><th>Total</th><th>Side</th></tr>${q.shots.slice(-4).reverse().map((r, i) => `<tr class="${i ? '' : 'ours'}"><td>${G.CLUBS[r.club].name}${((n) => (n && n !== 'Pure strike' ? `<small> ${n.toLowerCase()}</small>` : ''))(G.flickName(G.CLUBS[r.club], r.curl, r.spin))}</td><td>${r.carry}</td><td>${r.total}</td><td>${Math.abs(r.side) < 1 ? '0' : `${Math.abs(r.side)} ${r.side > 0 ? 'R' : 'L'}`}</td></tr>`).join('')}</table>` : ''}`;
    if (html !== ranging.was) $('#range').innerHTML = ranging.was = html; scatter();
  }
  /** Where the last ten balls finished, seen from above with the flag in the middle, and your records. */
  function scatter() {
    const q = play.range, t = q.set, m = away?.s.marks, c = t.lie === 'green' ? null : G.spread(q.shots), near = m?.near[t.flag], box2 = $('#spread'), way = (n, a, b) => (Math.abs(n) < 2 ? '' : `${Math.abs(n)} ${n > 0 ? a : b}`);
    const best = [m?.drive ? ['Longest', `${m.drive} yards`] : null, t.lie !== 'green' && near !== undefined ? [`Closest to ${t.flag}`, near ? `${near} yard${near === 1 ? '' : 's'}` : 'holed it'] : null, m?.putts ? ['Putts in a row', m.putts] : null].filter(Boolean); box2.hidden = !c && !best.length; if (box2.hidden) return; let html = '';
    if (c) {
      const far = Math.max(30, Math.ceil(Math.max(...c.list.map((r) => Math.max(Math.abs(r.side), Math.abs(r.long)))) / 30) * 30), k = 90 / far, off = [way(c.side, 'right', 'left'), way(c.long, 'long', 'short')].filter(Boolean).join(' and ');
      html = `<b>Last ${c.list.length} balls</b><svg viewBox="-100 -100 200 200" role="img" aria-label="Where the last ${c.list.length} balls finished around the flag">${[far, far / 2].map((n) => `<rect x="${-n * k}" y="${-n * k}" width="${2 * n * k}" height="${2 * n * k}"/>`).join('')}<path d="M0 -94V94M-94 0H94"/><text x="${far * k - 3}" y="${far * k - 5}">${far} yards</text>${c.list.map((r, i) => `<circle cx="${r.side * k}" cy="${-r.long * k}" r="5" class="${i === c.list.length - 1 ? 'new' : ''}"><title>${G.CLUBS[r.club].name}: ${way(r.side, 'right', 'left') || 'on line'}, ${way(r.long, 'long', 'short') || 'pin high'}</title></circle>`).join('')}<path class="pin" d="M0 2V-16H11V-9H2"/></svg><p>${off ? `On average ${off}` : 'Centred on the flag'}. ${c.wide < 2 ? 'All in one spot.' : `Spread: ${c.wide} yards.`}</p>`;
    }
    html += best.length ? `<table>${best.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>` : ''; if (html !== scatter.was) box2.innerHTML = scatter.was = html;
  }
  function quit() {
    if (!play) return;
    if (play.fete) return leave(); if (play.extra) return;
    if (play.entry?.away) return ask('Leave the round?', `<p>The holes left today are played for you. You can go home afterwards, and come back for the next round while it’s ${away.event.when}.</p>`, [['Keep playing', null, 'go'], ['Leave', () => { const e = play.entry, b = play.bot, club = away.s, g = b?.who || G.player(club, club.you, true, away.event.weather); if (play.extra) { let won = null; while (won === null) won = G.sudden(s, e, G.simHole(s, e.holes.at(-1), g, e.winds.at(-1)).score); return results(e, b ? GUESTS[b.i].name : 'You', e.ours, b?.i); } const sc = away.event.round(s, e, g, b?.plan, play.scores); if (e.day < 3) return dayOver(e, sc, b); results(e, b ? GUESTS[b.i].name : 'You', away.event.playOut(s, e, g, b?.plan, sc), b?.i); }]]);
    if (play.entry) return ask('Leave the contest?', '<p>Your holes left to play count as double par.</p>', [['Keep playing', null, 'go'], ['Leave', () => { const e = play.entry, sc = e.holes.map((h, i) => play.scores[i] ?? G.rate(s, h).par * 2); const b = play.bot; if (!e.away) leave(); results(e, b ? GUESTS[b.i].name : 'You', sc, b?.i); }]]);
    leave();
  }
  function golf(dt) {
    if (play.fete) { const f = play.fete; f.t += dt; if (f.coat && f.t > 2.4 && !box.open) { f.coat.coat = true; f.coat = null; beep('clap'); } return; } if (play.bot) dt *= play.pace;
    if (play.say && (play.say.left -= dt) <= 0) play.say = null;
    if (box.open) return; if (play.mood && (play.mood.left -= dt) <= 0) play.mood = null;
    if (play.after) { play.after.t += dt / (play.bot ? play.pace : 1); if (play.after.t > 5) { const f = play.after.then; play.after = null; f(); } return; }
    if (play.bot && ['aim', 'wind', 'done'].includes(play.phase)) {
      const b = play.bot; play.hold -= dt; if (play.hold > 0) return;
      if (play.phase === 'wind') { play.shot = play.next; play.miss = 0; play.strokeAt = play.at = 0; play.heard = 0; play.phase = 'fly'; play.strokes++; play.note = play.shot.shape || Math.abs(play.shot.miss) > 0.5 ? (G.CLUBS[play.club].putt ? '' : G.shotName(play.shot.shape, play.shot.miss)) : ''; beep(G.CLUBS[play.club].putt ? 'putt' : 'hit'); return hud(); }
      if (play.phase === 'aim') return b.mode === 'coach' && lieOf() !== 'green' ? desk() : windUp();
      if (play.duel) return nextUp(); if (play.extra) return duel(); if (play.n < play.holes.length - 1) { play.n++; return teeOff(); } return wrap();
    }
    if (play.phase === 'pull' && pull) play.needle = pull.now;
    const pace = G.CLUBS[play.club].putt ? 0.72 : 0.95;
    if (play.phase === 'power') { play.needle += (play.up ? 1 : -1) * dt * pace; if (play.needle >= 1) { play.needle = 1; play.up = false; } if (play.needle <= 0 && !play.up) { play.phase = 'aim'; play.needle = 0; hud(); } }
    else if (play.phase === 'strike') { play.needle -= dt * pace; if (play.needle <= -0.13) swing(-0.9); }
    else if (play.phase === 'fly') {
      const shot = play.shot; advanceShot(shot, dt);
      while (play.heard < shot.events.length && shot.events[play.heard][0] <= play.at) {
        const e = shot.events[play.heard++][1];
        if (['water', 'tree', 'holed'].includes(e)) beep(e);
        else if (e === 'lip' || e === 'skip') { beep('tree'); play.note = ''; shout(e === 'skip' ? 'Off the back rim!' : 'It caught the edge!', false); }
        else if (e === 'check' && !play.bot) shout(shot.spin > 0.3 ? 'Bites!' : 'Checks up', true);
      }
      const p = shot.path[Math.max(0, Math.min(shot.path.length - 1, Math.floor(play.at)))]; [want.x, want.y] = iso(p[0], p[1], p[2] * 0.5); want.y += 40 / want.z - G.rise(s, p[0], p[1]); if (play.at > shot.path.length + (!solid() ? 12 : shot.end === 'holed' ? 46 : 24)) landed();
    } else if (play.phase === 'aim') {
      const turn = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), push = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0);
      if (turn || push) { play.angle += turn * dt * 0.5; play.far = Math.max(0.1, Math.min(12, play.far + push * dt * (lieOf() === 'green' ? 0.6 : 2.5))); choose(); }
    }
    const back = play.phase === 'power' || play.phase === 'pull', n = back || play.phase === 'strike' ? play.needle : 0;
    $('#needle').style.left = `${12 + 86 * n}%`; $('#fill').style.width = `${86 * (back ? n : play.phase === 'strike' ? play.power : 0)}%`;
    $('#pad').style.setProperty('--pull', `${pull ? Math.round(pull.now * pull.reach) : 0}px`);
  }
  function playScene() {
    if (play.fete) { const f = play.fete, beat = Math.floor(time * 4); for (const p of f.people) if (p.cup !== undefined) p.pose = beat % 3 ? 'cheer1' : 'cheer2'; else if (p.fan !== undefined) p.pose = (beat + p.fan) % 3 ? 'idle' : 'cheer2'; return { time, people: f.people, balls: [], lines: [], rings: [], quiet: true, confetti: f.t, stage: f.at, fair: f.fair ?? null, night: f.gala, fireworks: f.gala ? f.t : undefined }; }
    if (play.after) { const a = play.after, c = mid(play.h.cup), [va, vb] = toView(...c), spot = (p, q) => { const [x, y] = fromView(va + p, vb + q); return { x, y, stride: 0 }; }, beat = Math.floor(time * 6); return { time, focus: [...c, 0], noFlag: play.h.id, balls: [], lines: [], rings: [], quiet: true, confetti: a.t, people: [...gallery().filter((p) => !p.foe).map((p) => ({ ...p, pose: (beat + p.n) % 3 ? 'cheer2' : 'cheer1' })), { i: a.win, ...spot(-0.3, 0.3), pose: beat % 2 ? 'cheer2' : 'cheer1' }, ...a.out.map((i, n) => ({ i, x: beside(c, n * 2)[0], y: beside(c, n * 2)[1], stride: 0, pose: a.t < 1 ? 'gasp' : 'sad', lefty: true }))] }; }
    const e = { time, people: [], balls: [], lines: [], rings: [], quiet: true, wind: play.wind }, { from, h } = play, shot = play.shot, putt = lieOf() === 'green';
    const lefty = heading(Math.cos(play.angle), Math.sin(play.angle))[0] < -0.5, o = lefty ? 0.36 : -0.36, [va, vb] = toView(...from), back = fromView(va + o, vb - o); let pose = 'aim';
    const soft = G.CLUBS[play.club].putt; if (play.phase === 'power' && !soft && play.needle > 0.12) pose = 'back'; if (play.phase === 'strike' && !soft) pose = play.needle > 0.2 ? 'back' : 'hit'; if (play.phase === 'fly') pose = play.at < 5 || soft ? 'hit' : 'thru'; if (play.phase === 'done') pose = play.feat <= G.rate(s, h).par && Math.floor(time * 5) % 2 ? 'cheer2' : 'cheer1';
    if (soft && play.phase !== 'done') pose = play.phase === 'power' ? (play.needle > 0.06 ? 'puttback' : 'putt') : play.phase === 'strike' ? (play.needle > 0.12 ? 'puttback' : 'putt') : play.phase === 'fly' && play.strokeAt < 18 ? 'puttthru' : 'putt';
    if (play.entry || play.duel) { const good = play.phase === 'done' && play.feat <= G.rate(s, h).par; const mood = play.mood?.kind, me = play.bot ? play.bot.i : s.you; for (const p of gallery()) { if (p.foe && p.i === me) continue; p.pose = p.foe ? (play.phase !== 'done' ? 'idle' : good ? 'sad' : 'cheer1') : mood === 'gasp' ? (p.n % 4 ? 'gasp' : 'idle') : (good || mood === 'cheer') && (Math.floor(time * 5) + p.n) % 3 ? 'cheer2' : 'idle'; e.people.push(p); } }
    if (play.phase === 'wind') pose = soft ? 'puttback' : 'back';
    e.people.push({ lefty, i: play.bot ? play.bot.i : s.you, x: back[0], y: back[1], stride: 0, pose, say: play.say });
    if (shot) { const k = Math.max(0, Math.min(shot.path.length - 1, Math.floor(play.at))), p = shot.path[k]; e.balls.push(p); e.focus = p; e.lines.push({ points: shot.path.slice(0, k + 1).map((q) => [q[0], q[1]]), colour: '#ffffff', on: 1, off: 2 }); if (putt) e.noFlag = h.id; } else e.balls.push([...from, 0]);
    if (play.phase !== 'fly' && play.phase !== 'done') {
      const t = targetPoint(Math.min(play.far, play.max)); e.lines.push({ points: play.curl && !putt ? G.arc(s, from, play.angle, G.CLUBS[play.club], play.need, play.curl).map((q) => [q[0], q[1]]) : bent() ? [...G.curve(s, from, play.angle, G.CLUBS[play.club], play.bot ? G.powerFor(G.CLUBS[play.club], play.far, lieOf(), 'fairway', G.sky(s).soil, bent()) : play.need, bent(), G.sky(s).soil).pts.map((q) => [q[0], q[1]]), t] : [from, t], colour: '#ffffff', on: putt ? 2 : 4, off: putt ? 2 : 4, thick: putt ? 1 : 2 }); const g = G.grip(lieOf(), G.CLUBS[play.club]); const end = play.curl && !putt ? e.lines.at(-1).points.at(-1) : t; e.rings.push({ x: end[0], y: end[1], r: putt ? G.CUP : 0.42 + (g ? Math.min(play.far, play.max) * g.far : 0), colour: '#e2452e', thick: putt ? 1 : 2, fill: '#ffe36a66' });
      if (play.far > play.max && !putt) e.lines.push({ points: [t, targetPoint()], colour: '#ffffff', on: 1, off: 5 }); e.focus = from;
    }
    if (play.range) { for (const t of play.range.shots.slice(-5)) { e.lines.push({ points: t.trace, colour: t.good === false ? '#ffb0a0' : '#ffe36a', on: 1, off: 3 }); e.balls.push([...t.trace.at(-1), 0]); } for (const f of play.range.set.corner ? [play.range.set.flag] : G.RANGE.FLAGS) { const [x, y] = mid(G.RANGE.flagAt({ flag: f, corner: play.range.set.corner })); if (lieOf() !== 'green') (e.labels ||= []).push({ at: [x, y, f === play.range.set.flag ? 2.1 : 0.2], text: `${f}`, big: f === play.range.set.flag, colour: f === play.range.set.flag ? '#ffe36a' : '#ffffff' }); } }
    if (heat && (putt || G.lieAt(s, ...targetPoint(Math.min(play.far, play.max || 9))) === 'green')) e.slope = { cup: mid(h.cup), from, at: (x, y) => G.slope(h, s, x, y) };
    return e;
  }

  // ---- Pointer and keys
  const world = (e) => G.pickAt(s, (e.clientX - size[0] / 2) / cam.z + cam.x, (e.clientY - size[1] / 2) / cam.z + cam.y);
  const tile = (e) => world(e).map(Math.floor);
  function cancelStroke() {
    const before = press?.before;
    press = null;
    if (before) { draft = before; showDraft(); draftImpact(); }
  }
  { let n = 1; pair(view, () => { const p = press; cancelStroke(); if (p?.paint && p.began) { if (!p.painted) undo.pop(); buildBar(); save(); } n = Math.round(want.z * ratio()); steps = 0; hover = pinned; tip(); }, (k, x, y, dx, dy) => {
    if (play) return spread(k); want.x -= dx / want.z; want.y -= dy / want.z; cam.x = want.x; cam.y = want.y; scaleMap(Math.max(1, Math.min(6, Math.round(n * k))) - Math.round(want.z * ratio()), x, y); tip();
  }); }
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId); view.focus({ preventScroll: true });
    if (play) { if (e.button === 0) { aim(e); if (!(phone.matches || touch) || play.phase !== 'aim') tap(); } return; }
    press = { x: e.clientX, y: e.clientY, cx: want.x, cy: want.y, pan: e.button !== 0 || (['look', 'carry'].includes(tool) && !moving) || (phone.matches && tool === 'hole') || (touch && (tool === 'hole' || choosy())), moved: false };
    if (!press.pan && draft) {
      press.before = draft; press.at = tile(e); press.form = area || (e.shiftKey && 'square');
      editDraft(press.at);
    }
    else if (!press.pan && tool === 'copy') { press.area = tile(e); hover = press.area; tip(); }
    else if (!press.pan && KINDS[tool]) { press.paint = true; press.at = tile(e); if (!touch) brush(); } // a finger waits: a second one may be coming
  });
  function brush() { if (press.began) return; press.began = true; remember(); paintTo(...press.at); }
  function aim(e) { if (play.bot || play.fete || play.phase !== 'aim') return; const p = world(e), d = span(play.from, p); if (d < 0.08) return; play.angle = Math.atan2(p[1] - play.from[1], p[0] - play.from[0]); play.far = Math.min(12, d); choose(); }
  view.addEventListener('pointermove', (e) => {
    mouse = [e.clientX, e.clientY]; if (play) return aim(e);
    if (press?.before) return editDraft(tile(e));
    hover = touch && (!press || press.pan) ? pinned : tile(e); if (!press) return tip();
    const dx = e.clientX - press.x, dy = e.clientY - press.y; if (Math.hypot(dx, dy) > 5) press.moved = true;
    if (press.pan && press.moved) { cam.x = want.x = press.cx - dx / cam.z; cam.y = want.y = press.cy - dy / cam.z; } else if (press.paint && (press.began || press.moved)) { brush(); paintTo(...hover); }
    tip();
  });
  view.addEventListener('pointerup', (e) => {
    if (press?.before) { editDraft(tile(e)); press = null; hover = null; draftImpact(); return; }
    const p = press, over = hover; if (p?.paint) brush(); press = null; if (!p || play) return;
    if (p.area) {
      stamp = G.copyArea(s, p.area, over || p.area); if (!stamp) { grumble('There’s no landscaping to copy there'); return tip(); } tool = 'stamp'; beep('place'); return buildBar();
    }
    if (p.paint) { if (!p.painted) undo.pop(); buildBar(); panel(true); return save(); }
    if (!p.moved && e.button === 2 && (indoors() || tool === 'stamp')) return spin();
    if (!p.moved && choosy()) { const q = tile(e); if (`${q}` === `${pinned}`) return settle(); pinned = hover = q; beep('place'); return tip(); }
    if (!p.moved && e.button === 0) click(tile(e), world(e));
  });
  view.addEventListener('pointercancel', cancelStroke); view.addEventListener('pointerleave', () => { if (!press) hover = pinned; bubble(); }); view.addEventListener('contextmenu', (e) => e.preventDefault());
  function scaleMap(by, x = size[0] / 2, y = size[1] / 2) {
    const z = Math.max(1, Math.min(6, Math.round(want.z * ratio()) + by)) / ratio();
    want.x += (x - size[0] / 2) * (1 / want.z - 1 / z);
    want.y += (y - size[1] / 2) * (1 / want.z - 1 / z);
    want.z = z; cam.x = want.x; cam.y = want.y;
  }
  view.addEventListener('wheel', (e) => { e.preventDefault(); const by = e.deltaY > 0 ? -1 : 1; if (play) zoom(by); else scaleMap(by, e.clientX, e.clientY); }, { passive: false });
  function lay(cells) { remember(tool === 'stamp' ? 'Copied landscaping' : undefined); const r = G.lay(s, cells); if (r.ok) beep('place'); else { undo.pop(); grumble(r.why); } refresh(); save(); }
  function click([x, y], point) {
    if (tool === 'stamp' && stamp) return lay(G.placed(stamp, [x, y]));
    if (moving?.statue !== undefined) { const i = moving.statue; remember('Statues'); const r = G.raise(s, i, x, y); if (!r.ok) { undo.pop(); return grumble(r.why); } moving = null; beep('roar'); tell(`${GUESTS[i].name}, in bronze`, 'The whole club came to see it unveiled.', 'big'); open({ type: 'shop', x, y }); refresh(); return save(); }
    if (moving?.tile) { remember('Moves'); const r = G.relocate(s, moving.tile, [x, y]); if (!r.ok) { undo.pop(); return grumble(r.why); } moving = null; beep('place'); open({ type: 'shop', x, y }); refresh(); return save(); }
    if (moving?.item) { remember('Moves'); const r = G.shift(s, moving.item, x, y, turn); if (!r.ok) { undo.pop(); return grumble(r.why); } moving = null; beep('place'); open({ type: 'piece', item: r.item }); refresh(); return save(); }
    if (moving) { remember(moving.part.startsWith('bend') ? 'Bends' : 'Moved tees and flags'); const r = moving.part === 'bend' || moving.part === 'bend2' ? G.bendHole(s, moving.id, [x, y], moving.part === 'bend2') : G.moveHole(s, moving.id, moving.part, [x, y]); if (!r.ok) { undo.pop(); return grumble(r.why); } open({ type: 'hole', id: moving.id }); moving = null; beep('place'); refresh(); return save(); }
    if (tool === 'hole') {
      if (!tee) { if (!G.owned(s, x, y) || G.building(G.kind(s, x, y)) || G.pinned(s, x, y)) return grumble('The tee needs clear land you own'); tee = [x, y]; beep('place'); return tip(); }
      remember('New holes'); const r = G.addHole(s, tee, [x, y]); if (!r.ok) { undo.pop(); return grumble(r.why); }
      tee = null; tool = 'look'; if (phone.matches && toolsOpen()) tools(false);
      beep('place'); open({ type: 'hole', id: s.holes.at(-1).id }); refresh(); return save();
    }
    const [pa, pb] = toView(...point), from = fromView(pa + 0.45, pb + 0.45).map(Math.floor);
    if (tool === 'carry') { const item = G.itemAt(s, ...from) || G.itemAt(s, x, y), spot = [from, [x, y]].find((q) => G.inside(...q) && G.building(G.kind(s, ...q))); if (item) return act(`shift:${s.hall.items.indexOf(item)}`); if (spot) return act(`carry:${spot[0]}:${spot[1]}`); return grumble('There’s nothing to move there'); }
    const near = w.on.map((p) => { const [a, b] = toView(p.x, p.y); return [Math.hypot(a - pa - 0.6, b - pb - 0.6), p]; }).sort((a, b) => a[0] - b[0])[0];
    const help = (w.crew || []).some((p) => { const [a, b] = toView(p.x, p.y); return Math.hypot(a - pa - 0.6, b - pb - 0.6) < 0.8; }); if (help && !(near && near[0] < 0.6)) { pick = null; tab = 'staff'; return panel(true); }
    if (near && near[0] < 0.9) return open({ type: 'guest', i: near[1].i });
    if (G.nextSize(s)) { const [u, v] = iso(...G.signpost(s)), [a, b] = iso(...point); if (Math.abs(a - u) < 32 && b - v > -44 && b - v < 4) { tab = 'club'; pick = null; return panel(true); } }
    const lot = lotUnder(point); if (lot) return open({ type: 'place', id: lot });
    const thing = (y < 1 || from[1] < 1) && (G.itemAt(s, ...from) || G.itemAt(s, x, y)); if (thing) return open({ type: 'piece', item: thing });
    if (G.inHall(s, x, y)) return open({ type: 'club' });
    if (!G.inside(x, y)) { pick = null; tab = null; return panel(true); }
    if (!G.owned(s, x, y)) return open({ type: 'plot', p: G.plotOf(x, y) });
    if (G.building(G.kind(s, x, y))) return open({ type: 'shop', x, y });
    const h = s.holes.map((q) => [G.offHole(q, x + 0.5, y + 0.5).off, q]).sort((a, b) => a[0] - b[0])[0];
    if (h && h[0] < 2.2) return open({ type: 'hole', id: h[1].id });
    pick = null; tab = null; panel(true);
  }
  /** The building under the pointer, judged by its picture, nearest first. */
  function lotUnder(point) {
    const [a, b] = iso(...point), up = { stand: 90, museum: 44, school: 56, rooms: 104, carts: 30, masters: 40 }, list = Object.keys(up).filter((id) => (G.LOTS[id] ? s.projects[id] !== undefined : G.done(s, id))).map((id) => { const [x, y] = G.lotOf(id), q = G.LOTS[id] || { w: id === 'carts' ? 3 : 2, d: 1 }; return { id, c: iso(x, y), wide: (q.w + q.d) * 15, low: (q.w + q.d) * 8 }; }).filter((q) => Math.abs(a - q.c[0]) < q.wide && b - q.c[1] < q.low * (1 - Math.abs(a - q.c[0]) / q.wide) + 2 && q.c[1] - b < up[q.id] + q.low * 0.4); return list.sort((p, q) => q.c[1] - p.c[1])[0]?.id;
  }
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(), typing = e.target.closest?.('button'); if (box.open || e.altKey) return;
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (draft) setTool('look'); else if (!play) { undoLast(); save(); } return; } if (e.ctrlKey || e.metaKey) return;
    if ((k === ' ' || k === 'enter') && !typing && !e.repeat) { e.preventDefault(); return play ? tap() : k === ' ' && setSpeed(speed ? 0 : 1); }
    if (play) { if (k === '+' || k === '=') zoom(1); if (k === '-') zoom(-1); if (k === 'a') swap(-1); if (k === 'd') swap(1); if (k >= '1' && k <= '5') take(+k - 1); if (k === 'v') gaze(eyes ? null : 'ball'); if (k === 'g') gaze(eyes?.at === 'green' ? null : 'green'); if (k === 'h') slopes(); if (k === 'escape') { if (eyes) { gaze(null); hud(); } else quit(); } if (k.startsWith('arrow')) { e.preventDefault(); keys.add(k); } return; }
    if (k === 'escape') { if (moving || tool !== 'look') setTool('look'); else { pick = null; tab = null; panel(true); } } if (k === 'r' && (indoors() || tool === 'stamp')) spin(); if (k === 'q') look(1); if (k === 'e') look(-1); if (k === 'm') { mapOn = !mapOn; map(); } if (['1', '2', '3', '8'].includes(k)) setSpeed(+k); keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  function spin() { if (tool === 'stamp') { stamp = G.turned(stamp); beep('place'); return tip(); } turn = turn ? 0 : 1; beep('place'); tip(); }
  /** Walks round to the next side of the course, keeping the same spot in the middle. */
  function look(by) { const c = unIso(cam.x, cam.y); G.face4(G.facing() + by); [want.x, want.y] = iso(...c); cam.x = want.x; cam.y = want.y; hover = pinned; beep('place'); tip(); }
  const LENS = { route: ['Route', 'White: play. Gold: the walk to the next tee.'], walk: ['Traffic', 'Red: busiest. Good for shops and paths.'], joy: ['Mood', 'Green: joy rises here. Red: it falls.'], beauty: ['Scenery', 'Pink: prettiest. Bare land needs work.'], land: ['Landings', 'Green: good. Red: in trouble.'], height: ['Height', 'Each line is one step up.'] };
  function map() {
    const q = $('#map'); q.hidden = !!play; q.classList.toggle('shut', !mapOn); if (play) return; $('#fold').textContent = mapOn ? 'Hide map' : 'Map'; if (!mapOn) { lens = null; return; }
    for (const b of q.querySelectorAll('[data-lens]')) b.classList.toggle('on', b.dataset.lens === lens); const say = lens ? LENS[lens][1] : words('Click to go there'); if ($('#key').textContent !== say) $('#key').textContent = say;
    if (!G.settled()) return; toMap = G.chart($('#chart'), w, cam, size, lens); // while the land is still being painted, the last picture stays
  }
  { const c = $('#chart'), go = (e) => { if (!e.buttons || !toMap) return; const r = c.getBoundingClientRect(); [want.x, want.y] = toMap(((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height); map(); }; c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); go(e); }); c.addEventListener('pointermove', go); }
  const setSpeed = (n) => {
    if (![0, 1, 2].includes(n) && !(developerSpeeds && [3, 8].includes(n))) return;
    speed = n; bar();
  };
  const toolsOpen = () => $('#buildToggle').ariaExpanded === 'true';
  function tools(open) {
    $('#buildToggle').ariaExpanded = String(open);
    if (open) { pick = null; tab = null; mapOn = false; panel(true); map(); }
    else setTool('look');
    tip();
  }
  $('#buildToggle').onclick = () => tools(!toolsOpen() && tool === 'look' && !moving);
  $('#details').onclick = () => { $('#details').ariaExpanded = String($('#details').ariaExpanded !== 'true'); };
  $('#hit').onpointerdown = (e) => { if (e.isPrimary) { e.preventDefault(); tap(); } };
  $('#hit').onclick = (e) => { if (!e.detail) tap(); };
  addEventListener('pointerdown', () => { held = true; }, true); addEventListener('pointerup', () => { setTimeout(() => { held = false; }); }, true); addEventListener('pointercancel', () => { held = false; }, true);
  // What a mouse reads by hovering, a finger reads by holding, or by tapping when it isn't a button
  let hold = 0, read2 = false; const note = (q) => tell(q.textContent.trim().slice(0, 40) || q.getAttribute('aria-label') || '', words(q.title));
  addEventListener('pointerdown', (e) => { clearTimeout(hold); read2 = false; const q = e.pointerType === 'touch' && e.target.closest?.('button[title]'); if (q) hold = setTimeout(() => { read2 = true; note(q); }, 480); }, true);
  for (const k of ['pointerup', 'pointercancel', 'scroll']) addEventListener(k, () => clearTimeout(hold), true);
  addEventListener('click', (e) => { if (read2) { read2 = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  $('#place').onclick = () => { if (pinned) settle(); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) { const q = touch && e.target.closest('[title]:not(canvas)'); if (q) note(q); return; } const d = b.dataset;
    if (d.scale) return scaleMap(+d.scale);
    if (phone.matches && (d.area || d.tab || b.id === 'fold' || d.do === 'sketch:start')) {
      tools(false);
      if (b.id !== 'fold') { mapOn = false; map(); }
    }
    if (b.id === 'area') { area = nextForm(); buildBar(); } else if (b.id === 'left') look(1); else if (b.id === 'right') look(-1); else if (b.id === 'fold') { mapOn = !mapOn; map(); } else if (d.lens) { lens = lens === d.lens ? null : d.lens; map(); }
    else if (d.show) show(d.show); else if (d.big) bigBoard();
    else if (d.do) act(d.do); else if (d.tool) { setTool(d.tool); if (d.tool === 'undo') save(); } else if (d.unlock) offer(d.unlock); else if (d.group) { group = d.group; if (KINDS[tool] && KINDS[tool].group !== group) tool = 'look'; if (b.classList.contains('in')) { const [u, v] = App.toScreen(G.hallSize(s)[0] / 2, -G.hallSize(s)[1] / 2); if (u < 100 || v < 100 || u > innerWidth - 100 || v > innerHeight - 220) see(); } buildBar(); } else if (d.speed) setSpeed(+d.speed); else if (d.tab) { pick = null; tab = d.tab; panel(true); }
    else if (d.area) { const same = areaOf(pick?.type || tab) === d.area; pick = null; tab = same ? null : AREAS[d.area][0][0]; panel(true); }
    else if (b.id === 'shut') { pick = null; tab = null; panel(true); } else if (d.club) pickClub(+d.club); else if (b.id === 'look') gaze('ball'); else if (b.id === 'heat') slopes(); else if (d.gaze) { gaze(d.gaze === 'back' ? null : d.gaze); hud(); } else if (d.range) setRange(d.range); else if (d.zoom) zoom(+d.zoom); else if (b.id === 'dim') flip(); else if (b.id === 'more' || b.id === 'rank') playMenu(); else if (b.id === 'grow') enlarge(!document.body.classList.contains('bigmap')); else if (b.id === 'quit') quit(); else if (b.id === 'spin') spin();
    if (!box.open && !b.closest('#panel')) view.focus({ preventScroll: true });
  });

  // A chart says what the bar under the pointer is
  document.addEventListener('pointerover', (e) => { const i = e.target.closest?.('[data-say]'), q = e.target.closest?.('.chart'); for (const c of document.querySelectorAll('.chart')) { const o = c.querySelector('[data-said]'), say = c === q && i ? i.dataset.say : o.dataset.said; if (o.textContent !== say) o.textContent = say; } });

  // ---- A hole that loses a grade because of building somewhere else says so
  let grades = { s: null };
  function watchful() {
    if (play || away || press || sketch || (grades.s === s && grades.rev === s.rev)) return; const now = new Map(s.holes.map((h) => [h.id, G.design(s, h)])), was = grades.s === s ? grades.now : null; grades = { s, rev: s.rev, now }; if (!was) return;
    const fell = s.holes.filter((h) => was.has(h.id) && 'DCBAS'.indexOf(now.get(h.id).grade) < 'DCBAS'.indexOf(was.get(h.id).grade)); if (!fell.length) return;
    const h = fell[0], a = was.get(h.id), b = now.get(h.id), part = Object.keys(G.PARTS).sort((p, q) => b.parts[p].score - a.parts[p].score - (b.parts[q].score - a.parts[q].score))[0];
    tell(`${G.called(s, h)} drops from ${a.grade} to ${b.grade}`, `${b.parts[part].score < a.parts[part].score ? `Its ${G.PARTS[part][0].toLowerCase()} fell from ${a.parts[part].score} to ${b.parts[part].score}. ` : ''}${fell.length > 1 ? `So did ${fell.length - 1} more. ` : ''}${undo.length ? 'Undo puts it back.' : ''}`, 'bad');
  }

  // ---- The loop
  function manageScene() {
    const e = { time, heat: lens && lens !== 'route' ? lens : null, labels: [], grid: tool !== 'look' || !!moving, indoors: indoors(), hide: moving?.item, next: (pick ? pick.type : tab) === 'club' && G.nextSize(s)?.size, tiles: [], lines: [], rings: [] };
    if (pick?.type === 'hole') { const h = s.holes.find((q) => q.id === pick.id); if (h) e.lines.push({ points: G.line(h).pts, colour: '#ffe36a', on: 5, off: 3, thick: 2 }); }
    if ((moving?.part === 'bend' || moving?.part === 'bend2') && hover) { const h = s.holes.find((q) => q.id === moving.id), p = h && G.planBend(s, h, hover, moving.part === 'bend2'); if (h) { for (const [x, y, k] of p.cells || []) e.tiles.push({ x, y, fill: !p.ok ? '#c9442b66' : k === 'fairway' ? '#a3d266bb' : '#6b432655' }); e.lines.push({ points: G.line({ tee: h.tee, cup: h.cup, ...(p.bends || (moving.part === 'bend2' ? { bend: h.bend, bend2: hover } : { bend: hover })) }).pts, colour: p.ok ? '#ffffff' : '#e2452e', on: 5, off: 3, thick: 2 }); } }
    if (lens === 'route') s.holes.forEach((h, i) => {
      const b = mid(h.cup), next = s.holes[i + 1]; e.lines.push({ points: G.line(h).pts, colour: '#ffffff', on: 8, off: 2, thick: 2 }); e.lines.push({ points: [b, next ? mid(next.tee) : [3.5, 0]], colour: '#ffd84a', on: 2, off: 4, thick: 2 });
      e.labels.push({ at: [...G.pointOn(h, 0.5), 0.4], text: `${i + 1}${h.name ? `. ${h.name}` : ''}  ${G.design(s, h).grade}`, big: true, colour: '#ffe36a' });
    });
    if (lens === 'height') for (const h of s.holes) { const n = G.climb(s, h), t = G.lift(s, ...mid(h.tee)), c = G.lift(s, ...mid(h.cup)); e.labels.push({ at: [...mid(h.cup), 2.2], text: n ? `${Math.abs(n)} ${n > 0 ? 'up' : 'down'}` : 'level', big: true, colour: n > 0 ? '#ffd0a8' : n < 0 ? '#bfe6ff' : '#ffffff' }); }
    const shade = (cells, ok) => { for (const [x, y, k] of cells) e.tiles.push({ x, y, fill: !ok ? '#c9442b77' : k === 'pond' ? '#349fe2aa' : k === 'bunker' ? '#f0d79abb' : k === 'green' ? '#d2ee8fcc' : k === 'fairway' ? '#a3d266bb' : k === 'raise' ? '#fff3b099' : k === 'lower' ? '#6b432666' : '#fffaf088' }); };
    if (draft?.plan?.cells.length) e.preview = draft.plan;
    if (press?.area && hover) for (const [x, y] of boxOf()) e.tiles.push({ x, y, fill: '#ffe36a55', line: '#ffe36a' });
    if (tool === 'stamp' && stamp && hover) { const q = G.quote(s, G.placed(stamp, hover)); shade(q.cells, !q.why); }
    if (moving?.tile) e.tiles.push({ x: moving.tile[0], y: moving.tile[1], fill: '#ffe36a88', line: '#ffe36a' });
    if (pick?.type === 'plot') e.plot = pick.p;
    if (tool === 'hole' && tee && hover) { const p = G.planHole(s, tee, hover); if (p.green) { const edge = G.greenEdge(p.green); e.lines.push({ points: [...edge, edge[0]], colour: p.ok ? '#ffffff' : '#e2452e', on: 1, off: 0, thick: 1 }); } for (const [x, y, k] of p.cells) e.tiles.push({ x, y, fill: p.ok ? (k === 'green' ? '#d2ee8fcc' : '#a3d266bb') : '#c9442b66' }); e.lines.push({ points: [mid(tee), mid(hover)], colour: p.ok ? '#ffffff' : '#e2452e', on: 5, off: 3, thick: 2 }); }
    if (tee) e.tiles.push({ x: tee[0], y: tee[1], fill: '#fffaf066', line: '#fffaf0' });
    if (hover && indoors()) { const g = { k: moving?.item?.k || tool, x: hover[0], y: hover[1], flip: turn }, ok = !G.fits(s, g, moving?.item), [a, b] = G.sizeOf(g); if (G.inHall(s, ...hover)) { for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) e.tiles.push({ x: g.x + x, y: g.y + y, fill: ok ? '#9be04f99' : '#e2452e99', line: ok ? '#ffffff' : '#e2452e' }); e.ghost = g; } }
    else if (hover && G.inside(...hover) && (tool !== 'look' || moving)) { const ok = G.owned(s, ...hover); e.tiles.push({ x: hover[0], y: hover[1], fill: ok ? '#fffaf055' : '#c9442b55', line: ok ? '#fffaf0' : '#c9442b' }); }
    return e;
  }
  const AUTOSAVE_MS = 60_000;
  let last = performance.now(), slow = 0, kept = last;
  // ---- The 3D picture, drawn only as often as it needs to be. The game, touches and sounds keep their own time
  let drawn = -1e9, stirred = 0; for (const k of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel', 'resize']) addEventListener(k, () => { stirred = performance.now(); }, { capture: true, passive: true });
  function picture(now, beat) {
    const rest = G.restOf({ covered: box.open, waiting: play.phase === 'aim' || (!!play.bot && play.phase === 'wind'), since: (now - stirred) / 1000, moving: deck.view.moving || !!pull || [...keys].some((k) => k.startsWith('arrow')) });
    if (now - drawn < rest * 1000 - 4) return; const dt = drawn < 0 ? beat : Math.min(0.1, Math.max(beat, (now - drawn) / 1000)); drawn = now;
    const map = playScene(), q = solidScene(map); q.beat = beat; portrait(q); deck.draw(s, q, dt); overlay(q, map);
  }
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    const dpr = ratio(); if (size[0] !== innerWidth || size[1] !== innerHeight || size[2] !== dpr) { size = [innerWidth, innerHeight, dpr]; view.width = innerWidth * dpr; view.height = innerHeight * dpr; if (play?.h && play.phase === 'aim') frame(); }
    if (play) golf(dt);
    else if (!box.open && speed && !sketch && !draft) { let left = dt * speed; while (left > 0) { G.tick(w, Math.min(0.05, left)); left -= 0.05; } }
    if (!play && away && !box.open) leave(); // a closed window must never leave us stranded
    if (!play && !box.open && !sketch && !draft) { if (s.welcome) welcome(); else if (s.fairEnd) fairEnd(); else if (s.feast) feast(); else if (s.party) party(); else if (s.gazette) { delete s.gazette; save(); paper(s.papers.length - 1, true); } else if (s.dare && !s.dare.asked && !press) dared(); else if (s.event) event(); else if (!s.sandbox && !press) letter(); }
    while (w.news.length) { const n = w.news.shift(); tell(n.title, n.text, n.big ? 'big' : ''); beep('news'); buildBar(); }
    if (w.monthEnded) { w.monthEnded = false; if (s.money < 0 && !s.sandbox) tell('In the red', 'You can’t build until you’re back above zero. Close a shop or clear some tiles to cut upkeep.', 'bad'); save(); }
    if (!play) { const m = (dt * 620) / want.z; if (keys.has('a') || keys.has('arrowleft')) want.x -= m; if (keys.has('d') || keys.has('arrowright')) want.x += m; if (keys.has('w') || keys.has('arrowup')) want.y -= m; if (keys.has('s') || keys.has('arrowdown')) want.y += m; }
    if (away?.landing && play?.h) { away.landing = false; cam.x = want.x; cam.y = want.y; } // we arrive at the tee, not by way of the whole map
    const ease = 1 - Math.exp(-dt * (play ? 5 : 12)); for (const k of ['x', 'y']) cam[k] += (want[k] - cam[k]) * ease; cam.z = Math.max(1, Math.round(want.z * ratio())) / ratio(); // whole pixels only
    const d3 = solid(); if (glass.hidden === d3) { glass.hidden = !d3; document.body.classList.toggle('solid', d3); if (d3) { deck.cut(); drawn = -1e9; } } if (d3) picture(now, dt); else G.scene(ctx, size, cam, w, play ? playScene() : manageScene());
    if (now - slow > 250) { slow = now; bar(); panel(); map(); watchful(); }
    if (now - kept >= AUTOSAVE_MS) { kept = now; save(); }
    requestAnimationFrame(loop);
  }
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { overlay.shows = null; drawn = -1e9; if (document.hidden) save(); }); // a phone may have thrown the pictures away meanwhile
  globalThis.App = { save, saveNow, look, get lens() { return lens; }, get stamp() { return stamp; }, get sketch() { return sketch; }, places, get tool() { return tool; }, get s() { return s; }, get w() { return w; }, get play() { return play; }, cam, want, act, tap, swing, hit, get deck() { return deck; }, tell, start, setTool, toScreen: (x, y, z = 0) => { const [a, b] = iso(x, y, z); return [(a - cam.x) * cam.z + size[0] / 2, (b - G.rise(s, x, y) - cam.y) * cam.z + size[1] / 2]; } };
  if (phone.matches) mapOn = false;
  tab = 'home';
  refresh(); faces(document); for (const f of ['20px "Jersey 15"', '700 20px K2D', '800 20px K2D']) document.fonts?.load(f); requestAnimationFrame(loop);
  if (!read(`${SAVE}-met`)) { write(`${SAVE}-met`, '1'); ask('Welcome to Bellwick', '<canvas class="face" data-face="0"></canvas><canvas class="face" data-face="1"></canvas><canvas class="face" data-face="2"></canvas><canvas class="face" data-face="3"></canvas><p>One plain hole, four loyal golfers, and land enough for eighteen. <b>Build</b> holes, dress them, look after the people who come, and <b>play</b> every hole you make.</p><h3>Where will it be?</h3>' + cards(), [['Try a few shots first', () => { settleIn(); practise(); }], ['Start building', () => settleIn(), 'go']]); choosing(); }
  /** The first choice of all: a place. Nothing has been built yet, so a fresh one can take its place. */
  function settleIn() { if (site0 !== s.site && !s.month && s.clock < 0.1 && s.holes.length === 1) start(G.fresh(undefined, site0)); }
})();
