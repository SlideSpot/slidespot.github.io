// The review page. Signing in takes a password and a code from a phone app, and the database checks both again on every step.
{
  const main = document.getElementById('review'), out = document.getElementById('sign-out');
  const sb = supabase.createClient(DB.url, DB.key, { auth: { storage: sessionStorage, storageKey: 'slidespot-review', detectSessionInUrl: false } }); // closing the tab signs you out
  let waiting = [], done = [], others = [], tab = 'waiting', open = null, pinMap = null, photoUrl = '';

  const ask = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const friendly = e => /invalid login/i.test(e.message) ? 'That email or password isn’t right.' : /invalid totp|invalid.*code/i.test(e.message) ? 'That code didn’t work. Codes change every 30 seconds, so try the newest one.' : /fetch|network/i.test(e.message) ? 'Couldn’t connect. Please try again.' : e.message;
  // Runs a form or button once at a time, and shows what went wrong next to it.
  async function attempt(box, work) {
    const say = box.querySelector('[role=alert]'), buttons = [...box.querySelectorAll('button')].filter(b => !b.disabled);
    say.textContent = ''; buttons.forEach(b => { b.disabled = true; });
    try { await work(); } catch (e) { say.textContent = friendly(e); } finally { buttons.forEach(b => { b.disabled = false; }); }
  }
  const card = (title, body) => { main.innerHTML = `<form class="signin" novalidate><h2 tabindex="-1">${title}</h2>${body}<p role="alert"></p></form>`; main.querySelector('input,h2').focus(); return main.querySelector('form'); };

  // ---------- Signing in ----------
  function signIn() {
    out.hidden = true;
    const f = card('Reviewer sign in', `<label for="who">Email<input id="who" type="email" autocomplete="username"></label><label for="pass">Password<input id="pass" type="password" autocomplete="current-password"></label><button class="go">Sign in</button>`);
    f.addEventListener('submit', e => { e.preventDefault(); attempt(f, async () => { await ask(sb.auth.signInWithPassword({ email: f.who.value.trim(), password: f.pass.value })); await route(); }); });
  }
  async function secondStep() {
    const { all } = await ask(sb.auth.mfa.listFactors()), ready = all.find(x => x.factor_type === 'totp' && x.status === 'verified');
    let id = ready?.id, setup = '';
    if (!ready) {
      for (const x of all) await ask(sb.auth.mfa.unenroll({ factorId: x.id })); // left over from an earlier try that wasn't finished
      const n = await ask(sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Phone app', issuer: 'SlideSpot' }));
      id = n.id;
      setup = `<p>Scan this with an authenticator app on your phone, such as Google Authenticator, or the passwords app that came with your phone. You only do this once.</p><img class="qr" alt="Code to scan with your authenticator app" src="${esc(n.totp.qr_code)}"><p class="small">Can’t scan it? Type this into the app: <code>${esc(n.totp.secret)}</code></p>`;
    }
    const f = card(ready ? 'Enter your code' : 'Set up your second step', `${setup}<label for="code">6-digit code from the app<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label><button class="go">Continue</button>`);
    f.addEventListener('submit', e => { e.preventDefault(); attempt(f, async () => { await ask(sb.auth.mfa.challengeAndVerify({ factorId: id, code: f.code.value.replace(/\s/g, '') })); await route(); }); });
  }
  async function route() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return signIn();
    out.hidden = false;
    if ((await ask(sb.auth.mfa.getAuthenticatorAssuranceLevel())).currentLevel !== 'aal2') return secondStep();
    if (!await ask(sb.rpc('am_i_reviewer'))) { card('Not on the reviewer list', '<p>You’re signed in, but this account can’t review reports yet.</p>'); return; }
    await load(); drawQueue();
  }
  async function load() { [waiting, done, others] = await Promise.all([ask(sb.rpc('review_queue')), ask(sb.rpc('review_done')), loadReports()]); }

  // ---------- The list ----------
  const placeOf = r => { const p = r.private; return p.lat != null ? placeName(p.lat, p.lon) : `Somewhere in ${countyOf(r.county_only)?.label || 'an unknown county'}`; };
  const when = r => whenText({ date: r.happened, time: (r.clock_time || '').slice(0, 5), part: r.day_part });
  const STATUS = { unverified: 'Waiting', held: 'Hidden until you decide', reviewed: 'Approved', hidden: 'Hidden', merged: 'Joined with another' };
  function clearDetail() { open = null; pinMap?.remove(); pinMap = null; if (photoUrl) URL.revokeObjectURL(photoUrl); photoUrl = ''; }
  function drawQueue(note = '') {
    clearDetail();
    const rows = tab === 'waiting' ? waiting : done;
    main.innerHTML = `<div class="queue"><h2 tabindex="-1">Review reports</h2><p role="status">${esc(note)}</p>
      <div class="chips" role="group" aria-label="Which reports to show"><button type="button" data-tab="waiting" aria-pressed="${tab === 'waiting'}">Waiting <b>${waiting.length}</b></button><button type="button" data-tab="done" aria-pressed="${tab === 'done'}">Decided <b>${done.length}</b></button><button type="button" class="link" id="refresh">Check for new ones</button></div>
      ${rows.length ? '' : `<p class="empty">${tab === 'waiting' ? 'Nothing to review right now.' : 'No decisions yet.'}</p>`}
      <ul class="cards">${rows.map(r => `<li><button type="button" data-open="${r.id}"><span class="thumb">${sketch(r.type)}</span><span><strong>${typeOf(r.type).name}</strong><span>${esc(placeOf(r))}</span><span>${when(r)}</span><span class="tags">${r.status === 'unverified' ? '' : `<span class="tag src">${STATUS[r.status]}</span>`}${r.private.hurt ? '<span class="tag alarm">Someone may be hurt</span>' : ''}${r.flags.length ? `<span class="tag alarm">${r.flags.length} ${r.flags.length === 1 ? 'problem' : 'problems'} reported</span>` : ''}${r.via === 'news' ? '<span class="tag src">From the news</span>' : ''}${r.private.photo_path ? '<span class="tag src">Photo</span>' : ''}${r.private.notes ? '<span class="tag src">Notes</span>' : ''}</span></span></button></li>`).join('')}</ul>
      <div class="decide backup"><h3>Backup</h3><p class="small">Saves every report and photo to this computer. It has exact locations, so keep it somewhere private.</p><button type="button" class="plain" id="backup">Download a backup</button><p role="status"></p><p role="alert"></p></div></div>`;
  }
  async function saveBackup(box) {
    const say = t => { box.querySelector('[role=status]').textContent = t; };
    say('Collecting the reports…');
    try {
      const b = await ask(sb.rpc('backup'));
      const { zip, lost } = await makeBackup(b, async path => new Uint8Array(await (await ask(sb.storage.from('incoming').download(path))).arrayBuffer()), say);
      const a = document.createElement('a'), url = URL.createObjectURL(zip); a.href = url; a.download = `slidespot-backup-${daysAgo(0)}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      say(`Downloaded ${b.reports.length} ${b.reports.length === 1 ? 'report' : 'reports'}.${lost ? ` ${lost} ${lost === 1 ? 'photo' : 'photos'} couldn’t be saved. Try again in a few minutes.` : ''}`);
    } catch (e) { say(''); throw e; }
  }

  // ---------- One report ----------
  function drawReport(r) {
    clearDetail(); open = r;
    const p = r.private, isDone = !['unverified', 'held'].includes(r.status), news = r.via === 'news';
    const row = (k, v) => v && v.length ? `<div><dt>${k}</dt><dd>${esc(Array.isArray(v) ? v.join(', ') : v)}</dd></div>` : '';
    const tick = (id, text, on = false) => `<label class="tick"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${text}</span></label>`;
    const near = others.filter(o => o.id !== r.id && o.type && milesApart(o, r) < 30).sort((a, b) => milesApart(a, r) - milesApart(b, r)).slice(0, 12);
    const link = /^https?:\/\//i.test(p.news || '') ? `<a href="${esc(p.news)}" target="_blank" rel="noopener noreferrer nofollow">${esc(p.news)}</a>` : esc(p.news);
    main.innerHTML = `<div class="one"><button type="button" class="link" id="to-queue">Back to the list</button>
      <h2 tabindex="-1">${typeOf(r.type).name}</h2><p class="tags"><span class="tag src">${STATUS[r.status]}</span>${news ? '<span class="tag src">From the news</span>' : ''}${p.hurt ? '<span class="tag alarm">Someone may be hurt</span>' : ''}</p>
      ${r.flags.length ? `<p class="warn">People reported a problem: ${esc(r.flags.join(', ') || 'no reason given')}</p>` : ''}
      <div class="two"><section><div id="pinmap"></div><p class="small" id="spot"></p>
        <div id="photo">${p.photo_path ? '<p class="small">Loading the photo…</p>' : ''}</div></section>
      <section><dl>${row('When', when(r) + (r.sure ? ` (${r.sure.toLowerCase()})` : ''))}${row('Sent', new Date(r.added).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }))}${row('Rain', r.rain)}${row('Also', r.also)}${row('Amount', amountText(r.amount))}${row('Still moving', r.moving)}${row('Road blocked', r.road)}${row('Damage', r.damage)}${row('Source', r.source)}</dl>
      ${p.contact_ok ? '<p><button type="button" class="link" id="email">Show their email</button> <span class="small">They agreed to be contacted about this report.</span></p>' : ''}
      ${isDone ? `<div class="decide"><p>${{ reviewed: 'You approved this one, so it shows as reviewed.', hidden: 'This one is off the map.', merged: 'This one was joined with another report of the same landslide.' }[r.status]}</p><button type="button" class="plain" id="reopen">Undo, and review it again</button><p role="alert"></p></div>` : `
      <div class="decide"><h3>What did they get right?</h3><p class="small">Each one earns them a bonus point. Nobody loses points.</p>${tick('ok-type', 'The type')}${tick('ok-place', 'The place')}${tick('ok-date', 'The date')}
        <h3>Fix anything that’s wrong</h3>
        <label for="type">Type<select id="type">${[...TYPES.map(t => [t.id, t.name]), ...GROUPS.filter(g => g.id !== 'unsure').map(g => [g.id + '-any', typeOf(g.id + '-any').name])].map(([id, n]) => `<option value="${id}" ${id === r.type ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label for="date">Date<input type="date" id="date" value="${r.happened}" max="${daysAgo(0)}"></label>
        <label for="amount">How much moved<select id="amount"><option value="">Skipped</option>${AMOUNTS.map(a => `<option ${a.id === r.amount ? 'selected' : ''}>${a.id}</option>`).join('')}</select></label>
        <p class="small">To fix the place, drag the pin${p.lat == null ? ', or tap the map to add one' : ' or tap the map'}.</p>
        ${p.notes || p.news || (p.photo_path && !news) ? '<h3>Show these to everyone?</h3>' : ''}
        ${p.notes ? `<blockquote>${esc(p.notes)}</blockquote>${tick('show-notes', 'Show the notes')}` : ''}${p.news ? `<p>${link}</p>${/^https?:\/\//i.test(p.news) ? tick('show-news', 'Show the link') : ''}` : ''}${p.photo_path ? news ? '<p class="small">The screenshot stays private, because it’s someone else’s work.</p>' : tick('show-photo', 'Show the photo') : ''}
        <p role="alert"></p><div class="ways"><button type="button" class="go" id="approve">Approve</button><button type="button" class="plain" id="hide">Hide from the map</button></div>
        ${near.length ? `<label for="same">Same landslide as another report?<select id="same"><option value="">No</option>${near.map(o => `<option value="${o.id}">${esc(`${typeOf(o.type).name}, ${niceDay(o.date)}, ${o.place}`)}</option>`).join('')}</select></label><button type="button" class="plain" id="join" disabled>Join them</button>` : ''}
      </div>`}</section></div></div>`;
    main.querySelector('h2').focus({ preventScroll: true }); scrollTo(0, 0);
    drawPin(r, !isDone); if (p.photo_path) showPhoto(r);
  }
  const at = r => { const c = countyOf(r.county_only); return r.private.lat != null ? { lat: r.private.lat, lon: r.private.lon } : c ? middleOf(c.shape) : { lat: 39.8, lon: -98.6 }; };
  const milesApart = (o, r) => { const a = at(r); return milesBetween(o.pub.lat, o.pub.lon, a.lat, a.lon); };

  function drawPin(r, canMove) {
    const p = r.private, spot = document.getElementById('spot');
    pinMap = baseMap('pinmap'); r.moved = null; let pin = null;
    const place = (lat, lon) => {
      if (pin) pin.setLatLng([lat, lon]);
      else { pin = L.marker([lat, lon], { draggable: canMove, title: 'Exact spot', icon: pinIcon({ type: r.type, reviewed: true }, true) }).addTo(pinMap); pin.on('dragend', () => { const q = pin.getLatLng(); move(q.lat, q.lng); }); }
      spot.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}. ${placeName(lat, lon)}. Only you can see the exact spot.`;
    };
    const move = (lat, lon) => {
      place(lat, lon); r.moved = { lat, lon, inCounty: countyAt(lat, lon)?.id || '' };
      const ok = document.getElementById('ok-place'); if (ok) ok.checked = false; // the place they gave wasn't right
    };
    if (p.lat != null) { pinMap.setView([p.lat, p.lon], 11); place(p.lat, p.lon); }
    else if (!countyOf(r.county_only)) { pinMap.setView([39.8, -98.6], 3); spot.textContent = 'They gave a county that doesn’t exist, so this isn’t on the map.'; }
    else { const shape = L.geoJSON(countyOf(r.county_only).shape, { interactive: false, style: { color: '#8a1538', weight: 3, fillOpacity: .15 } }).addTo(pinMap); pinMap.fitBounds(shape.getBounds().pad(.1)); spot.textContent = `They only gave the county: ${countyOf(r.county_only).label}.`; }
    if (canMove) pinMap.on('click', e => move(e.latlng.lat, e.latlng.lng));
  }
  async function showPhoto(r) {
    const box = document.getElementById('photo');
    try {
      r.blob = await ask(sb.storage.from('incoming').download(r.private.photo_path));
      if (open !== r) return;
      photoUrl = URL.createObjectURL(r.blob); box.innerHTML = `<img src="${photoUrl}" alt="Photo sent with this report">`;
    } catch { if (open === r) box.innerHTML = '<p class="small">The photo couldn’t be loaded.</p>'; }
  }

  // ---------- Decisions ----------
  const val = id => document.getElementById(id)?.value, on = id => !!document.getElementById(id)?.checked;
  async function approve(r) {
    if (!val('date')) throw new Error('Add a date. A best guess is fine.');
    const changes = {}, publish = { notes: on('show-notes'), news: on('show-news') };
    if (val('type') !== r.type) changes.type = val('type');
    if (val('date') !== r.happened) changes.happened = val('date');
    if (val('amount') !== r.amount) changes.amount = val('amount');
    if (r.moved) Object.assign(changes, r.moved);
    else if (r.private.lat != null) { // the county score goes by the pin, whatever county was sent with it
      const c = countyAt(r.private.lat, r.private.lon)?.id || '';
      if (c && c !== r.in_county) changes.inCounty = c;
    } else if (!countyOf(r.county_only)) throw new Error('Tap the map to add a place first, or hide this report.');
    if (on('show-photo')) {
      if (!r.blob) throw new Error('The photo hasn’t loaded yet, so it can’t be shown.');
      const { error } = await sb.storage.from('photos').upload(r.private.photo_path, r.blob, { contentType: 'image/jpeg' });
      if (error && !/exists/i.test(error.message)) throw error;
      publish.photo = r.private.photo_path;
    }
    await ask(sb.rpc('review_report', { rid: r.id, changes, checks: { type: on('ok-type'), place: on('ok-place'), date: on('ok-date') }, publish }));
  }
  const unpublish = async r => { if (r.photo) await ask(sb.storage.from('photos').remove([r.photo])); };
  async function decide(box, work, note) { await attempt(box, async () => { await work(); await load(); drawQueue(note); main.querySelector('h2').focus(); }); }

  main.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const r = open, box = b.closest('.decide');
    if (b.dataset.tab) { tab = b.dataset.tab; drawQueue(); }
    else if (b.dataset.open) drawReport([...waiting, ...done].find(x => x.id === b.dataset.open));
    else if (b.id === 'to-queue') drawQueue();
    else if (b.id === 'refresh') load().then(() => drawQueue('Up to date.'), x => drawQueue(friendly(x)));
    else if (b.id === 'approve') decide(box, () => approve(r), 'Approved. It now shows as reviewed.');
    else if (b.id === 'hide') decide(box, () => ask(sb.rpc('set_report_aside', { rid: r.id })), 'Hidden. You can undo this under Decided.');
    else if (b.id === 'join') decide(box, () => ask(sb.rpc('set_report_aside', { rid: r.id, same_as: val('same') })), 'Joined with the other report. You can undo this under Decided.');
    else if (b.id === 'reopen') decide(box, async () => { await unpublish(r); await ask(sb.rpc('reopen_report', { rid: r.id })); }, 'It’s back in the waiting list.');
    else if (b.id === 'email') showEmail(b, r);
    else if (b.id === 'backup') attempt(box, () => saveBackup(box));
  });
  main.addEventListener('change', e => {
    // If you correct an answer, it can't also count as right.
    const fixes = { type: 'ok-type', date: 'ok-date' }[e.target.id];
    if (fixes) document.getElementById(fixes).checked = false;
    if (e.target.id === 'same') document.getElementById('join').disabled = !e.target.value;
  });
  async function showEmail(b, r) {
    b.disabled = true;
    try {
      const { data: { session } } = await sb.auth.getSession();
      const res = await fetch(`${DB.url}/functions/v1/send-report`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ emailFor: r.id }) });
      const a = await res.json(); if (!a.email) throw new Error(a.error);
      b.parentElement.innerHTML = `Email: <strong>${esc(a.email)}</strong>`;
    } catch { b.disabled = false; b.nextElementSibling.textContent = 'The email couldn’t be opened. Please try again.'; }
  }
  out.addEventListener('click', async () => { clearDetail(); waiting = done = []; await sb.auth.signOut({ scope: 'local' }); signIn(); });
  route().catch(e => { signIn(); main.querySelector('[role=alert]').textContent = friendly(e); });
}
