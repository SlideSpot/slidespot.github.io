// Older landslides from the USGS national inventory: a quiet layer under the reports.
// Zoomed out it shows how many were mapped in each area. From zoom 9 it shows each one, loading only the areas in view.
// The files in data/inventory/ are made by tools/build_inventory.py.
const INVENTORY = (() => {
  const CLOSE = 9, FILE_Z = 8, GRID = 12;
  const CONF = { 1: 'Possible landslide in the area', 2: 'Probable landslide in the area', 3: 'Likely landslide at or near this spot', 5: 'Moderate confidence', 8: 'High confidence' };
  let info = null, layer = null, on = true, cells = null, sizes = {};
  const files = new Map(), asked = new Set(), waiting = new Map(); // area id -> its landslides, or the callbacks waiting for them
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const load = src => { const s = document.createElement('script'); s.src = src; document.head.append(s); return s; };
  const wanted = g => filter.groups.has(GROUPS[g].id);

  function start(d) {
    info = d;
    const v = new DataView(bytes(d.cells).buffer); cells = [];
    for (let o = 0; o < v.byteLength; o += 14) cells.push([v.getInt16(o, true), v.getUint16(o + 2, true), ...[4, 6, 8, 10, 12].map(k => v.getUint16(o + k, true))]);
    redraw(); drawToggle(); if (!picked) drawList();
  }
  function add(id, kinds, data) {
    const v = new DataView(bytes(data).buffer), n = v.byteLength / 6, a = { n, x: new Float32Array(n), y: new Float32Array(n), k: new Uint16Array(n), kinds };
    for (let i = 0; i < n; i++) { a.x[i] = v.getUint16(i * 6, true) / 65536; a.y[i] = v.getUint16(i * 6 + 2, true) / 65536; a.k[i] = v.getUint16(i * 6 + 4, true); }
    files.set(id, a); waiting.get(id)?.forEach(f => f()); waiting.delete(id);
  }
  function need(id, then) {
    if (files.has(id)) return then();
    if (waiting.has(id)) return waiting.get(id).push(then);
    waiting.set(id, [then]);
    const file = info.files[id]; // one file holds several neighbouring areas
    if (asked.has(file)) return;
    asked.add(file);
    load(`data/inventory/area-${file}.js`).onerror = () => { asked.delete(file); for (const [k, w] of waiting) if (info.files[k] === file) { waiting.delete(k); w.forEach(f => f()); } };
  }

  // Counts for a zoom level, added up into cells 16 screen pixels wide.
  function countsAt(z) {
    if (sizes[z]) return sizes[z];
    const step = 2 ** (GRID - z - 4), by = new Map();
    for (const c of cells) {
      const x = Math.floor(c[0] / step), y = Math.floor(c[1] / step); let n = 0;
      for (let g = 0; g < 5; g++) if (wanted(g)) n += c[g + 2];
      if (!n) continue;
      const tile = `${x >> 4}_${y >> 4}`, list = by.get(tile) || by.set(tile, new Map()).get(tile), key = (x & 15) * 16 + (y & 15);
      list.set(key, (list.get(key) || 0) + n);
    }
    return sizes[z] = by;
  }
  const dot = z => Math.min(6, 2 + (z - CLOSE) * .8);
  const Dots = L.GridLayer.extend({
    createTile({ x, y, z }, done) {
      const c = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1); c.width = c.height = 256 * d;
      const g = c.getContext('2d'); g.scale(d, d);
      if (z < CLOSE) {
        g.fillStyle = '#1f1a1b'; g.globalAlpha = .4;
        for (const [key, n] of countsAt(z).get(`${x}_${y}`) || []) { g.beginPath(); g.arc((key >> 4) * 16 + 8, (key & 15) * 16 + 8, Math.min(7.5, 1.2 + Math.log10(n) * 1.9), 0, 7); g.fill(); }
        setTimeout(done, 0, null, c); return c;
      }
      const s = 2 ** (z - FILE_Z), id = `${Math.floor(x / s)}_${Math.floor(y / s)}`;
      if (!info.files[id]) { setTimeout(done, 0, null, c); return c; }
      need(id, () => {
        const a = files.get(id), r = dot(z), ox = (x - Math.floor(x / s) * s) * 256, oy = (y - Math.floor(y / s) * s) * 256;
        if (a) { g.strokeStyle = '#fff'; g.lineWidth = z > 10 ? 1.2 : 0; g.globalAlpha = z > 10 ? .95 : .7;
          for (let i = 0; i < a.n; i++) {
            const px = a.x[i] * 256 * s - ox, py = a.y[i] * 256 * s - oy; if (px < -r || py < -r || px > 256 + r || py > 256 + r) continue;
            const kind = a.kinds[a.k[i]][0]; if (!wanted(kind)) continue;
            g.fillStyle = GROUPS[kind].color; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); if (z > 10) g.stroke();
          } }
        setTimeout(done, 0, null, c);
      });
      return c;
    }
  });
  function redraw() {
    sizes = {}; layer?.remove(); layer = null;
    if (on && info) layer = new Dots({ pane: 'inventory', noWrap: false, maxZoom: 15, updateWhenZooming: false, attribution: 'Older landslides: <a href="https://doi.org/10.5066/P14AJF8I">USGS</a>' }).addTo(map);
  }

  // Finds the landslide nearest a tap, if there is one within reach.
  function nearest(latlng) {
    const z = map.getZoom(); if (!on || !info || z < CLOSE) return null;
    const p = map.project(latlng, z), side = 256 * 2 ** (z - FILE_Z), reach = L.Browser.mobile ? 20 : 11; let best = null, far = reach;
    for (const tx of new Set([p.x - reach, p.x + reach].map(v => Math.floor(v / side)))) for (const ty of new Set([p.y - reach, p.y + reach].map(v => Math.floor(v / side)))) {
      const a = files.get(`${tx}_${ty}`); if (!a) continue;
      const lx = p.x / side - tx, ly = p.y / side - ty;
      for (let i = 0; i < a.n; i++) { const d = Math.hypot(a.x[i] - lx, a.y[i] - ly) * side; if (d < far && wanted(a.kinds[a.k[i]][0])) { far = d; best = { at: map.unproject([(tx + a.x[i]) * side, (ty + a.y[i]) * side], z), kind: a.kinds[a.k[i]] }; } }
    }
    if (!best) return null;
    const [g, type, source, conf, from, to] = best.kind;
    return { lat: best.at.lat, lng: best.at.lng, group: GROUPS[g], type, source: info.sources[source], conf: CONF[conf], when: !from ? '' : !to || to === from ? niceDay(from) : `Between ${niceDay(from)} and ${niceDay(to)}` };
  }

  const toggle = document.getElementById('inv-toggle');
  function drawToggle() { toggle.hidden = !info; toggle.setAttribute('aria-pressed', on); }
  toggle.addEventListener('click', () => { on = !on; drawToggle(); redraw(); if (picked === 'usgs') select(null); else if (!picked) drawList(); });
  // The note under the list of reports.
  const note = () => !info || !on ? '' : `<div class="invnote"><h3>Older landslides</h3><p>The gray dots show ${info.byGroup.reduce((t, n, g) => t + (wanted(g) ? n : 0), 0).toLocaleString('en-US')} landslides ${filter.groups.size === GROUPS.length ? '' : 'of these types '}already mapped by USGS, states and researchers. Bigger dots mean more of them. Zoom in to see each one, then tap it for details.</p><p>Some places haven’t been mapped yet, so an empty area doesn’t mean it’s free of landslides.</p></div>`;
  return { start, add, redraw, nearest, note, load: () => load('data/inventory/overview.js') };
})();
