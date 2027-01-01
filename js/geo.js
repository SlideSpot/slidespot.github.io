// Place names, state lookup and the rounding that keeps exact locations off the public map.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATES = topojson.feature(US_BOUNDARIES, US_BOUNDARIES.objects.states).features;
const FIPS = { '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', 10: 'DE', 11: 'DC', 12: 'FL', 13: 'GA', 15: 'HI', 16: 'ID', 17: 'IL', 18: 'IN', 19: 'IA', 20: 'KS', 21: 'KY', 22: 'LA', 23: 'ME', 24: 'MD', 25: 'MA', 26: 'MI', 27: 'MN', 28: 'MS', 29: 'MO', 30: 'MT', 31: 'NE', 32: 'NV', 33: 'NH', 34: 'NJ', 35: 'NM', 36: 'NY', 37: 'NC', 38: 'ND', 39: 'OH', 40: 'OK', 41: 'OR', 42: 'PA', 44: 'RI', 45: 'SC', 46: 'SD', 47: 'TN', 48: 'TX', 49: 'UT', 50: 'VT', 51: 'VA', 53: 'WA', 54: 'WV', 55: 'WI', 56: 'WY', 60: 'AS', 66: 'GU', 69: 'MP', 72: 'PR', 78: 'VI' };
// Counties and their equivalents. The label keeps the local term where the plain word "County" would be wrong.
const COUNTIES = topojson.feature(US_BOUNDARIES, US_BOUNDARIES.objects.counties).features.map(f => {
  const st = FIPS[f.id.slice(0, 2)], n = f.properties.name, city = st !== 'AK' && +f.id.slice(2) >= 510 && !/City$/.test(n);
  const kind = st === 'LA' ? ' Parish' : ['AK', 'PR', 'GU', 'VI', 'AS', 'MP', 'CT', 'DC'].includes(st) || /City$/.test(n) ? '' : city ? ' (city)' : ' County';
  return { id: f.id, label: `${n}${kind}, ${st}`, shape: f };
});
const countyOf = id => COUNTIES.find(c => c.id === id);
const PUBLIC_RADIUS_M = 1800; // public points are rounded, so the slide is somewhere inside this circle

// Snapping to a fixed grid (instead of adding random noise) means repeat reports can't be averaged
// back to the exact spot.
function publicPoint(lat, lon) {
  const snap = (v, step) => +(Math.floor(v / step) * step + step / 2).toFixed(4);
  return { lat: snap(lat, 0.02), lon: snap(lon, 0.025) };
}

function inRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}
const ringsOf = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
const contains = (f, lat, lon) => ringsOf(f).some(p => inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h)));
const countyAt = (lat, lon) => COUNTIES.find(c => contains(c.shape, lat, lon));
// Middle of a county's largest piece, used to place its marker.
function middleOf(f) {
  let best = [0, 0, 0];
  for (const [ring] of ringsOf(f)) {
    let A = 0, x = 0, y = 0;
    for (let i = 1; i < ring.length; i++) { const [x1, y1] = ring[i - 1], [x2, y2] = ring[i], k = x1 * y2 - x2 * y1; A += k; x += (x1 + x2) * k; y += (y1 + y2) * k; }
    if (Math.abs(A) > best[0]) best = [Math.abs(A), y / (3 * A), x / (3 * A)];
  }
  return { lat: +best[1].toFixed(4), lon: +best[2].toFixed(4) };
}
function stateAt(lat, lon) {
  const hit = (la, lo) => STATES.find(f => contains(f, la, lo));
  let s = hit(lat, lon);
  // The outline is simplified, so allow about 3 km of slack along the coast.
  for (let a = 0; !s && a < 8; a++) s = hit(lat + 0.027 * Math.sin(a * Math.PI / 4), lon + 0.036 * Math.cos(a * Math.PI / 4));
  return s ? s.properties.name : null;
}

function milesBetween(a, b, c, d) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
}
function placeName(lat, lon) {
  let best = null, miles = Infinity;
  for (const p of US_PLACES) {
    if (Math.abs(p[2] - lat) > 4) continue;
    const m = milesBetween(lat, lon, p[2], p[3]);
    if (m < miles) { miles = m; best = p; }
  }
  if (!best || miles > 150) return stateAt(lat, lon) || 'United States';
  if (miles < 3) return `Near ${best[0]}, ${best[1]}`;
  const angle = Math.atan2((lon - best[3]) * Math.cos(lat * Math.PI / 180), lat - best[2]) * 180 / Math.PI;
  const dir = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round((angle + 360) / 45) % 8];
  return `${Math.round(miles)} miles ${dir} of ${best[0]}, ${best[1]}`;
}

// Dates are kept as local YYYY-MM-DD strings.
const dayString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayString(d); };
const dayFrom = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const niceDay = s => dayFrom(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const niceTime = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

// Places too small for US_PLACES (from the USGS list of place names), loaded one first letter at a time when someone searches.
const SMALL_PLACES = {}, placeFiles = {};
const loadSmallPlaces = c => placeFiles[c] ||= new Promise(done => {
  const s = document.createElement('script');
  s.src = `data/small-places/${c}.js`; s.onload = done;
  s.onerror = () => { delete placeFiles[c]; SMALL_PLACES[c] ||= []; done(); setTimeout(() => { if (!SMALL_PLACES[c].length) delete SMALL_PLACES[c]; }, 3000); };
  document.head.append(s);
});
const STATE_NAMES = Object.fromEntries(STATES.map(s => [FIPS[s.id], s.properties.name]));
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f.,'’ʻ]/g, '').toLowerCase().replace(/\s+/g, ' ');
// Matches "big sur", "Big Sur, CA" and "big sur california".
const placesLike = (list, q) => {
  list.plainNames ||= list.map(p => plain(p[0]));
  return list.filter((p, i) => list.plainNames[i].startsWith(q) || (q.startsWith(list.plainNames[i] + ' ') && [p[1], STATE_NAMES[p[1]] || ''].some(st => `${list.plainNames[i]} ${st.toLowerCase()}`.startsWith(q))));
};

// A town and state search box. onPick gets {lat, lon, zoom} or {bounds}. With counties on, it can also get {county}.
function setUpFinder(box, onPick, counties = false) {
  const input = box.querySelector('input'), list = box.querySelector('ul');
  let hits = [], active = 0;
  const show = () => {
    const q = plain(input.value.trim()), c = /^[a-z]/.test(q) && q.length > 1 ? q[0] : '', looking = c && !SMALL_PLACES[c];
    if (looking) loadSmallPlaces(c).then(() => { if (!list.hidden) show(); });
    const towns = q.length < 2 ? [] : placesLike(US_PLACES, q).slice(0, 6);
    const small = q.length < 2 || !SMALL_PLACES[c] ? [] : placesLike(SMALL_PLACES[c], q).sort((a, b) => a[0].length - b[0].length).slice(0, Math.max(3, 6 - towns.length));
    hits = q.length < 2 ? [] : [
      ...STATES.filter(s => plain(s.properties.name).startsWith(q)).slice(0, 2).map(s => ({ label: s.properties.name, bounds: s })),
      ...(counties ? COUNTIES.filter(c => plain(c.label).startsWith(q)).slice(0, 4).map(c => ({ label: c.label, county: c.id })) : []),
      ...towns.map(p => ({ label: `${p[0]}, ${p[1]}`, lat: p[2], lon: p[3], zoom: 10 })),
      // Small places share names, so their county is shown too.
      ...small.map(p => ({ label: `${p[0]}, ${p[1]}`, note: countyAt(p[2], p[3])?.label.replace(/, ..$/, ''), lat: p[2], lon: p[3], zoom: 12 }))
    ];
    active = 0;
    list.innerHTML = hits.map((h, i) => `<li role="option" id="${list.id}-${i}" aria-selected="${i === active}" data-i="${i}">${esc(h.label)}${h.note ? ` <small>${esc(h.note)}</small>` : ''}</li>`).join('') || (q.length < 2 ? '' : `<li class="none">${looking ? 'Looking…' : `No ${counties ? 'town, county' : 'town'} or state by that name. Try a nearby town, or move the map to the spot.`}</li>`);
    list.hidden = q.length < 2;
    input.setAttribute('aria-expanded', !list.hidden);
    hits.length ? input.setAttribute('aria-activedescendant', `${list.id}-0`) : input.removeAttribute('aria-activedescendant');
  };
  const pick = i => { if (!hits[i]) return; input.value = hits[i].label; list.hidden = true; input.setAttribute('aria-expanded', false); onPick(hits[i]); };
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) pick(active); }
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); list.hidden = true; }
    else if (/Arrow(Down|Up)/.test(e.key) && hits.length) {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === active));
      input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
    }
  });
  input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; input.setAttribute('aria-expanded', false); }, 150));
  list.addEventListener('mousedown', e => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
}
