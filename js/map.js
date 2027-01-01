// The base map, report markers and the list beside the map.
const narrow = matchMedia('(max-width: 899px)');
const stateLines = topojson.mesh(US_BOUNDARIES, US_BOUNDARIES.objects.states);
const countyLines = topojson.mesh(US_BOUNDARIES, US_BOUNDARIES.objects.counties, (a, b) => a !== b);
const LOWER_48 = [[24.5, -125], [49.4, -66.9]], WEST = [[32, -124.9], [49.1, -104]];

function baseMap(el) {
  const map = L.map(el, { minZoom: 3, maxZoom: 15, maxBounds: [[5, -190], [74, -40]], maxBoundsViscosity: .8, zoomControl: false, worldCopyJump: false });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  const relief = { tileSize: 1024, zoomOffset: -2, noWrap: true };
  L.tileLayer('tiles/{z}/{x}/{y}.webp', { ...relief, minNativeZoom: 3, maxNativeZoom: 7, maxZoom: 15, attribution: 'Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen, USGS and others</a> · Towns: GeoNames' }).addTo(map);
  L.tileLayer('tiles/{z}/{x}/{y}.webp', { ...relief, minZoom: 8, maxNativeZoom: 8, maxZoom: 15, bounds: WEST }).addTo(map);
  const renderer = L.canvas({ padding: .3 });
  L.geoJSON(stateLines, { renderer, interactive: false, style: { color: '#16191d', weight: 1.2, opacity: .6 } }).addTo(map);
  const counties = L.geoJSON(countyLines, { renderer, interactive: false, style: { color: '#16191d', weight: .7, opacity: .35 } });

  // Close-up USGS topo maps (roads, streams, contours). Some previews block outside images,
  // so load one tile first and only add the layer if it arrives.
  const topo = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}';
  const probe = new Image();
  let hasTopo = false;
  probe.onload = () => { hasTopo = true; L.tileLayer(topo, { minZoom: 10, maxNativeZoom: 15, maxZoom: 15, attribution: 'Close-up map: USGS The National Map' }).addTo(map); labels(); };
  probe.src = topo.replace('{z}', 4).replace('{y}', 6).replace('{x}', 3);

  // Older landslides sit above the base map, then town names, then outlines and report pins.
  map.createPane('inventory').style.zIndex = 300; map.createPane('towns').style.zIndex = 350;
  map.getPane('inventory').style.pointerEvents = map.getPane('towns').style.pointerEvents = 'none';
  const names = L.layerGroup().addTo(map);
  function labels() {
    names.clearLayers();
    const z = map.getZoom();
    z >= 7 ? counties.addTo(map) : counties.remove();
    if (hasTopo && z >= 10) return;
    const view = map.getBounds(), taken = [], limit = narrow.matches ? 14 : 26, minPop = [0, 0, 0, 1.2e6, 6e5, 2e5, 6e4, 15000, 3000][z] ?? 0;
    for (const p of US_PLACES) {
      if (taken.length >= limit || p[4] < minPop) break;
      if (!view.contains([p[2], p[3]])) continue;
      const pt = map.latLngToContainerPoint([p[2], p[3]]);
      if (taken.some(t => Math.abs(t.x - pt.x) < 110 && Math.abs(t.y - pt.y) < 30)) continue;
      taken.push(pt);
      L.marker([p[2], p[3]], { interactive: false, keyboard: false, pane: 'towns', icon: L.divIcon({ className: 'town', html: `<b></b><span>${esc(p[0])}</span>`, iconSize: [0, 0] }) }).addTo(names);
    }
  }
  map.on('moveend', labels);
  return map;
}
const goTo = (map, hit) => hit.bounds ? map.fitBounds(L.geoJSON(hit.bounds).getBounds().pad(.05), { maxZoom: 9 }) : map.setView([hit.lat, hit.lon], hit.zoom);

const pinIcon = (r, on) => L.divIcon({ className: '', iconSize: [38, 38], html: `<span class="mk ${r.reviewed ? 'ok' : ''} ${on ? 'on' : ''}" style="--c:${typeOf(r.type).color}">${glyph(typeOf(r.type).group)}</span>` });

// Answers in progress stay in this browser tab.
const store = {
  get(k, fallback) { try { return JSON.parse(sessionStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
// Your own reports. In the prototype they last as long as the tab. Real ones are remembered on this device, without the private answers.
const mineStore = LIVE ? localStorage : sessionStorage, mineKey = LIVE ? 'slidespot-mine' : 'spot-mine';
const keepMine = list => { try { mineStore.setItem(mineKey, JSON.stringify([...list, ...away])); return true; } catch { return false; } };
let mine = [], away = []; // "away" holds your reports that are off the map for now. They don't count toward your score.
try { const kept = JSON.parse(mineStore.getItem(mineKey)) || []; mine = kept.filter(r => !r.off); away = kept.filter(r => r.off); } catch {}
let picked = null, zone = null;
const filter = { groups: new Set(GROUPS.map(g => g.id)), days: 'all', status: 'all', via: 'all' };
const panel = document.getElementById('panel');
const map = baseMap('map');
const markers = L.layerGroup().addTo(map);

const allReports = () => [...mine, ...(LIVE ? published.filter(r => !mine.some(m => m.id === r.id)) : SAMPLES)].sort((a, b) => b.date.localeCompare(a.date));
// Everyday amounts of dirt and rock, with rough volumes in cubic yards for the scientists.
const AMOUNTS = [
  { id: 'A pickup load', vol: 'about 2 cubic yards', icon: '<path d="M3 24V15H19L23 9H32L36 15H45V24H3Z"/><circle cx="12" cy="25" r="4"/><circle cx="36" cy="25" r="4"/>' },
  { id: 'A dump truck load', vol: 'about 10 cubic yards', icon: '<path d="M2 7H29L26 21H5ZM30 21V10H38L45 16V23H3"/><circle cx="11" cy="25" r="4"/><circle cx="19" cy="25" r="4"/><circle cx="38" cy="25" r="4"/>' },
  { id: 'A school bus full', vol: 'about 60 cubic yards', icon: '<path d="M3 24V7Q3 5 5 5H36Q38 5 38 7V14H44Q46 14 46 16V24H3M3 14H38M12 7V14M21 7V14M30 7V14M38 14V24"/><circle cx="12" cy="25" r="4"/><circle cx="37" cy="25" r="4"/>' },
  { id: 'A two-car garage full', vol: 'about 130 cubic yards', icon: '<path d="M5 12V28H43V12M2 13 24 4 46 13M9 28V17H22V28M26 28V17H39V28M9 21H22M26 21H39M9 25H22M26 25H39"/>' },
  { id: 'A house full', vol: 'about 600 cubic yards', icon: '<path d="M8 15V28H40V15M4 16 24 3 44 16M20 28V19H28V28"/>' },
  { id: 'Five houses full', vol: 'about 3,000 cubic yards', icon: '<path d="M3 15V7L8 3 13 7V15ZM19 15V7L24 3 29 7V15ZM35 15V7L40 3 45 7V15ZM11 29V21L16 17 21 21V29ZM27 29V21L32 17 37 21V29Z"/>' },
  { id: 'A grocery store full', vol: 'about 30,000 cubic yards', icon: '<path d="M6 14V28H42V14M4 14 8 4H40L44 14Q40 19 36 14 32 19 28 14 24 19 20 14 16 19 12 14 8 19 4 14ZM20 28V20H28V28"/>' },
  { id: 'A big-box superstore full', vol: 'about 150,000 cubic yards', icon: '<path d="M2 9H46V28H2ZM15 9V4H33V9M19 28V18H29V28M24 18V28M6 14H12M6 19H12M36 14H42M36 19H42"/>' },
  { id: 'Much more than that', vol: 'a whole hillside', icon: '<path d="M2 28 16 7 23 15 30 3 46 28ZM30 3Q25 12 30 17T34 28M10 16 16 19 23 15"/>' },
  { id: 'Not sure', vol: '', icon: '<path d="M19 11Q19 5 24 5T29 11Q29 15 24 17V20"/><circle cx="24" cy="25" r="1"/>' }
];
const amountText = id => { const a = AMOUNTS.find(x => x.id === id); return !a ? '' : a.vol ? `${a.id} (${a.vol})` : a.id; };
const inFilters = r => (filter.days === 'all' || r.date >= daysAgo(+filter.days)) && (filter.status === 'all' || (filter.status === 'reviewed') === !!r.reviewed) && (filter.via === 'all' || filter.via === (r.via || 'seen'));
const shown = () => allReports().filter(r => inFilters(r) && filter.groups.has(typeOf(r.type).group));
const badge = r => `${r.via === 'news' ? '<span class="tag src">From the news</span>' : ''}<span class="tag ${r.reviewed ? 'ok' : ''}">${r.reviewed ? 'Reviewed' : 'Unverified'}</span>${LIVE && !mine.includes(r) ? '' : '<span class="tag src">' + (r.sample ? 'Sample' : LIVE ? 'Your report' : 'Your test report') + '</span>'}`;
const whenText = r => niceDay(r.date) + (r.time ? `, ${niceTime(r.time)}` : r.part && r.part !== 'Not sure' ? `, ${r.part.toLowerCase()}` : '');

function drawMarkers() {
  markers.clearLayers(); zone?.remove(); zone = null;
  for (const r of shown()) {
    const on = r.id === picked;
    L.marker([r.pub.lat, r.pub.lon], { icon: pinIcon(r, on), zIndexOffset: on ? 1000 : 0, title: `${typeOf(r.type).name}, ${r.place}`, alt: `${typeOf(r.type).name}, ${r.place}` })
      .on('click', () => select(r.id)).addTo(markers);
    if (on && r.county) zone = L.geoJSON(countyOf(r.county).shape, { interactive: false, style: { color: typeOf(r.type).color, weight: 2.5, dashArray: '5 6', fillOpacity: .15 } }).addTo(map);
    else if (on) zone = L.circle([r.pub.lat, r.pub.lon], { radius: PUBLIC_RADIUS_M, color: typeOf(r.type).color, weight: 2, dashArray: '5 6', fillOpacity: .15, interactive: false }).addTo(map);
  }
}

function drawList() {
  const base = allReports().filter(inFilters), rows = shown();
  const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
  panel.innerHTML = `
    <h2>${rows.length} ${rows.length === 1 ? 'report' : 'reports'}</h2>
    <p class="key"><span class="mk" style="--c:var(--ink)"></span>Pencil: unverified <span class="mk ok" style="--c:var(--ink)"></span>Ink: reviewed</p>
    <div class="chips" role="group" aria-label="Show these types">${GROUPS.map(g => `<button type="button" data-group="${g.id}" aria-pressed="${filter.groups.has(g.id)}" style="--c:${g.color}"><i>${glyph(g.id)}</i>${g.short} <b>${base.filter(r => typeOf(r.type).group === g.id).length}</b></button>`).join('')}</div>
    <div class="selects">
      <label for="f-days">When<select id="f-days">${opts({ 2: 'Last 2 days', 7: 'Last 7 days', 30: 'Last 30 days', all: 'Any time' }, filter.days)}</select></label>
      <label for="f-status">Status<select id="f-status">${opts({ all: 'All reports', unverified: 'Unverified', reviewed: 'Reviewed' }, filter.status)}</select></label>
      <label for="f-via">Source<select id="f-via">${opts({ all: 'All sources', seen: 'Seen in person', news: 'From the news' }, filter.via)}</select></label>
    </div>
    <ul class="cards">${rows.map(r => `<li><button type="button" data-id="${esc(r.id)}"><span class="thumb">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : sketch(r.type)}</span><span><strong>${typeOf(r.type).name}</strong><span>${esc(r.place)}</span><span>${whenText(r)}</span><span class="tags">${badge(r)}</span></span></button></li>`).join('')}</ul>
    ${loadProblem ? '<p class="empty">Reports couldn’t load. <button type="button" class="link" id="reload">Try again</button></p>' : rows.length ? '' : LIVE && !allReports().length ? '<p class="empty">No reports yet. You could add the first one.</p>' : '<p class="empty">No reports match. <button type="button" class="link" id="reset">Show everything</button></p>'}
    <p class="small">Points are approximate, within about a mile. Some news reports only give a county, so their marker sits in the middle of it.</p>
    ${INVENTORY.note()}`;
}

const problemForm = `<details class="flag"><summary>Report a problem</summary><p class="small">Tell the reviewer if something is wrong with this report.</p>
      <div class="ways">${['It isn’t a landslide', 'It’s in the wrong place', 'It’s private or unkind', 'It’s spam'].map(t => `<button type="button" class="plain" data-flag="${t}">${t}</button>`).join('')}</div><p role="status"></p></details>`;

function drawDetail(r) {
  const row = (k, v) => v && v.length ? `<div><dt>${k}</dt><dd>${esc(Array.isArray(v) ? v.join(', ') : v)}</dd></div>` : '';
  panel.innerHTML = `
    <button type="button" class="link" id="to-list">Back to all reports</button>
    <div class="hero">${r.photo ? `<img src="${esc(r.photo)}" alt="Photo sent with this report">` : sketch(r.type)}</div>
    ${r.photo ? '' : '<p class="small">Drawing of this slide type, not a photo of the event</p>'}
    <h2 tabindex="-1">${typeOf(r.type).name}</h2>${typeOf(r.type).cue ? `<p class="small">${typeOf(r.type).cue}</p>` : ''}<p class="tags">${badge(r)}</p>
    <dl>${row('Where', r.place)}${row('When', whenText(r) + (r.sure ? ` (${r.sure.toLowerCase()})` : ''))}${row('Rain', r.rain)}${row('Also', r.also)}${row('Amount moved', amountText(r.amount))}${row('Still moving', r.moving)}${row('Road', r.road === 'No' ? 'Not blocked' : r.road)}${row('Damage', r.damage)}${row('Notes', r.notes)}
    ${r.news ? `<div><dt>Source</dt><dd><a href="${esc(r.news)}" rel="noopener nofollow" target="_blank">${esc(new URL(r.news).hostname)}</a></dd></div>` : ''}</dl>
    ${LIVE ? problemForm : r.sample ? '' : '<button type="button" class="plain" id="remove">Remove my test report</button>'}`;
}

// A landslide from the USGS inventory. It was mapped by someone else, so it has no status, score or report details.
function selectOlder(o) {
  picked = 'usgs'; drawMarkers();
  zone = L.circleMarker([o.lat, o.lng], { radius: 11, color: '#d1107a', weight: 4, fill: false, interactive: false }).addTo(map);
  const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  panel.innerHTML = `
    <button type="button" class="link" id="to-list">Back to all reports</button>
    <h2 tabindex="-1">${esc(o.type ? o.type[0].toUpperCase() + o.type.slice(1) : 'Landslide, type not recorded')}</h2><p class="tags"><span class="tag src">USGS inventory</span></p>
    <p class="small">Mapped before SlideSpot, and not a report from our users.</p>
    <dl>${row('Group', o.group.id === 'unsure' ? 'Mixed or not recorded' : o.group.name)}${row('Where', esc(placeName(o.lat, o.lng)))}${row('When', o.when || 'Not recorded')}${row('Certainty', o.conf)}${row('Mapped by', o.source[1] ? `<a href="${esc(o.source[1])}" rel="noopener" target="_blank">${esc(o.source[0])}</a>` : esc(o.source[0]))}</dl>`;
  panel.scrollTop = 0;
  if (narrow.matches) panel.scrollIntoView({ block: 'start' });
  panel.querySelector('h2').focus({ preventScroll: true });
}

function select(id, fly = true) {
  picked = id;
  const r = allReports().find(x => x.id === id);
  if (!r) { picked = null; drawMarkers(); drawList(); return; }
  drawDetail(r); drawMarkers();
  if (fly && r.county) map.fitBounds(zone.getBounds().pad(.2), { maxZoom: 9 });
  else if (fly) map.setView([r.pub.lat, r.pub.lon], Math.max(map.getZoom(), 8));
  panel.scrollTop = 0;
  if (narrow.matches) panel.scrollIntoView({ block: 'start' });
  panel.querySelector('h2').focus({ preventScroll: true });
}

panel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.group) {
    const g = b.dataset.group, s = filter.groups;
    // From "everything on", the first tap shows only that group. After that, taps add or remove groups.
    if (s.size === GROUPS.length) { s.clear(); s.add(g); } else { s.has(g) ? s.delete(g) : s.add(g); if (!s.size) GROUPS.forEach(x => s.add(x.id)); }
    drawList(); drawMarkers(); INVENTORY.redraw(); panel.querySelector(`[data-group="${g}"]`).focus();
  } else if (b.dataset.id) select(b.dataset.id);
  else if (b.id === 'to-list') select(null);
  else if (b.id === 'reset') { GROUPS.forEach(g => filter.groups.add(g.id)); filter.days = filter.status = filter.via = 'all'; drawList(); drawMarkers(); INVENTORY.redraw(); }
  else if (b.id === 'remove') { mine = mine.filter(r => r.id !== picked); keepMine(mine); select(null); }
  else if (b.id === 'reload') refresh();
  else if (b.dataset.flag) sendFlag(b);
});
panel.addEventListener('change', e => {
  if (e.target.id === 'f-days') filter.days = e.target.value; else if (e.target.id === 'f-status') filter.status = e.target.value; else if (e.target.id === 'f-via') filter.via = e.target.value; else return;
  const id = e.target.id; drawList(); drawMarkers(); document.getElementById(id).focus();
});
setUpFinder(document.querySelector('[data-finder=main]'), hit => goTo(map, hit));
document.getElementById('whole-us').addEventListener('click', () => map.fitBounds(LOWER_48));

map.on('click', e => { const o = INVENTORY.nearest(e.latlng); if (o) selectOlder(o); });

async function sendFlag(b) {
  const box = b.closest('details'), say = box.querySelector('[role=status]'), buttons = box.querySelectorAll('button');
  buttons.forEach(x => { x.disabled = true; }); say.textContent = 'Sending…';
  try { await sendToReviewer({ flag: picked, reason: b.dataset.flag }); say.textContent = 'Thanks. The reviewer will take a look.'; }
  catch { say.textContent = 'That didn’t send. Please try again in a few minutes.'; buttons.forEach(x => { x.disabled = false; }); }
}

// Gets the latest reports. Your own pick up their review, and step aside while they're off the map.
async function refresh() {
  try {
    const sent = new Set(mine.map(m => m.id));
    published = await loadReports(); loadProblem = false;
    const now = [...mine, ...away].map(m => published.find(r => r.id === m.id) || (sent.has(m.id) || m.off ? { ...m, off: true } : m));
    mine = now.filter(r => !r.off); away = now.filter(r => r.off); keepMine(mine);
  } catch { loadProblem = true; }
  drawMarkers(); if (!picked) drawList();
}

narrow.matches ? map.setView([41, -114], 4) : map.setView([41.8, -109], 5);
if (LIVE) document.querySelector('.notice').innerHTML = '<strong>Trial.</strong> Reports here are really sent and show on this trial map. Please only add real landslides.';
drawMarkers(); drawList();
if (LIVE) refresh();
INVENTORY.load();
