// Input, panels, saving and the playable golf. Press F5 after editing any file: your course is kept.
(() => {
  const G = globalThis.G, { N, KINDS, GUESTS, iso, unIso, mid, span } = G;
  const $ = (q) => document.querySelector(q), SAVE = 'bellwick-planner';
  const view = $('#view'), ctx = view.getContext('2d'), box = $('#box');
  const gold = (n) => Math.round(n).toLocaleString('en-US');
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* Private windows cannot save. */ } };

  let s = G.restore(read(SAVE) || '') || G.fresh();
  if (location.hash === '#sandbox') sandbox(true);
  let w = G.world(s), speed = 1, tool = 'look', group = 'Course', tab = null, pick = null, play = null, undo = [], time = 0, turn = 0;
  let size = [0, 0, 1], hover = null, tee = null, moving = null, press = null, sound = read(`${SAVE}-sound`) !== 'off';
  const cam = { x: 0, y: 0, z: 1 }, want = { x: 0, y: 0, z: 1 }, keys = new Set();
  const ratio = () => devicePixelRatio || 1, home = () => { want.z = Math.max(2, Math.round((innerWidth * ratio()) / 850)) / ratio(); want.x = Math.max(60, Math.min(130, innerWidth * 0.09)); want.y = innerHeight / 2 / want.z - G.hallSize(s)[1] * 12 - 46; }; // the clubhouse at the top
  const indoors = () => !!(KINDS[tool]?.hall || moving?.item);
  home(); Object.assign(cam, want);

  function sandbox(on) { s.sandbox = on; if (on) { s.open = Object.keys(KINDS).filter((k) => KINDS[k].group); s.plots.fill(1); s.rev++; } }
  const save = () => write(SAVE, JSON.stringify(s));
  function start(next) { s = next; w = G.world(s); undo = []; pick = null; tee = null; moving = null; play = null; home(); refresh(); save(); }

  // ---- Sound
  let audio = null;
  function beep(kind) {
    if (!sound) return;
    audio = audio || new AudioContext();
    const t = audio.currentTime, out = audio.createGain(); out.connect(audio.destination);
    const tone = (f, at, len, type = 'sine', v = 0.1, to = f) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + len); g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len); };
    if (kind === 'hit') tone(900, 0, 0.07, 'square', 0.06, 200); else if (kind === 'putt') tone(500, 0, 0.05, 'triangle', 0.12, 300);
    else if (kind === 'water') tone(420, 0, 0.35, 'sine', 0.14, 90); else if (kind === 'tree') tone(180, 0, 0.1, 'square', 0.06, 90);
    else if (kind === 'holed') { tone(520, 0, 0.12); tone(660, 0.1, 0.12); tone(880, 0.2, 0.3); } else if (kind === 'news') { tone(660, 0, 0.1, 'triangle', 0.07); tone(880, 0.09, 0.18, 'triangle', 0.07); } else if (kind === 'place') tone(260, 0, 0.05, 'triangle', 0.07, 200);
  }

  // ---- News and the top bar
  function tell(title, text = '', look = '') {
    const d = document.createElement('div'), b = document.createElement('b'); d.className = look; b.textContent = title; d.append(b, text); $('#news').append(d);
    while ($('#news').children.length > 3) $('#news').firstChild.remove();
    setTimeout(() => d.remove(), look === 'bad' ? 2600 : 5500);
  }
  const grumble = (why) => { if (why && $('#news').lastChild?.firstChild?.textContent !== why) tell(why, '', 'bad'); };
  const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
  let seasonShown = '';
  function bar() {
    $('#stars').textContent = '★'.repeat(s.rank) + '☆'.repeat(5 - s.rank); $('#date').textContent = `${MONTHS[s.month % 12]}, year ${Math.floor(s.month / 12) + 1}`;
    $('#month i').style.width = `${s.clock * 100}%`; $('#money').textContent = s.sandbox ? 'Free build' : `${gold(s.money)} G`; $('#money').classList.toggle('low', s.money < 0 && !s.sandbox);
    $('#hearts').textContent = gold(s.hearts); if (seasonShown !== G.season(s)) { seasonShown = G.season(s); G.drawBadge($('#season'), seasonShown); buildBar(); } $('#guests').textContent = `${w.on.length}/${s.guests.filter((g) => g.known).length}`;
    for (const b of document.querySelectorAll('#speed button')) b.classList.toggle('on', +b.dataset.speed === speed);
  }

  // ---- Build bar
  function buildBar() {
    const canvasFor = (k) => `<canvas data-icon="${k}"></canvas>`;
    $('#groups').innerHTML = `${[['look', 'Look around', 'Course', 'Stalls'], ['hole', 'New hole', 'Nature', 'Lounge'], ['undo', 'Undo', 'Shops', 'Practice']].map(([t, n, ...list]) => `<button data-tool="${t}" class="${tool === t ? 'on' : ''}" ${t !== 'undo' || undo.length ? '' : 'disabled'}>${n}</button>${list.map((g, i) => `<button data-group="${g}" class="${i ? 'in ' : ''}${group === g ? 'on' : ''}" title="${i ? 'For the clubhouse' : 'For the course'}">${g}</button>`).join('')}`).join('')}`;
    $('#items').innerHTML = Object.entries(KINDS).filter(([, k]) => k.group === group).map(([id, k]) => k.hall && !s.open.includes(id) ? `<button data-unlock="${id}" class="shut" title="${G.locked(s, id) === 'hearts' ? 'Click to unlock' : G.locked(s, id)}">${canvasFor(id)}${k.name}<small>${G.locked(s, id) === 'hearts' ? `${k.hearts} hearts` : G.locked(s, id)}</small></button>` : `<button data-tool="${id}" class="${tool === id ? 'on' : ''}" ${s.open.includes(id) ? '' : 'disabled title="Locked: grant a wish or earn a star"'}>${canvasFor(id)}${k.name}<small>${s.open.includes(id) ? `${k.cost} G` : 'Locked'}</small></button>`).join('');
    for (const c of document.querySelectorAll('[data-icon]')) G.icon(c, c.dataset.icon, s);
    tip();
  }
  function tip() {
    const k = KINDS[tool]; let t = 'Click a hole, a guest, a shop or the clubhouse. Drag to move, scroll to zoom.';
    if (moving?.item) t = `Click where the ${KINDS[moving.item.k].name.toLowerCase()} should go. Right-click or R turns it. Esc cancels.`;
    else if (moving) t = `Click where the ${moving.part === 'tee' ? 'tee' : 'flag'} should go. Esc cancels.`;
    else if (tool === 'hole') {
      t = tee ? 'Now click where the flag goes. Esc cancels.' : 'Click where the tee goes. Right-drag moves the view.';
      if (tee && hover) { const p = G.planHole(s, tee, hover); t = p.ok ? `Par ${p.par}, ${p.yards} yards, ${p.cost} G. Click to build.` : `${p.yards} yards. ${p.why}.`; }
    } else if (k) t = [k.name, `${k.cost} G`, k.up && `${k.up} G a month`, k.price && `${k.trains ? 'costs guests' : 'sells at'} ${Math.round(k.price * G.prestige(s))} G`, k.charm && `charm ${k.charm}`, k.hint, k.hall && k.size[0] !== k.size[1] && 'R turns it'].filter(Boolean).join(' · ');
    $('#spin').hidden = !indoors() || !!play; if ($('#tip').textContent !== t) $('#tip').textContent = t;
  }
  function setTool(t) { if (t === 'undo') return undoLast(); tool = t; tee = null; moving = null; turn = 0; buildBar(); }
  const remember = () => { undo.push({ grid: [...s.grid], hall: JSON.stringify(s.hall), holes: JSON.stringify(s.holes), money: s.money, building: s.books.building, year: s.year.building }); if (undo.length > 40) undo.shift(); };
  function undoLast() {
    const u = undo.pop(); if (!u) return;
    // Give back only what was spent on building, so income earned since then stays.
    const spent = u.building - s.books.building; if (spent > 0) { s.money += spent; s.books.building = u.building; s.year.building = u.year; }
    const played = new Map(s.holes.map((h) => [h.id, h]));
    s.grid = u.grid; s.hall = JSON.parse(u.hall); s.holes = JSON.parse(u.holes).map((h) => { const now = played.get(h.id); return now && `${now.tee}|${now.cup}` === `${h.tee}|${h.cup}` ? now : h; }); s.rev++; refresh();
  }
  function paintTo(x, y) {
    if (KINDS[tool].hall) {
      if (press.last && (`${press.last}` === `${[x, y]}` || KINDS[tool].size[0] > 1)) return;
      press.last = [x, y]; const r = G.furnish(s, tool, x, y, turn); if (r.ok) { press.painted = true; beep('place'); } else if (!press.painted) grumble(r.why); return;
    }
    const from = press.last || [x, y], n = Math.max(1, Math.abs(x - from[0]), Math.abs(y - from[1]));
    let done = false, why = '';
    for (let i = press.last ? 1 : 0; i <= n; i++) { const r = G.paint(s, Math.round(from[0] + ((x - from[0]) * i) / n), Math.round(from[1] + ((y - from[1]) * i) / n), tool); if (r.ok) done = true; else if (r.why) why = r.why; }
    press.last = [x, y]; if (done) { press.painted = true; beep('place'); } else if (why && !press.painted) grumble(why);
  }

  // ---- Panels
  const nums = (...pairs) => `<div class="nums">${pairs.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`;
  const gauge = (n, of = 100) => `<div class="gauge ${n >= of ? 'done' : ''}"><i style="width:${Math.min(100, (n / of) * 100)}%"></i></div>`;
  const face = (i) => `<canvas class="face" data-face="${i}"></canvas>`;
  const faces = (root) => { for (const q of root.querySelectorAll('[data-face]')) G.face(q, +q.dataset.face); for (const q of root.querySelectorAll('[data-badge]')) G.drawBadge(q, q.dataset.badge); };
  const button = (act, label, cls = '', off = '') => `<button data-do="${act}" class="${cls}" ${off ? `disabled title="${off}"` : ''}>${label}</button>`;
  const refill = (q) => { const k = G.kind(s, q.x, q.y), need = G.SHELF - G.stockOf(s, q), kind = q.k || k; return button(`fill:${q.x}:${q.y}:${kind}`, `Restock, ${gold(need * G.unit(s, kind))} G`, '', need < 1 ? 'The shelves are full' : ''); };
  const PAGES = {
    goals() {
      const list = G.goals(s), asks = s.guests.map((g, i) => [g, i]).filter(([g]) => g.request === 1);
      return `<h2>${list.length ? `Road to ${'★'.repeat(s.rank + 1)}` : 'Five stars. The finest club on the coast.'}</h2>${list.map((g) => `<div class="row"><div><b>${g.text}</b><small>${gold(g.have)} of ${gold(g.need)}</small>${gauge(g.have, g.need)}</div></div>`).join('')}
        <h3>Guest wishes</h3>${asks.length ? asks.map(([, i]) => `<div class="row">${face(i)}<div><b>${GUESTS[i].name}</b>${G.wish(s, i).text}</div></div>`).join('') : '<p>Guests share a wish once their joy reaches 30, and again at 50 and 75.</p>'}`;
    },
    club() {
      const [a, b] = G.hallSize(s), next = G.nextSize(s), stalls = s.hall.items.filter((i) => KINDS[i.k].shop).length, here = w.on.filter((p) => p.inside).length;
      return `<h2>Clubhouse</h2>${nums(['Floor', `${a} × ${b}`], ['Stalls', stalls], ['Inside now', here])}<b>Comfort ${G.comfort(s)}</b>${gauge(G.comfort(s))}<p>Golfers come back after their round to eat, shop, rest and practise. Comfort sends them home happier.</p>
        <p>Plants and ornaments make the stalls within three tiles charge up to 50% more.</p>${next ? `<div class="row"><div><b>Extend to ${next.size[0]} × ${next.size[1]}</b><small>${next.why || `${gold(next.cost)} G · everything stays in place`}</small></div>${button('expand', 'Extend', 'go', next.why)}</div>` : '<p>The hall is as big as it gets.</p>'}
        <div class="acts">${button('see', 'Show me')}${button('furnish', 'Add furniture', 'go')}</div>`;
    },
    piece() {
      const i = pick.item; if (!s.hall.items.includes(i)) return PAGES.club(); const k = KINDS[i.k], q = G.worth(s, i), at = s.hall.items.indexOf(i);
      return `<h2>${k.name}</h2>${k.shop ? `<b>In stock ${Math.max(0, G.stockOf(s, i))} of ${G.SHELF}</b>${gauge(Math.max(0, G.stockOf(s, i)), G.SHELF)}` : ''}${k.price ? nums(['Price', `${q.price} G`], ['Charm nearby', `+${q.charm * 5}%`], ['Combo', q.combo > 1 ? `+${Math.round((q.combo - 1) * 100)}%` : '–']) : nums(['Charm', k.charm || 0], ['Seats', k.seats?.length || 0], ['Upkeep', `${k.up || 0} G`])}<p>${k.hint}.${k.price ? ` Upkeep is ${k.up} G a month.` : ''}</p>
        <div class="acts">${k.shop ? refill(i) : ''}${button(`shift:${at}`, 'Move', 'go')}${button(`turn:${at}`, 'Turn')}${button(`drop:${at}`, 'Remove')}</div>`;
    },
    staff() {
      const bare = G.shelves(s).filter((q) => G.stockOf(s, q) < 5), worn = s.holes.filter((h) => h.wear > 15), fix = s.holes.reduce((n, h) => n + G.mendCost(s, h), 0), fill = G.shelves(s).reduce((n, q) => n + (G.SHELF - G.stockOf(s, q)) * G.unit(s, q.k), 0);
      return `<h2>Staff</h2>${Object.entries(G.STAFF).map(([k, q]) => `<div class="row"><div><b>${q.name}${q.most ? '' : 's'}: ${s.staff[k]}</b><small>${q.does} · ${gold(G.wage(s, k))} G a month</small></div><div style="flex:none;display:grid;gap:4px">${button(`hire:${k}`, 'Hire', 'go', q.most && s.staff[k] >= q.most ? 'One is enough' : '')}${button(`dismiss:${k}`, 'Let go', '', s.staff[k] ? '' : 'Nobody to let go')}</div></div>`).join('')}
        <p>Wages are ${gold(G.payroll(s))} G and upkeep ${gold(G.upkeep(s))} G a month. Both rise with each star.</p>
        <h3>To do</h3><div class="row"><div><b>${worn.length ? `${worn.length} worn hole${worn.length > 1 ? 's' : ''}` : 'The turf is in good shape'}</b><small>Golfers pay less for bare patches</small></div>${button('mendall', `Mend, ${gold(fix)} G`, '', fix < 1 ? 'Nothing to mend' : '')}</div>
        <div class="row"><div><b>${bare.length ? `${bare.length} shop${bare.length > 1 ? 's' : ''} running low` : 'The shelves look fine'}</b><small>Empty shops sell nothing</small></div>${button('fillall', `Restock, ${gold(fill)} G`, '', fill < 1 ? 'The shelves are full' : '')}</div>`;
    },
    send() {
      const c = G.CONTESTS.find((q) => q.id === pick.id), off = G.barred(s, c), list = s.guests.map((g, i) => [G.player(s, i, true), i, g]).filter((q) => q[2].known).sort((a, b) => b[0].rating - a[0].rating);
      return `<h2>${c.name}</h2><p>Who should play? Rivals are rated about ${Math.min(99, c.skill + (s.won[c.id] || 0) * 3)}. A golfer needs three months to recover afterwards.</p>${off ? `<p><b>${off}</b></p>` : ''}${list.map(([p, i]) => `<div class="row">${face(i)}<div><b>${GUESTS[i].name} · ${p.rating}</b><small>${G.TALENTS[GUESTS[i].talent][0]}${p.tired ? ' · tired, plays worse' : ''}</small></div>${button(`sendas:${c.id}:${i}`, 'Send', p.tired ? '' : 'go', off)}</div>`).join('')}`;
    },
    holes: () => `<h2>Your ${s.holes.length} hole${s.holes.length > 1 ? 's' : ''}</h2>${s.holes.map((h, i) => { const r = G.rate(s, h); return `<div class="row"><div><b>${i + 1}. Par ${r.par}, ${r.yards} yards</b><small>Fee ${G.fee(s, h)} G · turf ${Math.round(100 - h.wear)}% · ${h.best ? `your best ${h.best}` : 'not played yet'}</small></div>${button(`hole:${h.id}`, 'Details')}${button(`play:${h.id}`, 'Play', 'go')}</div>`; }).join('')}<div class="acts">${button('round', `Play all ${s.holes.length}`, 'go')}</div>`,
    members: () => `<h2>Members</h2><p>Joy of 70 makes a guest a member, who pays dues each month.</p>${s.guests.map((g, i) => (g.known ? `<div class="row">${face(i)}<div><b>${GUESTS[i].name}${g.joy >= 70 ? ' ★' : ''}</b><small>${G.TALENTS[GUESTS[i].talent][0]} · joy ${Math.round(g.joy)}${g.life ? ' · member for life' : ''}</small>${gauge(g.joy, 100)}</div>${button(`guest:${i}`, 'Details')}</div>` : '')).join('')}${s.guests.some((g) => !g.known) ? `<p>${s.guests.filter((g) => !g.known).length} more golfers haven’t heard of you. Run a campaign to meet them.</p>` : ''}`,
    promote: () => `<h2>Promote</h2><p>Campaigns bring new golfers, then keep visits brisk for a while.</p>${G.CAMPAIGNS.map((c) => { const off = s.rank < (c.rank || 0) ? `Needs ${'★'.repeat(c.rank)}` : ''; return `<div class="row"><div><b>${c.name}</b><small>${c.cost} G and ${c.hearts} hearts · up to ${c.brings} new golfer${c.brings > 1 ? 's' : ''} · ${c.months} month${c.months > 1 ? 's' : ''}</small></div>${button(`campaign:${c.id}`, off || 'Run', 'go', off)}</div>`; }).join('')}${s.buzz ? `<p>The town is talking for ${s.buzz} more month${s.buzz > 1 ? 's' : ''}.</p>` : ''}`,
    contests: () => `<h2>Contests</h2><p>Five rivals play your holes. Play the round yourself, or choose a golfer to send. Each win makes the next defence harder.</p>${G.CONTESTS.map((c) => { const off = G.barred(s, c); return `<div class="row"><div><b>${c.name}${s.won[c.id] ? ' ★' : ''}</b><small>${c.holes} holes · entry ${gold(c.entry)}&nbsp;G · ${s.won[c.id] ? `defence pays ${gold(c.prize / 4)}` : `first prize ${gold(c.prize)}`}&nbsp;G${off ? `<br>${off}` : ''}</small></div><div style="flex:none;display:grid;gap:4px">${button(`enter:${c.id}`, 'Play it', 'go', off)}${button(`send:${c.id}`, 'Send…', '', off)}</div></div>`; }).join('')}`,
    combos: () => `<h2>Combos ${Object.keys(s.combos).length} of ${G.COMBOS.length}</h2><p>Features that sit together in a 3 × 3 block make a combo. Put one beside a hole to raise its fee. Clubhouse pieces combine within three tiles.</p>${G.COMBOS.map((c) => `<div class="row"><div><b>${s.combos[c.id] ? c.name : '???'}</b><small>${c.hint}</small>${s.combos[c.id] ? `<small>${[c.by && 'Clubhouse', c.near && Object.entries(c.near).map(([k, n]) => `${KINDS[k].name}${n > 1 ? ` ×${n}` : ''}`).join(' + '), c.fee ? `+${Math.round(c.fee * 1.5)} G a round` : `sales +${Math.round((c.boost - 1) * 100)}%`].filter(Boolean).join(' · ')}</small>` : ''}</div></div>`).join('')}`,
    books() {
      const names = { fees: 'Green fees', shops: 'Shops', dues: 'Member dues', prizes: 'Prizes and gifts', upkeep: 'Upkeep', wages: 'Wages', stock: 'Shop stock', repairs: 'Repairs', events: 'Events', building: 'Building', promotion: 'Promotion and entries' }, sum = (b) => Object.keys(names).reduce((n, k) => n + (b[k] || 0), 0);
      return `<h2>Books</h2><table><tr><th></th><th>Now</th><th>Last month</th><th>Year</th></tr>${Object.entries(names).map(([k, n]) => `<tr><td>${n}</td><td>${gold(s.books[k])}</td><td>${s.last ? gold(s.last[k] || 0) : '–'}</td><td>${gold(s.year[k])}</td></tr>`).join('')}<tr class="ours"><td>Total</td><td>${gold(sum(s.books))}</td><td>${s.last ? gold(sum(s.last)) : '–'}</td><td>${gold(sum(s.year))}</td></tr></table><p>Upkeep is ${gold(G.upkeep(s))} G a month.</p>
        <h3>Club ranking</h3><table>${G.ranking(s).map((c, i) => `<tr class="${c.ours ? 'ours' : ''}"><td>${i + 1}. ${c.name}</td><td>${c.score}</td></tr>`).join('')}</table><p>Results are announced at the end of each February.</p>`;
    },
    menu: () => `<h2>Menu</h2><div class="row"><div><b>Free build</b><small>Everything unlocked, no costs, all land. Turning it off keeps the land and unlocks.</small></div>${button('sandbox', s.sandbox ? 'Turn off' : 'Turn on')}</div><div class="row"><div><b>Sound</b></div>${button('sound', sound ? 'Turn off' : 'Turn on')}</div><div class="row"><div><b>Start again</b><small>Deletes this course.</small></div>${button('fresh', 'New course')}</div>
      <h3>Keys</h3><p>Space pauses. 1, 2 and 3 set the speed. WASD moves the view. Right-drag moves it while you build. R turns furniture. Ctrl+Z undoes building. Esc puts a tool down.</p><p>The course saves itself in this browser.</p>`,
    hole() {
      const h = s.holes.find((q) => q.id === pick.id); if (!h) return PAGES.holes();
      const i = s.holes.indexOf(h), r = G.rate(s, h);
      return `<h2>Hole ${i + 1}</h2>${nums(['Par', r.par], ['Yards', r.yards], ['Fee', `${G.fee(s, h)} G`], ['Scenery', r.scenery], ['Challenge', r.challenge], ['Guest average', h.played ? (h.strokes / h.played).toFixed(1) : '–'])}
        <b>Turf ${Math.round(100 - h.wear)}%</b><div class="gauge ${h.wear > 40 ? 'worn' : 'done'}"><i style="width:${100 - h.wear}%"></i></div>${r.same ? `<p><b>Golfers have seen this before.</b> ${r.same} earlier hole${r.same > 1 ? 's are' : ' is'} the same par and nearly the same length, so the fee is ${r.same * 20}% lower. Change the length by 35 yards to fix it.</p>` : ''}
        <p>${r.combos.length ? `Combos: ${r.combos.map((c) => c.name).join(', ')}` : 'No combos yet. Add features within three tiles of the line from tee to flag.'}</p><p>${h.best ? `Your best is ${h.best}, ${G.scoreName(h.best, r.par).toLowerCase()}.` : 'You haven’t played this hole yet.'}</p>
        <div class="acts">${button(`play:${h.id}`, 'Play this hole', 'go')}${button(`tee:${h.id}`, 'Move tee, 40 G')}${button(`cup:${h.id}`, 'Move flag, 40 G')}${button(`mend:${h.id}`, `Mend turf, ${gold(G.mendCost(s, h))} G`, '', h.wear < 1 ? 'In perfect shape' : '')}${button(`close:${h.id}`, 'Close hole')}</div>`;
    },
    guest() {
      const i = pick.i, g = s.guests[i], at = w.on.find((p) => p.i === i), who = GUESTS[i], stat = (k, n) => { const q = G.lesson(s, i, k); return `<div class="row"><div><b>${n} ${Math.floor(g[k])}</b><small>${g[k] > q.cap ? 'Trained past their usual limit' : `Best possible ${q.cap}`}</small>${gauge(g[k], q.cap)}</div>${button(`train:${i}:${k}`, q.why || `Train: ${q.hearts} hearts`, '', q.why)}</div>`; };
      return `<div class="row" style="border:0">${face(i)}<div><h2 style="margin:0">${GUESTS[i].name}</h2><small>${g.visits} visit${g.visits === 1 ? '' : 's'}${at ? ` · ${at.inside || !at.hole ? 'in the clubhouse' : `on hole ${s.holes.findIndex((h) => h.id === at.hole) + 1}`}, ${gold(at.spent)} G spent` : ' · at home'}</small></div></div><p>${who.about}</p><b>Joy ${Math.round(g.joy)}${g.life ? ', a member for life' : ''}</b>${gauge(g.joy)}
        <div class="trait"><b>Talent</b><span>${G.TALENTS[who.talent][0]}. ${G.TALENTS[who.talent][1]}.</span><b>Enjoys</b><span>${G.TASTES[who.taste][0]}. ${G.TASTES[who.taste][1]}.</span><b>Favourite</b><span>${KINDS[who.fav].name}</span></div>
        ${g.request === 1 ? `<h3>Wish ${g.chapter + 1} of 3</h3><p>“${G.wish(s, i).text}”</p>` : g.chapter < 3 ? `<p>Shares wish ${g.chapter + 1} of 3 at ${G.OPENS[g.chapter]} joy.</p>` : ''}${stat('carry', 'Carry')}${stat('control', 'Control')}${stat('putting', 'Putting')}<div class="acts">${button(`you:${i}`, s.you === i ? 'You play as this golfer' : 'Play as this golfer', '', s.you === i ? 'Already chosen' : '')}</div>${g.story.length ? `<h3>Story so far</h3><ul class="story">${[...g.story].reverse().slice(0, 6).map(([m, t]) => `<li><small>${MONTHS[m % 12]}, year ${Math.floor(m / 12) + 1}</small><br>${t}</li>`).join('')}</ul>` : ''}`;
    },
    shop() { const k = KINDS[G.kind(s, pick.x, pick.y)]; if (!k.serves) return PAGES.goals(); const b = G.boost(s, pick.x, pick.y); return `<h2>${k.name}</h2>${nums(['Price', `${Math.round(k.price * b * G.prestige(s))} G`], k.shop ? ['In stock', `${Math.max(0, G.stockOf(s, pick))}/${G.SHELF}`] : ['Upkeep', `${k.up} G`], ['Combo', b > 1 ? `+${Math.round((b - 1) * 100)}%` : '–'])}<p>${k.hint}. Guests look within 16 tiles between holes. Upkeep is ${k.up} G a month.</p>${k.shop ? `<div class="acts">${refill(pick)}</div>` : ''}`; },
    plot() { const no = s.plots[pick.p]; return no ? PAGES.goals() : `<h2>Land for sale</h2><p>12 × 12 tiles, enough for two or three more holes.</p><div class="acts">${button(`buy:${pick.p}`, `Buy for ${gold(G.plotPrice(s))} G`, 'go')}</div>`; },
  };
  let shown = '', held = false;
  function panel(force) {
    const name = pick ? pick.type : tab; $('#panel').hidden = !name || !!play;
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab && !pick);
    if (!name || (held && !force)) return;
    const html = PAGES[name](); if (html === shown) return;
    const focus = document.activeElement?.dataset?.do; $('#page').innerHTML = shown = html; faces($('#page')); if (focus) document.querySelector(`#page [data-do="${focus}"]`)?.focus();
  }
  function refresh() { shown = ''; buildBar(); bar(); panel(true); document.body.classList.toggle('playing', !!play); for (const q of ['#bar', '#purse', '#tabs', '#build', '#tip']) $(q).hidden = !!play; tip(); $('#play').hidden = !play; }
  const open = (next) => { pick = next; tab = null; panel(true); };

  function act(line) {
    const [name, a, b, c3] = line.split(':'), id = +a; let r = null;
    if (name === 'hole') { open({ type: 'hole', id }); const h = s.holes.find((q) => q.id === id), [x, y] = iso((h.tee[0] + h.cup[0]) / 2, (h.tee[1] + h.cup[1]) / 2); want.x = x; want.y = y; }
    else if (name === 'guest') open({ type: 'guest', i: id });
    else if (name === 'play') return beginRound([s.holes.find((h) => h.id === id)]);
    else if (name === 'round') return beginRound([...s.holes]);
    else if (name === 'tee' || name === 'cup') { tool = 'look'; tee = null; moving = { id, part: name }; buildBar(); }
    else if (name === 'close') { remember(); r = G.removeHole(s, id); if (r.ok) { pick = null; tab = 'holes'; } else undo.pop(); }
    else if (name === 'buy') { r = G.buyPlot(s, id); if (r.ok) { undo = []; pick = null; tell('New land', 'Room to build.'); } }
    else if (name === 'campaign') { r = G.campaign(s, a); if (r.ok) tell('The word is out', r.met.length ? `${r.met.join(' and ')} ${r.met.length > 1 ? 'are' : 'is'} on the way.` : 'Regulars will visit more often.'); }
    else if (name === 'expand') { r = G.expand(s); if (r.ok) { undo = []; see(); tell('A bigger clubhouse', `${G.hallSize(s).join(' × ')} tiles to fill.`, 'big'); } }
    else if (name === 'see') return see();
    else if (name === 'furnish') { group = 'Lounge'; pick = null; tab = null; see(); }
    else if (name === 'shift') { tool = 'look'; tee = null; moving = { item: s.hall.items[id] }; turn = moving.item.flip || 0; pick = null; tab = null; buildBar(); }
    else if (name === 'turn') { moving = null; remember(); const i = s.hall.items[id]; r = G.shift(s, i, i.x, i.y, !i.flip); if (r.ok) pick = { type: 'piece', item: r.item }; else undo.pop(); }
    else if (name === 'drop') { moving = null; remember(); r = G.takeAway(s, s.hall.items[id]); pick = null; }
    else if (name === 'train') r = G.train(s, id, b);
    else if (name === 'you') s.you = id;
    else if (name === 'hire') r = G.hire(s, a); else if (name === 'dismiss') r = G.dismiss(s, a); else if (name === 'mend') r = G.mendHole(s, id); else if (name === 'fill') r = G.restock(s, { x: +a, y: +b, k: c3 });
    else if (name === 'mendall') for (const h of [...s.holes].sort((p, q) => q.wear - p.wear)) { const q = G.mendHole(s, h.id); if (q.ok) r = q; else if (!r && h.wear >= 1) r = q; }
    else if (name === 'fillall') for (const q of G.shelves(s)) { const t = G.restock(s, q); if (t.ok) r = t; else if (!r && G.stockOf(s, q) < G.SHELF) r = t; }
    else if (name === 'send') open({ type: 'send', id: a });
    else if (name === 'enter' || name === 'sendas') {
      const c = G.CONTESTS.find((q) => q.id === a); r = G.enterContest(s, c);
      if (r.ok && name === 'enter') return beginRound(r.holes, r);
      if (r.ok) { const i = +b, who = G.player(s, i, true); pick = null; tab = 'contests'; results(r, GUESTS[i].name, r.holes.map((h) => G.simHole(s, h, who).score), i); }
    } else if (name === 'sandbox') sandbox(!s.sandbox);
    else if (name === 'sound') { sound = !sound; write(`${SAVE}-sound`, sound ? 'on' : 'off'); }
    else if (name === 'fresh') ask('Start a new course?', '<p>This deletes the course you have now. There is no way back.</p>', [['Keep this course', null], ['Delete and start again', () => start(G.fresh()), 'go']]);
    if (r && !r.ok) grumble(r.why); else if (r) beep('place');
    refresh(); save();
  }
  /** Something has happened that only you can settle. The club waits for an answer. */
  function event() {
    const v = G.eventView(s); beep('news');
    ask(v.title, `<p>${v.text}</p>`, v.choices.map((c, n) => [`${c.label}${c.cost > 0 ? ` · ${gold(c.cost)} G` : c.cost < 0 ? ` · you get ${gold(-c.cost)} G` : ''}${c.hearts ? ` · ${c.hearts} hearts` : ''}`, () => { const r = G.choose(s, n); if (r.ok) tell(v.title, r.after); refresh(); save(); }, n ? '' : 'go', c.off]));
    box.oncancel = (e) => e.preventDefault(); box.querySelector('.acts').classList.add('list');
  }
  function welcome() {
    delete s.welcome; save(); ask('Bellwick has grown up', `<p>Running the club now takes people. You start with ${s.staff.green} greenkeeper${s.staff.green === 1 ? '' : 's'} and ${s.staff.hand} stall hand${s.staff.hand === 1 ? '' : 's'}; see the <b>Staff</b> tab.</p><p>Turf wears, shelves empty, and now and then something happens that needs your answer.</p><p>Every golfer has a talent, a taste and limits of their own. Click one to get to know them.</p>`, [['Carry on', null, 'go']]);
  }
  /** Brings the clubhouse into view. */
  function see() { const [a, b] = G.hallSize(s); [want.x, want.y] = iso(a / 2, -b / 2); want.x += 40; want.y += 20; }
  function offer(k) {
    const f = KINDS[k], why = G.locked(s, k); if (why !== 'hearts') return grumble(`${f.name}: ${why.toLowerCase()}`); if (s.hearts < f.hearts) return grumble(`${f.name} needs ${f.hearts} hearts`);
    ask(`Unlock the ${f.name.toLowerCase()}?`, `<p>${f.hint}. It takes ${f.hearts} of your ${s.hearts} hearts, then ${gold(f.cost)} G for each one you place.</p>`, [['Not now', null], [`Unlock for ${f.hearts} hearts`, () => { G.unlock(s, k); beep('news'); setTool(k); refresh(); save(); }, 'go']]);
  }
  function ask(title, html, actions) {
    if (box.open) box.close();
    box.innerHTML = `<h2></h2>${html}<div class="acts"></div>`; box.querySelector('h2').textContent = title;
    for (const [label, run, cls, off] of actions) { const b = document.createElement('button'); b.textContent = label; b.disabled = !!off; b.className = cls || ''; b.onclick = () => { box.close(); run?.(); }; box.querySelector('.acts').append(b); }
    box.oncancel = (e) => { if (play || actions.length === 1) e.preventDefault(); }; faces(box); if (!box.open) box.showModal(); box.querySelector('.acts .go')?.focus();
  }
  function results(entry, name, scores, sent) {
    const r = G.settleContest(s, entry, name, scores); G.playedFor(s, sent ?? s.you, entry.contest, r, sent === undefined); beep(r.place === 1 ? 'holed' : 'news');
    const head = `<tr><th></th>${entry.holes.map((h) => `<th>${s.holes.indexOf(h) + 1}</th>`).join('')}<th>Total</th></tr>`;
    ask(r.place === 1 ? `${entry.contest.name}: champion!` : `${entry.contest.name}: place ${r.place}`, `<table>${head}${r.table.map((q) => `<tr class="${q.ours ? 'ours' : ''}"><td>${q.name}</td>${q.scores.map((n) => `<td>${n}</td>`).join('')}<td><b>${q.total}</b></td></tr>`).join('')}</table><p>${r.prize ? `+${gold(r.prize)} G and ${r.hearts} hearts.` : 'No prize this time.'}</p>`, [['Back to the club', () => { refresh(); save(); }, 'go']]);
  }

  // ---- Playing golf
  function beginRound(holes, entry = null) { play = { holes, n: 0, scores: [], entry }; tee = null; moving = null; teeOff(); refresh(); }
  function teeOff() {
    const h = play.holes[play.n], a = Math.random() * Math.PI * 2, m = Math.random() * 12;
    Object.assign(play, { h, from: mid(h.tee), strokes: 0, wind: entryWind(a, m), phase: 'aim', say: null, shot: null }); address();
  }
  const entryWind = (a, m) => [Math.cos(a) * m, Math.sin(a) * m];
  const lieOf = () => G.kindAt(s, ...play.from);
  /** Points at the flag with the club the distance calls for. */
  function address() {
    const cup = mid(play.h.cup), lie = lieOf(); play.angle = Math.atan2(cup[1] - play.from[1], cup[0] - play.from[0]); play.far = Math.max(0.2, span(play.from, cup) + (lie === 'green' ? 0.15 : 0));
    play.own = false; play.phase = 'aim'; choose(); frame();
  }
  function choose() {
    const lie = lieOf(), t = targetPoint(), land = G.kindAt(s, ...t); play.land = land === 'pond' ? 'fairway' : land;
    if (!play.own) play.club = G.pickClub(play.far, lie, play.land);
    const c = G.CLUBS[play.club]; play.max = G.reach(c, 1, lie, play.land); play.need = G.powerFor(c, Math.min(play.far, play.max), lie, play.land); hud();
  }
  const targetPoint = (far = play.far) => [play.from[0] + Math.cos(play.angle) * far, play.from[1] + Math.sin(play.angle) * far];
  function frame() {
    const putt = lieOf() === 'green', t = targetPoint(Math.min(play.far, 8)), [x, y] = iso((play.from[0] + t[0]) / 2, (play.from[1] + t[1]) / 2), z = putt ? Math.max(3, Math.min(6, Math.floor(innerHeight / 165))) : Math.max(1, Math.min(4, Math.floor(Math.min((innerWidth * 0.75) / (Math.min(play.far, 8) * 24 + 90), (innerHeight * 0.5) / (Math.min(play.far, 8) * 15 + 50)))));
    want.x = x; want.y = y + 60 / z; want.z = z;
  }
  const feet = (d) => `${Math.max(1, Math.round(d * 20))} ft`, yards = (d) => `${Math.round(d * 30)} yards`;
  function hud() {
    if (!play) return;
    const r = G.rate(s, play.h), lie = lieOf(), gap = span(play.from, mid(play.h.cup)), total = play.scores.reduce((a, b) => a + b, 0), dist = (d) => (lie === 'green' ? feet(d) : yards(d));
    $('#card').innerHTML = `<small>${play.entry ? play.entry.contest.name : 'Casual round'}${play.holes.length > 1 ? ` · ${play.n + 1} of ${play.holes.length}` : ''}</small><b>Hole ${s.holes.indexOf(play.h) + 1}, par ${r.par}</b>Stroke ${play.strokes + 1} · ${dist(gap)} to the flag<br>Lie: ${KINDS[lie].name}${play.scores.length ? `<br>Total ${total}` : ''}`;
    const c = G.CLUBS[play.club], [wx, wy] = play.wind, [a, b] = iso(wx, wy), mph = Math.round(Math.hypot(wx, wy)); $('#club').textContent = c.name; $('#reach').textContent = `Aim ${dist(Math.min(play.far, play.max))} · full swing ${dist(play.max)}`;
    $('#wind svg').style.transform = `rotate(${Math.atan2(b, a)}rad)`; $('#wind svg').style.opacity = mph ? 1 : 0.2; $('#wind b').textContent = `${mph} mph`;
    $('#want').style.left = `${12 + 86 * play.need}%`; $('#less').disabled = play.phase !== 'aim' || play.club === 0; $('#more').disabled = play.phase !== 'aim' || play.club === G.PUTTER;
    $('#ask').textContent = { aim: lie === 'green' ? 'Aim with the mouse. Arrows on the green show the slope. Click to start.' : 'Aim with the mouse, then click to start the swing.', power: 'Click at the gold mark for the right power.', strike: 'Click on the red mark to hit it straight.', fly: '', done: '' }[play.phase];
    $('#clubs').style.opacity = play.phase === 'aim' ? 1 : 0.5; $('#quit').hidden = play.phase === 'fly' || play.phase === 'done';
  }
  function swap(by) { if (!play || play.phase !== 'aim') return; play.club = Math.max(0, Math.min(G.PUTTER, play.club + by)); play.own = true; choose(); }
  function tap() {
    if (!play || box.open) return;
    if (play.phase === 'aim') { play.phase = 'power'; play.needle = 0; play.up = true; hud(); }
    else if (play.phase === 'power') { play.power = Math.max(0.02, play.needle); play.phase = 'strike'; hud(); }
    else if (play.phase === 'strike') swing(Math.abs(play.needle) < 0.03 ? 0 : Math.max(-1, Math.min(1, play.needle / 0.15)));
  }
  function swing(miss) {
    play.miss = miss; play.shot = G.strike(s, play.h, play.from, play.angle, play.club, play.power, miss, play.wind); play.at = 0; play.heard = 0; play.phase = 'fly'; play.strokes++; beep(G.CLUBS[play.club].putt ? 'putt' : 'hit'); hud();
    if (Math.abs(miss) > 0.5 && !G.CLUBS[play.club].putt) play.note = miss > 0 ? 'Pushed right' : 'Pulled left'; else play.note = miss === 0 ? 'Pure strike' : '';
  }
  function landed() {
    const shot = play.shot, most = G.rate(s, play.h).par * 2; play.shot = null;
    if (shot.end === 'holed') return holeOut(play.strokes, true);
    if (shot.end === 'rest') { play.from = [shot.x, shot.y]; const k = lieOf(); shout(play.note || { green: 'On the green', bunker: 'In the sand', fairway: 'On the fairway' }[k] || KINDS[k].name, !['bunker', 'heather'].includes(k)); } else { play.strokes++; shout(shot.end === 'water' ? 'Splash! One-stroke penalty' : 'Out of bounds. One-stroke penalty', false); }
    if (play.strokes >= most) return holeOut(most, false);
    address();
  }
  const shout = (text, good) => { play.say = { text, good, left: 2 }; };
  function holeOut(score, holed) {
    const h = play.h, r = G.rate(s, h); play.phase = 'done'; play.scores.push(score); hud();
    let extra = '';
    if (holed && (!h.best || score < h.best)) { const hearts = score <= r.par ? 2 + (r.par - score) * 2 : 0; extra = h.best ? 'A new best for this hole.' : 'Your first score here.'; if (hearts) { s.hearts += hearts; extra += ` +${hearts} hearts`; } h.best = score; }
    save();
    const last = play.n === play.holes.length - 1, lines = play.holes.length > 1 ? `<table><tr><th>Hole</th>${play.scores.map((_, i) => `<th>${s.holes.indexOf(play.holes[i]) + 1}</th>`).join('')}<th>Total</th></tr><tr><td>Par</td>${play.scores.map((_, i) => `<td>${G.rate(s, play.holes[i]).par}</td>`).join('')}<td>${play.scores.reduce((a, _, i) => a + G.rate(s, play.holes[i]).par, 0)}</td></tr><tr class="ours"><td>You</td>${play.scores.map((n) => `<td>${n}</td>`).join('')}<td>${play.scores.reduce((a, b) => a + b, 0)}</td></tr></table>` : '';
    const next = []; const entry = play.entry, scores = play.scores;
    if (!last) next.push(['Next hole', () => { play.n++; teeOff(); }, 'go']);
    else if (entry) next.push(['See the results', () => { leave(); results(entry, 'You', scores); }, 'go']);
    else { if (play.holes.length === 1) next.push(['Play it again', () => beginRound(play.holes), 'go']); next.push(['Back to the club', leave, play.holes.length > 1 ? 'go' : '']); }
    setTimeout(() => play && ask(holed ? G.scoreName(score, r.par) + (score <= r.par ? '!' : '') : 'Picked up', `<p>${score} on a par ${r.par}. ${extra}</p>${lines}`, next), 700);
  }
  function leave() { play = null; home(); refresh(); save(); }
  function quit() {
    if (!play) return;
    if (play.entry) return ask('Leave the contest?', '<p>Your holes left to play count as double par.</p>', [['Keep playing', null, 'go'], ['Leave', () => { const e = play.entry, sc = e.holes.map((h, i) => play.scores[i] ?? G.rate(s, h).par * 2); leave(); results(e, 'You', sc); }]]);
    leave();
  }
  function golf(dt) {
    if (play.say && (play.say.left -= dt) <= 0) play.say = null;
    if (box.open) return;
    const pace = G.CLUBS[play.club].putt ? 0.72 : 0.95;
    if (play.phase === 'power') { play.needle += (play.up ? 1 : -1) * dt * pace; if (play.needle >= 1) { play.needle = 1; play.up = false; } if (play.needle <= 0 && !play.up) { play.phase = 'aim'; play.needle = 0; hud(); } }
    else if (play.phase === 'strike') { play.needle -= dt * pace; if (play.needle <= -0.13) swing(-0.9); }
    else if (play.phase === 'fly') {
      const shot = play.shot; play.at += dt * 30;
      while (play.heard < shot.events.length && shot.events[play.heard][0] <= play.at) { const e = shot.events[play.heard++][1]; if (['water', 'tree', 'holed'].includes(e)) beep(e); }
      const p = shot.path[Math.min(shot.path.length - 1, Math.floor(play.at))]; [want.x, want.y] = iso(p[0], p[1], p[2] * 0.5); want.y += 40 / want.z; if (play.at > shot.path.length + 12) landed();
    } else if (play.phase === 'aim') {
      const turn = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), push = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0);
      if (turn || push) { play.angle += turn * dt * 0.5; play.far = Math.max(0.1, Math.min(12, play.far + push * dt * (lieOf() === 'green' ? 0.6 : 2.5))); choose(); }
    }
    const n = play.phase === 'power' || play.phase === 'strike' ? play.needle : 0; $('#needle').style.left = `${12 + 86 * n}%`; $('#fill').style.width = `${86 * (play.phase === 'power' ? n : play.phase === 'strike' ? play.power : 0)}%`;
  }
  function playScene() {
    const e = { time, people: [], balls: [], lines: [], rings: [], quiet: true }, { from, h } = play, shot = play.shot, putt = lieOf() === 'green';
    const lefty = Math.cos(play.angle) - Math.sin(play.angle) < -0.02, o = lefty ? 0.36 : -0.36, back = [from[0] + o, from[1] - o]; let pose = 'aim';
    const soft = G.CLUBS[play.club].putt; if (play.phase === 'power' && !soft && play.needle > 0.12) pose = 'back'; if (play.phase === 'strike' && !soft) pose = play.needle > 0.2 ? 'back' : 'hit'; if (play.phase === 'fly') pose = play.at < 5 || soft ? 'hit' : 'thru'; if (play.phase === 'done') pose = play.scores.at(-1) <= G.rate(s, h).par && Math.floor(time * 5) % 2 ? 'cheer2' : 'cheer1';
    if (soft && play.phase !== 'done') pose = play.phase === 'power' ? (play.needle > 0.06 ? 'puttback' : 'putt') : play.phase === 'strike' ? (play.needle > 0.12 ? 'puttback' : 'putt') : play.phase === 'fly' && play.at < 18 ? 'puttthru' : 'putt';
    e.people.push({ lefty, i: s.you, x: back[0], y: back[1], stride: 0, pose, say: play.say });
    if (shot) { const k = Math.min(shot.path.length - 1, Math.floor(play.at)), p = shot.path[k]; e.balls.push(p); e.focus = p; e.lines.push({ points: shot.path.slice(0, k + 1).map((q) => [q[0], q[1]]), colour: '#ffffff', on: 1, off: 2 }); if (putt) e.noFlag = h.id; } else e.balls.push([...from, 0]);
    if (play.phase !== 'fly' && play.phase !== 'done') {
      const t = targetPoint(Math.min(play.far, play.max)); e.lines.push({ points: [from, t], colour: '#ffffff', on: putt ? 2 : 4, off: putt ? 2 : 4, thick: putt ? 1 : 2 }); e.rings.push({ x: t[0], y: t[1], r: putt ? 0.1 : 0.42, colour: '#e2452e', thick: putt ? 1 : 2, fill: '#ffe36a66' });
      if (play.far > play.max && !putt) e.lines.push({ points: [t, targetPoint()], colour: '#ffffff', on: 1, off: 5 }); e.focus = from;
    }
    if (putt || G.kindAt(s, ...targetPoint(Math.min(play.far, play.max || 9))) === 'green') e.slope = { cup: mid(h.cup), tilt: G.slope(h) };
    return e;
  }

  // ---- Pointer and keys
  const world = (e) => unIso((e.clientX - size[0] / 2) / cam.z + cam.x, (e.clientY - size[1] / 2) / cam.z + cam.y);
  const tile = (e) => world(e).map(Math.floor);
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId); view.focus({ preventScroll: true });
    if (play) { if (e.button === 0) { aim(e); tap(); } return; }
    press = { x: e.clientX, y: e.clientY, cx: want.x, cy: want.y, pan: e.button !== 0 || (tool === 'look' && !moving), moved: false };
    if (!press.pan && KINDS[tool]) { remember(); press.paint = true; paintTo(...tile(e)); }
  });
  function aim(e) { if (play.phase !== 'aim') return; const p = world(e), d = span(play.from, p); if (d < 0.08) return; play.angle = Math.atan2(p[1] - play.from[1], p[0] - play.from[0]); play.far = Math.min(12, d); choose(); }
  view.addEventListener('pointermove', (e) => {
    if (play) return aim(e);
    hover = tile(e); if (!press) return tip();
    const dx = e.clientX - press.x, dy = e.clientY - press.y; if (Math.hypot(dx, dy) > 5) press.moved = true;
    if (press.pan && press.moved) { cam.x = want.x = press.cx - dx / cam.z; cam.y = want.y = press.cy - dy / cam.z; } else if (press.paint) paintTo(...hover);
    tip();
  });
  view.addEventListener('pointerup', (e) => {
    const p = press; press = null; if (!p || play) return;
    if (p.paint) { if (!p.painted) undo.pop(); buildBar(); panel(true); return save(); }
    if (!p.moved && e.button === 2 && indoors()) return spin();
    if (!p.moved && e.button === 0) click(tile(e), world(e));
  });
  view.addEventListener('pointercancel', () => { press = null; }); view.addEventListener('pointerleave', () => { if (!press) hover = null; }); view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (play) return swap(e.deltaY > 0 ? 1 : -1); const a = [(e.clientX - size[0] / 2), (e.clientY - size[1] / 2)], z = Math.max(1, Math.min(6, Math.round(want.z * ratio()) + (e.deltaY > 0 ? -1 : 1))) / ratio(); want.x += a[0] / want.z - a[0] / z; want.y += a[1] / want.z - a[1] / z; want.z = z; cam.x = want.x; cam.y = want.y; }, { passive: false });
  function click([x, y], point) {
    if (moving?.item) { remember(); const r = G.shift(s, moving.item, x, y, turn); if (!r.ok) { undo.pop(); return grumble(r.why); } moving = null; beep('place'); open({ type: 'piece', item: r.item }); refresh(); return save(); }
    if (moving) { remember(); const r = G.moveHole(s, moving.id, moving.part, [x, y]); if (!r.ok) { undo.pop(); return grumble(r.why); } open({ type: 'hole', id: moving.id }); moving = null; beep('place'); refresh(); return save(); }
    if (tool === 'hole') {
      if (!tee) { if (!G.owned(s, x, y) || G.building(G.kind(s, x, y)) || G.pinned(s, x, y)) return grumble('The tee needs clear land you own'); tee = [x, y]; beep('place'); return tip(); }
      remember(); const r = G.addHole(s, tee, [x, y]); if (!r.ok) { undo.pop(); return grumble(r.why); }
      tee = null; tool = 'look'; beep('place'); open({ type: 'hole', id: s.holes.at(-1).id }); refresh(); return save();
    }
    const near = w.on.map((p) => [Math.hypot(p.x - point[0] - 0.6, p.y - point[1] - 0.6), p]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 0.9) return open({ type: 'guest', i: near[1].i });
    if (G.nextSize(s)) { const [u, v] = iso(...G.signpost(s)), [a, b] = iso(...point); if (Math.abs(a - u) < 32 && b - v > -44 && b - v < 4) { tab = 'club'; pick = null; return panel(true); } }
    const thing = y < 1 && (G.itemAt(s, Math.floor(point[0] + 0.45), Math.floor(point[1] + 0.45)) || G.itemAt(s, x, y)); if (thing) return open({ type: 'piece', item: thing });
    if (G.inHall(s, x, y)) return open({ type: 'club' });
    if (!G.inside(x, y)) { pick = null; tab = null; return panel(true); }
    if (!G.owned(s, x, y)) return open({ type: 'plot', p: G.plotOf(x, y) });
    if (KINDS[G.kind(s, x, y)].serves) return open({ type: 'shop', x, y });
    const h = s.holes.map((q) => [G.offLine(x + 0.5, y + 0.5, mid(q.tee), mid(q.cup)).off, q]).sort((a, b) => a[0] - b[0])[0];
    if (h && h[0] < 2.2) return open({ type: 'hole', id: h[1].id });
    pick = null; tab = null; panel(true);
  }
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(), typing = e.target.closest?.('button'); if (box.open || e.altKey) return;
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (!play) { undoLast(); save(); } return; } if (e.ctrlKey || e.metaKey) return;
    if ((k === ' ' || k === 'enter') && !typing && !e.repeat) { e.preventDefault(); return play ? tap() : k === ' ' && setSpeed(speed ? 0 : 1); }
    if (play) { if (k === 'a') swap(-1); if (k === 'd') swap(1); if (k === 'escape') quit(); if (k.startsWith('arrow')) { e.preventDefault(); keys.add(k); } return; }
    if (k === 'escape') { if (moving || tool !== 'look') setTool('look'); else { pick = null; tab = null; panel(true); } } if (k === 'r' && indoors()) spin(); if (k === '1') setSpeed(1); if (k === '2') setSpeed(3); if (k === '3') setSpeed(8); keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  function spin() { turn = turn ? 0 : 1; beep('place'); tip(); }
  const setSpeed = (n) => { speed = n; bar(); };
  addEventListener('pointerdown', () => { held = true; }, true); addEventListener('pointerup', () => { setTimeout(() => { held = false; }); }, true); addEventListener('pointercancel', () => { held = false; }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.do) act(d.do); else if (d.tool) { setTool(d.tool); if (d.tool === 'undo') save(); } else if (d.unlock) offer(d.unlock); else if (d.group) { group = d.group; if (KINDS[tool] && KINDS[tool].group !== group) tool = 'look'; if (b.classList.contains('in')) { const [u, v] = App.toScreen(G.hallSize(s)[0] / 2, -G.hallSize(s)[1] / 2); if (u < 100 || v < 100 || u > innerWidth - 100 || v > innerHeight - 220) see(); } buildBar(); } else if (d.speed) setSpeed(+d.speed); else if (d.tab) { const same = tab === d.tab && !pick; pick = null; tab = same ? null : d.tab; panel(true); }
    else if (b.id === 'shut') { pick = null; tab = null; panel(true); } else if (b.id === 'less') swap(-1); else if (b.id === 'more') swap(1); else if (b.id === 'quit') quit(); else if (b.id === 'spin') spin();
    if (!box.open && !b.closest('#panel')) view.focus({ preventScroll: true });
  });

  // ---- The loop
  function manageScene() {
    const e = { time, grid: tool !== 'look' || !!moving, indoors: indoors(), hide: moving?.item, next: (pick ? pick.type : tab) === 'club' && G.nextSize(s)?.size, tiles: [], lines: [], rings: [] };
    if (pick?.type === 'hole') { const h = s.holes.find((q) => q.id === pick.id); if (h) e.lines.push({ points: [mid(h.tee), mid(h.cup)], colour: '#ffe36a', on: 5, off: 3, thick: 2 }); }
    if (pick?.type === 'plot') e.plot = pick.p;
    if (tool === 'hole' && tee && hover) { const p = G.planHole(s, tee, hover); for (const [x, y, k] of p.cells) e.tiles.push({ x, y, fill: p.ok ? (k === 'green' ? '#d2ee8fcc' : '#a3d266bb') : '#c9442b66' }); e.lines.push({ points: [mid(tee), mid(hover)], colour: p.ok ? '#ffffff' : '#e2452e', on: 5, off: 3, thick: 2 }); }
    if (tee) e.tiles.push({ x: tee[0], y: tee[1], fill: '#fffaf066', line: '#fffaf0' });
    if (hover && indoors()) { const g = { k: moving?.item?.k || tool, x: hover[0], y: hover[1], flip: turn }, ok = !G.fits(s, g, moving?.item), [a, b] = G.sizeOf(g); if (G.inHall(s, ...hover)) { for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) e.tiles.push({ x: g.x + x, y: g.y + y, fill: ok ? '#9be04f99' : '#e2452e99', line: ok ? '#ffffff' : '#e2452e' }); e.ghost = g; } }
    else if (hover && G.inside(...hover) && (tool !== 'look' || moving)) { const ok = G.owned(s, ...hover); e.tiles.push({ x: hover[0], y: hover[1], fill: ok ? '#fffaf055' : '#c9442b55', line: ok ? '#fffaf0' : '#c9442b' }); }
    return e;
  }
  let last = performance.now(), slow = 0, kept = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    const dpr = ratio(); if (size[0] !== innerWidth || size[1] !== innerHeight || size[2] !== dpr) { size = [innerWidth, innerHeight, dpr]; view.width = innerWidth * dpr; view.height = innerHeight * dpr; }
    if (play) golf(dt);
    else if (!box.open && speed) { let left = dt * speed; while (left > 0) { G.tick(w, Math.min(0.05, left)); left -= 0.05; } }
    if (!play && !box.open) { if (s.welcome) welcome(); else if (s.event) event(); }
    while (w.news.length) { const n = w.news.shift(); tell(n.title, n.text, n.big ? 'big' : ''); beep('news'); buildBar(); }
    if (w.monthEnded) { w.monthEnded = false; if (s.money < 0 && !s.sandbox) tell('In the red', 'You can’t build until you’re back above zero. Close a shop or clear some tiles to cut upkeep.', 'bad'); save(); }
    if (!play) { const m = (dt * 620) / want.z; if (keys.has('a') || keys.has('arrowleft')) want.x -= m; if (keys.has('d') || keys.has('arrowright')) want.x += m; if (keys.has('w') || keys.has('arrowup')) want.y -= m; if (keys.has('s') || keys.has('arrowdown')) want.y += m; }
    const ease = 1 - Math.exp(-dt * (play ? 5 : 12)); for (const k of ['x', 'y']) cam[k] += (want[k] - cam[k]) * ease; cam.z = Math.max(1, Math.round(want.z * ratio())) / ratio(); // whole pixels only
    G.scene(ctx, size, cam, w, play ? playScene() : manageScene());
    if (now - slow > 250) { slow = now; bar(); panel(); if (now - kept > 5000) { kept = now; save(); } }
    requestAnimationFrame(loop);
  }
  addEventListener('pagehide', save);
  globalThis.App = { get s() { return s; }, get w() { return w; }, get play() { return play; }, cam, want, act, tap, swing, tell, start, setTool, toScreen: (x, y, z = 0) => { const [a, b] = iso(x, y, z); return [(a - cam.x) * cam.z + size[0] / 2, (b - cam.y) * cam.z + size[1] / 2]; } };
  if (!read(SAVE) || !s.month && !s.clock) tab = 'goals';
  refresh(); faces(document); document.fonts?.load('20px "Jersey 15"'); requestAnimationFrame(loop);
  if (!read(`${SAVE}-met`)) { write(`${SAVE}-met`, '1'); ask('Welcome to Bellwick', '<canvas class="face" data-face="0"></canvas><canvas class="face" data-face="1"></canvas><canvas class="face" data-face="2"></canvas><canvas class="face" data-face="3"></canvas><p>Your club has one plain hole and four loyal golfers. Build a course worth the walk.</p><p><b>Build</b> holes, then dress them with water, sand, trees and flowers. Prettier, trickier holes charge more.</p><p><b>Mind the money.</b> Turf wears, shelves empty and stars raise wages, so hire help from the Staff tab when you can afford it.</p><p><b>Look after guests</b> with drinks and benches between holes, and furnish the clubhouse with stalls, tables and plants. Happy guests give hearts and make wishes.</p><p><b>Play</b> any hole you’ve built: click it, then press Play this hole.</p>', [['Start building', null, 'go']]); }
})();
