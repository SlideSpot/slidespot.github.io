// Slide types and their drawings.
//
// The list follows the USGS "Types of Landslides" figure, with two changes: the USGS block slide and
// rockfall drawings are both called Rockslide here, and an adapted topple is called Rockfall.
// People can also pick a whole group when they can't tell which type it is.
const GROUPS = [
  { id: 'rock', name: 'Rock came down', short: 'Rock', color: '#1f1a1b' },
  { id: 'slide', name: 'The ground slid', short: 'Slide', color: '#8a1538' },
  { id: 'flow', name: 'It flowed', short: 'Flow', color: '#d1107a' },
  { id: 'ground', name: 'The ground shifted or cracked', short: 'Shifting ground', color: '#587300' },
  { id: 'unsure', name: 'Not sure', short: 'Not sure', color: '#6e686a' }
];
const TYPES = [
  { id: 'rockfall', group: 'rock', name: 'Rockfall', cue: 'Rocks broke off a cliff or road cut and dropped, bounced or toppled over.', usgs: 'Topple, rockfall' },
  { id: 'rockslide', group: 'rock', name: 'Rockslide', cue: 'Big slabs or blocks of rock slid down a slope and broke into a pile.', usgs: 'Block slide, rockfall' },
  { id: 'rotational', group: 'slide', name: 'Rotational slide', cue: 'Ground sank and tilted back, leaving a curved step at the top. Also called a slump.', usgs: 'Rotational landslide' },
  { id: 'translational', group: 'slide', name: 'Translational slide', cue: 'A sheet of ground slid straight down the slope, leaving a long bare patch.', usgs: 'Translational landslide' },
  { id: 'debrisflow', group: 'flow', name: 'Debris flow', cue: 'Fast, soupy mud, rocks and trees poured down a channel. Often called a mudslide.', usgs: 'Debris flow' },
  { id: 'avalanche', group: 'flow', name: 'Debris avalanche', cue: 'A very large, fast rush of broken rock and soil down an open hillside.', usgs: 'Debris avalanche' },
  { id: 'earthflow', group: 'flow', name: 'Earthflow', cue: 'Soft, wet soil oozed downhill in an hourglass shape.', usgs: 'Earthflow' },
  { id: 'spread', group: 'ground', name: 'Lateral spread', cue: 'Nearly flat ground cracked into pieces that moved apart, often after an earthquake.', usgs: 'Lateral spread' },
  { id: 'creep', group: 'ground', name: 'Creep', cue: 'The slope is moving very slowly. Look for leaning trees, poles and fences.', usgs: 'Creep' },
  { id: 'unsure', group: 'unsure', name: 'Not sure', cue: 'That’s fine. A photo or a note can fill in the rest.', usgs: '' }
];
const groupOf = id => GROUPS.find(g => g.id === id) || GROUPS[4];
// "rock-any" and so on mean "this group, but not sure which type".
const typeOf = id => {
  const t = TYPES.find(x => x.id === id);
  if (t) return { ...t, color: groupOf(t.group).color };
  const g = groupOf(String(id).replace('-any', ''));
  return { id, group: g.id, name: g.id === 'unsure' ? 'Not sure' : `${g.short}, type not sure`, cue: '', color: g.color };
};

// ---- Block diagrams ----
// Each drawing is a block of hillside. u runs downhill (0 top, 1 bottom), v runs from the front edge (0) to the back (1),
// h is height. P turns those into a spot on the 300 x 200 picture.
const P = (u, v, h) => [14 + 196 * u + 78 * v, 148 + 32 * u - 40 * v - h];
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const hill = (top, low, a, b) => u => top + (low - top) * smooth((u - a) / (b - a));
const range = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const f1 = n => n.toFixed(1);
const open = pts => 'M' + pts.map(p => P(...p).map(f1).join(' ')).join('L');
const shape = (pts, fill, w = 2.4, o = 1) => `<path d="${open(pts)}Z" fill="${fill}" fill-opacity="${o}" stroke-width="${w}"/>`;
const line = (pts, w = 1.6, extra = '') => `<path d="${open(pts)}" stroke-width="${w}" ${extra}/>`;
// A smooth closed outline lying on the hillside, from a few [u, v] points.
const loop = (pts, n = 6) => pts.flatMap((p1, i) => {
  const N = pts.length, p0 = pts[(i - 1 + N) % N], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
  return range(0, 1 - 1 / n, n - 1).map(t => [0, 1].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)));
});
const lay = (pts, H, d = 0) => pts.map(([u, v]) => [u, v, H(u) + d]);

// Lime marks whatever moved, burgundy marks the bare scar it left, and the ground itself stays neutral.
const C = { top: '#f6f4f1', soil: '#c9ec3f', dark: '#8a1538', rock: '#9dc216', pale: '#e4f79a', l1: '#d9d3cd', l2: '#f1eeea', l3: '#bdb5ae', l4: '#968d87', road: '#3a3536' };
// The block: colored layers on the front and right-hand faces, then the ground surface.
function block(H, { top = C.top, front = H, layers = [C.l1, C.l2, C.l3, C.l4] } = {}) {
  const us = range(0, 1, 40), n = layers.length, base = -14;
  const cut = (H, u, i) => base + (H(u) - base) * (1 - i / n);
  return layers.map((c, i) => shape([...us.map(u => [u, 0, cut(H, u, i)]), ...us.slice().reverse().map(u => [u, 0, cut(H, u, i + 1)])], c, 1.3)
      + shape([[1, 0, cut(H, 1, i)], [1, 1, cut(H, 1, i)], [1, 1, cut(H, 1, i + 1)], [1, 0, cut(H, 1, i + 1)]], c, 1.3)).join('')
    + shape([...us.map(u => [u, 0, H(u)]), ...us.slice().reverse().map(u => [u, 1, H(u)])], top);
}
const at = (u, v, h) => `translate(${P(u, v, h).map(f1).join(' ')})`;
const tree = (u, v, h, lean = 0, s = .62) => `<g transform="${at(u, v, h)} rotate(${lean}) scale(${s})" stroke-width="2.6"><path d="M0-8V2M0-36 10-8H-10Z" fill="#fff"/></g>`;
const boulder = (u, v, h, r, turn = 0, c = C.pale) => `<g transform="${at(u, v, h)} rotate(${turn}) scale(${r / 10})" stroke-width="${18 / r}"><path d="M-10 2-6-8 4-10 10-2 7 8-5 9Z" fill="${c}"/><path d="M4-10 1 0 10-2M1 0-5 9" stroke-width="${11 / r}"/></g>`;
// A box sitting on the slope, for slabs and slipped pieces of ground. Heights can differ uphill and downhill to tilt it.
const slab = (u0, u1, v0, v1, b0, b1, t0, t1, c = C.rock, top = C.pale) =>
  shape([[u0, v0, b0], [u1, v0, b1], [u1, v0, t1], [u0, v0, t0]], c, 1.8) + shape([[u1, v0, b1], [u1, v1, b1], [u1, v1, t1], [u1, v0, t1]], c, 1.8) + shape([[u0, v0, t0], [u1, v0, t1], [u1, v1, t1], [u0, v1, t0]], top, 1.8);
const label = (text, x, y, lead, end = 'start') => `<g class="lab"><path d="${lead}" stroke-width="1.5"/><text x="${x}" y="${y}" text-anchor="${end}">${text}</text></g>`;
const arrow = (pts, head) => `<path d="${pts}" stroke="#d1107a" stroke-width="3.2"/><path d="${head}" stroke="#d1107a" stroke-width="3.2"/>`;
const road = (H, u0, u1) => shape([[u0, 0, H(u0)], [u1, 0, H(u1)], [u1, 1, H(u1)], [u0, 1, H(u0)]], C.road, 1.6) + line([[(u0 + u1) / 2, .04, H((u0 + u1) / 2)], [(u0 + u1) / 2, .98, H((u0 + u1) / 2)]], 1.8, 'style="stroke:#fff" stroke-dasharray="7 6"');

const SCENES = {
  rockfall() {
    const H = u => u < .4 ? 104 : u < .46 ? 104 - (u - .4) / .06 * 66 : 38 - 24 * smooth((u - .46) / .3);
    return block(H, { layers: [C.l3, C.l2, C.l4, C.l1] }) + road(H, .78, .93)
      + line([[.13, 0, 104], [.14, 0, 40]], 1.2) + line([[.27, 0, 104], [.26, 0, 46]], 1.2)
      + line([[.3, 0, 104], [.29, .3, 104], [.31, .6, 104], [.3, 1, 104]], 1.6)
      + [[.5, .85, 40, 9, 10], [.56, .62, 34, 10, 50], [.52, .35, 36, 11, 20], [.62, .5, 28, 8, 70], [.6, .18, 30, 10, 35], [.68, .74, 23, 7, 0], [.7, .28, 22, 8, 60]].map(b => boulder(...b)).join('')
      + `<path d="M104 46 127 53 119 104 98 98Z" fill="${C.pale}" stroke-width="2.4"/><path d="M127 53 139 46 132 92 119 104Z" fill="${C.rock}" stroke-width="2.4"/><path d="M104 46 117 39 139 46 127 53Z" fill="#f4fccf" stroke-width="2.4"/>`
      + boulder(.84, .42, 22, 8, 15) + arrow('M146 36Q178 40 184 74', 'M176 66 185 76 192 64')
      + label('cliff', 196, 24, 'M192 20Q160 14 132 28') + label('rocks', 214, 62, 'M0 0');
  },
  rockslide() {
    const H = hill(104, 14, .02, .74);
    return block(H, { top: C.l1, layers: [C.l3, C.l2, C.l4, C.l1] })
      + range(.14, .86, 5).map(v => line(range(.12, .5, 10).map(u => [u, v, H(u)]), 1)).join('')
      + slab(.0, .1, 0, 1, H(0), H(.1), H(0) + 16, H(.1) + 16, C.l3, C.top)
      + slab(.3, .43, .16, .84, H(.3), H(.43), H(.3) + 17, H(.43) + 17) + slab(.47, .58, .1, .88, H(.47), H(.58), H(.47) + 17, H(.58) + 17)
      + [[.67, .9, 20, 8, 10], [.69, .7, 20, 10, 50], [.66, .48, 22, 11, 20], [.72, .3, 18, 11, 70], [.66, .12, 22, 10, 35], [.8, .58, 15, 9, 0], [.8, .14, 15, 9, 60], [.86, .36, 13, 7, 25], [.79, .84, 15, 7, 80]].map(b => boulder(...b)).join('')
      + tree(.04, .25, 118) + tree(.04, .7, 118)
      + arrow('M176 46 206 70', 'M205 56 207 71 192 72') + label('slabs', 216, 60, 'M0 0') + label('pile', 292, 100, 'M268 105 250 124', 'end');
  },
  rotational() {
    const H = hill(106, 16, .1, .86), w = .66, side = v => Math.sqrt(Math.max(0, 1 - (v / w) ** 2));
    const crown = v => .15 + .2 * (1 - side(v)), toe = v => .9 - .2 * (1 - side(v));
    const vs = range(0, w, 20), back = vs.slice().reverse();
    // Front edge after slipping: three pieces that each tilt back toward the hill.
    const steps = [[.17, .33, H(.17) - 30, H(.33) - 4], [.33, .5, H(.33) - 22, H(.5) + 2], [.5, .66, H(.5) - 9, H(.66) + 9]];
    const arc = range(.15, .9, 24).map(u => [u, 0, H(u) - 50 * Math.sin(Math.PI * ((u - .15) / .75) ** .8)]);
    const front = [[.15, 0, H(.15)], ...steps.flatMap(s => [[s[0], 0, s[2]], [s[1], 0, s[3]]]), ...range(.66, .9, 8).map(u => [u, 0, H(u) + 13 * Math.sin(Math.PI * (u - .6) / .3)])];
    const edge = (u0, h) => vs.map(v => [u0 + (crown(v) - .15) * (.9 - u0) * .9, v, h + (H(u0 + (crown(v) - .15) * (.9 - u0) * .9) - h) * (1 - side(v)) ** .8]);
    return block(H)
      + shape([...vs.map(v => [crown(v), v, H(crown(v))]), ...back.map(v => [toe(v), v, H(toe(v))])], C.soil, 2)
      + steps.map(([a, b, ha, hb]) => shape([...edge(a, ha), ...edge(b, hb).reverse()], C.pale, 1.8)).join('')
      + shape([...vs.map(v => [crown(v), v, H(crown(v))]), ...edge(.17, H(.17) - 30).reverse()], C.dark, 2)
      + steps.slice(1).map(([a, , ha], i) => shape([...edge(a, steps[i][3]), ...edge(a, ha).reverse()], C.dark, 1.6)).join('')
      + shape([...front, ...arc.slice().reverse()], C.soil, 2.2)
      + line(range(.72, .8, 4).map((u, i) => [u, .1 + i * .06, H(u) + 9])) + line(range(.78, .84, 4).map((u, i) => [u, .08 + i * .07, H(u) + 7]))
      + tree(.26, .2, H(.26) - 14, -22) + tree(.43, .24, H(.43) - 8, -20) + tree(.04, .3, 106) + tree(.06, .75, 106)
      + label('curved step', 142, 22, 'M138 18Q112 20 98 38') + label('tilted back', 292, 60, 'M172 58Q160 62 152 78', 'end');
  },
  translational() {
    const H = hill(108, 16, -.1, .9), w = [.14, .8];
    const out = [[.1, .47], [.13, .24], [.3, .15], [.55, .15], [.78, .12], [.9, .3], [.92, .5], [.88, .72], [.74, .82], [.52, .77], [.3, .78], [.13, .7]];
    const body = [[.42, .2], [.43, .46], [.41, .74], [.58, .77], [.75, .83], [.89, .72], [.93, .5], [.9, .28], [.78, .11], [.58, .15]];
    return block(H) + line(range(0, 1, 20).map(u => [u, 0, H(u) - 15]), 2.2, 'stroke-dasharray="6 5"')
      + shape(lay(loop(out), H), C.dark, 2.4)
      + range(.28, .68, 4).map(v => line(range(.17, .4, 6).map(u => [u, v, H(u)]), 1.1)).join('')
      + shape(lay(loop(body), H), C.rock, 2) + shape(lay(loop(body), H, 10), C.soil, 2.2)
      + [.54, .66, .78].map((u, i) => shape([[u, .24, H(u) + 10], [u + .035, .36, H(u + .035) + 10], [u + .01, .48, H(u + .01) + 10], [u + .04, .6, H(u + .04) + 10], [u, .7, H(u) + 10], [u + .012, .56, H(u) + 10], [u - .015, .46, H(u) + 10], [u + .01, .34, H(u) + 10]], C.dark, 1)).join('')
      + tree(.5, .3, H(.5) + 10) + tree(.62, .62, H(.62) + 10) + tree(.03, .2, H(.03)) + tree(.03, .85, H(.03)) + tree(.45, .94, H(.45))
      + label('bare patch', 150, 24, 'M146 20Q116 24 106 46') + label('flat slip', 6, 198, 'M50 181 66 138');
  },
  debrisflow() {
    const H = hill(112, 15, .0, .66);
    const mud = [[.04, .5], [.07, .4], [.2, .46], [.34, .4], [.48, .47], [.6, .4], [.7, .22], [.84, .08], [.95, .2], [.97, .5], [.94, .8], [.82, .92], [.7, .74], [.6, .56], [.48, .6], [.34, .53], [.2, .58], [.08, .6]];
    return block(H) + line(range(.02, .55, 10).map(u => [u, .3 - u * .1, H(u)]), 1.1) + line(range(.02, .55, 10).map(u => [u, .72 + u * .06, H(u)]), 1.1)
      + shape(lay(loop(mud), H, 1), C.soil, 2.4)
      + [[.64, .44, .8, .2], [.64, .49, .88, .46], [.64, .54, .82, .78]].map(([a, b, c, d]) => line([[a, b, H(a) + 1], [c, d, H(c) + 1]], 1.3)).join('')
      + [[.22, .5, 7, 10], [.42, .5, 6, 50], [.74, .3, 9, 20], [.86, .24, 7, 70], [.8, .55, 10, 35], [.9, .6, 8, 0], [.76, .74, 7, 60]].map(([u, v, r, t]) => boulder(u, v, H(u) + 5, r, t)).join('')
      + `<path d="M196 142 226 150M210 120 236 126" stroke="#1f1a1b" stroke-width="5"/>`
      + [[.06, .12], [.2, .2], [.38, .12], [.1, .86], [.28, .84], [.52, .2]].map(([u, v]) => tree(u, v, H(u))).join('')
      + label('channel', 156, 24, 'M152 20Q128 26 112 58') + label('mud + rocks', 292, 90, 'M262 96 250 128', 'end');
  },
  avalanche() {
    const H = hill(114, 13, -.05, .62);
    const out = [[.03, .5], [.05, .26], [.2, .15], [.4, .1], [.6, .05], [.82, .05], [.97, .22], [.98, .55], [.95, .86], [.78, .96], [.58, .94], [.38, .88], [.18, .82], [.05, .74]];
    const scar = [[.03, .5], [.05, .26], [.18, .2], [.3, .28], [.33, .5], [.3, .72], [.18, .8], [.05, .74]];
    return block(H) + shape(lay(loop(out), H, 2), C.soil, 2.4) + shape(lay(loop(scar), H, 2), C.dark, 2)
      + range(.3, .7, 4).map(v => line([[.08, v, H(.08) + 2], [.24, v, H(.24) + 2]], 1.1)).join('')
      + [[.5, .3], [.56, .6], [.66, .2], [.68, .48], [.66, .78], [.8, .3], [.82, .66], [.9, .46]].map(([u, v], i) => `<path transform="${at(u, v, H(u) + 2)}" d="M-15 3Q-4-15 15 4" fill="${i % 2 ? C.soil : '#e4f79a'}" stroke-width="1.7"/>`).join('')
      + [[.44, .45, 6, 10], [.6, .4, 7, 40], [.74, .6, 8, 70], [.86, .2, 8, 20], [.9, .74, 7, 0], [.5, .76, 6, 30]].map(([u, v, r, t]) => boulder(u, v, H(u) + 6, r, t)).join('')
      + label('wide scar', 158, 24, 'M154 20Q126 24 104 50') + label('jumbled pile', 292, 90, 'M262 96 250 128', 'end');
  },
  earthflow() {
    const H = hill(88, 20, .0, .95);
    const mud = [[.06, .5], [.1, .22], [.24, .2], [.36, .37], [.5, .42], [.62, .36], [.74, .16], [.88, .16], [.95, .5], [.88, .84], [.74, .84], [.62, .64], [.5, .58], [.36, .63], [.24, .8], [.1, .78]];
    const bowl = [[.06, .5], [.1, .22], [.16, .24], [.13, .5], [.16, .76], [.1, .78]];
    return block(H) + shape(lay(loop(mud), H), C.soil, 2.4) + shape(lay(loop(bowl), H), C.dark, 1.8)
      + [.42, .5, .58].map((v, i) => line(range(.24, .7, 14).map(u => [u, .5 + (v - .5) * (1 + 2.4 * (Math.abs(u - .48) / .24) ** 2), H(u)]), 1.2)).join('')
      + [.78, .83, .88].map(u => line(range(.28, .72, 10).map(v => [u + .05 * Math.sin(Math.PI * (v - .28) / .44), v, H(u)]), 1.5)).join('')
      + tree(.3, .08, H(.3)) + tree(.5, .16, H(.5)) + tree(.03, .9, H(.03)) + tree(.5, .88, H(.5)) + tree(.34, .94, H(.34))
      + label('bowl', 142, 34, 'M138 30Q112 34 96 62') + label('soft soil', 292, 92, 'M268 98 252 132', 'end');
  },
  spread() {
    const H = u => 58 - 2 * u, low = 36;
    const pieces = [[.27, .37, 54, 50], [.41, .5, 46, 53], [.54, .63, 52, 44], [.67, .75, 41, 48], [.79, .87, 46, 38]];
    const L = u => u < .22 ? 58 : low;
    const us = range(0, 1, 40);
    return shape([[0, 0, -14], [1, 0, -14], [1, 0, 12], [0, 0, 12]], C.l4, 1.3) + shape([[1, 0, -14], [1, 1, -14], [1, 1, 12], [1, 0, 12]], C.l4, 1.3)
      + shape([[0, 0, 12], [1, 0, 12], [1, 0, low], [0, 0, low]], C.l3, 1.3) + shape([[1, 0, 12], [1, 1, 12], [1, 1, low], [1, 0, low]], C.l3, 1.3)
      + shape([[.2, 0, low], [1, 0, low], [1, 1, low], [.2, 1, low]], C.l3, 1.6)
      + slab(0, .22, 0, 1, low, low, 58, 58, C.soil, C.top)
      + pieces.map(([a, b, h0, h1]) => slab(a, b, 0, 1, low, low, h0, h1, C.soil, C.pale)).join('')
      + tree(.1, .3, 58) + tree(.1, .75, 58) + tree(.32, .6, 52, -9) + tree(.46, .3, 50, 14) + tree(.59, .7, 48, -14) + tree(.71, .35, 45, 13) + tree(.83, .7, 42, -12)
      + arrow('M206 58 246 65', 'M236 55 247 65 234 72') + label('cracks', 140, 32, 'M150 38 134 74') + label('weak layer', 6, 198, 'M56 181 66 142');
  },
  creep() {
    const H = u => hill(98, 20, 0, 1)(u) + 2.6 * Math.sin(u * 30);
    return block(H, { layers: [C.soil, C.l1, C.l3, C.l4] })
      + [.16, .33, .5, .67, .83].map((u, i) => line(range(.06, .94, 16).map(v => [u + .018 * Math.sin(v * 9 + i), v, H(u)]), 1.3)).join('')
      + [[.12, .24, 14], [.28, .66, 20], [.44, .2, 24], [.6, .74, 19], [.78, .3, 16]].map(([u, v, l]) => tree(u, v, H(u), l, .8)).join('')
      + [[.24, .1, 16], [.56, .45, 24], [.82, .78, 14]].map(([u, v, l]) => `<g transform="${at(u, v, H(u))} rotate(${l})"><path d="M0 2V-42M-9-36H9M-7-29H7" stroke-width="2.8"/></g>`).join('')
      + label('leaning trees', 142, 22, 'M164 29Q158 40 142 48') + arrow('M238 62 268 80', 'M266 66 269 81 254 83');
  },
  unsure() {
    const H = hill(96, 18, .05, .9);
    return block(H) + shape(lay(loop([[.14, .5], [.2, .2], [.5, .14], [.8, .18], [.88, .5], [.8, .84], [.5, .86], [.2, .8]]), H), '#fff', 2.6).replace('/>', ' stroke-dasharray="8 7"/>')
      + `<path d="M134 84Q136 68 152 68 170 69 169 85 168 96 153 102V110" stroke-width="8"/><circle cx="153" cy="127" r="3" stroke-width="5" fill="var(--ink)"/>` + tree(.05, .25, H(.05)) + tree(.05, .8, H(.05)) + tree(.94, .9, H(.94));
  }
};

// Small shapes used inside the map markers, one for each group.
const GLYPHS = {
  rock: '<path d="M3 4H10V20H3Z"/><path d="M13 5 17 4 19 8 15 10Z"/><path d="M13 15 18 12 22 16 19 21 14 20Z"/>',
  slide: '<path d="M3 5H8Q9 12 21 15V20H3Z"/><path d="M12 4 21 9 19 12 11 8Z"/>',
  flow: '<path d="M4 4Q10 2 11 8T19 13M3 10Q8 8 10 14T20 19M3 17Q6 16 8 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  ground: '<path d="M2 8H8L7 18H2ZM10 6 15 8 14 18H9ZM17 8 22 6V18H16Z"/>',
  unsure: '<path d="M8.500 9Q8.500 5 12 5T15.500 9Q15.500 11.500 12 13V14.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/><circle cx="12" cy="19" r="1.800"/>'
};
const sketch = id => `<svg viewBox="0 -12 300 216" aria-hidden="true" class="sk"><g fill="none" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round">${(SCENES[id] || SCENES.unsure)()}</g></svg>`;
const glyph = group => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${GLYPHS[group]}</svg>`;
