// The "My notebook" page: SlideScore, rank, badges, county scores and a practice quiz. The rules are in badges.js.
const myScore = () => scoreOf(mine);
function badgeCard(b) {
  const step = Math.max(0, b.have - 1), left = b.next;
  const text = !left ? 'Complete' : left.n === 1 && !left.tag.includes('yr') ? b.how : `${b.how}. Next: ${left.tag.includes('yr') ? left.tag.replace('+ yr', '') + (left.n === 1 ? ' year back' : ' years back') : `${Math.min(b.now, left.n)} of ${left.n}`}`;
  return `<div class="bcard">${badgeArt(b, b.have ? step : 0, !!b.have)}<strong>${b.name}</strong><span class="pips" role="img" aria-label="${b.have} of ${b.steps.length} earned">${b.steps.map((_, i) => `<i class="${i < b.have ? 'on' : ''}"></i>`).join('')}</span><small>${text}</small></div>`;
}
// What changed between two lists of reports, for the "thanks" screen.
function newBadges(before, after) { const old = badgeState(before); return badgeState(after).filter((b, i) => b.have > old[i].have); }
const wonCard = b => `<div class="bcard">${badgeArt(b, b.have - 1, true)}<strong>${b.name}</strong></div>`;

// The answer comes first; the choices are shown in the list order from sketches.js.
const QUIZ = [['rotational', 'rockslide', 'debrisflow', 'spread'], ['debrisflow', 'earthflow', 'rockfall', 'translational'], ['creep', 'spread', 'avalanche', 'rotational'], ['rockfall', 'rockslide', 'avalanche', 'creep'], ['translational', 'rotational', 'earthflow', 'rockslide']];
let allTime = false, round = 0, right = 0, answer = '';
function drawBook() {
  const points = myScore(), rank = rankOf(points), counties = countyScores(allTime ? allReports() : thisWaterYear(allReports())).slice(0, 5);
  const over = round === QUIZ.length, id = over ? '' : QUIZ[round][0];
  document.getElementById('book').innerHTML = `<div class="page">
    <h2 tabindex="-1">My notebook</h2>
    <div class="score"><p><small>SlideScore</small><strong>${points}</strong><small>${rank.name}</small></p><div><p>${rank.next ? `${rank.next[1] - points} more points to reach ${rank.next[0]}.` : 'You’ve reached the top rank.'}</p><div class="meter" aria-hidden="true"><i style="width:${rank.next ? Math.round((points - rank.from) / (rank.next[1] - rank.from) * 100) : 100}%"></i></div><ol class="grains" aria-label="Ranks">${RANKS.map(([n], i) => `<li class="${i <= rank.i ? 'on' : ''}"><i style="--s:${10 + i * 5}px"></i>${n}</li>`).join('')}</ol></div></div>
    <h2>Badges</h2><p class="lead">First badges show up right away. The bigger ones count reports that have been reviewed. Old landslides and news stories count too, so there’s never a reason to go near one.</p>
    <div class="badges">${badgeState(mine).map(badgeCard).join('')}</div>
    <h2>County scores</h2><p class="lead">Counties earn ${COUNTY.slide} points for each reviewed landslide there, and ${COUNTY.type} for each different type. Scores start over every October 1, with the new water year.</p>
    <div class="chips" role="group" aria-label="Which scores to show"><button type="button" data-span="" aria-pressed="${!allTime}">Water year ${waterYear().name}</button><button type="button" data-span="all" aria-pressed="${allTime}">All time</button></div>
    ${counties.length ? '' : '<p>No reviewed landslides yet this water year.</p>'}<ol class="counties">${counties.map(c => `<li><strong>${c.label}</strong><small>${c.slides} landslide${c.slides > 1 ? 's' : ''}, ${c.types} type${c.types === 1 ? '' : 's'}</small><b>${c.points}</b></li>`).join('')}</ol>
    <h2>What slid here?</h2><p class="lead">Practice telling slides apart. This one is just for fun, with no points.</p>
    ${over ? `<div class="quiz end"><p><strong>${right} of ${QUIZ.length} right.</strong> ${right === QUIZ.length ? 'Rocky is almost impressed.' : 'Silt says have another go.'}</p><button type="button" class="go" data-again>Play again</button></div>`
      : `<div class="quiz"><div class="pic ${answer ? '' : 'nolabels'}">${sketch(id)}</div><div><p class="small">Sketch ${round + 1} of ${QUIZ.length}</p><div class="picks">${TYPES.filter(t => QUIZ[round].includes(t.id)).map(t => `<button type="button" data-guess="${t.id}" ${answer ? 'disabled' : ''} class="${answer && t.id === id ? 'yes' : answer === t.id ? 'no' : ''}">${t.name}</button>`).join('')}</div>
        <div aria-live="polite">${answer ? `<p><strong>${answer === id ? 'Right.' : `This one is ${id === 'creep' ? '' : /^[aeiou]/i.test(typeOf(id).name) ? 'an ' : 'a '}${typeOf(id).name.toLowerCase()}.`}</strong> ${typeOf(id).cue}</p><button type="button" class="go" data-next>${round + 1 < QUIZ.length ? 'Next sketch' : 'See my score'}</button>` : ''}</div></div></div>`}
  </div>`;
}
document.getElementById('book').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.guess) { answer = b.dataset.guess; if (answer === QUIZ[round][0]) right++; }
  else if ('next' in b.dataset) { round++; answer = ''; }
  else if ('again' in b.dataset) { round = right = 0; answer = ''; }
  else if ('span' in b.dataset) allTime = !!b.dataset.span;
  const y = scrollY; drawBook(); scrollTo(0, y);
  document.querySelector('span' in b.dataset ? `#book [data-span="${b.dataset.span}"]` : '#book [data-next], #book [data-again], #book [data-guess]')?.focus({ preventScroll: true });
});
const PAGES = { map: document.querySelector('main'), book: document.getElementById('book'), why: document.getElementById('why'), about: document.getElementById('about'), privacy: document.getElementById('privacy') };
function showPage(page) {
  for (const [id, el] of Object.entries(PAGES)) {
    el.hidden = id !== page;
    const tab = document.getElementById('tab-' + id);
    if (!tab) continue; // the privacy page opens from the footer, the About page and the form
    id === page ? tab.setAttribute('aria-current', 'page') : tab.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
  if (page === 'book') drawBook(); else if (page === 'map') map.invalidateSize();
}
for (const id in PAGES) document.getElementById('tab-' + id)?.addEventListener('click', () => showPage(id));
document.addEventListener('click', e => { if (e.target.closest('[data-privacy]')) { document.getElementById('form').close(); showPage('privacy'); PAGES.privacy.scrollTop = 0; PAGES.privacy.querySelector('h2').focus({ preventScroll: true }); } });
document.querySelector('[data-report]').addEventListener('click', () => document.getElementById('open-report').click());
document.getElementById('foot-about').addEventListener('click', () => showPage('about'));
document.getElementById('report').addEventListener('click', e => { if (e.target.closest('[data-see]')) showPage('map'); }, true);
document.querySelectorAll('[data-mascot]').forEach(el => { el.innerHTML = mascot(el.dataset.mascot, el.dataset.alt); });
