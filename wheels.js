// Project Ember: WHEELS. Finds the wheels in the side photo and counts how many times their pattern repeats around the hub (3 spokes, 5 spokes...).
// Plain geometry, on this device: no pictures to compare with and nothing to download.
//   EMBER_WHEELS.look(img) -> { spokes, color }, 0 and "" when it can't tell. color = "plain" (black or chrome), "gold", "orange", "red" or "white".
//   EMBER_WHEELS.countOf("Gold PR5") -> 5.   EMBER_WHEELS.rimOf("Gold PR5") -> "gold".
(function () {
const gray = (img, side) => { const k = side / Math.max(img.width, img.height), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext("2d", { willReadFrequently:true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, a = new Float32Array(c.width * c.height); for (let i = 0, j = 0; j < a.length; i += 4, j++) a[j] = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; return { a, w:c.width, h:c.height }; };
// Every edge points at the middle of the circle it belongs to. A wheel is many circles with one middle, so its hub collects the most votes.
function hubs({ a, w, h }) {
  const v = new Float32Array(w * h);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x, gx = a[i + 1] - a[i - 1] + .5 * (a[i + 1 + w] - a[i - 1 + w] + a[i + 1 - w] - a[i - 1 - w]), gy = a[i + w] - a[i - w] + .5 * (a[i + w + 1] - a[i - w + 1] + a[i + w - 1] - a[i - w - 1]), m = Math.hypot(gx, gy); if (m < 22) continue;
    const ux = gx / m, uy = gy / m, p = Math.min(1, m / 90); for (let s = -1; s <= 1; s += 2) for (let r = 7; r <= 62; r += 1.5) { const X = Math.round(x + s * ux * r), Y = Math.round(y + s * uy * r); if (X > 1 && Y > 1 && X < w - 2 && Y < h - 2) v[Y * w + X] += p / (6 + r); } }
  const b = new Float32Array(w * h); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { let t = 0; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) t += v[(y + j) * w + x + k]; b[y * w + x] = t; }
  const out = []; while (out.length < 10) { let bi = -1, bv = 0; for (let i = 0; i < b.length; i++) if (b[i] > bv) { bv = b[i]; bi = i; } if (bi < 0 || out.length && bv < out[0].v * .22) break; const x = bi % w, y = (bi - x) / w; out.push({ x, y, v:bv }); for (let j = -16; j <= 16; j++) for (let k = -16; k <= 16; k++) { const X = x + k, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) b[Y * w + X] = 0; } }
  return out;
}
const N = 72, MAX = 24, COS = [], SIN = []; for (let n = 0; n <= MAX; n++) { COS.push(Float32Array.from({ length:N }, (_, t) => Math.cos(2 * Math.PI * n * t / N))); SIN.push(Float32Array.from({ length:N }, (_, t) => Math.sin(2 * Math.PI * n * t / N))); }
const TRY = [3, 5, 7, 8, 10], times = n => [n, 2 * n, 3 * n].filter(k => k <= MAX), usual = n => 1 / n ** 1.5, ALL = Array.from({ length:MAX - 2 }, (_, i) => i + 3).reduce((t, n) => t + usual(n), 0);
const LUCK = {}; TRY.forEach(n => { LUCK[n] = times(n).reduce((t, k) => t + usual(k), 0) / ALL; });      // how much any random texture would seem to repeat n times
function rings({ a, w, h }, x, y) {      // how each ring around (x, y) repeats 1, 2, 3 ... 24 times
  const out = []; for (let r = 9; r <= 84; r += 3) { const s = new Float32Array(N); for (let t = 0; t < N; t++) { const X = x + r * COS[1][t], Y = y + r * SIN[1][t]; if (X < 1 || Y < 1 || X > w - 2 || Y > h - 2) return out; const i = Y | 0, j = X | 0, fy = Y - i, fx = X - j, q = i * w + j; s[t] = Math.sqrt((a[q] * (1 - fx) + a[q + 1] * fx) * (1 - fy) + (a[q + w] * (1 - fx) + a[q + w + 1] * fx) * fy); }
    const c = new Float32Array(MAX + 1), d = new Float32Array(MAX + 1); for (let n = 3; n <= MAX; n++) for (let t = 0; t < N; t++) { c[n] += s[t] * COS[n][t] / N; d[n] += s[t] * SIN[n][t] / N; } out.push({ r, c, d }); }
  return out;
}
// Spokes run straight out from the hub, so the same pattern shows on ring after ring at the same angle. Anything else cancels out when the rings are added up.
function spokes(big, x, y) {
  const best = Object.fromEntries(TRY.map(n => [n, 0]));
  for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) { const R = rings(big, x + dx, y + dy);
    for (let i = 0; i + 4 <= R.length; i++) for (const len of [4, 7]) { if (i + len > R.length) continue; const P = new Float32Array(MAX + 1); let all = 0, loose = 0; for (let n = 3; n <= MAX; n++) { let c = 0, d = 0; for (let k = i; k < i + len; k++) { c += R[k].c[n]; d += R[k].d[n]; loose += (R[k].c[n] ** 2 + R[k].d[n] ** 2) / len; } P[n] = (c * c + d * d) / (len * len); all += P[n]; }
      for (const n of TRY) { if (P[n] < .25 * Math.max(...times(n).map(k => P[k]))) continue; const q = times(n).reduce((t, k) => t + P[k], 0) / (.5 * all + .5 * loose + .06), z = (q - LUCK[n]) / (1 - LUCK[n]); if (z > best[n]) best[n] = z; } } }
  return best;
}
// ---- wheel color. Only the face of the rim is looked at: inside the tire, outside the axle. ----
function face(d, w, h, X, Y, R) {
  const f = {}; let n = 0, lit = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const r = Math.hypot(x, y) / R, I = (Y + y) | 0, J = (X + x) | 0; if (r < .24 || r > .7 || I < 0 || J < 0 || I >= h || J >= w) continue; n++; const i = (I * w + J) * 4, p = d[i], q = d[i + 1], b = d[i + 2], hi = Math.max(p, q, b), lo = Math.min(p, q, b); if (hi < 75) continue; lit++;
    const S = (hi - lo) / hi, hue = hi === lo ? 0 : ((hi === p ? (q - b) / (hi - lo) : hi === q ? (b - p) / (hi - lo) + 2 : (p - q) / (hi - lo) + 4) * 60 + 360) % 360, k = S < .28 ? "grey" : hue < 16 || hue > 335 ? "red" : hue < 33 ? (S > .65 ? "orange" : "") : hue < 65 ? (S > .4 ? "gold" : "") : ""; if (k) f[k] = (f[k] || 0) + 1; }
  const share = k => (f[k] || 0) / (n || 1), all = lit / (n || 1);
  if (all < .09) return "plain";      // a black wheel
  if (share("orange") >= .18 && share("orange") >= share("gold")) return "orange";
  if (share("gold") >= .05 && share("gold") >= .4 * all) return "gold";
  if (share("red") >= .35) return "red";
  if (share("grey") >= .75 * all) { if (all >= .5) return "white"; if (all < .35) return "plain"; }      // a few bright spokes = chrome, a bright disc = white, in between could be bronze
  return "";
}
// How far out from the hub the tire reaches, going by the dark ring.
function tire(d, w, h, X, Y) {
  const dark = []; for (let r = 0; r <= 110; r++) { let n = 0, m = 0; for (let t = 0; t < 72; t++) { const J = (X + r * COS[1][t]) | 0, I = (Y + r * SIN[1][t]) | 0; if (I < 0 || J < 0 || I >= h || J >= w) continue; const i = (I * w + J) * 4; m++; if (Math.max(d[i], d[i + 1], d[i + 2]) < 75) n++; } dark[r] = m ? n / m : 0; }
  let best = null; for (const T of [.82, .65]) { let a = -1; for (let r = 10; r <= 111; r++) { if (r <= 110 && dark[r] > T) { if (a < 0) a = r; } else if (a >= 0) { if (!best || r - a > best[1] - best[0]) best = [a, r]; a = -1; } } if (best && best[1] - best[0] >= 8 && best[1] > 30) break; }
  return best ? best[1] : 55;
}
// Both wheels have to give the same answer, or it is "can't tell" ("").
function paintOf(img, at) {
  if (at.length < 2) return ""; const k = 1280 / Math.max(img.width, img.height), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext("2d", { willReadFrequently:true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
  const w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data, R = Math.min(...at.map(p => tire(d, w, h, p.x, p.y))), [a, b] = at.map(p => face(d, w, h, p.x, p.y, R)); return a === b ? a : "";
}
// The catalog's wheel text -> the color of the rim face. "" = the text names none. Lips, lines and tire print are not the face.
const facing = new Map();
function rimOf(code) {
  if (!facing.has(code)) { const t = code.toLowerCase().replace(/\b[a-z]+[ -]?(lip|rim|line|ring|letter\w*|walls?)\b|goodyear/g, " "), has = re => re.test(t);
    const vivid = [["gold", /\b(gold|golden|bronze|copper|yellow)\b/], ["orange", /\borange\b/], ["red", /\bred\b/], ["white", /\bwhite\b/], ["other", /\b(blue|green|purple|pink)\b/]].filter(([, re]) => has(re)).map(([k]) => k), dull = has(/\b(black|chrome|silver|gr[ae]y|gunmetal)\b/), mixed = has(/(&|\/| and )/) && dull && vivid.length;
    facing.set(code, mixed || vivid.length > 1 ? "" : vivid[0] || (dull ? "plain" : "")); }
  return facing.get(code);
}
// A car has two wheels in the photo, so both have to agree. Three is the easiest number to see in noise, so it needs both wheels to be clear.
function look(img) {
  const small = gray(img, 640), big = gray(img, 1280), H = hubs(small), seen = H.filter((p, i) => i < 2 && p.v > .5 * H[0].v).map(p => ({ x:p.x * 2, y:p.y * 2, all:spokes(big, p.x * 2, p.y * 2) })); if (!seen.length) return { spokes:0, sure:0, color:"", seen };
  const color = paintOf(img, seen);
  const hi = n => Math.max(...seen.map(s => s.all[n])), lo = n => seen.length < 2 ? 0 : Math.min(...seen.map(s => s.all[n])), sum = n => seen.reduce((t, s) => t + s.all[n] ** 2, 0), o = TRY.slice().sort((p, q) => sum(q) - sum(p)); let n = o[0]; if (n === 10 && hi(5) > .42) n = 5;      // double spokes, five pairs of two
  const ok = hi(n) >= (n === 3 ? .6 : .5) && lo(n) >= (n === 3 ? .45 : .2), rival = o.find(k => k !== n && !(n === 5 && k === 10)); return { spokes:ok && sum(n) > 1.35 * sum(rival) ? n : 0, sure:hi(n), color, seen };
}
// The catalog's wheel codes, by what can be counted. Lace wheels are a net of ten. 0 = not one of these.
const TYPES = [[3, /(^|\D)3 ?SP/i], [7, /(^|\D)7 ?SP/i], [8, /(^|\D)8 ?SP|DD8/i], [10, /(^|\D)10 ?SP|LW(?!5)|lace/i], [5, /(^|\D)5 ?SP|PR5|OH5|MC5|Y5|5 ?DOT|TRAP5|PC5|BAJA5|FTE|J5|LW5|RR5/i]], memo = new Map();
const countOf = code => { if (!memo.has(code)) memo.set(code, (TYPES.find(([, re]) => re.test(code)) || [0])[0]); return memo.get(code); };
window.EMBER_WHEELS = { look, countOf, rimOf, gray, hubs };
})();
