/* Plays the game with real touches at iPhone sizes, in Edge or Chrome without a window. Run before every push: node phone.cjs
   Add part of a name to run fewer: node phone.cjs upright. Pictures go to the folder named in PICTURES. It needs Node 22.
   It can't stand in for Safari or for a real phone, only catch what breaks everywhere. */
const { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { pathToFileURL } = require('node:url');
const PHONES = [ // name, width, height, [top, right, bottom, left] kept clear, inside the iOS app?
  ['app upright', 393, 852, [59, 0, 34, 0], true], ['app sideways', 852, 393, [0, 59, 21, 59], true], ['small upright', 375, 667, [0, 0, 0, 0], false], ['small sideways', 667, 375, [0, 0, 0, 0], false],
];
const BROWSER = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(w, h, [top, right, bottom, left], inApp) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bellwick-')), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--mute-audio', `--user-data-dir=${dir}`, `--window-size=${w},${h}`, 'about:blank'], { env, stdio: 'ignore' }), file = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !(fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('\n')); i++) await sleep(100);
  const list = await (await fetch(`http://127.0.0.1:${fs.readFileSync(file, 'utf8').split('\n')[0]}/json`)).json(), ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const wait = {}, errors = [], outside = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data), p = m.params; if (m.id) { wait[m.id](m); delete wait[m.id]; } else if (m.method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text); else if (m.method === 'Network.requestWillBeSent' && !/^(file|data|blob|about):/.test(p.request.url)) outside.push(p.request.url); };
  const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => { const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw Error(`${expression.slice(0, 90)}: ${r.exceptionDetails.exception?.description}`); return r.result.value; };
  for (const d of ['Runtime', 'Page', 'Network']) await send(`${d}.enable`);
  if (inApp) await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.webkit = { messageHandlers: { bellwickExport: { postMessage() {} } } };' });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } });
  await send('Page.navigate', { url: pathToFileURL(path.join(__dirname, 'index.html')).href }); for (let i = 0; i < 100 && !(await run('document.readyState === "complete" && !!globalThis.App').catch(() => false)); i++) await sleep(100); await sleep(500);
  const touch = (type, ...points) => send('Input.dispatchTouchEvent', { type: `touch${type}`, touchPoints: points.map(([x, y], n) => ({ x, y, id: n })) }), tap = async (x, y) => { await touch('Start', [x, y]); await touch('End'); await sleep(120); };
  const press = async (q) => { const p = await run(`(() => { const e = ${q.startsWith('=') ? `[...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.trim().startsWith(${JSON.stringify(q.slice(1))}))` : `document.querySelector('${q}')`}; if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!p) throw Error(`no ${q}`); await tap(...p); await sleep(150); };
  return { run, send, touch, tap, press, errors, outside, picture: async (name) => { if (!process.env.PICTURES) return; fs.mkdirSync(process.env.PICTURES, { recursive: true }); fs.writeFileSync(path.join(process.env.PICTURES, `${name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }, close: async () => { await send('Browser.close'); app.kill(); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* the browser is still letting go of it */ } } };
}

/** Anything on screen that covers something else, or sits where the phone or the app keeps its own things. */
/** The band behind the hole number runs under the notch on purpose, so for the header the words, face and pills are measured. */
const CROWDED = (within, insets, app) => `(() => { const INSIDE = (e) => { const q = [...e.querySelectorAll('span, #who, .pill')].map((x) => x.getBoundingClientRect()).filter((x) => x.width); return { left: Math.min(...q.map((x) => x.left)), top: Math.min(...q.map((x) => x.top)), right: Math.max(...q.map((x) => x.right)), bottom: Math.max(...q.map((x) => x.bottom)) }; }, [t, r, b, l] = ${JSON.stringify(insets)}, list = [...document.querySelectorAll('${within}')].filter((e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(); return q.width && c.visibility !== 'hidden' && +c.opacity > 0.1 && !['tags', 'cheer', 'play', 'news', 'tip', 'what'].includes(e.id); }).map((e) => [e.id || e.className, e.id === 'head' ? INSIDE(e) : e.getBoundingClientRect()]), bad = [];
  ${app ? "if (!list.some(([id]) => id === 'save')) list.push(['save', document.querySelector('#save').getBoundingClientRect()]);" : ''}
  list.forEach(([n, a], i) => { if (a.left < l - 1 || a.top < t - 1 || a.right > innerWidth - r + 1 || a.bottom > innerHeight - b + 1) bad.push(n + ' is out of bounds'); for (const [m, c] of list.slice(i + 1)) if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) bad.push(n + ' over ' + m); }); return bad.join(', '); })()`;

async function check([name, w, h, insets, inApp]) {
  const b = await open(w, h, insets, inApp), { run, touch, tap, press } = b, lines = []; let bad = 0; const ok = (what, good, more = '') => { if (!good) bad++; lines.push(`${good ? 'ok  ' : 'BAD '} ${name}: ${what}${good || !more ? '' : ` (${more})`}`); };
  const shot = (n) => b.picture(`${name} ${n}`), at = (x, y) => run(`App.toScreen(${x} + 0.5, ${y} + 0.5)`), go = async (x, y) => { await run(`(() => { const [a, c] = App.toScreen(${x} + 0.5, ${y} + 0.5), k = App.cam.z; App.want.x += (a - innerWidth / 2) / k; App.want.y += (c - innerHeight / 2) / k; App.cam.x = App.want.x; App.cam.y = App.want.y; })()`); await sleep(80); return at(x, y); };
  /** Everything in reach while playing, in the view we think we're in and with no window over it. */
  /** Map view has a button for each of these. In 3D they are in the menu. */
  const ICON = { '#dim': 'map', '#save': 'save', '#quit': 'leave' }, menu = async (id) => { if (!(await run("document.body.classList.contains('solid') && !!App.play"))) return press(id); await press('#more'); await press(`#box .acts .${ICON[id]}`); await sleep(250); };
  const clear = async (what, view) => { const wrong = await run(`document.querySelector('#box').open ? 'a window is open: ' + document.querySelector('#box').innerText.slice(0, 30) : !App.play ? 'not playing' : document.body.classList.contains('solid') !== ${view === '3D'} ? 'not in ${view}' : ''`), c = wrong || (await run(CROWDED('#play > *, #eyes > *', insets, inApp && view !== '3D'))) || (await run(CROWDED('#swing > *', insets, false))); ok(`${what} keeps clear in ${view}`, !c, c); await shot(`${what} ${view}`); };
  try {
    // A new player's first choice. The practice range has panels of its own
    await press('=Try a few shots'); await sleep(1200);
    const reached = (id) => run(`(() => { const b = document.querySelector('${id}'), r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 40 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`);
    { const button = await reached('#more'); await press('#more'); const shown = await reached('#box .acts .save'), fits = await run("(() => { const r = document.querySelector('#box').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.querySelector('#box').scrollHeight <= document.querySelector('#box').clientHeight + 1; })()"); await press('#box .acts .save'); ok('Save is in the menu during play', button && shown && fits && await run("App.play.phase === 'aim' && !document.querySelector('#box').open && !!document.querySelector('#news .saved')"), `${button} ${shown} ${fits}`); await sleep(2700); }
    for (const view of ['3D', 'map view']) { if (view === 'map view') { await menu('#dim'); await sleep(400); if (inApp) ok('Save stays reachable on the map', await reached('#save')); } await clear('the range', view); await press('#details'); await clear('the range with its options open', view); await press('#details'); }
    await menu('#dim'); await sleep(500);
    await tap(w / 2, h / 2);
    ok('flick is the only default and a tap does not start Timing', await run(`App.play.phase === 'aim' && document.querySelector('#pad').offsetWidth > 0 && !/Flick|Timing|Pull back/i.test([...document.querySelectorAll('#play > :not(#hint)')].map((e) => e.innerText).join())`));
    ok('the first lesson shows before the first swing', await run("!document.querySelector('#hint').hidden && document.querySelector('#hint').innerText.includes('Pull the ball down')"));
    const cleanMeter = () => run("!document.querySelector('#gauge').textContent.trim() && document.querySelector('#gwant').getBoundingClientRect().width > 0");
    ok('the swing meter shows a target without distances', await cleanMeter());
    // Every club by touch, and a look around that comes back to the same shot
    const pick = async (i) => {
      if (await run(`App.play.club === ${i}`)) return;
      const selector = `[data-club="${i}"]`;
      if (await run(`!!document.querySelector('${selector}')`)) await press(selector);
      else { await press('#bag .on'); await press(`#box .acts button:nth-child(${i + 1})`); }
    };
    const bag = [];
    for (let i = 4; i >= 0; i--) {
      await pick(i);
      bag.push(await run('App.play.club + ":" + document.querySelector("#club").textContent'));
    }
    ok('all five clubs can be picked, each for its own distance', bag.map((q) => q[0]).join('') === '43210' && new Set(bag.map((q) => q.split(':')[1])).size > 2, bag.join(' '));
    await press('#bag button:first-child');
    ok('the three-club selector wraps from driver to putter', await run(`App.play.club === G.PUTTER && document.querySelectorAll('#bag button').length === 3 && document.querySelector('#bag button:nth-child(2)').classList.contains('on')`));
    await press('#bag button:last-child');
    const same = () => run('[App.play.angle, App.play.far, App.play.club].join()'), aim = await same(); await press('#look'); await sleep(900); await clear('looking around', '3D'); const gazeAt = () => run('App.deck.view.f.map((n) => n.toFixed(2)).join()'), eye = await gazeAt(); await touch('Start', [w / 2, h / 2]); for (let i = 1; i < 8; i++) await touch('Move', [w / 2 + i * 14, h / 2]); await touch('End'); await sleep(300); ok('a finger turns your head', eye !== (await gazeAt()));
    await press('[data-gaze="green"]'); await sleep(900); await clear('a look at the green', '3D'); await press('[data-gaze="back"]'); await sleep(300); ok('and the shot is as you left it', (await same()) === aim && !(await run("document.body.classList.contains('looking')")));
    // The flick itself: across for bend, slow or quick for spin
    const flick = async (across, speed) => { for (let i = 0; i < 90 && (await run('App.play.phase')) !== 'aim'; i++) { await run('if (App.play.phase === "fly") App.play.at = 9999; 0'); await sleep(60); } await pick(2); await sleep(80); const [x, y] = await run("(() => { const q = document.querySelector('#pad').getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; })()"), down = Math.min(102, (h - insets[2] - y) * 0.8); await touch('Start', [x, y]); for (let i = 1; i <= 8; i++) { await touch('Move', [x - (across * down * i) / 8, y + (down * i) / 8]); await sleep(12); } await sleep(120); const seen = await run('App.play.curl'), t = Date.now(); let up = 0; while (up < down) { await sleep(8); up = Math.min(down, (Date.now() - t) * speed); await touch('Move', [x - across * down + across * up, y + down - up]); } await touch('End'); await sleep(60); return [seen, ...(await run('[App.play.shot?.curl ?? null, App.play.shot?.spin ?? null]'))].map((n) => (n === null ? null : +n.toFixed(2))); };
    const slow = await flick(0, 0.55), right = await flick(0.45, 1.6), left = await flick(-0.45, 1.6), quick = await flick(0, 9); ok('a flick across bends the ball, and shows it first', right[0] > 0.2 && right[1] > 0.2 && left[0] < -0.2 && left[1] < -0.2 && slow[1] === 0, JSON.stringify({ right, left, slow })); ok('a quick flick spins more than a slow one', quick[2] > slow[2] + 0.5, JSON.stringify({ quick, slow }));
    const ironTrail = await run(`(async () => {
      const deck = App.deck, draw = deck.draw;
      let trail = false;
      deck.draw = (s, e, dt) => {
        draw(s, e, dt);
        if (e.trail?.length > 1) trail = !e.puttAim && e.trail.at(-1).every((v, i) => v === e.ball[i]) && e.trail.length < e.shot.path.length;
      };
      try {
        while (App.play.phase === 'fly' && App.play.at < 8) await new Promise(requestAnimationFrame);
        return trail;
      } finally { deck.draw = draw; }
    })()`);
    ok('an iron still leaves a 3D trail up to the moving ball', ironTrail);
    for (let i = 0; i < 90 && (await run('App.play.phase')) !== 'aim'; i++) { await run('if (App.play.phase === "fly") App.play.at = 9999; 0'); await sleep(60); }
    await pick(3);
    const launch = await run(`(async () => {
      const deck = App.deck, draw = deck.draw, p = App.play, frame = () => new Promise(requestAnimationFrame);
      let top = Infinity;
      deck.draw = (s, e, dt) => {
        draw(s, e, dt);
        if (!e.ball || e.at < 0) return;
        const [x, y, z] = e.ball, point = deck.spot(x, deck.ground(x, y) + z, y);
        top = Math.min(top, point ? point[1] : -1);
      };
      try {
        App.hit(1, 0);
        while (p.phase === 'fly' && p.at < 25) await frame();
        return top;
      } finally { deck.draw = draw; if (p.phase === 'fly') p.at = 9999; }
    })()`);
    ok('a full wedge stays below the top edge through launch and follow', launch > insets[0] + 8, String(launch));
    await sleep(300);
    await run(`document.querySelector('[data-range="lie:green"]').click()`); await sleep(900);
    await shot('putt address');
    const follow = await run(`(async () => {
      const deck = App.deck, { draw, plan } = deck, start = deck.view.eye.slice();
      let clear = true, preview = false, trace = false, guide = false, visible = true, onMap = true, moved = false;
      deck.draw = (s, e, dt) => {
        draw(s, e, dt);
        clear &&= !e.lines?.length && !e.rings?.length && !e.trail?.length;
        if (!e.ball) guide ||= e.puttAim > 0;
        else if (e.at >= 0) clear &&= !e.puttAim;
        if (!e.ball) return;
        const [x, y, z] = e.ball, p = deck.spot(x, deck.ground(x, y) + z, y);
        visible &&= !!p && p[0] > 0 && p[0] < innerWidth && p[1] > 0 && p[1] < innerHeight;
        if (e.at > 15 && !e.sunk && Math.hypot(deck.view.eye[0] - start[0], deck.view.eye[2] - start[2]) > 0.5) moved = true;
      };
      deck.plan = (c, s, e) => {
        const world = plan(c, s, e);
        if (!e.ball) preview ||= e.lines?.[0]?.points.length > 1 && e.rings.length > 0;
        else {
          trace ||= e.lines?.[0]?.points.length > 1 && e.lines[0].points.length < App.play.shot.path.length;
          const origin = world(0, 0), inside = ([x, y]) => {
            const dx = x - origin[0], dy = y - origin[1], dot = dx * (e.ball[0] - origin[0]) + dy * (e.ball[1] - origin[1]);
            return dot > 0 && dot < dx * dx + dy * dy;
          };
          onMap &&= inside(world(c.width, 0)) && inside(world(0, c.height));
        }
        return world;
      };
      const frame = () => new Promise(requestAnimationFrame);
      try {
        App.play.angle += 0.002; for (let i = 0; i < 20 && !preview; i++) await frame(); App.hit(1, 0); // the map is only drawn again when something on it moves
        while (App.play.phase === 'fly' && App.play.at < 42) await frame();
        return { clear, preview, trace, guide, visible, onMap, moved };
      } finally { deck.draw = draw; deck.plan = plan; }
    })()`);
    ok('a putt shows a 3D guide before contact and no line while rolling', follow.guide && follow.clear, JSON.stringify(follow));
    ok('the minimap shows the preview and tracks the shot even past the hole', follow.preview && follow.trace && follow.onMap, JSON.stringify(follow));
    ok('the camera follows a rolling putt and keeps it in view', follow.visible && follow.moved, JSON.stringify(follow));
    await shot('putt follow');
    await run('App.play.at = 9999; 0'); await sleep(300);
    for (const feet of [10, 11]) {
      const result = await run(`(async () => {
        const p = App.play, deck = App.deck, [x, y] = G.mid(p.h.cup), frame = () => new Promise(requestAnimationFrame);
        p.from = [x, y + ${feet} / 20]; p.far = ${feet} / 20; p.angle = -Math.PI / 2;
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'5', bubbles:true})); deck.cut(); await frame(); await frame();
        const camera = () => [...deck.view.eye, ...deck.spot(x, deck.ground(x, y), y)].join();
        const start = camera(), draw = deck.draw;
        let moved = false, elapsed = 0, contact, drop;
        deck.draw = (s, e, dt) => {
          draw(s, e, dt); elapsed += dt;
          if (e.ball && e.at >= 0) contact ??= elapsed;
          if (e.sunk) drop ??= elapsed;
        };
        try {
          App.hit(0.18, 0);
          while (p.phase === 'fly' && p.at < p.shot.path.length + 10) {
            await frame(); moved ||= start !== camera();
          }
          return { moved, end: p.shot.end, contact, roll: drop - contact, after: elapsed - drop };
        } finally { deck.draw = draw; }
      })()`);
      ok(`${feet} ft putt ${feet === 10 ? 'holds the aiming view through the drop' : 'follows the ball'}`, result.end === 'holed' && result.moved === (feet > 10), JSON.stringify(result));
      ok(`${feet} ft putt slows the roll without slowing the stroke or cup drop`, result.contact < 0.32 && result.roll > 1.25 && result.roll < 1.95 && result.after < 0.55, JSON.stringify(result));
      await shot(`putt ${feet} ft`); await run('App.play.at = 9999; 0'); await sleep(300);
    }
    await menu('#quit'); await sleep(300);
    await run("document.querySelector('#box').close(); delete App.s.welcome; 0"); await sleep(200);
    await press('[data-area="menu"]'); await press('[data-do="timing"]');
    await run("App.act('range'); 0"); await sleep(900);
    await tap(w / 2, h / 2);
    const timing = await run(`[App.play.phase, document.querySelector('#pad').hidden, localStorage.getItem('bellwick-planner-swing')]`);
    ok('Settings enables Timing instead of flick', timing.join() === 'power,true,tap', String(timing));
    await tap(w / 2, h / 2); await tap(w / 2, h / 2);
    ok('three taps finish a Timing swing', await run("App.play.phase === 'fly'"));
    await run('App.play.at = 9999; 0'); await sleep(450);
    await menu('#quit'); await press('[data-do="timing"]');
    ok('turning off Timing restores flick', await run("localStorage.getItem('bellwick-planner-swing') === 'flick'"));
    await press('[data-area="menu"]');
    await run("Object.assign(App.s, { money: 90000, rank: 5, hearts: 500, clock: 0.1 }); App.s.plots.fill(1); App.s.open = Object.keys(G.KINDS); App.s.rev++; document.querySelector('#speed button').click(); 0"); await sleep(300);
    const speeds = () => run(`[...document.querySelectorAll('#speed button:not([hidden])')].map(b => b.dataset.speed).join()`);
    const key = (k) => run(`document.body.dispatchEvent(new KeyboardEvent('keydown', {key:'${k}', bubbles:true}))`);
    const selected = () => run(`document.querySelector('#speed .on').dataset.speed`);
    const header = () => run(CROWDED('#calendar, #sky, #speed, #save, #purse > *', insets, inApp));
    const weeks = await run(`[0, .25, .5, .75, .999].map(t => {
      App.s.clock = t; document.querySelector('[data-speed="0"]').click();
      return document.querySelector('#week').textContent;
    })`);
    ok('the calendar shows four weeks without a seconds timer', weeks.join() === 'Week 1,Week 2,Week 3,Week 4,Week 4' && !(await run("/[0-9]+s/.test(document.querySelector('#calendar').innerText)")), String(weeks));
    await run('App.s.clock = .5'); await press('[data-speed="0"]'); await key(3); await key(8);
    ok('pause freezes the clock and developer keys are off by default', (await run('App.s.clock')) === .5 && (await speeds()) === '0,1,2' && (await selected()) === '0' && !(await header()));
    await key(2); ok('2 selects double speed', (await selected()) === '2'); await press('[data-speed="0"]');
    await press('[data-area="menu"]'); await press('[data-do="devspeed"]');
    const overlap = await header(); await shot('developer speeds');
    ok('Settings reveals developer speeds without crowding Save', (await speeds()) === '0,1,2,3,8' && !overlap, overlap);
    await key(3); const fast = await selected(); await press('[data-speed="8"]'); const fastest = await selected(); await press('[data-do="devspeed"]');
    ok('turning off developer speeds restores normal speed', fast === '3' && fastest === '8' && (await speeds()) === '0,1,2' && (await selected()) === '1');
    await press('[data-speed="0"]'); await press('[data-area="home"]');
    // The office: every place by touch, nothing cut off, and the bar always in reach
    const tabsIn = () => run(CROWDED('#tabs, #panel, #speed, #date, #purse > *', insets, inApp)), lost = []; await shot('home'); for (const a of ['course', 'club', 'people', 'play', 'menu', 'home']) { await press(`[data-area="${a}"]`); for (let i = 0; i < (await run("document.querySelectorAll('#subs button').length || 1")); i++) { if (i) await press(`#subs button:nth-child(${i + 1})`); const q = await run("(() => { const p = document.querySelector('#page'), h = document.querySelector('#panel > header').getBoundingClientRect(), last = document.querySelector('#subs').lastChild?.getBoundingClientRect(), x = document.querySelector('#shut').getBoundingClientRect(); return [document.querySelector('#panel').hidden && 'closed', p.scrollWidth > p.clientWidth + 1 && 'too wide', last && last.right > x.left && 'names run into the close button', p.clientHeight < 120 && 'too short'].filter(Boolean).join(); })()"), c = await tabsIn(); if (q || c) lost.push(`${a} ${i}: ${q} ${c}`); } } ok('every page of the office opens and fits', !lost.length, lost.join('; '));
    await run("const q = G.shelves(App.s)[0]; App.s.stock[q.x + ',' + q.y] = 0; App.act('tab:home'); 0"); await sleep(400); const due = await run("document.querySelector('#due').textContent"); await press('#page [data-do="fillall"]'); await sleep(400); ok('home says what is wrong, and one tap puts it right', +due > 0 && (await run("G.stockOf(App.s, G.shelves(App.s)[0]) === G.SHELF && !document.querySelector('#page [data-do=\"fillall\"]')")), due);
    await press('[data-area="home"]'); ok('a second tap puts the panel away', await run("document.querySelector('#panel').hidden"));
    await press('[data-area="home"]'); await press('[data-tab="goals"]'); await press('[data-area="home"]');
    ok('tapping Home from Goals closes the panel', await run("document.querySelector('#panel').hidden"));
    await press('[data-area="home"]'); await press('#page .todo [data-do="build:hole"]');
    ok('Home opens New hole with tools instead of the bottom bar', await run("App.tool === 'hole' && document.querySelector('#build').offsetWidth > 0 && !document.querySelector('#tabs').offsetWidth && document.querySelector('#panel').hidden"));
    await shot('home build'); await press('#buildToggle');
    ok('Done leaves New hole and restores the bottom bar', await run("App.tool === 'look' && !document.querySelector('#build').offsetWidth && document.querySelector('#tabs').offsetWidth > 0"));
    const crowd = await run(CROWDED('#hud > :not(#bar, #purse), #speed, #date, #purse > *', insets, inApp)); ok('the club screen keeps clear', !crowd, crowd); await shot('club');

    // Building
    const free = await run("(() => { for (let y = 14; y < 50; y++) for (let x = 14; x < 50; x++) { let good = true; for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) if (G.pinned(App.s, x + i, y + j) || G.building(G.kind(App.s, x + i, y + j)) || ['pond', 'rock'].includes(G.kind(App.s, x + i, y + j)) || G.lieAt(App.s, x + i + 0.5, y + j + 0.5) !== 'rough') good = false; if (good) return [x, y]; } })()"), money = () => run('App.s.money'), holes = () => run('App.s.holes.length'), [fx, fy] = free;
    await press('#buildToggle'); await press('[data-group="Shops"]'); await press('#items [data-tool="vending"]'); const shop = await run('App.tool'); let p = await go(fx + 2, fy + 1), before = await money();
    await tap(...p); ok('a tap shows what a shop would do before it costs anything', (await money()) === before && (await run("!document.querySelector('#place').hidden && !document.querySelector('#what').hidden && document.querySelector('#tip').textContent.includes(' G')"))); await shot('preview');
    await press('#place'); ok('the button builds it', (await money()) < before && (await run(`G.kind(App.s, ${fx + 2}, ${fy + 1})`)) === shop);
    await run("App.setTool('hole')"); const n = await holes(); p = await go(fx, fy + 3); await tap(...p); p = await go(fx + 9, fy + 3); await tap(...p); ok('a hole shows its price first', (await holes()) === n && /\d yards/.test(await run("document.querySelector('#tip').textContent")), await run("document.querySelector('#tip').textContent")); await tap(...p); ok('tapping the same spot again builds the hole', (await holes()) === n + 1, await run("document.querySelector('#news').textContent"));
    if (await run("!document.querySelector('#panel').hidden")) await press('#shut'); await run("App.setTool('flowers')"); p = await go(fx + 6, fy); before = await run('App.s.grid.join()'); const from = await run('[App.want.x, App.want.y, App.want.z]'); await touch('Start', p); await touch('Start', p, [p[0] + 60, p[1]]); for (let i = 1; i <= 8; i++) await touch('Move', [p[0] + i * 4, p[1] + i * 5], [p[0] + 60 + i * 12, p[1] + i * 5]); await touch('End'); await sleep(150);
    const to = await run('[App.want.x, App.want.y, App.want.z]'); ok('two fingers move and zoom the map without painting', (await run('App.s.grid.join()')) === before && Math.hypot(to[0] - from[0], to[1] - from[1]) > 5 && to[2] > from[2], `${from} to ${to}`);
    ok('a pinch leaves no hidden stroke', await run("document.querySelector('#confirm').disabled"));
    p = await go(fx + 6, fy); await tap(...p); await shot('flowers preview');
    ok('one finger previews without painting', (await run('App.s.grid.join()')) === before && await run("!document.querySelector('#confirm').disabled"));
    await press('#discard'); ok('cancel leaves the course unchanged', (await run('App.s.grid.join()')) === before);
    await press('#buildToggle'); await press('[data-group="Course"]'); await press('#items [data-tool="pond"]');
    const cash = await money(), price = () => run("document.querySelector('#price').textContent");
    const controls = await run(CROWDED('#draft, #tools, #map, #tabs', insets, inApp));
    ok('the draft controls stay clear of zoom and rotation', !controls, controls);
    await tap(...await go(fx + 5, fy)); await tap(...await go(fx + 6, fy + 1));
    ok('two strokes preview a connected pond and charge nothing', await price() === '90 G' && await money() === cash && (await run('App.s.grid.join()')) === before, await price());
    await shot('pond preview'); await press('#erase'); await tap(...await go(fx + 6, fy + 1));
    ok('erasing also removes an unnecessary connector', await price() === '30 G', await price());
    await press('#confirm');
    ok('confirmation pays once for the edited pond', (await money()) === cash - 30 && await run(`G.kind(App.s, ${fx + 5}, ${fy}) === 'pond' && document.querySelector('#draft').hidden`));
    await run("App.setTool('undo'); 0");
    ok('one undo restores the entire landscape and cash', (await money()) === cash && (await run('App.s.grid.join()')) === before);
    await run("App.setTool('bunker'); 0"); await press('#brushForm');
    p = await go(fx + 6, fy + 1); await touch('Start', p); await touch('Move', await at(fx + 4, fy)); await sleep(150); await touch('End'); await sleep(250); // a finger that lifts at full speed is a fling, and the browser drops the tap after it
    ok('a dragged area waits for confirmation', (await price()) === '120 G' && (await money()) === cash, await price());
    await press('#confirm');
    ok('an area is one purchase', (await money()) === cash - 120);
    await run("App.setTool('undo'); 0"); ok('one undo restores all six tiles', (await run('App.s.grid.join()')) === before && (await money()) === cash);

    // Saving
    await run("App.s.money = 54320; globalThis.exits = 0; window.webkit = { messageHandlers: { bellwickExit: { postMessage: () => exits++ } } }; 0");
    await press('#save');
    ok('Save writes the current slot without exiting', await run("!exits && G.restore(localStorage.getItem('bellwick-planner')).money === 54320"));
    await press('[data-area="menu"]');
    const exit = await run(`(() => {
      const set = Storage.prototype.setItem, leave = document.querySelector('[data-do="exit"]');
      try { Storage.prototype.setItem = () => { throw Error('full'); }; leave.click(); } finally { Storage.prototype.setItem = set; }
      const blocked = !exits; App.s.money = 54319; leave.click(); delete window.webkit;
      return blocked && exits === 1 && G.restore(localStorage.getItem('bellwick-planner')).money === 54319;
    })()`);
    ok('Menu exits only after a successful save', exit); await press('[data-area="menu"]');
    await run("App.s.money = 54321; App.save(); globalThis.out = null; window.webkit = { messageHandlers: { bellwickExport: { postMessage: (j) => { out = j; } } } }; App.act('download'); delete window.webkit; 0"); ok('saves, and hands the app a file that opens again', await run("Object.values(localStorage).some((v) => v.includes('54321')) && !!G.receive(out)"));

    const club = await run('globalThis.club = App.s; globalThis.free = club.sandbox; club.sandbox = true; club.site');
    await press('[data-area="play"]'); await press('[data-tab="tour"]'); await shot('World Tour');
    for (const [site, id, hole, yards] of [['pacific', 'P', 7, 106], ['heron', 'H', 17, 141], ['links', 'L', 11, 174], ['pines', 'W', 9, 175]]) {
      await press(`[data-do="page:${site}"]`); await press('[data-do="tourday:0"]');
      await press(`[data-do="tourhole:${id}:${hole - 1}"]`); await sleep(1200);
      ok(`${site} practice uses the selected flag`, await run(`App.s.site === '${site}' && App.s.day === 0 && App.play.h.yards === ${yards}`));
      if (site === 'heron') {
        const labels = '#head, #over, #grow, #look, #more, #wind, #swing, #pad, #gauge';
        const head = await run(CROWDED(labels, insets, false));
        ok('the distance to the island is at the top, clear of the map', !head && /^\d+ yd to go$/.test(await run("document.querySelector('#stand').lastElementChild.textContent")), head);
        await run('App.saveNow()'); await sleep(400);
        const news = await run(CROWDED(`${labels}, #news > div:last-child`, insets, false));
        ok('the saved message covers no control', !news && await run("!!document.querySelector('#news > div:last-child')?.offsetWidth"), news);
        await shot('island save');
      }
      await clear(`${site} ${hole}`, '3D'); await menu('#quit');
      ok(`leaving ${site} restores the club`, await run("App.s === club && !App.play && club.site") === club);
      await press('[data-tab="tour"]');
    }
    await press('[data-do="page:pacific"]'); await press('[data-do="tourplay:P"]'); await sleep(1200); await press('#rank');
    ok('World Tour actions stay in view as the standings scroll', await run(`(() => {
      const box = document.querySelector('#box'), scores = box.querySelector('.standings'), buttons = [...box.querySelectorAll('button')], r = box.getBoundingClientRect();
      const visible = () => buttons.every(b => { const q = b.getBoundingClientRect(); return q.width && q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom; });
      if (!scores || !box.querySelector('[data-big]') || !visible()) return false;
      scores.scrollTop = scores.scrollHeight;
      return visible() && scores.lastElementChild.getBoundingClientRect().bottom <= r.bottom;
    })()`));
    await press('#box [data-big]'); ok('Scoreboard opens the full standings', await run("!!document.querySelector('#box[open] .leaders .ours')"));
    await press('#box .acts .go'); await menu('#quit'); await press('#box .acts button:last-child'); await press('=Go home for now');
    await run('club.sandbox = free');

    // Playing
    const end = await run("document.querySelector('#hud').getBoundingClientRect().bottom - 4"); await run("App.act('play:' + App.s.holes[0].id)"); await sleep(1200);
    await clear('a hole', '3D');
    await run("(() => { const p = App.play, c = G.mid(p.h.cup); let q; for (let a = 0; a < 6.3; a += 0.3) { q = [c[0] + Math.cos(a) * 0.8, c[1] + Math.sin(a) * 0.8]; if (G.lieAt(App.s, ...q) === 'green') break; } p.shot = { path: [[...q, 0], [...q, 0]], events: [], end: 'rest', x: q[0], y: q[1], club: 4, shape: 0, miss: 0 }; p.at = 99; p.heard = 0; p.phase = 'fly'; })()"); await sleep(2600); await clear('a putt', '3D');
    ok('the putting meter has no feet labels', await cleanMeter());
    const cues = () => run("new Promise(resolve => { const draw = App.deck.draw; App.deck.draw = (s, e, ...rest) => { App.deck.draw = draw; resolve([!!e.heat, !!e.slope, !!document.querySelector('#flight').textContent, document.querySelector('#ask').textContent.includes('Blue is low')]); return draw(s, e, ...rest); }; })");
    await press('#heat'); await clear('a putt without slopes', '3D');
    ok('slopes off hides colours, arrows and advice', (await cues()).every((v) => !v));
    await press('#heat'); ok('slopes on restores all cues', (await cues()).every(Boolean));
    await run("(() => { const p = App.play; p.from = G.mid(p.h.tee); p.strokes = 0; p.shot = { path: [[...p.from, 0], [...p.from, 0]], events: [], end: 'rest', x: p.from[0], y: p.from[1], club: 4, shape: 0, miss: 0 }; p.at = 99; p.phase = 'fly'; })()"); await sleep(1500);
    const [px, py] = await run("(() => { const r = document.querySelector('#pad').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"), full = Math.min(230, (end - py) / 1.1);
    await touch('Start', [px, py]); for (let i = 1; i <= 10; i++) { touch('Move', [px, py + (full * i) / 10]); await sleep(12); } await sleep(150); for (let i = 1; i <= 6; i++) { touch('Move', [px, py + full - i * 12]); await sleep(8); } await touch('End'); await sleep(60);
    const hit = await run('[App.play.phase, App.play.power]'); ok('a full swing fits on the screen', hit[0] === 'fly' && Math.abs(hit[1] - 1) < 0.04, String(hit));
    for (let i = 0; i < 100 && (await run('App.play?.phase')) === 'fly'; i++) await sleep(100); await sleep(300);
    await run("(() => { const g = document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context'); globalThis.gpu = g; g.loseContext(); })()"); await sleep(400); const flat = await run("!document.body.classList.contains('solid') && !!App.play"); await run('gpu.restoreContext()'); await sleep(900); ok('the 3D view comes back after the phone takes it away', flat && (await run("document.body.classList.contains('solid') && !!App.deck")), String(flat)); await shot('again');
    await run("document.querySelector('#quit').click(); [...document.querySelectorAll('#box button')].find((q) => /leave|quit|walk/i.test(q.textContent))?.click(); App.s.month = 2; App.s.played = {}; for (let y = 24; y < 58 && App.s.holes.length < 9; y += 5) for (let x = 6; x < 50; x += 14) G.addHole(App.s, [x, y], [x + 9, y]); App.s.rev++; 0"); await sleep(300);
    ok('May invites us to Heron Marsh', await run("document.querySelector('#box').open && document.querySelector('#box').innerText.includes('Heron Marsh')"));
    await press('=Maybe later');
    await run("for (const q of G.CONTESTS) { App.act('enter:' + q.id); if (App.play) break; }"); await sleep(1200); ok('a contest starts', await run('!!App.play?.entry'));
    const extra = await run(`(async () => { const gl = document.querySelector('#stage').getContext('webgl2'), deck = App.deck, draw = deck.draw, out = {}, wait = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }), look = () => { const b = new Uint8Array(4 * 400), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let n = 0, sum = 0; for (const y of [0.15, 0.4, 0.7, 0.9]) { gl.readPixels(Math.floor(w / 2) - 50, Math.floor(h * y), 100, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); for (let i = 0; i < 400; i++) { sum += b[i]; n++; } } return sum / n; };
      try { for (const rich of [true, false]) { let seen = 0; deck.draw = (s, e, dt) => { draw(s, { ...e, rich, time: 5 }, 1 / 60); seen = look(); }; await wait(4); out[rich ? 'on' : 'off'] = [Math.round(seen), ...deck.view.extras]; } } finally { deck.draw = draw; } out.error = gl.getError(); return out; })()`);
    ok('reflections and glow can be drawn here, and turning them off keeps the same picture', extra.error === 0 && extra.on[2] === extra.on[1] > 0 && extra.off[2] === false && extra.on[0] > 30 && Math.abs(extra.on[0] - extra.off[0]) < 14, JSON.stringify(extra));
    const beats = await run(`(async () => { const deck = App.deck, draw = deck.draw, box = document.querySelector('#box'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0, frames = 0, on = true; const tick = () => { frames++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick); deck.draw = (...a) => { n++; draw(...a); }; const share = async (ms) => { n = frames = 0; const t = performance.now(); await wait(ms); return { each: n / frames, second: Math.round(n * 1000 / (performance.now() - t)) }; }; try { await wait(700); const aim = await share(900); const k = setInterval(() => dispatchEvent(new PointerEvent('pointermove')), 40), touch = await share(600); clearInterval(k); return { aim, touch, phase: App.play?.phase, moving: deck.view.moving, same: App.deck === deck, open: box.open, cut: deck.view.cut?.id || '' }; } finally { on = false; deck.draw = draw; } })()`);
    ok('3D is drawn less often while you only look, and fully when you touch', beats.aim.second > 0 && beats.aim.second <= 35 && beats.touch.each > 0.9, JSON.stringify(beats));
    const sunny = await run(`(async () => { const deck = App.deck, draw = deck.draw, p = App.play, n = p.n, gl = document.querySelector('#stage').getContext('webgl2'), out = [], wait = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }); try { for (const k of [0, p.holes.length - 1]) { p.n = k; let hour; deck.draw = (s, e, dt) => { hour = e.hour; draw(s, e, dt); }; await wait(4); out.push(hour); } } finally { p.n = n; deck.draw = draw; } out.push(gl.getError()); return out; })()`);
    ok('a contest starts in the morning and ends in the evening', JSON.stringify(sunny) === '[0,1,0]', JSON.stringify(sunny));
    const petals = () => run(`(async () => { const deck = App.deck, draw = deck.draw, wait = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }); let seen; deck.draw = (s, e, dt) => { draw(s, { ...e, cover: 0, rich: true }, dt); seen = deck.view.air; }; try { await wait(4); } finally { deck.draw = draw; } return seen; })()`), calm = (value) => b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
    const floating = await petals(); await calm('reduce'); const stilled = await petals(); await calm('no-preference'); ok('asking for less motion stops the petals at once', floating > 0 && stilled === 0 && (await petals()) > 0, `${floating}, ${stilled}`);
    // A real shot with every camera cut, and the result where it covers nothing
    const cutsSeen = await run(`(async () => {
      const deck = App.deck, draw = deck.draw, p = App.play, seen = [], over = []; let lost = 0, litter = 0;
      const c = G.mid(p.h.cup), k = Math.hypot(p.from[0] - c[0], p.from[1] - c[1]); p.from = [c[0] + (p.from[0] - c[0]) * 2.2 / k, c[1] + (p.from[1] - c[1]) * 2.2 / k]; p.angle = Math.atan2(c[1] - p.from[1], c[0] - p.from[0]); p.club = 3;
      deck.draw = (s, e, dt) => { draw(s, e, dt); const id = deck.view.cut?.id || ''; if (e.shot && seen.at(-1) !== id) seen.push(id); if (deck.view.air && ((e.ball && id !== 'strike' && id !== 'face') || e.putt)) litter++; if (e.ball && p.phase === 'fly' && e.at >= 0) { const [x, y, z] = e.ball, q = deck.spot(x, deck.ground(x, y) + z, y); if (!q || q[0] < 0 || q[0] > innerWidth || q[1] < 0 || q[1] > innerHeight) lost++; } };
      try { App.hit(0.75, 0); for (let i = 0; i < 400 && !(p.phase !== 'fly' && p.say); i++) await new Promise(requestAnimationFrame); await new Promise((r) => setTimeout(r, 700)); } finally { deck.draw = draw; }
      const call = document.querySelector('#cheer'), r = call.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth || r.top < 0) over.push('the edge'); for (const q of ['#head', '#rank', '#wind', '#over', '#grow', '#look', '#more', '#heat', '#clubs', '#bag', '#pad', '#gauge']) { const e = document.querySelector(q), o = e?.getBoundingClientRect(); if (o?.width && getComputedStyle(e).visibility !== 'hidden' && o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top) over.push(q); }
      return { seen, lost, litter, over, shown: call.classList.contains('on'), text: call.textContent };
    })()`); await shot('a result');
    ok('nothing floats about while the ball is in the air', cutsSeen.litter === 0, JSON.stringify(cutsSeen));
    ok('a contest shot stays in frame from impact through the chase', cutsSeen.seen.join().includes('strike,chase') && cutsSeen.lost === 0, JSON.stringify(cutsSeen)); ok('the result covers no button, map or distance', cutsSeen.shown && !cutsSeen.over.length, JSON.stringify(cutsSeen)); await sleep(2500); await clear('a contest', '3D');
    await press('#rank'); ok('a contest shows its scores and the menu, all on the screen', await run(`(() => { const b = document.querySelector('#box'), r = b.getBoundingClientRect(); return b.open && b.querySelectorAll('.table .us').length === 1 && b.querySelectorAll('.table .face').length === 6 && r.left >= ${insets[3]} && r.top >= ${insets[0]} && r.right <= innerWidth - ${insets[1]} && r.bottom <= innerHeight - ${insets[2]}; })()`)); await shot('the menu'); await press('#box .acts .go');
    const size = () => run("document.querySelector('#over').getBoundingClientRect().width"), small = await size(); await press('#grow'); await sleep(300); const large = await size(), was = await run('App.play.angle'), spot = await run("(() => { const r = document.querySelector('#over').getBoundingClientRect(); return [r.x + r.width * 0.7, r.y + r.height * 0.35]; })()"); await shot('the map opened'); await tap(...spot); const aimed = await run('App.play.angle'); await press('#grow'); await sleep(300); ok('the map opens, aims by touch and closes again', large > small * 1.5 && aimed !== was && Math.abs((await size()) - small) < 1, [small, large, was, aimed].join());
    await menu('#dim'); await sleep(500); await clear('a contest', 'map view');
    await key(' ');
    ok('map view defaults to flick as well', await run(`App.play.phase === 'aim' && document.querySelector('#hit').hidden && !!document.querySelector('#pad').offsetWidth`));
    await flick(0, 1.6);
    ok('a flick launches a shot on the map', await run("App.play.phase === 'fly'"));
  } catch (e) { ok(`stopped: ${e.message}`, false); await shot('stopped').catch(() => {}); }
  ok('nothing is fetched from outside', !b.outside.length, b.outside.join(' ')); ok('no errors', !b.errors.length, b.errors.join(' ')); await b.close(); return [lines, bad];
}

(async () => {
  process.exitCode = 1; // if the browser dies, Node runs out of work and stops here without a word: that is not a pass
  if (!BROWSER) { console.log('No Edge or Chrome found. Put its path in BROWSER_PATH.'); process.exit(1); }
  const all = await Promise.all(PHONES.filter((p) => p[0].includes(process.argv[2] || '')).map(check)), bad = all.reduce((n, q) => n + q[1], 0); for (const [lines] of all) console.log(lines.join('\n')); process.stdout.write(`${all.reduce((n, q) => n + q[0].length, 0) - bad} passed, ${bad} failed\n`, () => process.exit(bad ? 1 : 0)); // not before it has all been written
})();
