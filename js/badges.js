// Badges, SlideScore, ranks and county scores, all worked out from a list of reports.
// Change names, steps and points here; nothing else needs to change.
// The first step of a badge counts right away. Every later step counts reviewed reports only (see "wait").
const RANKS = [['Clay', 0], ['Silt', 175], ['Sand', 280], ['Pebble', 450], ['Cobble', 850], ['Boulder', 1300]]; // about 10, 25, 50, 100 and 200 reviewed reports
const BONUS = 1;                         // points for each of type, place and date that the reviewer confirms
const COUNTY = { slide: 5, type: 10 };   // county points per reviewed landslide, and per different type seen there

const isNews = r => r.via === 'news';
const different = list => new Set(list).size;
const yearsOld = r => (Date.now() - new Date(r.date + 'T12:00')) / 31557600000;
const known = r => TYPES.some(t => t.id === r.type && t.id !== 'unsure');
const steps = (...s) => s.map(([n, pts, tag]) => ({ n, pts, tag: tag || String(n) }));
const glyphArt = (id, c, s = 2.7, x = 28, y = 25) => `<g class="g" transform="translate(${x} ${y}) scale(${s})" fill="${c}" color="${c}" stroke="none">${GLYPHS[id]}</g>`;
const INK = '#1f1a1b', LIME = '#c9ec3f', WINE = '#8a1538';

const BADGES = [
  { id: 'safe', name: 'Safety first', how: 'Do the safety check before a report', unit: 'safety check', color: WINE, steps: steps([1, 5, '']), count: l => l.filter(r => !isNews(r)).length,
    art: '<path d="M60 26 86 36V58Q86 80 60 92 34 80 34 58V36Z" fill="#fff"/><path d="M47 58 57 68 74 48" stroke-width="7"/>' },
  { id: 'map', name: 'On the map', how: 'Report landslides you saw yourself', unit: 'reports', color: WINE, steps: steps([1, 10], [10, 25], [25, 50], [50, 100]), count: l => l.filter(r => !isNews(r)).length,
    art: '<path d="M60 92Q38 66 38 48A22 22 0 0 1 82 48Q82 66 60 92Z" fill="#fff"/><circle cx="60" cy="48" r="8" fill="#d1107a"/>' },
  { id: 'news', name: 'News hound', how: 'Share landslides from the news or online', unit: 'stories', color: WINE, steps: steps([1, 5], [10, 15], [50, 50], [100, 100]), count: l => l.filter(isNews).length,
    art: '<path d="M34 34H80V86H40Q34 86 34 80Z" fill="#fff"/><path d="M80 50H88V80Q88 86 82 86"/><path d="M42 45H72" stroke-width="7"/><path d="M42 57H56M42 66H56M42 75H56"/><path d="M62 57H72V75H62Z" fill="#c9ec3f"/>' },
  ...GROUPS.filter(g => g.id !== 'unsure').map(g => {
    const all = TYPES.filter(t => t.group === g.id);
    return { id: 'set-' + g.id, name: { rock: 'Rock solid', slide: 'Slippery slope', flow: 'Go with the flow', ground: 'Shaky ground' }[g.id], how: `Report ${all.map(t => t.name.toLowerCase()).join(all.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1')}`, unit: 'types', color: g.color,
      steps: steps([1, 10, '1st'], [all.length, 25, 'All']), count: l => Math.max(l.some(r => typeOf(r.type).group === g.id) ? 1 : 0, different(l.filter(r => typeOf(r.type).group === g.id && known(r)).map(r => r.type))), art: glyphArt(g.id, '#fff') };
  }),
  { id: 'full', name: 'Full set', how: 'Report all nine landslide types', unit: 'types', wait: true, color: LIME, steps: steps([9, 100, 'All 9']), count: l => different(l.filter(known).map(r => r.type)),
    art: ['rock', 'slide', 'flow', 'ground'].map((g, i) => glyphArt(g, INK, 1.25, i % 2 ? 62 : 28, i > 1 ? 60 : 27)).join('') },
  { id: 'unsure', name: 'Honest shrug', how: 'Choose “not sure” for the type. It’s a real answer', unit: 'report', color: '#6e686a', steps: steps([1, 10, '']), count: l => l.filter(r => !known(r)).length,
    art: '<path class="q" d="M42 46Q42 26 61 26T80 45Q80 56 68 61 61 64 61 73" stroke="#fff" stroke-width="10"/><circle class="g" cx="61" cy="89" r="6" fill="#fff" stroke="none"/>' },
  { id: 'size', name: 'Good measure', how: 'Report landslides of different sizes', unit: 'sizes', wait: true, color: INK, steps: steps([3, 10], [5, 25], [8, 50]), count: l => different(l.filter(r => r.amount && r.amount !== 'Not sure').map(r => r.amount)),
    art: '<path d="M28 72V50H62L70 38H82L90 50V72Z" fill="#c9ec3f"/><path d="M30 50Q44 30 60 50Z" fill="#a89f99"/><circle cx="44" cy="74" r="8" fill="#fff"/><circle cx="76" cy="74" r="8" fill="#fff"/>' },
  { id: 'rain', name: 'Rain gauge', how: 'Report landslides after different kinds of rain, or none', unit: 'kinds', wait: true, color: LIME, steps: steps([3, 10], [6, 25]), count: l => different(l.flatMap(r => r.rain || []).filter(x => x !== 'Not sure')),
    art: '<path d="M46 32H74V80Q74 86 68 86H52Q46 86 46 80Z" fill="#fff"/><path d="M46 60H74V80Q74 86 68 86H52Q46 86 46 80Z" fill="#8fb9c4"/><path d="M66 42H74M66 51H74M32 40 28 50M92 34 88 44M94 56 90 66"/>' },
  { id: 'time', name: 'Time traveler', how: 'Add landslides from years ago', unit: 'years back', wait: true, color: LIME, steps: steps([1, 5, '1+ yr'], [5, 10, '5+ yr'], [10, 15, '10+ yr'], [25, 20, '25+ yr'], [50, 25, '50+ yr']), count: l => Math.floor(Math.max(0, ...l.map(yearsOld))),
    art: '<circle cx="60" cy="58" r="27" fill="#fff"/><path d="M60 42V58L48 64M33 44 32 30M32 46 46 44"/>' },
  { id: 'solid', name: 'Solid ground', how: 'Have reports confirmed: type, place and date all hold up', unit: 'confirmed', wait: true, color: WINE, steps: steps([5, 20], [25, 50], [75, 100]), count: l => l.filter(r => r.confirmed === 3).length,
    art: '<path d="M26 74H94L86 90H34Z" fill="#a89f99"/><circle cx="60" cy="50" r="23" fill="#c9ec3f"/><path d="M49 50 57 59 72 41" stroke-width="7"/>' }
];

// How far along each badge is. "have" is how many steps are earned.
function badgeState(reports) {
  const reviewed = reports.filter(r => r.reviewed);
  return BADGES.map(b => {
    const any = b.count(reports), ok = b.count(reviewed);
    const got = b.steps.map((s, i) => (i || b.wait ? ok : any) >= s.n), have = got.filter(Boolean).length;
    return { ...b, have, now: have || b.wait ? ok : any, next: b.steps[have], points: b.steps.slice(0, have).reduce((t, s) => t + s.pts, 0) };
  });
}
const scoreOf = reports => badgeState(reports).reduce((t, b) => t + b.points, 0) + reports.reduce((t, r) => t + (r.reviewed ? (r.confirmed || 0) * BONUS : 0), 0);
function rankOf(points) { const i = RANKS.findLastIndex(r => points >= r[1]); return { i, name: RANKS[i][0], from: RANKS[i][1], next: RANKS[i + 1] }; }

// A water year starts on October 1 and is named for the year it ends in. County scores start over with each one.
function waterYear(now = new Date()) { const end = now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0); return { name: String(end), start: `${end - 1}-10-01` }; }
const thisWaterYear = reports => reports.filter(r => (r.added || r.date) >= waterYear().start); // goes by when it was reported

// Counties score for where the landslide happened, not where the reporter lives.
function countyScores(reports) {
  const by = {};
  for (const r of reports) if (r.reviewed && r.inCounty) (by[r.inCounty] ||= []).push(r);
  return Object.entries(by).map(([id, l]) => { const types = different(l.filter(known).map(r => r.type)); return { id, label: countyOf(id).label, slides: l.length, types, points: l.length * COUNTY.slide + types * COUNTY.type }; })
    .sort((a, b) => b.points - a.points || a.label.localeCompare(b.label));
}

// A badge picture. The tag at the bottom is the step it stands for.
function badgeArt(b, step, on) {
  const tag = b.steps[step]?.tag, w = tag ? Math.max(34, 16 + tag.length * 10) : 0;
  return `<svg viewBox="0 0 120 128" class="badge ${on ? 'on' : ''}" aria-hidden="true"><path class="hex" d="M60 5 108 32V90L60 117 12 90V32Z" ${on ? `fill="${b.color}"` : ''}/>${on ? `<path d="M60 14 100 37V85L60 108 20 85V37Z" fill="none" stroke="${b.color === LIME ? INK : LIME}" stroke-width="2.500"/>` : ''}<g class="art" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round">${b.art}</g>${tag ? `<g class="tag"><rect x="${60 - w / 2}" y="99" width="${w}" height="26" rx="13"/><text x="60" y="118" text-anchor="middle">${tag}</text></g>` : ''}</svg>`;
}
