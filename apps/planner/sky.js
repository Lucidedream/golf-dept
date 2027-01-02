// Weather. It follows from the save's own climate number and the month, so the forecast is always right and nothing extra is stored.
(() => {
  const G = globalThis.G;
  // come: how readily golfers visit. soil: how far a ball runs. gust: wind strength. joy: how most golfers feel about it. turf: how fast grass tires. mud: wear from each round.
  const SKIES = {
    sun: { name: 'Clear', come: 1.15, soil: 1, gust: 0.8, joy: 2, turf: 1, mud: 1 }, cloud: { name: 'Cloudy', come: 1, soil: 1, gust: 1, joy: 0, turf: 0.9, mud: 1 },
    wind: { name: 'Windy', come: 0.9, soil: 1, gust: 1.9, joy: -3, turf: 1, mud: 1 }, rain: { name: 'Rain', come: 0.7, soil: 0.55, gust: 1, joy: -7, turf: 0.3, mud: 1.7, wet: true },
    storm: { name: 'Storm', come: 0.25, soil: 0.45, gust: 2.2, joy: -12, turf: 0.6, mud: 2.2, wet: true }, heat: { name: 'Hot', come: 0.9, soil: 1.25, gust: 0.5, joy: -3, turf: 2, mud: 1, dry: true }, frost: { name: 'Frost', come: 0.75, soil: 1.3, gust: 0.9, joy: -4, turf: 0.4, mud: 1.3 },
  };
  const ODDS = { spring: 'sun sun cloud cloud wind rain rain', summer: 'sun sun sun cloud heat heat rain storm', autumn: 'sun cloud cloud wind wind rain rain storm', winter: 'sun cloud cloud wind rain frost frost frost' };
  const split = (q) => Object.values(q).map((z) => z.split(' ')), YEAR = split(ODDS), SPELLS = 3, years = {}, yearOf = (s) => { const q = G.siteOf(s); return q.odds ? (years[s.site] ||= split(q.odds)) : YEAR; };
  /** The golfers' favourite weather, in GUESTS order. It lifts their mood, and their game in a contest. */
  const LIKES = ['sun', 'cloud', 'heat', 'sun', 'cloud', 'rain', 'wind', 'frost', 'wind', 'rain', 'cloud', 'storm', 'heat', 'sun'];
  const mix = (a, b) => { let t = Math.imul((a ^ Math.imul(b + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  /** Three spells for any month. The first month is kind to newcomers. */
  const forecast = (s, month = s.month) => Array.from({ length: SPELLS }, (_, i) => { if (s.range || s.away) return s.weather || 'sun'; if (!month) return i === 1 ? 'cloud' : 'sun'; const list = yearOf(s)[Math.floor((month % 12) / 3)]; return list[Math.floor(mix(s.climate || 1, month * SPELLS + i) * list.length)]; });
  const spell = (s) => Math.min(SPELLS - 1, Math.floor((s.clock || 0) * SPELLS)), skyId = (s) => forecast(s)[spell(s)], sky = (s) => s.conditions || SKIES[skyId(s)];
  const upNext = (s) => (spell(s) < SPELLS - 1 ? forecast(s)[spell(s) + 1] : forecast(s, s.month + 1)[0]);
  const likes = (s, i, weather = skyId(s)) => LIKES[i] === weather || (LIKES[i] === 'storm' && weather === 'rain') || (LIKES[i] === 'rain' && weather === 'storm');
  /** Wind for one hole. Everyone in a contest meets the same wind there. */
  const gust = (s, r = () => G.random(s)) => { const a = r() * Math.PI * 2, m = Math.min(22, r() * 11 * sky(s).gust); return [Math.cos(a) * m, Math.sin(a) * m]; };
  /** Joy a golfer takes from the weather after a hole. */
  const weathered = (s, i) => (likes(s, i) ? 6 : sky(s).joy);

  // ---- Records
  function record(s, h, score, who) { if (h.record && score >= h.record.score) return false; h.record = { score, who, month: s.month }; return true; }
  Object.assign(G, { SKIES, LIKES, forecast, sky, skyId, upNext, likes, gust, weathered, record });
})();
