// Real reports: reads them from the database and sends new ones to the program that checks them.
// Every address uses real reports, including the older ?trial links. Only ?samples shows made-up reports and sends nothing, for practice and for the automatic checks.
const LIVE = !new URLSearchParams(location.search).has('samples');
const DB = {
  url: 'https://ohmbdfezvddxwaoxguex.supabase.co',
  key: 'sb_publishable_yb_54JnYSxwFBuBU5n9lOg_Gj3cgXCD' // meant to be public: it can only read what's on the map
};
let published = [], loadProblem = false;

// Turns a database row into the same shape as the sample reports.
// The database only checks that a county is five digits, so one that doesn't exist is caught here. It mustn't break the map for everyone.
const canPlace = r => r.county_only ? !!countyOf(r.county_only) : r.lat != null;
const webLink = u => { try { return /^https?:$/.test(new URL(u).protocol) ? u : ''; } catch { return ''; } };
function fromRow(r) {
  const c = r.county_only && countyOf(r.county_only), pub = c ? middleOf(c.shape) : { lat: r.lat, lon: r.lon };
  return {
    id: r.id, live: true, via: r.via, type: r.type, date: r.happened, sure: r.sure, part: r.day_part, time: (r.clock_time || '').slice(0, 5), added: dayString(new Date(r.added)),
    county: r.county_only || '', inCounty: countyOf(r.in_county) ? r.in_county : '', rain: r.rain, also: r.also, damage: r.damage, amount: r.amount, moving: r.moving, road: r.road, source: r.source,
    notes: r.notes || '', news: webLink(r.news), photo: r.photo ? `${DB.url}/storage/v1/object/public/photos/${encodeURIComponent(r.photo)}` : '',
    reviewed: r.status === 'reviewed', confirmed: r.confirmed, pub, place: c ? `Somewhere in ${c.label}` : placeName(pub.lat, pub.lon)
  };
}

async function loadReports() {
  const rows = [], page = 1000;
  for (let from = 0; ; from += page) {
    const res = await fetch(`${DB.url}/rest/v1/reports?select=*&order=added.desc,id&limit=${page}&offset=${from}`, { headers: { apikey: DB.key } });
    if (!res.ok) throw new Error('Reports didn’t load');
    const some = await res.json(); rows.push(...some);
    if (some.length < page) return rows.filter(canPlace).map(fromRow);
  }
}

// Sends a report, a flag or a contact message (say which in what). Gives back the answer, or an error with a message people can read.
async function sendToReviewer(body, what = 'report') {
  let res;
  try { res = await fetch(`${DB.url}/functions/v1/send-report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error(`Couldn’t connect, so your ${what} hasn’t been sent. ${what === 'report' ? 'Your answers are' : 'It’s'} still here. Try again when you have a signal.`); }
  const answer = await res.json().catch(() => ({}));
  if (!res.ok || !answer.ok) throw new Error(answer.error || `Something went wrong, and your ${what} wasn’t sent. Please try again in a few minutes.`);
  return answer;
}
const sendReport = d => sendToReviewer({
  via: d.via, type: d.type, happened: d.date, sure: d.sure, part: d.part, time: d.time, lat: d.county ? '' : d.lat, lon: d.county ? '' : d.lon, county: d.county, inCounty: d.county || countyAt(d.lat, d.lon)?.id || '',
  rain: d.rain, also: d.also, damage: d.damage, amount: d.amount, moving: d.moving, road: d.road, source: d.source, hurt: d.hurt, notes: d.notes, news: d.news, photo: d.photo, email: d.email, contactOk: d.follow === 'Yes', website: d.website || ''
});
