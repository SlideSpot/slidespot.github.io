// Used by both the public map and the review page: the base map, markers, and wording for amounts and times.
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
const whenText = r => niceDay(r.date) + (r.time ? `, ${niceTime(r.time)}` : r.part && r.part !== 'Not sure' ? `, ${r.part.toLowerCase()}` : '');
