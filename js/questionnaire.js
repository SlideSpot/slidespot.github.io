// The step-by-step report form. Answers live in "draft" until the last step.
{
  const $ = id => document.getElementById(id);
  const dialog = $('form'), form = $('report'), box = $('step'), error = $('error');
  const RAIN = ['It’s raining now', 'It was raining when it happened', 'It rained before, but not during', 'It rained for days leading up', 'It rained for weeks leading up', 'No recent rain', 'Not sure'];
  const ALSO = ['Melting snow', 'A wildfire burned the slope', 'Earthquake shaking', 'Digging or construction', 'None of these', 'Not sure'];
  const DAMAGE = ['None that I can see', 'Buildings', 'Vehicles', 'Power or phone lines', 'Water or gas pipes', 'Stream or river blocked', 'Trees or farmland', 'Trail or park'];
  const ALONE = ['Not sure', 'No damage mentioned', 'None that I can see', 'None of these', 'No recent rain']; // picking one of these clears the others
  const CLASH = [['It was raining when it happened', 'It rained before, but not during']]; // these can't both be true
  const blank = () => ({ via: '', source: '', county: '', type: '', date: '', sure: 'Exact day', time: '', part: '', lat: null, lon: null, from: '', rain: [], also: [], amount: '', moving: '', road: '', damage: [], hurt: false, news: '', notes: '', email: '', follow: '', photo: '', photoName: '' });

  let draft = { ...blank(), ...store.get('spot-draft', {}) }, at = store.get('spot-step', 0), pinMap = null, pin = null, pinZone = null, countyShape = null, checking = false;
  const save = () => { const { email, photo, ...rest } = draft; store.set('spot-draft', rest); store.set('spot-step', at); };

  const choice = (kind, name, value, on, extra = '') =>
    `<label class="opt"><input type="${kind}" name="${name}" id="${name}-${value.replace(/\W+/g, '-').toLowerCase()}" value="${esc(value)}" ${on ? 'checked' : ''}><span>${extra}${esc(value)}</span></label>`;
  const radios = (name, list, title) => `<fieldset><legend>${title}</legend><div class="opts">${list.map(v => choice('radio', name, v, draft[name] === v)).join('')}</div></fieldset>`;
  const checks = (name, list, title, hint = 'Pick all that fit') => `<fieldset><legend>${title} <small>${hint}</small></legend><div class="opts">${list.map(v => choice('checkbox', name, v, draft[name].includes(v))).join('')}</div></fieldset>`;
  const title = (t, sub = '') => `<h2 id="step-title" tabindex="-1">${t}</h2>${sub ? `<p class="lead">${sub}</p>` : ''}`;

  const typeCard = t => `<label><input type="radio" name="type" id="type-${t.id}" value="${t.id}" ${draft.type === t.id ? 'checked' : ''}><span class="pic">${sketch(t.id)}</span><span class="txt"><strong>${t.name}</strong>${t.cue}</span></label>`;
  const amountCard = a => `<label><input type="radio" name="amount" id="amount-${a.id.replace(/\W+/g, '-').toLowerCase()}" value="${esc(a.id)}" ${draft.amount === a.id ? 'checked' : ''}><svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${a.icon}</svg><span><strong>${a.id}</strong>${a.vol ? `<small>${a.vol}</small>` : ''}</span></label>`;

  const news = () => draft.via === 'news';
  const linkProblem = () => { try { return /^https?:$/.test(new URL(draft.news).protocol) ? '' : 'The link should start with https://'; } catch { return 'That link doesn’t look right. It should start with https://'; } };
  const emailBoxes = () => `
        <div class="emailbox"><label for="email">Email for score tracking (optional)<input type="email" id="email" name="email" autocomplete="email" value="${esc(draft.email)}"><small>${LIVE ? 'Your SlideScore is kept on this device. Adding an email links it to you, so we can bring it back later.' : 'Only needed to keep your SlideScore between visits.'} You can send your report without it. Your score is ${myScore()} so far.</small></label></div>
        <div class="emailbox">${radios('follow', ['Yes', 'No'], 'Is it okay if we contact you about this report?')}<small>Your report goes through and your score is tracked either way. Your email is encrypted, and no one can see it unless you choose Yes.</small></div>`;
  const emailProblem = () => draft.email && !$('email').checkValidity() ? 'That email address doesn’t look right.' : draft.follow === 'Yes' && !draft.email ? 'Add an email so we can contact you, or choose No.' : '';

  // Every screen in the form. The two routes below share as many of these as they can, so their answers line up.
  const SCREENS = {
    route: { html: () => title('How did you find this landslide?') +
        `<div class="routes"><label><input type="radio" name="via" id="via-seen" value="seen" ${draft.via === 'seen' ? 'checked' : ''}>${mascot('rocky')}<span><strong>I saw it myself</strong>You were there, or you can see where the ground moved. 7 short steps.</span></label>
        <label><input type="radio" name="via" id="via-news" value="news" ${news() ? 'checked' : ''}>${mascot('silt')}<span><strong>I saw it in the news or online</strong>Share a story or post about a landslide. 6 shorter steps.</span></label></div>
        <p class="small">In danger? Leave the area and call 911. This site isn’t monitored for emergencies.</p>`,
      check: () => draft.via ? '' : 'Pick one to start.' },

    source: { html: () => title('Where did you see it?', 'Add a link or a screenshot. Both is even better.') +
        `<label for="news">Link to the story or post<input type="url" id="news" name="news" inputmode="url" placeholder="https://" value="${esc(draft.news)}"></label>
        <div class="photo" id="photo-box"></div>` + radios('source', ['News story', 'Social media', 'Road or weather agency', 'Other'], 'What kind of source is it?'),
      ready: () => drawPhoto(),
      check: () => draft.news ? linkProblem() : draft.photo ? '' : 'Add a link or a screenshot so we can check the story.' },

    safe: { next: 'I’m safe, start', html: () => `<div class="safety">${title('First, are you somewhere safe?')}
        <p class="big">If you’re in danger, leave and call 911. This site isn’t monitored for emergencies.</p>
        <ul><li>Slides can start moving again. Stay off the slide and out from under the slope.</li><li>Report from a distance. A photo from far away is just as useful.</li><li>Keep out of closed roads and private land.</li></ul></div>` },

    type: { html: () => title('What does it look like?', news() ? 'Go by the photos or the description. A best guess is fine.' : 'Pick the closest match. A best guess is fine.') +
        `<div role="radiogroup" aria-labelledby="step-title">${GROUPS.map(g => `<section class="group" style="--c:${g.color}"><h3><i>${glyph(g.id)}</i>${g.name}</h3><div class="types">${TYPES.filter(t => t.group === g.id).map(typeCard).join('')}</div>${g.id === 'unsure' ? '' : `<label class="opt any"><input type="radio" name="type" id="type-${g.id}-any" value="${g.id}-any" ${draft.type === g.id + '-any' ? 'checked' : ''}><span>One of these, but not sure which</span></label>`}</section>`).join('')}</div>`,
      check: () => draft.type ? '' : 'Pick a drawing, or “Not sure”.' },

    when: { html: () => title('When did it happen?', news() ? 'The day of the landslide, which may be before the story came out.' : '') +
        `<div class="row"><label for="date">Date<input type="date" id="date" name="date" max="${daysAgo(0)}" value="${esc(draft.date)}"></label><button type="button" class="plain" data-day="0">Today</button><button type="button" class="plain" data-day="1">Yesterday</button></div>` +
        radios('sure', ['Exact day', 'Give or take a few days', news() ? 'The day it was reported' : 'The day I noticed it'], 'How sure are you about the date?') +
        radios('part', ['Morning', 'Afternoon', 'Evening', 'Overnight', 'Not sure'], 'What time of day?') +
        `<div class="row"><label for="time">Exact time, if you know it<input type="time" id="time" name="time" value="${esc(draft.time)}"></label></div>`,
      check: () => !draft.date ? 'Add a date. A best guess is fine.' : draft.date > daysAgo(0) ? 'That date is in the future.' : '' },

    where: { html: () => title('Where is the slide?', news() ? 'Tap the map if you know the spot. If you only know the county, search for it.' : 'Mark the slide itself, not where you’re standing.') +
        `<div class="ways" ${news() ? 'hidden' : ''}><button type="button" class="plain" id="use-here">Use my location</button><button type="button" class="plain" id="use-photo">Use a photo’s location</button><input type="file" id="where-photo" accept="image/*" hidden></div>
        <div class="pinwrap"><div id="pinmap"></div>
        <div class="finder" data-finder="pin"><label class="vh" for="find-pin">Find a town, county or state</label><input id="find-pin" type="search" placeholder="${news() ? 'Find a town or county' : 'Find a town or state'}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits-pin"><ul id="hits-pin" role="listbox" hidden></ul></div></div>
        <p id="where-text" class="where" aria-live="polite"></p><button type="button" class="link" id="use-county" hidden></button>`,
      ready: startPinMap,
      check: () => draft.county ? '' : draft.lat == null ? (news() ? 'Tap the map, or search for a county.' : 'Tap the map to drop a pin.') : stateAt(draft.lat, draft.lon) ? '' : 'That spot is outside the US. This version covers the US only.' },

    cond: { html: () => title('Rain and size', 'Answer what you can and skip the rest.') + checks('rain', RAIN, 'When did it last rain there?') + checks('also', ALSO, 'Was anything else going on?') +
        `<fieldset><legend>How much dirt and rock moved? <small>Picture it scooped into one pile</small></legend><div class="amounts">${AMOUNTS.map(amountCard).join('')}</div></fieldset>` +
        radios('moving', ['Yes', 'No', 'Can’t tell'], 'Is it still moving?') + `<p class="warn" id="w-moving" ${draft.moving === 'Yes' ? '' : 'hidden'}>Stay well away, and warn others if you can do it safely. If it threatens people, homes or a road, call 911.</p>` },

    damage: { html: () => title('Is anything damaged or blocked?') + radios('road', ['Fully blocked', 'Partly blocked', 'No', 'Not sure'], 'Is a road blocked?') + checks('damage', DAMAGE, 'Damage you can see from a safe distance') +
        `<label class="opt solo"><input type="checkbox" id="hurt" name="hurt" ${draft.hurt ? 'checked' : ''}><span>Someone may be hurt or trapped</span></label><p class="warn" id="w-hurt" ${draft.hurt ? '' : 'hidden'}><strong>Call 911 now.</strong> Nobody is watching this form. This answer stays private.</p>` },

    extra: { html: () => title('Anything to add?', 'All of this is optional.') +
        `<div class="photo" id="photo-box"></div>
        <label for="news">Link to a news story<input type="url" id="news" name="news" inputmode="url" placeholder="https://" value="${esc(draft.news)}"></label>
        <label for="notes">Notes<textarea id="notes" name="notes" rows="3" maxlength="600" placeholder="What you saw or heard">${esc(draft.notes)}</textarea><small>Notes can be made public. Please leave out names and addresses.</small></label>` + emailBoxes(),
      ready: drawPhoto,
      check: () => (draft.news && linkProblem()) || emailProblem() },

    story: { html: () => title('What does the story say?', 'Skip anything it doesn’t cover.') + checks('rain', RAIN.slice(1), 'When did it last rain there?') + checks('also', ALSO, 'Was anything else going on?') +
        `<fieldset><legend>How much dirt and rock moved? <small>Picture it scooped into one pile</small></legend><div class="amounts">${AMOUNTS.map(amountCard).join('')}</div></fieldset>` +
        radios('road', ['Fully blocked', 'Partly blocked', 'No', 'Not sure'], 'Is a road blocked?') + checks('damage', ['No damage mentioned', ...DAMAGE.slice(1)], 'What was damaged?') },

    review: { next: 'Add to the map', html: () => {
        const pub = draft.county ? null : publicPoint(draft.lat, draft.lon), last = news() ? 'story' : 'damage', cond = news() ? 'story' : 'cond', extra = news() ? 'source' : 'extra';
        const row = (k, v, s) => `<div><dt>${k}</dt><dd>${esc(v || 'Skipped')}</dd>${s ? `<button type="button" class="link" data-go="${s}" aria-label="Change ${k.toLowerCase()}">Change</button>` : ''}</div>`;
        const where = draft.county ? `Somewhere in ${countyOf(draft.county).label}` : placeName(pub.lat, pub.lon) + ', within about a mile';
        const open = row('Type', typeOf(draft.type).name, 'type') + row('When', whenText(draft) + ` (${draft.sure.toLowerCase()})`, 'when') + row('Where', where, 'where') + row('Rain', draft.rain.join(', '), cond) + row('Also', draft.also.join(', '), cond) + row('Amount moved', amountText(draft.amount), cond)
          + (news() ? '' : row('Still moving', draft.moving, cond)) + row('Road blocked', draft.road, last) + row('Damage', draft.damage.join(', '), last)
          + (news() ? row('Source', [draft.source, draft.news].filter(Boolean).join(', '), extra) : row('Photo', draft.photo ? 'Yes, with its hidden location data removed' : '', extra) + row('News link', draft.news, extra) + row('Notes', draft.notes, extra));
        const shut = (draft.county ? '' : row('Exact spot', `${draft.lat.toFixed(5)}, ${draft.lon.toFixed(5)}`, 'where')) + (news() ? row('Screenshot', draft.photo ? 'Yes' : '', extra) : row('Someone hurt', draft.hurt ? 'Possibly' : 'Not reported', 'damage') + (draft.email && draft.follow === 'Yes' ? row('Email', draft.email, extra) : ''));
        const email = news() ? emailBoxes() : draft.email && draft.follow !== 'Yes' ? '<p class="small">Your email is used only to track your score, and no one can see it.</p>' : '';
        return title('Does this look right?') + `<div class="review"><section><h3>Everyone will see</h3><dl>${open}</dl></section>${shut ? `<section class="private"><h3>Only the reviewer will see</h3><dl>${shut}</dl></section>` : ''}</div>${email}
        ${LIVE ? `<div class="extra-box" aria-hidden="true"><label>Website<input type="text" name="website" id="website" tabindex="-1" autocomplete="off"></label></div><p class="small">Your report shows on the map right away. ${news() ? 'The link shows' : 'Notes, links and photos show'} once the reviewer has checked ${news() ? 'it' : 'them'}. <button type="button" class="link" data-privacy>How we handle your information</button></p>`
          : '<p class="small">In this practice version nothing is sent. Your test report shows only in this browser tab.</p>'}`;
      },
      check: () => news() ? emailProblem() : '' }
  };
  // "lead" counts the screens before step 1.
  const ROUTES = {
    seen: { lead: 2, order: ['route', 'safe', 'type', 'when', 'where', 'cond', 'damage', 'extra', 'review'] },
    news: { lead: 1, order: ['route', 'source', 'type', 'when', 'where', 'story', 'review'] }
  };
  const route = () => ROUTES[draft.via] || ROUTES.seen;
  const screen = () => SCREENS[route().order[at]];
  const last = () => route().order.length - 1;

  function draw() {
    if (pinMap) { pinMap.remove(); pinMap = pin = pinZone = countyShape = null; }
    const s = screen(), { lead, order } = route(), step = at - lead + 1, total = order.length - lead;
    box.innerHTML = s.html();
    error.textContent = '';
    $('bar').innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('');
    $('count').textContent = step > 0 ? `Step ${step} of ${total}` : 'Before you start';
    $('back').hidden = !at; $('next').hidden = false; $('next').textContent = s.next || 'Next'; $('close').textContent = 'Close';
    box.scrollTop = 0;
    s.ready?.();
    $('step-title').focus({ preventScroll: true });
    save();
  }
  function go(n) { at = Math.max(0, Math.min(last(), n)); draw(); }

  // Location
  function startPinMap() {
    pinMap = baseMap('pinmap');
    if (draft.county) setCounty(draft.county);
    else if (draft.lat != null) { pinMap.setView([draft.lat, draft.lon], 11); setPin(draft.lat, draft.lon, draft.from); }
    else { pinMap.fitBounds(map.getBounds()); $('where-text').textContent = news() ? 'Nothing marked yet.' : 'Tap the map to drop a pin, then drag it to fine-tune.'; }
    pinMap.on('click', e => setPin(e.latlng.lat, e.latlng.lng, 'pin'));
    setUpFinder(box.querySelector('[data-finder]'), hit => hit.county ? setCounty(hit.county) : goTo(pinMap, hit), news());
  }
  // For stories that don't give the exact spot: the whole county, outlined.
  function setCounty(id) {
    const c = countyOf(id);
    draft.county = id; draft.lat = draft.lon = null; draft.from = 'county'; error.textContent = '';
    pin?.remove(); pinZone?.remove(); countyShape?.remove(); pin = pinZone = null;
    countyShape = L.geoJSON(c.shape, { interactive: false, style: { color: '#8a1538', weight: 3, fillColor: '#c9ec3f', fillOpacity: .35 } }).addTo(pinMap);
    pinMap.fitBounds(countyShape.getBounds().pad(.15));
    $('where-text').textContent = `Somewhere in ${c.label}. Tap the map if you find out the exact spot.`;
    $('use-county').hidden = true; save();
  }
  function setPin(lat, lon, from, note = '') {
    countyShape?.remove(); countyShape = null; draft.county = '';
    draft.lat = lat; draft.lon = lon; draft.from = from; error.textContent = '';
    const pub = publicPoint(lat, lon);
    if (!pin) {
      pin = L.marker([lat, lon], { draggable: true, autoPan: true, title: 'Slide location. Drag to move.', icon: L.divIcon({ className: '', iconSize: [36, 46], iconAnchor: [18, 45], html: '<svg class="pin" viewBox="0 0 36 46"><path d="M18 45Q3 28 3 17a15 15 0 0 1 30 0Q33 28 18 45Z" fill="#d1107a" stroke="#fff" stroke-width="2.500"/><circle cx="18" cy="17" r="5.500" fill="#fff"/></svg>' }) }).addTo(pinMap);
      pin.on('dragend', () => { const p = pin.getLatLng(); setPin(p.lat, p.lng, 'pin'); });
      pinZone = L.circle([pub.lat, pub.lon], { radius: PUBLIC_RADIUS_M, color: '#1f1a1b', weight: 2, dashArray: '5 6', fillOpacity: .12, interactive: false }).addTo(pinMap);
    }
    pin.setLatLng([lat, lon]); pinZone.setLatLng([pub.lat, pub.lon]);
    $('where-text').textContent = `${note ? note + ' ' : ''}${placeName(lat, lon)}. The public map shows only the dashed circle.`;
    const c = news() && countyAt(lat, lon);
    $('use-county').hidden = !c;
    if (c) { $('use-county').textContent = `Not sure of the spot? Use all of ${c.label}`; $('use-county').dataset.county = c.id; }
    save();
  }
  function useHere() {
    const say = t => { if ($('where-text')) $('where-text').textContent = t; };
    if (!navigator.geolocation) return say('This browser can’t share a location. Tap the map instead.');
    say('Finding you…');
    navigator.geolocation.getCurrentPosition(
      p => { if (!pinMap) return; const c = p.coords; pinMap.setView([c.latitude, c.longitude], 13); setPin(c.latitude, c.longitude, 'device', `This is you, give or take ${Math.max(1, Math.round(c.accuracy * 3.281))} feet. Drag the pin to the slide.`); },
      e => say(e.code === 1 ? (window.self !== window.top ? 'This preview page blocks location, so tap the map instead. The button will work on the real site.' : 'Location is turned off for this site. You can allow it in your browser, or tap the map.') : 'Couldn’t find your location. Tap the map instead.'),
      { enableHighAccuracy: true, timeout: 12000 });
  }

  // Photos are redrawn in the browser, which drops the hidden data (location, phone model) from the copy we keep.
  async function readPhoto(file) {
    let gps = null;
    try { gps = await exifr.gps(file); } catch {}
    let photo = '';
    try {
      const img = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      photo = c.toDataURL('image/jpeg', .82);
    } catch {}
    return { gps: gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude) ? gps : null, photo };
  }
  async function wherePhoto(file) {
    $('where-text').textContent = 'Reading the photo…';
    const { gps, photo } = await readPhoto(file);
    if (photo) { draft.photo = photo; draft.photoName = file.name; }
    if (!pinMap) return;
    const kept = photo ? ' The photo is attached to your report.' : '';
    if (gps) { pinMap.setView([gps.latitude, gps.longitude], 12); setPin(gps.latitude, gps.longitude, 'photo', `Found the photo’s location.${kept}`); }
    else $('where-text').textContent = `That photo has no location saved in it, so tap the map to drop a pin.${kept}`;
  }
  function drawPhoto(message = '') {
    const el = $('photo-box'); if (!el) return;
    const thing = news() ? 'screenshot' : 'photo';
    if (typeof message !== 'string') message = '';
    if (!draft.photo && draft.photoName && !message) message = `The page reloaded, so please add ${draft.photoName} again.`;
    el.innerHTML = draft.photo
      ? `<img src="${draft.photo}" alt="Your ${thing}"><div><strong>${esc(draft.photoName || 'Your ' + thing)}</strong><small>${news() ? 'Only the reviewer will see this.' : 'Hidden location data has been removed from this copy.'}</small><button type="button" class="link" id="drop-photo">Remove ${thing}</button></div>`
      : `<label class="upload" for="photo"><strong>Add a ${thing}</strong><small>${esc(message || (news() ? 'Only the reviewer will see it, not the public map.' : 'Taken from a safe distance. We remove its hidden location data.'))}</small><input type="file" id="photo" accept="image/*"></label>`;
  }

  async function finish() {
    let id = 'mine-' + Date.now();
    if (LIVE) {
      checking = true; $('next').disabled = $('back').disabled = true; $('next').textContent = 'Sending…'; error.textContent = '';
      try { id = (await sendReport({ ...draft, website: $('website')?.value })).id; }
      catch (e) { error.textContent = e.message; $('next').textContent = 'Try again'; return; }
      finally { checking = false; $('next').disabled = $('back').disabled = false; }
    }
    const pub = draft.county ? middleOf(countyOf(draft.county).shape) : publicPoint(draft.lat, draft.lon);
    const { lat, lon, from, email, follow, hurt, photoName, ...open } = draft; // the private answers are left behind here
    const inCounty = draft.county || countyAt(draft.lat, draft.lon)?.id || '';
    const r = { ...open, inCounty, added: daysAgo(0), id, pub, place: draft.county ? `Somewhere in ${countyOf(draft.county).label}` : placeName(pub.lat, pub.lon) };
    if (news()) r.photo = ''; // screenshots are someone else's work, so only the reviewer gets them
    const before = mine;
    // Notes, links and photos wait for review, so a real report joins the list without them, as everyone else sees it.
    mine = [LIVE ? { ...r, live: true, notes: '', news: '', photo: '' } : r, ...mine];
    if (!keepMine(mine)) keepMine(mine.map(({ photo, ...m }) => m));
    const won = newBadges(before, mine), gained = scoreOf(mine) - scoreOf(before);
    draft = blank(); at = 0; save();
    box.innerHTML = `<div class="done"><div class="hero">${r.photo ? `<img src="${r.photo}" alt="Your photo">` : sketch(r.type)}</div>${title('Thanks, it’s on the map', `${typeOf(r.type).name}, ${esc(r.place.replace(/^[NS](?=ear|omewhere)/, c => c.toLowerCase()))}. It’s marked “unverified” until someone reviews it.`)}${won.length ? `<p class="small">New in your notebook, +${gained} SlideScore</p><div class="badges won">${won.map(wonCard).join('')}</div>` : ''}<button type="button" class="go" id="see" data-see="${r.id}">See it on the map</button><p class="small">This is a test report. It stays in this browser tab and disappears when you close it.</p></div>`;
    $('bar').querySelectorAll('i').forEach(i => i.className = 'on'); $('count').textContent = 'Done'; $('back').hidden = $('next').hidden = true; error.textContent = '';
    // Make sure the new report isn't hidden by the current filters.
    GROUPS.forEach(g => filter.groups.add(g.id)); filter.days = filter.status = filter.via = 'all';
    picked = null; drawList(); drawMarkers(); INVENTORY.redraw(); $('step-title').focus();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (checking || $('next').hidden) return;
    const problem = screen().check?.();
    if (problem) { error.textContent = problem; return; }
    at === last() ? finish() : go(at + 1);
  });
  form.addEventListener('input', e => {
    const { name, value, type, checked } = e.target;
    if (!(name in draft) || type === 'file') return;
    if (name === 'via' && value !== draft.via) draft.photo = draft.photoName = ''; // a photo and a screenshot aren't the same thing
    if (name === 'hurt') { draft.hurt = checked; $('w-hurt').hidden = !checked; }
    else if (type === 'checkbox') {
      const others = draft[name].filter(v => v !== value);
      const clash = CLASH.filter(c => c.includes(value)).flat();
      draft[name] = !checked ? others : ALONE.includes(value) ? [value] : [...others.filter(v => !ALONE.includes(v) && !clash.includes(v)), value];
      form.querySelectorAll(`[name=${name}]`).forEach(i => { i.checked = draft[name].includes(i.value); });
    } else draft[name] = type === 'url' || type === 'email' ? value.trim() : value;
    if (name === 'moving') $('w-moving').hidden = value !== 'Yes';
    error.textContent = ''; save();
  });
  form.addEventListener('change', async e => {
    const file = e.target.type === 'file' && e.target.files[0]; if (!file) return;
    checking = true;
    try {
      if (e.target.id === 'where-photo') await wherePhoto(file);
      else { const { photo } = await readPhoto(file); draft.photo = draft.photoName = ''; if (photo) { draft.photo = photo; draft.photoName = file.name; } drawPhoto(photo ? '' : 'This browser can’t open that file. Try a JPEG or PNG.'); }
    } finally { checking = false; e.target.value = ''; }
  });
  form.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'back') go(at - 1);
    else if (b.id === 'close') dialog.close();
    else if (b.dataset.day) { draft.date = $('date').value = daysAgo(+b.dataset.day); error.textContent = ''; save(); }
    else if (b.dataset.go) go(route().order.indexOf(b.dataset.go));
    else if (b.id === 'use-here') useHere();
    else if (b.id === 'use-county') setCounty(b.dataset.county);
    else if (b.id === 'use-photo') $('where-photo').click();
    else if (b.id === 'drop-photo') { draft.photo = draft.photoName = ''; drawPhoto(); }
    else if (b.dataset.see) { dialog.close(); select(b.dataset.see); }
  });
  const label = () => { $('open-report').textContent = at > 0 ? 'Continue your report' : 'Report a landslide'; };
  dialog.addEventListener('close', () => { if (pinMap) { pinMap.remove(); pinMap = pin = pinZone = countyShape = null; } label(); });
  $('open-report').addEventListener('click', () => { dialog.showModal(); draw(); });
  if (!draft.via || at > last() || (at > route().order.indexOf('where') && draft.lat == null && !draft.county)) at = 0;
  label();
}
