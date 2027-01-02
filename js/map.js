// Report markers and the list beside the map.
// Answers in progress stay in this browser tab.
const store = {
  get(k, fallback) { try { return JSON.parse(sessionStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
// Your own reports. In the practice version they last as long as the tab. Real ones are remembered on this device, without the private answers.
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
const inFilters = r => (filter.days === 'all' || r.date >= daysAgo(+filter.days)) && (filter.status === 'all' || (filter.status === 'reviewed') === !!r.reviewed) && (filter.via === 'all' || filter.via === (r.via || 'seen'));
const shown = () => allReports().filter(r => inFilters(r) && filter.groups.has(typeOf(r.type).group));
const badge = r => `${r.via === 'news' ? '<span class="tag src">From the news</span>' : ''}<span class="tag ${r.reviewed ? 'ok' : ''}">${r.reviewed ? 'Reviewed' : 'Unverified'}</span>${LIVE && !mine.includes(r) ? '' : '<span class="tag src">' + (r.sample ? 'Sample' : LIVE ? 'Your report' : 'Your test report') + '</span>'}`;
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
if (!LIVE) document.querySelector('.notice').innerHTML = '<strong>Practice version.</strong> Reports are made-up samples, and nothing you enter is sent. The older landslides are real, from USGS.';
drawMarkers(); drawList();
if (LIVE) refresh();
INVENTORY.load();
