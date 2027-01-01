// Friendships and rivalries. They grow from time spent near each other, from -100 to 100.
(() => {
  const G = globalThis.G, { GUESTS } = G, FRIEND = 50, RIVAL = -50;
  // Pairs who were never going to get on, and pairs who were always going to. Numbers are places in GUESTS.
  const SPARKS = ['3-8', '6-7', '1-10', '0-9', '4-5', '2-13'], KIN = ['1-7', '3-11', '9-10', '0-12', '4-6', '2-5', '8-11', '12-13'];
  const pair = (i, j) => (i < j ? `${i}-${j}` : `${j}-${i}`), bond = (s, i, j) => s.bonds[pair(i, j)] || 0;
  const warmth = (i, j) => { const k = pair(i, j); if (SPARKS.includes(k)) return -1; if (KIN.includes(k)) return 1.1; if (G.isTown(i) || G.isTown(j)) return GUESTS[i].group !== undefined && GUESTS[i].group === GUESTS[j].group ? 0.3 : (i * 7 + j * 3) % 9 ? 0.03 : 0.2; return (GUESTS[i].taste === GUESTS[j].taste ? 0.4 : 0.15) * ((i * 7 + j * 3) % 4 ? 1 : 0.3); };
  const among = (s, i, test) => s.guests.map((g, j) => j).filter((j) => j !== i && s.guests[j].known && test(bond(s, i, j)));
  const friends = (s, i) => among(s, i, (n) => n >= FRIEND), rivalsOf = (s, i) => among(s, i, (n) => n <= RIVAL);
  const cheer = (g, n) => { g.joy = Math.max(g.life ? 70 : 0, Math.min(100, g.joy + n)); };
  /** Changes a bond and returns news when it turns into something. */
  function warm(s, i, j, n) {
    const k = pair(i, j), was = s.bonds[k] || 0, now = Math.max(-100, Math.min(100, was + n)), [a, b] = [GUESTS[i].name, GUESTS[j].name]; s.bonds[k] = Math.round(now * 100) / 100;
    if (was < FRIEND && now >= FRIEND) { G.note(s, i, `Became friends with ${b}`); G.note(s, j, `Became friends with ${a}`); if (G.isTown(i) && G.isTown(j)) return []; s.hearts += 2; G.moment(s, `${a} and ${b} become friends, the first at Bellwick`, 'friends'); return [{ title: `${a} and ${b} are friends`, text: 'They’ll try to visit together · +2 hearts' }]; }
    if (was > RIVAL && now <= RIVAL) { G.note(s, i, `Started a rivalry with ${b}`); G.note(s, j, `Started a rivalry with ${a}`); return [{ title: `${a} and ${b} are rivals`, text: 'When one wins a cup, the other will practise all night.' }]; }
    return [];
  }
  /** Once a second of play: golfers near each other get to know each other. */
  function mingle(w) {
    const s = w.s; for (let a = 0; a < w.on.length; a++) for (let b = a + 1; b < w.on.length; b++) { const p = w.on[a], q = w.on[b]; if (Math.hypot(p.x - q.x, p.y - q.y) < 2.6) w.news.push(...warm(s, p.i, q.i, warmth(p.i, q.i) * 1.1)); }
  }
  /** Friends on the course cheer a golfer up. Rivals do the opposite. */
  const company = (w, i) => { let n = 0; for (const q of w.on) if (q.i !== i) { const b = bond(w.s, i, q.i); if (b >= FRIEND) n += 3; else if (b <= RIVAL) n -= 2; } return Math.max(-4, Math.min(6, n)); };
  /** A friend who hears you're going may come along. */
  function fetch(s, i) { for (const j of friends(s, i)) { const g = s.guests[j]; if (g.away > 2.5 && !g.out && G.random(s) < 0.5) { g.away = 1 + G.random(s) * 1.2; return; } } }
  /** What a contest does to the people who care: our golfer, their friends and rivals, and the rival who keeps beating them. */
  function aftermath(s, i, c, r) {
    if (!r.table) return [];
    const g = s.guests[i], name = GUESTS[i].name, says = [], first = r.table[0], at = (who) => r.table.findIndex((q) => q.name === who) + 1; g.feud = g.feud || {};
    if (g.nemesis && at(g.nemesis) > r.place) { says.push(`${name} has finally beaten ${g.nemesis}! +5 hearts`); G.note(s, i, `Finally beat ${g.nemesis}, at the ${c.name}`); s.hearts += 5; G.moment(s, `${name} finally beats ${g.nemesis} at the ${c.name}`, `beat${i}`); cheer(g, 15); g.feud[g.nemesis] = 0; g.nemesis = ''; }
    else if (!first.ours && !g.nemesis && (g.feud[first.name] = (g.feud[first.name] || 0) + 1) >= 2) { g.nemesis = first.name; says.push(`${first.name} has won in front of ${name} twice now. This is personal.`); G.note(s, i, `Swore to beat ${first.name}`); }
    if (r.place === 1) {
      for (const j of friends(s, i)) cheer(s.guests[j], 8);
      for (const j of rivalsOf(s, i)) { const q = s.guests[j], k = ['carry', 'control', 'putting'].sort((a, b) => q[a] - q[b]).find((n) => q[n] < GUESTS[j].caps[n]); if (!k) continue; q[k] = Math.min(GUESTS[j].caps[k], q[k] + 2); G.note(s, j, `Practised all night after ${name} won the ${c.name}`); says.push(`${GUESTS[j].name} saw it all, and went straight to practise. +2 ${k}`); }
    }
    return says;
  }
  Object.assign(G, { bond, warm, mingle, friends, rivalsOf, company, fetch, aftermath });
})();
