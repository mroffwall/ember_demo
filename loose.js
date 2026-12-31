// Project Ember: LOOSE CARS. Three photos (bottom, side, front corner) -> the words on them, the paint color and the year -> scored against the catalog.
// Everything runs on this device: the reader is in reader/ (about 11 MB, loaded the first time), and no photo is ever sent or saved.
(function () {
// ---- the reader: one small model finds the words, another reads them ----
let ready = null, finder = null, words1 = null, chars = null;
const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("could not load " + src)); }; document.head.append(s); });
const unpack = async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); };
function start() {
  return ready || (ready = (async () => {
    for (const f of ["ort", "glue", "engine", "find", "read"]) await script(`./reader/${f}.js?v=2`);
    if (!window.DecompressionStream) throw new Error("this phone needs iOS 16.4 or newer"); const R = window.EMBER_READER, W = ort.env.wasm; W.numThreads = 1; W.simd = true; W.proxy = false; const at = URL.createObjectURL(new Blob([await unpack(R.engine)], { type:"application/wasm" })); W.wasmPaths = { "ort-wasm-simd.wasm":at, "ort-wasm.wasm":at };
    finder = await ort.InferenceSession.create(new Uint8Array(await unpack(R.find))); words1 = await ort.InferenceSession.create(new Uint8Array(await unpack(R.read)));
    chars = ["", ...R.chars, " "]; R.engine = R.find = R.read = "";
  })().catch(e => { ready = null; throw e; }));
}
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx = c => c.getContext("2d", { willReadFrequently:true });
function scaled(src, w, h) { const c = canvas(w, h), g = ctx(c); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height); return c; }
const gray = c => { const d = ctx(c).getImageData(0, 0, c.width, c.height).data, g = new Float32Array(c.width * c.height); for (let i = 0, k = 0; k < g.length; i += 4, k++) g[k] = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; return g; };
// The photo with its long side level, cut to the car: the biggest patch of detail near the middle.
function carOnly(img) {
  const W = img.width, H = img.height, k = 2600 / Math.max(W, H), tall = H > W, c = canvas((tall ? H : W) * k, (tall ? W : H) * k), g = ctx(c); g.imageSmoothingQuality = "high"; g.translate(c.width / 2, c.height / 2); if (tall) g.rotate(-Math.PI / 2); g.drawImage(img, -W * k / 2, -H * k / 2, W * k, H * k);
  const s = scaled(c, 400, 400 * c.height / c.width), w = s.width, h = s.height, a = gray(s), m = new Uint8Array(w * h), q = 6;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (Math.abs(a[i + 1] - a[i - 1]) + Math.abs(a[i + w] - a[i - w]) > 46) for (let dy = -q; dy <= q; dy += 3) for (let dx = -q; dx <= q; dx += 3) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) m[Y * w + X] = 1; } }
  for (let y = 0; y < h; y++) for (let x = 1; x < w - 3; x++) if (m[y * w + x] && !m[y * w + x + 1]) { if (m[y * w + x + 2] || m[y * w + x + 3]) m[y * w + x + 1] = 1; }
  let best = null; patches(m, w, h, p => { const mid = Math.hypot((p.x0 + p.x1) / 2 / w - .5, (p.y0 + p.y1) / 2 / h - .5), v = p.px.length * (1 - mid); if (!best || v > best.v) best = { ...p, v }; });
  if (!best || best.x1 - best.x0 < w * .25) return c;
  const z = c.width / w, x0 = Math.max(0, (best.x0 - 4) * z), y0 = Math.max(0, (best.y0 - 4) * z), x1 = Math.min(c.width, (best.x1 + 4) * z), y1 = Math.min(c.height, (best.y1 + 4) * z), o = canvas(x1 - x0, y1 - y0); ctx(o).drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  if (o.height <= o.width) return o; const t = canvas(o.height, o.width), tg = ctx(t); tg.translate(0, o.width); tg.rotate(-Math.PI / 2); tg.drawImage(o, 0, 0); return t;
}
function patches(m, w, h, each) {
  const seen = new Uint8Array(m.length), stack = [];
  for (let s = 0; s < m.length; s++) { if (!m[s] || seen[s]) continue; seen[s] = 1; stack.push(s); const px = []; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (stack.length) { const i = stack.pop(), x = i % w, y = (i - x) / w; px.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && m[j] && !seen[j]) { seen[j] = 1; stack.push(j); } } }
    each({ px, x0, x1, y0, y1 }); }
}
// Evens out light and dark in 8 x 8 tiles (CLAHE), so raised letters stand out.
function evenOut(src, clip = 3) {
  const c = scaled(src, src.width, src.height), g = ctx(c), I = g.getImageData(0, 0, c.width, c.height), d = I.data, w = c.width, h = c.height, L = gray(c), N = 8, tw = w / N, th = h / N, maps = [];
  for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) { const H = new Float32Array(256); let n = 0; for (let y = Math.floor(ty * th); y < Math.floor((ty + 1) * th); y++) for (let x = Math.floor(tx * tw); x < Math.floor((tx + 1) * tw); x++) { H[L[y * w + x] | 0]++; n++; }
    const lim = clip * n / 256; let over = 0; for (let i = 0; i < 256; i++) if (H[i] > lim) { over += H[i] - lim; H[i] = lim; } const M = new Float32Array(256); let t = 0; for (let i = 0; i < 256; i++) { t += H[i] + over / 256; M[i] = t / n * 255; } maps.push(M); }
  for (let y = 0, k = 0; y < h; y++) { const fy = Math.max(0, Math.min(N - 1.001, y / th - .5)), y0 = fy | 0, b = fy - y0; for (let x = 0; x < w; x++, k++) { const fx = Math.max(0, Math.min(N - 1.001, x / tw - .5)), x0 = fx | 0, a = fx - x0, v = L[k] | 0, q = y0 * N + x0;
    const to = (maps[q][v] * (1 - a) + maps[q + 1][v] * a) * (1 - b) + (maps[q + N][v] * (1 - a) + maps[q + N + 1][v] * a) * b, up = to - L[k], i = k * 4; d[i] += up; d[i + 1] += up; d[i + 2] += up; } }
  g.putImageData(I, 0, 0); return c;
}
function blur(a, w, h, r) {      // three box blurs in a row = a soft blur
  let s = a; for (let n = 0; n < 2; n++) { const t = new Float32Array(s.length); for (let y = 0; y < h; y++) { let v = 0; for (let x = -r; x < w; x++) { if (x + r < w) v += s[y * w + x + r]; if (x - r - 1 >= 0) v -= s[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = v / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
    const o = new Float32Array(s.length); for (let x = 0; x < w; x++) { let v = 0; for (let y = -r; y < h; y++) { if (y + r < h) v += t[(y + r) * w + x]; if (y - r - 1 >= 0) v -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = v / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } } s = o; } return s;
}
function edges(src) {      // the background's own light taken away, only the letter edges left
  const c = scaled(src, src.width, src.height), w = c.width, h = c.height, L = gray(c), b = blur(L, w, h, 15), a = blur(L, w, h, 1), d = a.map((v, i) => v - b[i]), s = blur(d.map(v => v * v), w, h, 26), g = ctx(c), I = g.getImageData(0, 0, w, h); for (let i = 0, k = 0; k < d.length; i += 4, k++) I.data[i] = I.data[i + 1] = I.data[i + 2] = 128 + d[k] / (Math.sqrt(s[k]) + 5) * 55; g.putImageData(I, 0, 0); return c;
}
function tensor(c, mean, std) { const d = ctx(c).getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, t = new Float32Array(n * 3); for (let ch = 0; ch < 3; ch++) for (let i = 0, k = ch * n; i < n; i++, k++) t[k] = (d[i * 4 + 2 - ch] / 255 - mean[ch]) / std[ch]; return new ort.Tensor("float32", t, [1, 3, c.height, c.width]); }
async function findWords(c) {      // -> slanted boxes { cx, cy, w, h, angle } around each line of words
  const k = Math.max(1, 736 / Math.min(c.width, c.height)), w = Math.round(c.width * k / 32) * 32, h = Math.round(c.height * k / 32) * 32, out = await finder.run({ [finder.inputNames[0]]:tensor(scaled(c, w, h), [.485, .456, .406], [.229, .224, .225]) }), p = out[finder.outputNames[0]].data, m = new Uint8Array(w * h), boxes = [];
  for (let i = 0; i < p.length; i++) if (p[i] > .3) { m[i] = 1; const x = i % w; if (x + 1 < w) m[i + 1] = 1; if (i + w < m.length) { m[i + w] = 1; if (x + 1 < w) m[i + w + 1] = 1; } }
  patches(m, w, h, b => {
    if (b.px.length < 24) return; let mx = 0, my = 0, xx = 0, yy = 0, xy = 0, sum = 0; const n = b.px.length; b.px.forEach(i => { mx += i % w; my += (i / w) | 0; sum += p[i]; }); mx /= n; my /= n; b.px.forEach(i => { const x = i % w - mx, y = ((i / w) | 0) - my; xx += x * x; yy += y * y; xy += x * y; });
    if (sum / n < .5) return; const t = .5 * Math.atan2(2 * xy, xx - yy), cs = Math.cos(t), sn = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; b.px.forEach(i => { const x = i % w - mx, y = ((i / w) | 0) - my, u = x * cs + y * sn, v = -x * sn + y * cs; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; });
    let bw = u1 - u0 + 1, bh = v1 - v0 + 1; if (Math.min(bw, bh) < 3) return; const grow = bw * bh * 1.6 / (2 * (bw + bh)), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, sx = c.width / w, sy = c.height / h; bw += 2 * grow; bh += 2 * grow;
    boxes.push({ cx:(mx + cu * cs - cv * sn) * sx, cy:(my + cu * sn + cv * cs) * sy, w:bw * sx, h:bh * sy, angle:t }); });
  return boxes;
}
async function readBox(c, b, flip) {
  const w = Math.max(16, Math.round(48 * b.w / b.h)), o = canvas(Math.min(w, 1200), 48), g = ctx(o), k = 48 / b.h; g.imageSmoothingQuality = "high"; g.fillStyle = "#808080"; g.fillRect(0, 0, o.width, 48); g.translate(o.width / 2, 24); g.scale(k * o.width / w, k); g.rotate(-b.angle + (flip ? Math.PI : 0)); g.translate(-b.cx, -b.cy); g.drawImage(c, 0, 0);
  const r = await words1.run({ [words1.inputNames[0]]:tensor(o, [.5, .5, .5], [.5, .5, .5]) }), T = r[words1.outputNames[0]], [, steps, n] = T.dims; let text = "", sure = 0, count = 0, last = -1;
  for (let t = 0; t < steps; t++) { let bi = 0, bv = -1; for (let i = t * n, k2 = 0; k2 < n; i++, k2++) if (T.data[i] > bv) { bv = T.data[i]; bi = k2; } if (bi && bi !== last) { text += chars[bi] || ""; sure += bv; count++; } last = bi; }
  return count ? [text.normalize("NFKC"), sure / count] : null;
}
async function words(c) { const out = []; for (const b of await findWords(c)) { if (b.w / b.h < 1.1 && b.w < 30) continue; for (const f of [false, true]) { const r = await readBox(c, b, f); if (r && r[1] >= .5) out.push(r); } } return out; }
const wide = (c, w) => scaled(c, w, c.height * w / c.width);
async function readBase(img) { const c = carOnly(img), a = evenOut(wide(c, 1800)); return [...await words(wide(a, 1400)), ...await words(wide(a, 1000)), ...await words(wide(edges(wide(c, 1800)), 1400))]; }
async function readSide(img) { const c = wide(carOnly(img), 1200); return [...await words(c), ...await words(evenOut(c))]; }
async function readFront(img) { return words(wide(carOnly(img), 1200)); }
// ---- paint: which colors belong to the car. The car is in the middle, so a color that also fills the edges of the photo (hand, blanket, jeans, table)
// is background and counts for little. Strong colors are paint; black counts less, because windows, tires and shadows are black too. ----
const hsv = (r, g, b) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b), h = !d ? 0 : ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360; return [h, hi ? d / hi : 0, hi / 255]; };
function paint(imgs, familyOf) {      // imgs = [side, front corner], either may be missing -> { colors:{ family:share }, tone:[hue, strength, brightness] of the main one }
  const sum = {}, tones = {}; let used = 0;
  imgs.forEach(img => { if (!img) return; used++;
    const k = 220 / Math.max(img.width, img.height), c = scaled(img, img.width * k, img.height * k), w = c.width, h = c.height, d = ctx(c).getImageData(0, 0, w, h).data, bins = new Map(), edge = [[], [], []]; let ct = 0, bt = 0;
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (x < w * .12 || x > w * .88 || y < h * .12 || y > h * .88) for (let j = 0; j < 3; j++) edge[j].push(d[(y * w + x) * 4 + j]);
    const bg = edge.map(v => v.sort((p, q) => p - q)[Math.floor(v.length * .7)]), plainBg = Math.min(...bg) > 90 && Math.max(...bg) - Math.min(...bg) < 45, up = bg.map(v => plainBg ? Math.min(1.6, 235 / v) : 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, p = [0, 1, 2].map(j => Math.min(255, d[i + j] * up[j])), t = hsv(...p), key = (Math.floor(t[0] / 24) * 16 + Math.min(3, Math.floor(t[1] * 4)) * 4 + Math.min(3, Math.floor(t[2] * 4))) * (t[1] < .12 ? 0 : 1) + (t[1] < .12 ? 1000 + Math.floor(t[2] * 5) : 0);
      const r = Math.hypot(x - w / 2, y - h / 2) / 220, g = Math.exp(-r * r / (2 * .115 * .115)), out = x < w * .1 || x > w * .9 || y < h * .14 || y > h * .86; let q = bins.get(key); if (!q) bins.set(key, q = { c:0, b:0, rgb:[0, 0, 0] }); q.c += g; ct += g; for (let j = 0; j < 3; j++) q.rgb[j] += p[j] * g; if (out) { q.b++; bt++; } }
    const o = {}; let all = 0; bins.forEach(q => { if (q.c / ct < .001) return; const rgb = q.rgb.map(v => v / q.c), t = hsv(...rgb), f = familyOf(...rgb), mine = q.c / ct, theirs = q.b / bt; let v = mine * Math.max(f === "White/Silver" ? .3 : 0, mine / (mine + 1.3 * theirs));
      if (t[0] > 5 && t[0] < 34 && t[1] > .18 && t[1] < .66 && t[2] > .4) v *= .2;      // skin
      v *= f === "Black" ? 1 : f === "White/Silver" ? .8 : 3.2 * Math.min(1, t[1] / .5) ** 2; if (f === "Brown" && t[1] < .72) v *= .4;      // hands in shadow
      const mix = f === "Orange" && t[1] > .7 && t[0] < 17 ? { Red:Math.min(1, (17 - t[0]) / 4.5), Orange:1 - Math.min(1, (17 - t[0]) / 4.5) } : f === "Brown" && t[1] >= .6 ? (t[0] < 14 ? { Red:.6, Brown:.4 } : { Orange:.6, Brown:.4 }) : { [f]:1 };      // red in warm light looks orange, dark orange looks brown
      Object.entries(mix).forEach(([k, part]) => { if (!part) return; const a = v * part; o[k] = (o[k] || 0) + a; all += a; const n = tones[k] = tones[k] || [0, 0, 0, 0]; for (let j = 0; j < 3; j++) n[j] += rgb[j] * a; n[3] += a; }); });
    if (o.Black) { const cut = Math.max(0, (o.Black / all - .45) * 1.8) * all; o.Black = cut; } all = Object.values(o).reduce((p, q) => p + q, 0) || 1; Object.keys(o).forEach(f => { sum[f] = (sum[f] || 0) + o[f] / all; }); });
  Object.keys(sum).forEach(f => { sum[f] /= used; }); const main = Object.keys(sum).sort((p, q) => sum[q] - sum[p])[0], n = tones[main]; const also = Object.keys(sum).filter(f => f !== main && sum[f] >= .6 * sum[main]).sort((p, q) => sum[q] - sum[p]).slice(0, 2).map(f => ({ family:f, tone:hsv(...tones[f].slice(0, 3).map(v => v / tones[f][3])) }));
  return { colors:sum, main, also, tone:n ? hsv(n[0] / n[3], n[1] / n[3], n[2] / n[3]) : [0, 0, 0] };
}
// Yellow or gold, white or silver or gray: one family in the catalog, but clearly different cars.
const shadeOf = c => { const t = c.color || ""; return c.colorFamily === "Yellow/Gold" ? (/gold|bronze|brass|champagne|mustard/i.test(t) ? "gold" : /yellow|giallo|lemon|canary/i.test(t) ? "yellow" : "") : c.colorFamily === "White/Silver" ? (/white|ivory|cream|crem|frost|pearl/i.test(t) && !/silver|gr[ae]y/i.test(t) ? "white" : /silver|zamac|chrome|titanium|steel/i.test(t) ? "silver" : /gr[ae]y|charcoal/i.test(t) ? "gray" : "") : ""; };
const shadeSeen = (main, [hue, strong, bright]) => main === "Yellow/Gold" ? (strong > .74 && bright > .72 ? "yellow" : strong < .68 || bright < .62 ? "gold" : "") : main === "White/Silver" ? (bright > .8 ? "white" : bright < .55 ? "gray" : "") : "";
const INK = [["Yellow/Gold", /yellow|gold/i], ["Red", /\bred\b/i], ["Blue", /blue/i], ["Green", /green/i], ["Orange", /orange/i], ["Purple/Pink", /purple|pink|magenta/i]], NEAR = { Red:["Orange", "Brown", "Purple/Pink"], Orange:["Red", "Yellow/Gold", "Brown"], "Yellow/Gold":["Orange", "Brown"], Brown:["Orange", "Red", "Yellow/Gold"], "Purple/Pink":["Blue", "Red"], Blue:["Purple/Pink"], Green:[], Black:[], "White/Silver":[] };
// ---- matching ----
const LOOK = { o:"0", q:"0", d:"0", c:"0", i:"1", l:"1", t:"1", z:"2", s:"5", b:"8", g:"6" }, plain = w => w.replace(/[a-z]/g, ch => LOOK[ch] || ch), low = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const SKIP = new Set("hot wheels matchbox mbx lesney the and hw on sides logo logos side hood with in of top front rear detailed headlights taillights mattel".split(" ")), split = s => [...new Set(low(s).replace(/\([^)]*\)/g, " ").replace(/\b([a-z])-(\d)/g, "$1$2").replace(/(\d)\.(\d)/g, "$1$2").split(/[^a-z0-9]+/).filter(w => w.length > 1 && !SKIP.has(w)))];
let ix = null;
function rare(lists) { const n = new Map(); lists.forEach(ws => ws.forEach(w => n.set(w, (n.get(w) || 0) + 1))); return w => Math.log(1 + lists.length / (n.get(w) || 1)); }
function index() {
  if (ix) return ix; const cars = new Map(), first = new Map(), codes = new Map(); CATALOG.forEach(c => { cars.has(c.casting) ? cars.get(c.casting).push(c) : cars.set(c.casting, [c]); if (+c.year) first.set(c.casting, Math.min(first.get(c.casting) || 9999, +c.year)); if (/^([A-Z]{3}\d\d|[A-Z]\d{4})$/i.test(c.toyNum || "")) codes.set(c.toyNum.toUpperCase(), c.casting); });
  const mbNum = new Map(), MBC = (window.EMBER_MB_META || {}).castings || {}; CATALOG.forEach(c => { const n = c.brand === "Matchbox" && (MBC[c.castingId] || {}).number; if (n && /^MB\d{3,4}$/.test(n)) mbNum.set(String(+n.slice(2)), c.casting); });      // Matchbox bases carry the model's own number, like MB714
  const names = new Map([...cars.keys()].map(k => [k, split(k)])), tampo = CATALOG.map(c => split(c.tampo)); const makers = new Map(); CATALOG.forEach(c => { if (!c.make || c.make === "Fantasy" || c.make === "Unknown") return; const w = split(c.make).find(x => x.length > 3) || split(c.make)[0]; if (w) makers.set(w, [...new Set([...(makers.get(w) || []), c.make])]); }); return ix = { mbNum, brand:new Map([...cars].map(([k, l]) => [k, new Set([...split(l[0].make), ...({ Chevrolet:["chevy"], Volkswagen:["vw"] }[l[0].make] || [])])])), dates:CATALOG.map(c => [...String(c.notes || "").matchAll(/\b([A-HJ-NP-Z]\d\d)[A-Z]?\b/g)].map(m => m[1])), makers, names, tampo, first, codes, nameWorth:rare([...names.values()]), tampoWorth:rare(tampo) };
}
const bag = s => { const b = new Uint8Array(36); for (const ch of plain(s)) b[/\d/.test(ch) ? +ch : ch.charCodeAt(0) - 87]++; return b; };
function inside(w, s, need) {      // how much of word w is somewhere in the read text s, small misreads allowed (1 = all of it)
  if (s.t.length < w.length - 1) return 0; const max = Math.floor(w.length * (1 - need)) + 1, B = bag(w); let gone = 0; for (let i = 0; i < 36; i++) gone += Math.max(0, B[i] - s.b[i]); if (gone > max) return 0; const pw = plain(w); let row = new Float32Array(s.t.length + 1);
  for (let i = 1; i <= w.length; i++) { const nx = new Float32Array(s.t.length + 1); nx[0] = i; for (let j = 1; j <= s.t.length; j++) nx[j] = Math.min(row[j] + 1, nx[j - 1] + 1, row[j - 1] + (w[i - 1] === s.t[j - 1] ? 0 : pw[i - 1] === s.p[j - 1] ? .25 : 1)); row = nx; } return 1 - Math.min(...row) / w.length;
}
function tidy(list) { const o = new Map(); list.flatMap(([t, s]) => { const p = t.split(/[^\p{L}\p{N}]+/u).flatMap(x => { const m = /^(\d{2,4})(\p{L}{4}.*)$/u.exec(x) || /^(\p{L}{4,})(\d{2,4})$/u.exec(x); return m ? [x, m[1], m[2]] : [x]; }).filter(x => x.length > 1); return p.length > 1 ? [[t, s], ...p.map(x => [x, s])] : [[t, s]]; }).forEach(([t, s]) => { const k = low(t).replace(/[^a-z0-9]/g, ""); if (k.length > 1 && !/^(hot)?wheel/.test(k)) o.set(k, Math.max(o.get(k) || 0, s)); }); return [...o].map(([t, q]) => ({ t, q, p:plain(t), b:bag(t) })); }
// Is the bottom black plastic, bare metal or chrome, or a color of its own (blue, yellow, red)? Compared with the brightest part of the photo.
function metal(img) { const k = 160 / Math.max(img.width, img.height), c = scaled(img, img.width * k, img.height * k), d = ctx(c).getImageData(0, 0, c.width, c.height).data, mid = [], mid2 = [], all = []; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4, t = hsv(d[i], d[i + 1], d[i + 2]); all.push(t[2]); if (Math.hypot(x - c.width / 2, y - c.height / 2) < 20) { mid.push(t); mid2.push([d[i], d[i + 1], d[i + 2]]); } }
  const v = mid.map(t => t[2]).sort((a, b) => a - b)[mid.length >> 1], s = mid.map(t => t[1]).sort((a, b) => a - b)[mid.length >> 1], top = all.sort((a, b) => a - b)[Math.floor(all.length * .95)]; const rgb = [0, 1, 2].map(j => mid2.map(p => p[j]).sort((a, b) => a - b)[mid2.length >> 1]), hue = hsv(...rgb); const warm = hue[0] > 5 && hue[0] < 43, own = v / top > .12 && hue[1] > (warm ? .75 : .45) && (!warm || v / top > .4) ? [hue[0], hue[1], v / top] : null;      // warm light on bare metal looks orange, so orange needs to be strong
  return { value:v / top, strong:s, paint:own, kind:own ? "" : v / top < .27 ? "black" : v / top > .32 ? "metal" : "" }; }
// The copyright line when it was read badly: the © as a letter, digits as look-alike letters, MATTEL or INC. only partly there.
function yearLoose(base) { const ys = []; base.forEach(([t]) => { const m = /(?:^|[^a-z0-9])[ocgqe@©]?\s?([12il][09o][0-9oilzsb]{2})\s?([a-z][a-z .,']{0,10})/i.exec(t); if (!m) return; const y = +plain(m[1].toLowerCase()), rest = m[2].toLowerCase().replace(/[^a-z]/g, ""); if (y >= 1960 && y <= 2029 && /^[mvnwh]?[ao]?tt?[ae]l|^[mvnwh][ao]?t+e|^matt|^vatt|nc$|^erenc|^inc/.test(rest)) ys.push(y); }); return ys.length ? Math.max(...ys) : 0; }
function match({ base = [], side = [], front = [], paint:P = {}, metal:bottom = {}, wheels = 0, rim = "" }) {
  const colors = P.colors || {}, main = P.main || "", shade = main ? shadeSeen(main, P.tone) : "", sure = (colors[main] || 0) >= .5, extra = INK.filter(([f]) => f !== main && !(NEAR[main] || []).includes(f) && (colors[f] || 0) >= (f === "Yellow/Gold" ? .05 : .09));
  const I = index(), B = tidy(base), S = tidy([...side, ...front]), memo = new Map();
  const find = (w, L, k) => { const key = k + w; if (memo.has(key)) return memo.get(key); let b = 0; const onSide = k === "s", loose = !onSide && w.length >= 5 && !/^\d+$/.test(w), digits = /^\d+$/.test(w);
    if (w.length === 2 && !/\d/.test(w)) L.forEach(s => { if (s.t === w) b = Math.max(b, s.q); });
    else { const need = w.length <= 4 ? .95 : w.length <= 6 ? (onSide ? .82 : .78) : onSide ? .8 : .7; L.forEach(s => { const h = w.length <= 2 ? (s.t === w ? 1 : s.t.length === 2 && /\d/.test(s.t) && s.p === w ? .97 : s.t.includes(w) ? .75 : 0) : inside(w, s, need); if (loose && h < need && h >= .58 && Math.abs(s.t.length - w.length) <= 1) b = Math.max(b, h * h); if (h >= need) b = Math.max(b, h * h * (.4 + .6 * s.q) * (s.t.length > w.length + 1 && !digits && !(w.length >= 5 && /[a-z]\d{3}/.test(w)) ? (w.length <= 4 ? .35 : w.length <= 6 ? .6 : 1) : 1)); }); }
    memo.set(key, b); return b; };
  const stamped = B.flatMap(s => { const m = /^[^0-9]?((?:19[6-9]|20[0-2])\d)m[ijl1]/.exec(s.t); return m ? [m[1]] : []; });      // "1998 M.I." (Mattel Inc.) is the copyright line, so that year is never part of the car's name
  const country = ["malaysia", "thailand", "indonesia", "china", "india", "hongkong", "england", "macau", "bulgaria"].map(w => [w, Math.max(find(w, B, "b"), ...B.map(s => { const h = Math.abs(s.t.length - w.length) <= 7 ? inside(w, s, .62) : 0; return h >= .62 ? h * .7 : 0; }))]).sort((a, b) => b[1] - a[1])[0], yearIn = L => L.flatMap(s => [...s.t.matchAll(/(?:^|[^0-9])[o0c]?((?:19[6-9]|20[0-2])\d)(?![0-9])/g)].map(m => +m[1])), years = [stamped.map(Number), yearIn(B.filter(s => /m[ao][a-z]?[tli]|tel|mi$/.test(s.t))), yearIn(tidy(base.filter(([t]) => /^\W*[oOcC]?\d{4}\W*$/.test(t))))].find(a => a.length) || [], year = years.length ? Math.max(...years) : yearLoose(base);      // the year next to MATTEL; a year in front of a car's name is part of the name
 
  const dates = [...new Set(B.filter(s => /^[a-hj-np-z][o\d]{2}$/.test(s.t) && /\d/.test(s.t)).map(s => s.t[0].toUpperCase() + s.t.slice(1).replace(/o/g, "0")))], own = new Set(B.flatMap(s => [I.codes.get(s.t.toUpperCase()), (/^([a-z]\d{4}|[a-z]{3}\d\d)[a-z0-9]{2,4}$/.exec(s.t) || [])[1] && I.codes.get(/^([a-z]\d{4}|[a-z]{3}\d\d)/.exec(s.t)[1].toUpperCase()), (/^m[b8]?0?(\d{3,4})(?!\d)/.exec(s.t) || [])[1] && I.mbNum.get(String(+/^m[b8]?0?(\d{3,4})(?!\d)/.exec(s.t)[1]))]).filter(Boolean)), points = new Map(); let named = 0;
  I.names.forEach((ws, name) => { let got = 0, all = 0; const brand = I.brand.get(name); ws.forEach(w => { const mixed = /\d/.test(w) && /[a-z]/.test(w), v = I.nameWorth(w) * Math.min(1, w.length / (mixed ? 2.5 : 4)); let q = w === String(year) || stamped.includes(w) ? 0 : Math.max(find(w, B, "b"), .7 * find(w, S, "s"));
      if (!q && w.length === 4 && /^(19|20)\d\d$/.test(w) && w !== String(year)) q = .5 * Math.max(0, ...B.filter(s => s.t.length === 4 && s.t.slice(0, 3) === w.slice(0, 3) && s.t !== String(year)).map(s => s.q));      // 2013 read as 2018
      if (!q && mixed && w.length < 4) q = .6 * Math.max(0, ...B.filter(s => s.p.startsWith(plain(w))).map(s => s.q));
      got += v * q; all += q ? v : v * (brand.has(w) ? .25 : w.length === 2 && !mixed ? .4 : /^\d+$/.test(w) ? .8 : 1); });      // the base often leaves out the maker
    let run = 0; [...new Set([ws.join(""), ws.filter(w => !brand.has(w)).join("")])].forEach(j => { if (j.length >= 6) B.forEach(s => { if (s.t.length < j.length * .7) return; const h = inside(j, s, .68); if (h >= .68) run = Math.max(run, h * h * (.4 + .6 * s.q) * Math.min(14, j.length) * 1.6); }); });      // the whole name in one piece, with and without the maker
    const p = got * (.5 + .5 * got / (all || 1)) * 4 + run + (own.has(name) ? 25 : 0); named = Math.max(named, p); points.set(name, p); });
  // how close each car's own paint is to the paint seen (colors.js): aqua and navy are both "Blue" in the catalog
  const K = window.EMBER_COLORS, fits = CATALOG.map(c => P.tone && main ? Math.max(K.fit(c, P.tone), ...(P.also || []).map(a => .7 * K.fit(c, a.tone))) : 0);      // two or three colors nearly as big (white with a lot of blue): any of them may be the paint
  const list = CATALOG.map((c, i) => { let p = points.get(c.casting), t = 0; I.tampo[i].forEach(w => { const q = find(w, S, "s"); if (q) t += I.tampoWorth(w) * q * q * Math.min(1, w.length / (/^\d+$/.test(w) ? 2 : 4)); }); p += Math.min(30, t * 1.3) + 24 * (colors[c.colorFamily] || 0);
    if (sure && c.colorFamily !== main && !(NEAR[main] || []).includes(c.colorFamily) && (colors[c.colorFamily] || 0) < .15) p -= 10;
    p += 8 * fits[i];
    if (shade && c.colorFamily === main) { const s = shadeOf(c); if (s) p += s === shade ? 5 : -5; }
    if (bottom.kind && c.baseColor) { const b = /unpainted|zamac|chrome|silver|gr[ae]y|metal/i.test(c.baseColor) ? "metal" : /black/i.test(c.baseColor) ? "black" : ""; if (b) p += b === bottom.kind ? 4 : -5; else if (K.of({ color:c.baseColor })[0]) p -= 5; }
    if (bottom.paint && c.baseColor) { const own = K.of({ color:c.baseColor })[0]; if (own) p += own.range === 180 ? -5 : 10 * K.fit({ color:c.baseColor }, bottom.paint); }
    if (wheels) { const n = window.EMBER_WHEELS.countOf(c.wheels || ""); if (n) p += n === wheels ? 8 : -8; }
    if (rim) { const own = window.EMBER_WHEELS.rimOf(c.wheels || ""), vivid = own && own !== "plain", close = [own, rim].sort().join() === "gold,orange";      // most wheel texts name no color: those are black or chrome
      if (rim === "plain") p += vivid ? -5 : 0; else p += own === rim ? 8 : close ? 0 : own ? -6 : -3; }
    extra.forEach(([, word]) => { p += word.test(c.tampo) ? 12 : -4; });
    const land = low(c.country).replace(/ /g, ""); if (country[1] > .4 && land) p += land.includes(country[0]) ? 5 : -7;
    if (year && +c.year) { const d = I.first.get(c.casting) - year; p += (+c.year < year ? -14 : 0) + (d === 0 || d === 1 ? (dates.length ? 7 : 14) : d === 2 || d === -1 ? 4 : d < 0 ? -4 : 0); }
    if (dates.length && I.dates[i].length) p += Math.max(0, ...dates.flatMap(k => I.dates[i].map(d => { const gap = Math.abs(+k.slice(1) - +d.slice(1)); return gap > 2 ? 0 : k[0] === d[0] ? (gap ? 11 : 14) : "BPR".includes(k[0]) && "BPR".includes(d[0]) ? 7 : 0; }))); return [c, p]; }).sort((a, b) => b[1] - a[1]);
  // which brand: the bottom usually says Matchbox (or Lesney on old ones) or Hot Wheels. One brand read clearly = its cars first.
  // tidy() drops the Hot Wheels logo words, so that one is looked for in the raw text.
  const mb = Math.max(find("matchbox", B, "b"), find("lesney", B, "b"), base.some(([t]) => /\b[i1l]?n[t1i]'?l\.?\s*l[t1i]d|m[a4][t1i]ch\s?[b8e]/i.test(t)) ? .9 : 0), hw = base.some(([t]) => /h[o0]t\s*wh?e+ls|wheels/i.test(t)) ? 1 : 0, brandWant = mb > .55 && hw < .4 ? "Matchbox" : hw > .55 && mb < .4 ? "Hot Wheels" : "";
  if (brandWant) list.forEach(r => { r[1] += r[0].brand === brandWant ? 10 : -20; });
  if (find("lesney", B, "b") > .55) list.forEach(r => { if (r[0].brand === "Matchbox" && +r[0].year) r[1] += +r[0].year <= 1982 ? 10 : -10; });      // Lesney made Matchbox until 1982
  list.sort((a, b) => b[1] - a[1]);
  const heard = name => (I.names.get(name) || []).filter(w => w !== String(year) && Math.max(find(w, B, "b"), find(w, S, "s")) > .3);      // the words of a car's name that were really on the car
  return { heard, list, points, main, also:(P.also || []).map(a => a.family), shade, extra:extra.map(e => e[0]), colors, makers:new Set([...I.makers].filter(([w]) => find(w, B, "b") > .55 || find(w, S, "s") > .55).flatMap(([, m]) => m)), named, year, brand:brandWant, country:country[1] > .4 ? country[0] : "" };
}
// ---- the cars to choose from. First the best match and its other versions in this paint, then cars like it: same maker, same color. ----
function choices(res, keep = () => true, color = "") {
  const list = res.list.filter(([c]) => keep(c)); if (!list.length) return []; const want = res.main, seen = res.colors || {}, out = [], has = new Set(), add = c => { if (c && !has.has(c.id)) { has.add(c.id); out.push(c); } };
  const near = c => !!color || !want || c.colorFamily === want || res.also.includes(c.colorFamily) || (!color && (NEAR[want] || []).includes(c.colorFamily) && (seen[c.colorFamily] || 0) > .06), pts = [...new Map(list.map(([c]) => [c.casting, res.points.get(c.casting)])).values()].sort((a, b) => b - a), top = (res.points.get(list[0][0].casting) || 0) < .6 * pts[0] && pts[0] >= 22 && pts[0] >= 1.3 * (pts[1] || 0) ? [...res.points].find(([k, v]) => v === pts[0] && list.some(([c]) => c.casting === k)) : null, best = top ? list.find(([c]) => c.casting === top[0])[0] : list[0][0], clear = (res.points.get(best.casting) || 0) > 19 && (res.points.get(best.casting) || 0) >= .6 * pts[0];
  const looks = new Set(), look = c => [c.colorFamily, shadeOf(c), split(c.tampo).slice(0, 5).join(" ")].join("|"), one = new Map(); list.forEach(([c]) => { if (!one.has(c.casting) && near(c)) one.set(c.casting, c); });
  if (clear) { const mine = list.find(([c]) => c.casting === best.casting && near(c)); if (!mine) { add(best); looks.add(look(best)); } for (const [c] of list) { if (c.casting !== best.casting || !near(c) || looks.has(look(c))) continue; looks.add(look(c)); add(c); if (out.length === 3) break; } if (!out.length) add(best);
    const maker = c => c.make === best.make, like = split(best.casting), own = [...one.values()].filter(c => maker(c) && c.casting !== best.casting).map((c, i) => [c, split(c.casting).filter(w => like.includes(w)).length * 4 - i * .05]).sort((a, b) => b[1] - a[1]); own.forEach(([c]) => add(c)); }
  else { const own = [...one.values()].filter(c => res.makers.has(c.make)); own.forEach(add); [...one.values()].forEach(add); }
  if (clear) list.forEach(([c]) => { if (c.casting === best.casting && !looks.has(look(c))) { looks.add(look(c)); add(c); } });
  const rest = new Map(); list.forEach(([c]) => { if (!rest.has(c.casting)) rest.set(c.casting, c); }); if (!clear || out.length < 6) rest.forEach(add); return out;
}
// every line of words in a whole photo, for the verification hint
const readScene = async img => [...await words(wide(img, 1600)), ...await words(evenOut(wide(img, 1600)))];
window.EMBER_LOOSE = { readScene, choices, shadeOf, metal, start, readBase, readSide, readFront, paint, match, carOnly };
})();
