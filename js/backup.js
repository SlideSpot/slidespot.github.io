// Makes the backup file on the review page: one zip with everything from the database, a spreadsheet, and the photos.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

// A plain zip, without squeezing the files smaller. Photos are already squeezed. files: [[name, bytes], ...]
function makeZip(files) {
  const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  const parts = [], index = []; let at = 0, indexSize = 0;
  const block = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); let i = 0; for (const [bytes, x] of fields) { bytes === 4 ? v.setUint32(i, x, true) : v.setUint16(i, x, true); i += bytes; } return v.buffer; };
  for (const [name, bytes] of files) {
    const n = new TextEncoder().encode(name), same = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, n.length], [2, 0]];
    parts.push(block(30, [[4, 0x04034b50], ...same]), n, bytes);
    index.push(block(46, [[4, 0x02014b50], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
    at += 30 + n.length + bytes.length; indexSize += 46 + n.length;
  }
  return new Blob([...parts, ...index, block(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, indexSize], [4, at], [2, 0]])], { type: 'application/zip' });
}

// The spreadsheet is for reading. The apostrophe stops a spreadsheet app from running something a person typed as a formula.
function backupSheet(b) {
  const more = new Map(b.details.map(d => [d.report_id, d]));
  const cols = { id: r => r.id, sent: r => r.added, status: r => r.status, 'seen or news': r => r.via, type: r => typeOf(r.type).name, date: r => r.happened, 'how sure': r => r.sure, 'part of day': r => r.day_part, time: r => r.clock_time,
    'exact latitude': (r, d) => d.lat, 'exact longitude': (r, d) => d.lon, county: r => countyOf(r.in_county || r.county_only)?.label, rain: r => r.rain, also: r => r.also, damage: r => r.damage, amount: r => r.amount, 'still moving': r => r.moving, road: r => r.road,
    'someone may be hurt': (r, d) => d.hurt ? 'Yes' : '', notes: (r, d) => d.notes, link: (r, d) => d.news, source: r => r.source, photo: (r, d) => d.photo_path, 'agreed to contact': (r, d) => d.contact_ok ? 'Yes' : 'No' };
  const cell = v => { const s = Array.isArray(v) ? v.join('; ') : String(v ?? ''); return `"${(typeof v !== 'number' && /^\s*[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  return '\ufeff' + [Object.keys(cols).map(cell), ...b.reports.map(r => Object.values(cols).map(f => cell(f(r, more.get(r.id) || {}))))].map(row => row.join(',')).join('\r\n') + '\r\n';
}

const BACKUP_NOTE = `SlideSpot backup

KEEP THIS PRIVATE. It has exact locations, and notes and photos that may not be public.
Never put it on GitHub or in a shared folder.

backup.json   Everything in the database. This is the file that can be put back.
reports.csv   The same reports as a spreadsheet, for reading.
photos/       Every photo that was sent.

Emails are in backup.json, but locked. They can only be opened with the key kept in Supabase, which is not in this file.
`;

// getPhoto(path) gives back a photo's bytes. say(text) shows how far along it is.
async function makeBackup(b, getPhoto, say) {
  const text = s => new TextEncoder().encode(s), paths = b.details.map(d => d.photo_path).filter(Boolean), photos = [], lost = [];
  let next = 0, got = 0;
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++];
      try { photos.push(['photos/' + path, await getPhoto(path)]); } catch { lost.push(path); }
      say(`Saving photos: ${++got} of ${paths.length}`);
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  const note = BACKUP_NOTE + (lost.length ? `\nThese photos couldn't be downloaded:\n${lost.join('\n')}\n` : '');
  return { lost: lost.length, zip: makeZip([['READ ME.txt', text(note)], ['backup.json', text(JSON.stringify(b))], ['reports.csv', text(backupSheet(b))], ...photos]) };
}
