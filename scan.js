// Project Ember: SCAN A CAR. Photo of a carded car -> every word and number on the card is read and scored against the catalog -> "Is this your car?"
// Clues: diecast number, casting name (small misreads allowed), collector number (123/250), series, "New for <year>", the card's year, and the paint color
// (the person taps it on the photo). The text reader (Tesseract.js, free) runs on this device: the photo is never uploaded or saved. The reader is packed in
// reader/card*.js (about 6 MB), so nothing is downloaded from another site. No AI service. Opens as a popup from Main and Price Check.
(function () {
const OTHERS = 8;
const UI = { busy:"", note:"", found:[], close:false, versions:false, photo:"", looks:"", tone:0, typed:"", pick:"", run:0, shot:0, shots:[], loose:null };

// ---- the catalog, indexed for matching ----
let ix = null;
const COMMON = new Set(["hot", "wheels", "matchbox", "mbx", "lesney", "mattel", "warning", "choking", "hazard", "made", "the", "and", "for", "new", "collect", "years", "ages", "series", "guaranteed", "life", "limited", "lifetime", "warranty", "see", "back", "details"]);
const PRINTED = { "Good Humor Truck":"Quick Bite" };      // the card sometimes prints another name than the catalog's
const wordsOf = s => String(s || "").toLowerCase().replace(/[‘’`´]/g, "'").split(/[^a-z0-9]+/).filter(w => w && !COMMON.has(w));
const LOOKS = { o:"0", q:"0", d:"0", i:"1", l:"1", t:"1", z:"2", s:"5", b:"8", g:"6", h:"m", n:"m", w:"m" }, plain = w => w.replace(/[a-z]/g, ch => LOOKS[ch] || ch);      // letters and digits a reader mixes up
// The card's collector number, like 55/125. Matchbox's catalog keeps only the number (MB55); the total is in its series name ("1-125: MBX Showroom").
const tots = new Map();
function totsOf(c) {
  if (tots.has(c)) return tots.get(c); let t = [];
  if (c.colNumber != null && c.colTotal >= 75) t = [c.colTotal];
  else if (c.brand === "Matchbox" && c.colNumber != null && +c.year >= 2009) { const m = /^1-(\d+)(?:\/(\d+))?/.exec(c.series || ""); if (m) t = [m[1], m[2]].filter(Boolean).map(Number).filter(n => n >= 75 && c.colNumber <= n); }
  tots.set(c, t); return t;
}
const colIs = (c, n) => totsOf(c).some(t => n === `${c.colNumber}/${t}`);
function index() {
  if (ix) return ix;
  ix = { spot:new Map(), solo:new Map(), toy:new Map(), names:new Map(), words:new Map(), byLen:new Map(), col:new Map(), totals:new Set(), joined:[] };
  const put = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
  CATALOG.forEach(c => {
    const tn = String(c.toyNum || "").toUpperCase(); new Set([...tn.split("/").map(n => n.replace(/[^A-Z0-9]/g, "")).filter(n => n.length >= 4), ...[...tn.matchAll(/(?<![A-Z0-9])([A-Z]{3}\d\d|[A-Z]\d{4}|\d{5})(?![A-Z0-9])/g)].map(m => m[1])]).forEach(n => put(ix.toy, n, c));      // Matchbox lists several: "HVL55 (USA) / HVN83 (ROW)"
    put(ix.names, c.casting, c); if (/^\d{1,2}\/\d{1,2}$/.test(c.seriesPosition) && c.series) put(ix.spot, c.seriesPosition.split("/").map(Number).join("/"), c); if (c.brand !== "Matchbox" && c.colNumber >= 13 && !c.colTotal && +c.year <= 2004) put(ix.solo, c.colNumber, c);           // Matchbox "MB35" is the casting number, not a 1990s collector number
    totsOf(c).forEach(t => { put(ix.col, `${c.colNumber}/${t}`, c); ix.totals.add(t); });
  });
  ix.list = [...ix.names].flatMap(([name, cars]) => [name, PRINTED[name]].filter(Boolean).map(n => ({ cars, must:[...new Set(wordsOf(n.replace(/\([^)]*\)/g, " ")))] })));
  ix.list.forEach(n => [n.must.join(""), n.must.slice(/^\d+$/.test(n.must[0]) ? 1 : 0).join("")].forEach(j => { if (j.length >= 6) { const m = ix.joined[j.length] = ix.joined[j.length] || new Map(), k = plain(j); m.has(k) ? m.get(k).push(n) : m.set(k, [n]); } }));
  ix.list.forEach(n => n.must.forEach(w => put(ix.words, w, n)));
  ix.words.forEach((v, w) => put(ix.byLen, w.length, w));
  return ix;
}
let plainWords = null;      // word weights come from ordinary cars only, so adding monster trucks doesn't move every other score
const isTruck = c => c.body === "Monster Truck";
function worth(w) {      // rare words say more
  const I = index(); if (!plainWords) { plainWords = { n:I.list.filter(n => !n.cars.every(isTruck)).length }; I.words.forEach((l, k) => { plainWords["w" + k] = l.filter(n => !n.cars.every(isTruck)).length; }); }
  return Math.log(1 + plainWords.n / (plainWords["w" + w] || 1));
}
function edits(a, b, max) {      // letters to change, add or drop, up to max
  if (Math.abs(a.length - b.length) > max) return max + 1; let row = Array.from({ length:b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
const seenBefore = new Map();
function likely(w) {      // a word as read -> the name words it could be, with how sure (1 = exact)
  if (seenBefore.has(w)) return seenBefore.get(w); const I = index(), out = new Map(), put = (k, q) => { if (q > (out.get(k) || 0)) out.set(k, q); };
  if (/^[il]9\d\d$/.test(w)) w = "1" + w.slice(1);
  if (I.words.has(w)) put(w, 1); if (/^19\d\d$/.test(w) && I.words.has(w.slice(2))) put(w.slice(2), 1);
  const p = plain(w), max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;
  if (w.length >= 3) for (let n = w.length - max; n <= w.length + max; n++) for (const k of I.byLen.get(n) || []) {
    if (k.length === w.length && /\d/.test(k) && plain(k) === p) put(k, .85); else if (max && !/^\d+$/.test(k)) { const e = edits(w, k, max); if (e <= max) put(k, e === 1 ? .8 : .65); }
  }
  seenBefore.set(w, out); return out;
}

// ---- matching: every clue on the card gives points to the releases it fits ----
// clues = { lines:[text], nums:Map("213/250" -> how often it was read), colors:{ family:share } }
const TOY = /(?<![A-Z0-9])([A-Z]{3}\d\d|[A-Z]\d{4}|\d{5})(?![A-Z0-9])/g;
const paintOf = c => c.colorFamily === "Other" && /crem|cream|ivory|beige/i.test(c.color) ? "White/Silver" : c.colorFamily;      // cream has no color group of its own
const NEAR = { Red:["Orange", "Brown"], Orange:["Red", "Yellow/Gold", "Brown"], "Yellow/Gold":["Orange"], Brown:["Orange"], "Purple/Pink":["Blue"] };      // paint that changes family with the light
const CODES = { FPY86:/car culture/i, GJT68:/boulevard/i, GDG44:/silver series/i, HRT81:/silver series/i, L2593:/mainline/i };
// The back of a card prints the car's own code, like HTB48-N9C0N. That settles which car it is.
const CODE = /([A-Z0-9]{3}[A-Z0-9]{2})\s*[-\u2013\u2014]\s*[A-Z0-9]{3,5}\b/, BACK = /consumer|assistance|service\.|conforms|astm|suitable for|manufactured|proof of purchase|collect them all|asst|warning:|segundo|amarillo|coleccion|collectionnez|recycl/i;
function ownCode(t, back) {
  const up = t.toUpperCase().trim(), m = CODE.exec(up) || (back && /^\W*([A-Z0-9]{5})(?=\W*$|\s+ASST)/.exec(up)); if (!m) return "";
  const L = { 0:"O", 1:"I", 2:"Z", 5:"S", 8:"B" }, D = { O:"0", Q:"0", D:"0", I:"1", L:"1", Z:"2", S:"5", B:"8", G:"6" }, w = m[1];
  return [w, [...w].map((ch, i) => i < 3 ? L[ch] || ch : D[ch] || ch).join("")].find(x => /[0-9]{2}$/.test(x) && index().toy.has(x) && !CODES[x]) || "";
}
// 1990s cards print one collector number with no total, like #946 or "Collector No. 946".
const SOLO = /(?:#|\bcollector\s*(?:no\b\.?|number)?)\s*#?\s*(\d{2,4})(?![\d\/])/gi;
// Card backs list the whole series ("#1 Mercedes  #2 Diablo  #3 '67 Camaro"). Those are not all this car.
const CHECKLIST = t => /#\s?[1-9]\b[\s.)]*['"‘’]?[A-Za-z0-9]{2}/.test(t) && !/\bof\b/i.test(t);
const nearly = (nums, c) => c.colNumber != null && [...nums.keys()].some(n => { const [a, t] = n.split("/"); return totsOf(c).includes(+t) && edits(a, String(c.colNumber), 1) === 1; });      // one digit misread, missed or added
function match(clues, typed) {
  const I = index(), pts = new Map(), add = (c, p) => pts.set(c, (pts.get(c) || 0) + p), text = clues.lines.join("\n"), nums = new Map(clues.nums || []);
  if (!typed) { clues.lines.filter(t => t.trim().length <= 14).flatMap(t => [...t.matchAll(NUM)]).forEach(m => { const k = `${+m[1]}/${+m[2]}`; if (I.totals.has(+m[2]) && +m[1] > 0 && +m[1] <= +m[2] && !nums.has(k)) nums.set(k, 1); }); [...nums.keys()].forEach(k => { const [a, t] = k.split("/"); if ([...nums.keys()].some(o => o !== k && o.endsWith("/" + t) && o.split("/")[0].length > a.length && o.split("/")[0].endsWith(a))) nums.delete(k); }); }      // the number read whole on a line beats a piece of it ("5/250" from "175/250")
  let sure = false, close = false, named = 0;
  // diecast number: exact, whole number only. Premium and Silver Series cards print their line's code on the front instead (CODES), which says the line, not the car.
  const toys = new Set(typed ? [text.toUpperCase().replace(/[^A-Z0-9]/g, "")] : [...text.toUpperCase().matchAll(TOY)].map(m => m[1])); toys.forEach(t => { if (typed && I.toy.has(t)) { I.toy.get(t).forEach(c => add(c, 60)); sure = true; } });
  if (clues.code) { I.toy.get(clues.code).forEach(c => add(c, 300)); sure = true; }
  // casting name: judged line by line, because the name is printed on one line
  const best = new Map(), strong = new Set();
  const listed = new Map();
  if (!(typed && sure)) clues.lines.forEach(line => {
    const aside = !typed && CHECKLIST(line);
    const got = new Map(), ws = wordsOf(line); ws.concat(ws.slice(1).map((w, i) => ws[i] + w)).forEach(w => likely(w).forEach((q, k) => { if (q > (got.get(k) || 0)) got.set(k, q); }));
    const pool = new Set(), here = new Map(); got.forEach((q, k) => { if (!/^\d+$/.test(k) || typed) I.words.get(k).forEach(n => pool.add(n)); });
    // letters run together or a gap in the wrong place: compare the name without its spaces
    if (!typed) ws.forEach((_, i) => { for (let j = i + 1, run = ""; j <= Math.min(ws.length, i + 6); j++) { run += ws[j - 1]; if (run.length < 6) continue; const max = run.length >= 13 ? 2 : run.length >= 7 ? 1 : 0, look = plain(run);
      for (let len = run.length - max; len <= run.length + max; len++) (aside ? [] : I.joined[len] || []).forEach((ns, k) => { const e = edits(look, k, max); if (e <= max) ns.forEach(n => { const p = n.must.reduce((t, w) => t + worth(w), 0) * (.9 - .2 * e) * 2 + 4 + run.length * .4; if (p > (best.get(n) || [0])[0]) best.set(n, [p, .85]); }); }); } });
    pool.forEach(n => {
      let have = 0, all = 0, hit = 0, solid = 0; n.must.forEach((w, i) => { const v = worth(w) * (i === 0 && /^\d+$/.test(w) ? .5 : 1), q = got.get(w) || 0; all += v; have += v * q; if (q) { hit++; if (w.length > 1) solid += q >= .8 ? w.length : w.length / 2; } });
      const cover = have / all; if (!typed && (solid < 5 || cover < .4)) return; const p = have * cover * 2.2 + cover * 10; if (aside) { if (cover > .8) listed.set(n, Math.min(14, p)); return; } here.set(n, [p, cover]);
    });
    // a name that is only part of a longer name read whole on the same line ("Mercedes-Benz SL" inside "1963 Mercedes-Benz 230 SL") comes after it
    const whole = [...here].filter(([, [, q]]) => q > .8);
    here.forEach((v, n) => { const longer = whole.filter(([m]) => m !== n && m.must.length > n.must.length && n.must.every(w => m.must.includes(w))); if (longer.length) v[0] = Math.min(v[0], Math.max(...longer.map(([, [p]]) => p)) - 25); if (v[0] > (best.get(n) || [0])[0]) best.set(n, v); });
  });
  best.forEach(([p, cover], n) => { n.cars.forEach(c => add(c, p)); if (cover > .8) { named = Math.max(named, p); n.cars.forEach(c => strong.add(c)); } });
  listed.forEach((p, n) => { if (!best.has(n)) n.cars.forEach(c => add(c, p)); });
  const solo = new Set(clues.solo || []); if (!typed) [...text.matchAll(SOLO)].forEach(m => solo.add(+m[1]));
  solo.forEach(n => (I.solo.get(n) || []).forEach(c => add(c, 45)));
  if (!typed) toys.forEach(t => (I.toy.get(t) || []).forEach(c => { if (named < 20 || pts.has(c)) add(c, named || !CODES[t] ? 60 : 5); }));
  // the series name and the car's place in it (4/10), read together, bring those cars in even when the car's name is hidden
  const seen = new Set(clues.lines.flatMap(wordsOf)), has = w => seen.has(w), sets = new Map();
  const readShare = s => { if (!sets.has(s)) { const w = wordsOf(s).filter(x => x.length > 2 && /[a-z]/.test(x)); sets.set(s, [w.length ? w.filter(x => has(x) || [...seen].some(y => x.length >= 6 && edits(x, y, 1) <= 1)).length / w.length : 0, w.length]); } return sets.get(s); };
  const inSet = s => readShare(s)[0] * Math.min(3, readShare(s)[1]), placed = new Set();
  const spots = new Set([...text.matchAll(/(?<![\d/])(\d{1,2})\s*[/|]\s*(\d{1,2})(?![\d/])/g)].map(m => `${+m[1]}/${+m[2]}`));
  if (!typed) spots.forEach(k => (I.spot.get(k) || []).forEach(c => { if (readShare(c.series)[0] === 1) { placed.add(c); add(c, 24); } }));
  // collector number, like 213/250. Read twice or more is worth more. One digit off still helps a car whose name was read.
  nums.forEach((times, n) => (I.col.get(n) || []).forEach(c => add(c, times > 1 ? 34 : 24)));
  const years = [...text.matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map(m => +m[1]), fresh = /\bnew\b/i.test(text) && years.length;
  // which brand's card: the logo is printed big, so it is usually read. Only one brand seen = that brand's cars come first.
  const mbSeen = /matchbox|\bmbx\b|lesney/i.test(text), hwSeen = /hot\s?wheels/i.test(text), brandWant = mbSeen && !hwSeen ? "Matchbox" : hwSeen && !mbSeen ? "Hot Wheels" : "";
  const premium = has("premium") || has("riders") || has("realriders") || has("boulevard") || has("culture");
  const colors = fairShare(clues.colors || {}), known = clues.code || [...nums.keys()].some(n => (I.col.get(n) || []).some(c => strong.has(c)));      // without a number, the paint has to decide more
  pts.forEach((p, c) => {
    p += 6 * Math.max(inSet(c.series), inSet(c.miniSet)); if (spots.has(String(c.seriesPosition)) || (/^\d{2,3}$/.test(c.seriesPosition) && has(String(c.seriesPosition)))) p += 5;
    if (years.includes(+c.year)) p += fresh ? 14 : 4;
    if (premium) p += c.productLine === "Premium" ? 14 : 0; toys.forEach(t => { if (CODES[t] && (CODES[t].test(c.series) || CODES[t].test(c.productLine))) p += 20; else if (CODES[t]) p -= 6; });
    if (!clues.code && nums.size && ![...nums.keys()].some(n => colIs(c, n))) p -= nearly(nums, c) ? -8 : c.colNumber != null || c.productLine === "Premium" ? 14 : 5;
    if (!typed) { p += (known ? 16 : 30) * ((colors[paintOf(c)] || 0) + .5 * (NEAR[c.colorFamily] || []).reduce((t, f) => t + (colors[f] || 0), 0)); if (clues.tone) p += 5 * clues.tone * (shade(c) === "White" ? 1 : shade(c) === "Silver" ? -1 : 0); if (c.special.includes("sth") || (c.productLine === "Mainline" && /spectra/i.test(c.color)) || c.exclusive) p -= 3; if (/multi|5-pack/i.test(c.productLine)) p -= 6; }
    if (brandWant) p += c.brand === brandWant ? 12 : -25;
    if (named > 30 && !strong.has(c)) p -= 20;      // a clearly read name beats a number alone (the catalog lacks some numbers)
    if (!typed && c.body === "Monster Truck" && !has("monster")) p -= 15;      // many share a car's name, and their package says Monster Trucks
    pts.set(c, p);
  });
  const ranked = [...pts].filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1] || (+b[0].year || 0) - (+a[0].year || 0)), top = ranked.length ? ranked[0][1] : 0;
  const first = ranked.length ? ranked[0][0] : null, agree = !!first && placed.has(first) && strong.has(first) && (!Object.keys(colors).length || (colors[paintOf(first)] || 0) > .15) && !(ranked[1] && placed.has(ranked[1][0]) && top - ranked[1][1] < 5);
  if (agree) sure = true;
  return { list:ranked.slice(0, 3000).map(([c]) => c), top, placed:placed.size, named, close, solo:[...solo].filter(n => I.solo.has(n)), listed:listed.size > 1, sure:sure || !!ranked.length && ([...solo].some(n => (I.solo.get(n) || []).includes(ranked[0][0])) && (strong.has(ranked[0][0]) || listed.size > 1) || named > 0 && strong.has(ranked[0][0]) && [...nums.keys()].some(n => (I.col.get(n) || []).includes(ranked[0][0]))) };
}

// ---- paint color: a typed color word, the spot the person taps, or a look at the car above the printed name ----
const COLOR_WORDS = { red:"Red", orange:"Orange", yellow:"Yellow/Gold", gold:"Yellow/Gold", green:"Green", blue:"Blue", purple:"Purple/Pink", pink:"Purple/Pink", black:"Black", white:"White/Silver", silver:"White/Silver", gray:"White/Silver", grey:"White/Silver", brown:"Brown" };
const colorWord = text => { const w = String(text).toLowerCase().split(/[^a-z]+/).find(x => COLOR_WORDS[x]); return w ? COLOR_WORDS[w] : ""; };
function familyOf(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, s = max ? d / max : 0;
  if (max < 62 || (max < 95 && s < .4)) return "Black"; if (s < .24) return "White/Silver";
  const h = ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  if (h < 12 || h >= 338) return "Red"; if (h < 40) return s < .5 && max > 120 ? "White/Silver" : max < 120 ? "Brown" : "Orange";
  if (h < 62) return s < .33 ? "White/Silver" : "Yellow/Gold"; if (h < 172) return "Green"; if (h < 252) return "Blue"; return "Purple/Pink";
}
const CARD = 53;      // a card is about this many times taller than the letters of the name
function carColors(src, line) {      // line = where the name was found. Returns each family's share of the car's side.
  const card = line.h ? Math.max(src.height * .45, Math.min(src.height, line.h * CARD)) : src.height, lean = line.lean || 0, up = line.y0 > src.height * .56, y0 = up ? line.y0 - card * .175 : line.y1 + card * .135, y1 = y0 + card * .105, cx = (line.x0 + line.x1) / 2 + lean * card * .12, w = card * .31; if (y0 < 0 || y1 > src.height) return {};      // cards from the 1990s print the name above the car
  const cv = document.createElement("canvas"); cv.width = 120; cv.height = 40; const g = cv.getContext("2d", { willReadFrequently:true }); g.drawImage(src, cx - w / 2, y0, w, y1 - y0, 0, 0, 120, 40);
  const d = g.getImageData(0, 0, 120, 40).data, n = {}; for (let i = 0; i < d.length; i += 4) { const f = familyOf(d[i], d[i + 1], d[i + 2]); n[f] = (n[f] || 0) + 1 / 4800; } return n;
}
// White or silver? Both read as "White/Silver", so the paint is compared with the white of the card behind the printed name. +1 = clearly white, -1 = clearly silver.
const shade = c => /white|ivory|crem|cream/i.test(c.color) ? "White" : /silver|gr[ae]y|zamac|chrome|titanium/i.test(c.color) ? "Silver" : "";
function whiteness(src, line) {
  const get = (x, y, w, h, tw, th) => { const cv = document.createElement("canvas"); cv.width = tw; cv.height = th; const g = cv.getContext("2d", { willReadFrequently:true }); g.drawImage(src, x, y, w, h, 0, 0, tw, th); const d = g.getImageData(0, 0, tw, th).data, v = []; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); v.push([hi, hi ? (hi - lo) / hi : 0]); } return v; };
  const at = (v, q) => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * q)] || 0, card = line.h ? Math.max(src.height * .45, Math.min(src.height, line.h * CARD)) : src.height, y = line.y0 - card * .14; if (y < 0 || line.y0 < src.height * .56) return 0;
  const paper = at(get(line.x0, line.y0, line.x1 - line.x0, Math.max(4, (line.y1 || line.y0 + card * .02) - line.y0), 120, 12).map(p => p[0]), .85), paint = get((line.x0 + line.x1) / 2 - card * .15, y, card * .3, card * .05, 120, 24).filter(p => p[1] < .24 && p[0] > 95).map(p => p[0]);
  return paint.length > 300 && paper > 60 ? Math.max(-1, Math.min(1, (at(paint, .5) / paper - .92) / .15)) : 0;
}
// The backing card is white and wheels are black, so those two need a bigger share to be called the paint color.
const fairShare = n => { const s = Object.entries(n).map(([k, v]) => [k, k === "White/Silver" ? v * .3 : k === "Black" ? v * .5 : v]), all = s.reduce((t, x) => t + x[1], 0) || 1; return Object.fromEntries(s.map(([k, v]) => [k, v / all])); };
const mainColor = n => { const s = Object.entries(fairShare(n)).sort((a, b) => b[1] - a[1])[0]; return s ? s[0] : ""; };

// ---- finding print: shapes of letter size that sit side by side make a line. Done in each color channel, light on dark and dark on light. ----
function findLines(src) {
  const W = src.width, H = src.height, px = src.getContext("2d", { willReadFrequently:true }).getImageData(0, 0, W, H).data, N = W * H, out = [], sum = new Float64Array((W + 1) * (H + 1)), gray = new Uint8Array(N), lab = new Int32Array(N), stack = new Int32Array(N), R = 20;
  for (const ch of [1, 2, 0]) {
    for (let y = 0, i = 0; y < H; y++) { let run = 0; for (let x = 0; x < W; x++, i++) { const v = px[i * 4 + ch]; gray[i] = v; run += v; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + run; } }
    for (const sign of [1, -1]) {
      for (let y = 0, i = 0; y < H; y++) { const a = Math.max(0, y - R), b = Math.min(H, y + R + 1); for (let x = 0; x < W; x++, i++) { const l = Math.max(0, x - R), r = Math.min(W, x + R + 1), m = (sum[b * (W + 1) + r] - sum[a * (W + 1) + r] - sum[b * (W + 1) + l] + sum[a * (W + 1) + l]) / ((b - a) * (r - l)); lab[i] = (gray[i] - m) * sign > 8 ? -1 : 0; } }
      for (let y = 0; y < H; y++) for (let x = 0, a = 0; x <= W; x++) if (x === W || !lab[y * W + x]) { if (x - a > 75) lab.fill(0, y * W + a, y * W + x); a = x + 1; }      // long straight edges (the plastic's rim) would glue letters together
      const boxes = [];
      for (let i = 0; i < N; i++) if (lab[i] === -1) {
        let top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0; stack[top++] = i; lab[i] = 1;
        while (top) { const p = stack[--top], x = p % W, y = (p - x) / W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          if (x > 0 && lab[p - 1] === -1) { lab[p - 1] = 1; stack[top++] = p - 1; } if (x < W - 1 && lab[p + 1] === -1) { lab[p + 1] = 1; stack[top++] = p + 1; } if (y > 0 && lab[p - W] === -1) { lab[p - W] = 1; stack[top++] = p - W; } if (y < H - 1 && lab[p + W] === -1) { lab[p + W] = 1; stack[top++] = p + W; } }
        const w = x1 - x0 + 1, h = y1 - y0 + 1; if (h >= 13 && h <= 90 && w >= 3 && w <= h * 2.6 && n > h * 1.2) boxes.push({ x0, x1, y0, y1, h, m:(y0 + y1) / 2 });
      }
      boxes.sort((a, b) => a.x0 - b.x0); const used = new Set();
      boxes.forEach((s, i) => { if (used.has(s)) return; const row = [s]; let h = s.h;
        for (let j = i + 1; j < boxes.length; j++) { const q = boxes[j], l = row[row.length - 1], gap = q.x0 - l.x1; if (gap > h * 1.6) break; if (gap < -h * .5 || used.has(q)) continue; if (Math.abs(q.m - l.m) < h * .3 && q.h > h * .62 && q.h < h * 1.6) { row.push(q); h = (h * (row.length - 1) + q.h) / row.length; } }
        if (row.length < 4) return; row.forEach(q => used.add(q));
        const mx = row.reduce((t, q) => t + q.x0 + q.x1, 0) / row.length / 2, my = row.reduce((t, q) => t + q.m, 0) / row.length, up = row.reduce((t, q) => t + ((q.x0 + q.x1) / 2 - mx) * (q.m - my), 0), across = row.reduce((t, q) => t + ((q.x0 + q.x1) / 2 - mx) ** 2, 0) || 1;
        const L = { ch, sign, n:row.length, h, mx, my, lean:Math.max(-.2, Math.min(.2, up / across)), x0:row[0].x0, x1:Math.max(...row.map(q => q.x1)), y0:Math.min(...row.map(q => q.y0)), y1:Math.max(...row.map(q => q.y1)) }; if (L.x1 - L.x0 > h * 2) out.push(L); });
    }
  }
  const same = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > .5 * Math.min(a.x1 - a.x0, b.x1 - b.x0) && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > .5 * Math.min(a.y1 - a.y0, b.y1 - b.y0), groups = [];
  out.sort((a, b) => b.n - a.n).forEach(L => { const g = groups.find(k => same(k[0], L)); g ? g.push(L) : groups.push([L]); });
  return groups.map(g => ({ ...g[0], ways:[...new Map(g.map(L => [L.ch, L])).values()], x0:Math.min(...g.map(L => L.x0)), x1:Math.max(...g.map(L => L.x1)) }));
}
function cut(src, L, ch, sign, tall = 48, inner = false) {      // one line, enlarged, dark print on light
  const lean = Math.abs(L.lean || 0) < .03 ? 0 : L.lean, my = lean ? L.my : (L.y0 + L.y1) / 2, mx = lean ? L.mx : (L.x0 + L.x1) / 2, pad = L.h * .55, w = L.x1 - L.x0 + pad * 2, h = lean ? L.h * 1.95 : L.y1 - L.y0 + pad * 1.6, k = Math.min(tall / L.h, 2400 / w), cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  const g = cv.getContext("2d", { willReadFrequently:true }); g.imageSmoothingQuality = "high"; g.setTransform(k, 0, 0, k, (mx - L.x0 + pad) * k, h / 2 * k); g.rotate(-Math.atan(lean)); g.drawImage(src, -mx, -my);      // a tilted line is straightened
  g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data; const tone = new Uint32Array(256); let all = 0;
  for (let y = Math.floor(inner ? cv.height * .22 : 0); y < (inner ? cv.height * .78 : cv.height); y++) for (let x = 0; x < cv.width; x++) { tone[p[(y * cv.width + x) * 4 + ch]]++; all++; }
  const level = share => { let n = 0, v = 0; while (v < 255 && (n += tone[v]) < all * share) v++; return v; }, lo = level(inner ? .03 : 0), hi = level(inner ? .97 : 1);      // contrast is set by the print, not by a dark edge beside it
  for (let i = 0; i < p.length; i += 4) { let v = Math.max(0, Math.min(255, (p[i + ch] - lo) / Math.max(1, hi - lo) * 255)); if (sign > 0) v = 255 - v; p[i] = p[i + 1] = p[i + 2] = v; } g.putImageData(d, 0, 0); return cv;
}

// ---- the reader ----
let lib = null, worker = null;
const script = src => new Promise((ok, no) => { const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = () => { el.remove(); no(new Error("could not load " + src)); }; document.head.append(el); });
const load = () => lib || (lib = (async () => { for (const f of ["card-lib", "card", "card-words"]) await script(`./reader/${f}.js?v=1`); })().catch(e => { lib = null; throw e; }));
const unpack = async b64 => new Response(new Blob([Uint8Array.from(atob(b64), ch => ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
// The background reader is put together here from the packed files: its engine, its code, and the list of English words.
// Its only "download" is answered from memory, and any other web request from it is refused.
const OFFLINE = words => `;(() => { const W = "${words}", real = self.fetch.bind(self); self.fetch = (u, o) => { const url = String(u && u.url || u);
  if (url.startsWith("https://ember.invalid/")) return Promise.resolve(new Response(Uint8Array.from(atob(W), c => c.charCodeAt(0))));
  return url.startsWith("data:") || url.startsWith("blob:") ? real(u, o) : Promise.reject(new Error("the reader stays on this device")); }; })();`;
async function makeReader() {
  if (!window.DecompressionStream) throw new Error("this phone needs iOS 16.4 or newer");
  await load(); const R = window.EMBER_READER;
  const url = URL.createObjectURL(new Blob([await unpack(R.cardCore), "\n", OFFLINE(R.cardWords), "\n", await unpack(R.cardWorker)], { type:"application/javascript" }));
  return Tesseract.createWorker("eng", 1, { workerPath:url, workerBlobURL:false, langPath:"https://ember.invalid", cacheMethod:"none" });
}
async function reader() { if (!worker) worker = makeReader().catch(e => { worker = null; throw e; }); return worker; }
function canvasOf(img, turn, size = 2200) {
  const k = size / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k), cv = document.createElement("canvas"), side = turn % 180 !== 0;
  cv.width = side ? h : w; cv.height = side ? w : h; const g = cv.getContext("2d", { willReadFrequently:true }); g.imageSmoothingQuality = "high"; g.translate(cv.width / 2, cv.height / 2); g.rotate(turn * Math.PI / 180); g.drawImage(img, -w / 2, -h / 2, w, h);
  const t = document.createElement("canvas"); t.width = t.height = 64; const tg = t.getContext("2d"); tg.drawImage(cv, 0, 0, 64, 64); const v = [...tg.getImageData(0, 0, 64, 64).data].filter((_, i) => i % 4 < 3).sort((a, b) => a - b), light = v[Math.floor(v.length * .97)];
  if (light > 20 && light < 190) { g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data, up = 225 / light; for (let i = 0; i < p.length; i++) if (i % 4 < 3) p[i] = Math.min(255, p[i] * up); g.putImageData(d, 0, 0); }      // brighten a dark photo
  return cv;
}
const openImage = file => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("picture")); i.src = URL.createObjectURL(file); });
const NUM = /(?<!\d)(\d{1,3})\s*\/\s*(\d{2,3})(?!\d)/g;
async function readCard(img, turn, say, stale) {
  const w = await reader(), src = canvasOf(img, turn), W = src.width, H = src.height, clues = { lines:[], nums:new Map(), colors:{} }, I = index(); let mode = "", res = match(clues), at = null, since = 0;
  const read = async (cv, psm, only = "") => { if (mode !== psm + only) { await w.setParameters({ tessedit_pageseg_mode:psm, tessedit_char_whitelist:only }); mode = psm + only; } return (await w.recognize(cv)).data.text.trim(); };
  const numbers = t => { for (const m of [...t.matchAll(NUM), ...[...t.matchAll(/(?<!\d)(\d{1,3})\s*\/\s*(\d) (\d{1,2})(?!\d)/g)].map(m => [m[0], m[1], m[2] + m[3]])]) if (I.totals.has(+m[2]) && +m[1] > 0 && +m[1] <= +m[2]) { const k = `${+m[1]}/${+m[2]}`; clues.nums.set(k, (clues.nums.get(k) || 0) + 1); } };
  const lines = findLines(src).filter(L => L.h < H * .035);
  const corner = L => L.x0 > W * .5 && L.y0 < H * .45 && L.n >= 4 && L.n <= 9 && (L.x1 - L.x0) / L.h < 7;
  const topCode = L => L.y0 < H * .3 && L.x0 > W * .1 && L.n >= 6 && L.n <= 13 && (L.x1 - L.x0) / L.h > 4 && (L.x1 - L.x0) < W * .3;      // where the back prints the code
  const oldCorner = L => L.y0 < H * .3 && L.x0 < W * .4 && L.n >= 7 && L.n <= 11 && (L.x1 - L.x0) / L.h > 3.5 && (L.x1 - L.x0) / L.h < 10;      // "COLLECTOR" above a 1990s card's number
  const order = L => corner(L) ? -1 : oldCorner(L) ? -.8 : topCode(L) ? -.5 + L.y0 / H : Math.abs((L.y0 / H) - .88) + (L.n < 6 ? .15 : 0) + Math.abs((L.x0 + L.x1) / 2 / W - .5) * .3;      // the corner number first, then where the name usually is
  lines.sort((a, b) => order(a) - order(b)); const todo = lines.slice(0, 70); let back = lines.filter(L => L.n > 38).length > 5; const started = Date.now();
  for (const [i, L] of todo.entries()) {
    say(`Reading the card, ${Math.round(i / todo.length * 100)}%`);
    if (Date.now() - started > (back ? 9000 : 25000)) break;
    if (L.n > 60 || back && (L.n > 13 || L.x1 - L.x0 > W * .4)) continue;      // skip the legal print
    const ways = corner(L) ? [0, 1, 2].map(ch => ({ ch, sign:(L.ways.find(a => a.ch === ch) || L).sign })) : [L, ...L.ways.filter(a => a.ch !== L.ch)].slice(0, 2);
    for (const a of ways) {
      const t = await read(cut(src, L, a.ch, a.sign), "7"); if (stale()) return null; if (!/[a-z0-9]{2}/i.test(t)) continue; clues.lines.push(t); numbers(t); if (BACK.test(t)) back = true;
      const code = ownCode(t, back); if (code) { clues.code = code; return { src, clues, res:match(clues), at:L, read, numbers }; }
      const before = res.named; res = match(clues); if (res.named > before) { at = L; since = i; }
      if (/coll?ect[o0]r|llect[o0]/i.test(t) && L.n <= 13 && !res.solo.length) {      // the number is printed big, right under the word
        const under = { x0:L.x0, x1:L.x1, y0:Math.round(L.y1 + L.h * .12), y1:Math.round(L.y1 + L.h * 2.7), h:L.h * 1.7, lean:0 };
        for (const [ch, sign] of [[1, a.sign], [2, a.sign], [0, a.sign], [1, -a.sign]]) { const m = /(\d{2,4})\s*$/.exec(await read(cut(src, under, ch, sign, 48, false), "7", "#0123456789")); if (stale()) return null; if (m && I.solo.has(+m[1])) { clues.solo = [+m[1]]; res = match(clues); break; } }
      }
    }
    // a tilted line that gave nothing is read once more as it lies: the straightened cut can take in the plastic's edge
    if (Math.abs(L.lean || 0) >= .03 && L.n >= 6 && L.y0 > H * .6 && !clues.lines.slice(-ways.length).some(t => /[a-z]{3}/i.test(t) && wordsOf(t).some(w => w.length > 2 && I.words.has(w)))) {
      for (const a of ways) { const t = await read(cut(src, { ...L, lean:0 }, a.ch, a.sign), "7"); if (stale()) return null; if (!/[a-z0-9]{2}/i.test(t)) continue; clues.lines.push(t); numbers(t); const before = res.named; res = match(clues); if (res.named > before) { at = L; since = i; } }
    }
    if (corner(L) && clues.lines.slice(-ways.length).some(t => (t.match(/\d/g) || []).length > 2) && Math.max(0, ...clues.nums.values()) < 2) {      // looks like the collector number, but not read the same twice: look again, digits only
      const flat = { ...L, lean:0, x0:L.x0 - L.h * .4, x1:L.x1 + L.h * .4 }, again = [48, 36].flatMap(tall => [L.sign, -L.sign].flatMap(sign => [0, 1, 2].map(ch => [ch, sign, tall])));      // the finder sometimes catches the holes in the digits, so both light and dark print are tried
      for (const [ch, sign, tall] of again) { numbers(await read(cut(src, flat, ch, sign, tall, true), "7", "0123456789/")); if (stale()) return null; if (Math.max(0, ...clues.nums.values()) > 2) break; }
      const most = Math.max(0, ...clues.nums.values()); if (most > 1) clues.nums.forEach((n, k) => { if (n < most) clues.nums.delete(k); }); res = match(clues);
    }
    if (at && (res.sure ? i > 6 : i > since + 12)) break;
  }
  return { src, clues, res, at, read, numbers, back };
}
async function scan(file) {
  clearNarrow(); UI.step = "result"; const run = ++UI.run, stale = () => run !== UI.run, say = tell;
  if (UI.photo) URL.revokeObjectURL(UI.photo);
  Object.assign(UI, { looks:"", tone:0, photo:"", found:[], note:"", close:false, versions:false, typed:"", pick:"", busy:"Getting the reader ready. The first time takes longer." }); draw();
  try {
    const img = await openImage(file); if (stale()) return; UI.photo = img.src; draw(); await reader(); if (stale()) return;
    let out = null;
    for (const turn of [0, 180, 90, 270]) { const r = await readCard(img, turn, turn ? () => say("Trying the photo turned.") : say, stale); if (!r) return; if (!out || r.res.top > out.res.top) out = r; if (r.back || out.res.sure || out.res.named > 20 || r.clues.nums.size || r.clues.lines.some(t => /guarant|\blife\b|matt?el|wheels|premium|metal|new for|limited|ages/i.test(t))) break; }      // words it could read = the photo is the right way up
    const { src, clues, read, numbers } = out; let at = out.at; const W = src.width, H = src.height;
    if (out.back && !out.res.sure && !out.res.solo.length && !out.res.listed) { Object.assign(UI, { busy:"", looks:"", tone:0, found:[], note:"This looks like the back of the card, but the code was too small to read. Get closer to the code (like HTB48), type it below, or scan the front." }); UI.debug = { back:true, lines:clues.lines }; draw(); return; }
    if (!out.back && !clues.code) {      // the series: its name runs up the right side, its number (4/10) sits in the top corner
      say("Reading the series."); const side = document.createElement("canvas"); side.width = Math.round(H * .4); side.height = Math.round(W * .3); const g = side.getContext("2d", { willReadFrequently:true }); g.translate(side.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, W * .7, H * .58, W * .3, H * .4, 0, 0, side.height, side.width);
      for (const L of findLines(side).filter(l => l.h > 20).slice(0, 8)) { const t = await read(cut(side, L, L.ch, L.sign), "7"); if (stale()) return; clues.lines.push(t); }
    }
    if (!out.res.sure) {      // the name is hidden or odd: also read wide strips
      say("Looking closer.");
      // Still no name: the print is only just readable. The lines where a name is printed are read in every color and both ways round, which finds what one try misses.
      const sofar = match(clues); if (!out.back && !sofar.named && !sofar.listed && !sofar.solo.length) { const spots = findLines(src).filter(L => L.h < H * .035 && L.n >= 6 && L.y0 > H * .55 && Math.abs((L.x0 + L.x1) / 2 / W - .5) < .25 && (L.x1 - L.x0) / L.h > 4).sort((a, b) => Math.abs(a.y0 / H - .88) - Math.abs(b.y0 / H - .88)).slice(0, 6);
        for (const L of spots) { for (const [hk, lean] of [[1, L.lean], [.85, -.03], [.85, 0], [1.15, -.03]]) for (const ch of [0, 1, 2]) for (const sign of [-1, 1]) { const t = await read(cut(src, { ...L, h:L.h * hk, lean }, ch, sign), "7"); if (stale()) return; if (/[a-z]{3}/i.test(t)) clues.lines.push(t); }
          if (match(clues).named) { at = L; break; } } }
      if (!match(clues).named) for (let top = .93; top > .5; top -= .06) for (const ch of [1, 2]) { const t = await read(cut(src, { x0:W * .12, x1:W * .88, y0:H * top, y1:H * (top + .04), h:H * .02 }, ch, -1, 40), "11"); if (stale()) return; t.split(/\n+/).forEach(x => clues.lines.push(x)); numbers(t); }
    }
    if (clues.code) { const res = match(clues); Object.assign(UI, { busy:"", looks:"", tone:0, found:res.list, close:false, note:"" }); UI.debug = { code:clues.code, lines:clues.lines }; draw(); return; }
    const spot = at || { x0:W * .3, x1:W * .7, y0:H * .9 }; clues.colors = carColors(src, spot); if (at && mainColor(clues.colors) === "White/Silver") clues.tone = whiteness(src, at);
    const res = match(clues), good = res.named || clues.nums.size || res.solo.length || res.listed || res.placed || res.top > 40, first = res.list[0], shares = fairShare(clues.colors), guess = mainColor(clues.colors), fits = first && ((shares[first.colorFamily] || 0) + (NEAR[first.colorFamily] || []).reduce((t, f) => t + (shares[f] || 0), 0)) >= (shares[guess] || 1), looks = !good ? "" : fits ? first.colorFamily : res.sure ? "" : guess; UI.debug = { box:at && [at.x0/W,at.y0/H,at.x1/W,at.y1/H,at.h/H], h:at && Math.round(at.h), y:at && +(at.y0 / H).toFixed(2), lines:clues.lines, nums:[...clues.nums], colors:clues.colors, tone:clues.tone, looks, top:res.top, named:res.named, placed:res.placed };
    UI.nopaint = !!(out.back || res.listed); Object.assign(UI, { looks, tone:clues.tone || 0, found:good ? res.list : [], close:!res.sure && !!good, note:good ? "" : "Couldn't read a car name or number. Get closer, avoid glare, or type the name or number below." });
  } catch (e) {
    if (stale()) return;
    console.warn("scan", e); UI.note = e.message === "picture" ? "That file isn't a picture this browser can open." : `The reader couldn't start in this browser. You can still type the name or number. (Reason: ${esc(String(e && e.message || e).slice(0, 160))})`;
  }
  UI.busy = ""; draw();
}

// ---- screen ----
function owned(c) {
  const has = x => coll.garages.map(g => ({ g, it:g.items[x.id] })).filter(o => o.it);
  const mine = has(c), real = mine.filter(o => o.it.status === "garage");
  if (real.length) return `<b>In your collection</b> (${real.map(o => esc(o.g.name)).join(", ")})`;
  if (mine.length) return "<b>On your wishlist</b>";
  return "Not in your collection";
}
// ---- results: one best match, the same car in other paint, then other cars it could be. ----
const nameKey = c => c.casting.toLowerCase();
const FAMILY = { Shelby:"Ford", Datsun:"Nissan", Prince:"Nissan", Acura:"Honda", Scion:"Toyota", Ram:"Dodge", SRT:"Dodge", Morris:"Mini", Austin:"Mini" }, maker = c => FAMILY[c.make] || c.make || "Fantasy";
const CLOSE = { Red:["Orange", "Brown", "Purple/Pink"], Orange:["Red", "Yellow/Gold", "Brown"], "Yellow/Gold":["Orange", "Brown"], Brown:["Orange", "Red"], "Purple/Pink":["Blue", "Red"], Blue:["Purple/Pink"], Green:[], Black:[], "White/Silver":[] };
const target = best => UI.looks || paintOf(best);
// 0 = same paint family, 1 = a neighbor (red and orange), 9 = clearly another color. White and silver differ by a little.
function paintGap(c, want, like) { const f = paintOf(c); if (f === want) return want === "White/Silver" && shade(c) && shade(like) && shade(c) !== shade(like) ? .5 : 0; return (CLOSE[want] || []).includes(f) ? 1 : 9; }
const same = (a, b) => a.colNumber != null && a.colNumber === b.colNumber && a.colTotal === b.colTotal && +a.year === +b.year;
function samecar(best) {      // other releases of this casting: a Super Treasure Hunt with the same number first, then the closest paint, then the rest of its number
  const want = target(best), k = c => c.special.includes("sth") && same(c, best) ? -1 : paintGap(c, want, best) + (same(c, best) ? 0 : .6);
  return (index().names.get(best.casting) || []).filter(c => c.id !== best.id).sort((a, b) => k(a) - k(b) || Math.abs(a.year - best.year) - Math.abs(b.year - best.year));
}
function others(best) {      // different cars of the same maker, in the same or a neighboring color. Never another maker, never a clearly different color.
  const want = target(best), mk = maker(best), fantasy = mk === "Fantasy", names = wordsOf(best.casting).filter(w => /[a-z]/.test(w) && w.length > 1), one = new Map();
  CATALOG.forEach(c => { if (maker(c) !== mk || nameKey(c) === nameKey(best) || (c.body === "Monster Truck") !== (best.body === "Monster Truck")) return; const gap = paintGap(c, want, best); if (gap > 1) return;
    const own = new Set(wordsOf(c.casting)), alike = names.reduce((t, w) => t + (own.has(w) ? worth(w) : 0), 0); if (fantasy && !alike && c.series !== best.series) return;
    const p = alike * 1.5 + (c.body === best.body ? 3 : 0) + (c.productLine === best.productLine ? 2 : 0) - Math.min(6, Math.abs(c.year - best.year) * .4) - gap * 4 + (c.imageFile ? 2 : 0), had = one.get(nameKey(c)); if (!had || p > had[1]) one.set(nameKey(c), [c, p]); });
  return [...one.values()].sort((a, b) => b[1] - a[1]).slice(0, OTHERS).map(([c]) => c);
}
const tile = c => `<button class="scantile" data-scanpick="${c.id}">${cardHTML(c, true)}</button>`;
const facts = c => esc([c.year, c.productLine, c.variant, c.color !== "Unspecified" ? c.color : ""].filter(Boolean).join(" · "));
function matches() {
  const c = byId[UI.pick] || UI.found[0]; if (!c) return UI.photo ? cardNarrow() : "";
  const versions = samecar(c), show = UI.versions ? versions.slice(0, 40) : versions.slice(0, 4), typed = UI.typed ? [...new Map(UI.found.filter(x => x.casting !== c.casting).map(x => [x.casting, x])).values()].slice(0, OTHERS) : [], more = typed.length ? typed : others(c), hunt = versions.find(x => x.special.includes("sth") && same(x, c));
  return `<h3 class="scanask">Is this your car? : ${nameOf(c)}</h3>${UI.close ? '<p class="muted">Not fully sure about this one, so check it.</p>' : ""}
    <div class="scanbest"><button class="scantile" data-open="${c.id}">${cardHTML(c, true)}</button><p class="muted">${facts(c)}</p><p class="scanown">${owned(c)}</p>
      <div class="dact"><button class="pill-btn" data-set="garage" data-id="${c.id}" data-kind="${UI.kind || ""}" ${press(c, "garage")}>Garage</button><button class="pill-btn" data-set="wishlist" data-id="${c.id}" ${press(c, "wishlist")}>Wishlist</button><a class="pill-btn" href="${esc(EMBER_PRICE.ebayUrl(c, true))}" target="_blank" rel="noopener noreferrer">Sold on eBay</a></div>
      ${copiesRow(c)}
      ${EMBER_PRICE.cells(c)}<button class="linkbtn" data-pricecar="${c.id}">Price chart</button></div>
    ${hunt ? `<p class="scanhunt"><b>It could be the Super Treasure Hunt.</b> It shares this car's number. Look for deeper, shinier paint, rubber tires and a small TH on the car.</p>` : ""}
    <p class="notyours">Not your car? <button class="pill-btn" data-looseopen="narrow" aria-expanded="${UI.lopen === "narrow"}">Narrow it down</button></p>
    ${UI.lopen === "narrow" ? cardNarrow(c) : ""}
    ${versions.length ? `<h3>Same car, other paint</h3><div class="scangrid">${show.map(tile).join("")}</div>${versions.length > 4 ? `<button class="linkbtn" data-scanversions aria-expanded="${UI.versions}">${UI.versions ? "Show fewer" : `Show all ${versions.length}`}</button>` : ""}` : ""}
    ${more.length ? `<h3>${typed.length ? "Other cars that match" : "Other possibilities"}</h3><div class="scangrid">${more.map(tile).join("")}</div>` : ""}`;
}
// Under a card scan: the scan's own guesses come first, then the rest of the catalog.
function cardNarrow(best) {
  if (!best && UI.lopen !== "narrow") return '<p class="notyours"><button class="pill-btn" data-looseopen="narrow" aria-expanded="false">Narrow it down</button></p>';
  const found = new Set(UI.found), pool = narrowed() ? [...UI.found, ...CATALOG.filter(c => !found.has(c)).sort((a, b) => (+b.year || 0) - (+a.year || 0))].filter(c => passes(c) && (!best || c.id !== best.id)) : [], show = pool.slice(0, UI.lmore + 6);
  const colors = UI.looks === "White/Silver" ? ["White", "Silver"] : UI.looks === "Yellow/Gold" ? ["Yellow", "Gold"] : PAINTS[UI.looks] ? [UI.looks] : [];
  return `${narrow({ colors, spun:undefined, rim:"", makers:new Set(), all:UI.found, card:true })}${narrowed() ? `<h3>Cars that fit</h3>${show.length ? `<div class="scangrid six">${show.map(tile).join("")}</div>` : '<p class="muted">Nothing fits all of that. Try fewer choices.</p>'}${pool.length > show.length ? '<button class="linkbtn" data-loosemore>Show more</button>' : ""}` : ""}`;
}
// ---- "Narrow it down": pick what you can see, and the cars that fit show up ----
function clearNarrow() { (UI.urls || []).forEach(u => u && URL.revokeObjectURL(u.src)); Object.assign(UI, { lmake:[], lbody:"", lcolor:[], lwheel:[], lrim:[], lmore:0, lopen:"", urls:[], from:0, dot:null }); }
const narrowed = () => !!(UI.lmake.length || UI.lbody || UI.lcolor.length || UI.lwheel.length || UI.lrim.length);
const passes = c => any(UI.lmake, k => c.make === k) && (!UI.lbody || c.body === UI.lbody) && any(UI.lcolor, k => inColor(c, k)) && any(UI.lwheel, k => WHEELS[k](c)) && any(UI.lrim, k => rimFits(c, RIMS[k][0]));
// The name of one spot's color, in the words on the buttons.
function paintName(r, g, b) {
  const f = familyOf(r, g, b), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b), s = hi ? d / hi : 0, v = hi / 255, h = !d ? 0 : ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  if (f === "Orange" && v < .6) return "Brown"; if ((f === "Blue" || f === "Green") && h >= 165 && h <= 193) return "Aqua/Teal"; if (f === "Yellow/Gold") return s > .74 && v > .72 ? "Yellow" : "Gold"; if (f === "White/Silver") return v > .8 ? "White" : v < .55 ? "Gray" : "Silver"; return f;
}
// The photos to pick the paint from: the card, or a loose car's side and front.
function paintPhotos() {
  if (UI.step !== "looseresult") return UI.photo && !UI.nopaint ? [{ name:"Your photo", src:UI.photo }] : [];
  return [1, 2].filter(i => UI.shots[i]).map(i => { UI.urls[i] = UI.urls[i] || { src:URL.createObjectURL(UI.shots[i]) }; return { name:i === 1 ? "Side" : "Front", ...UI.urls[i], i }; });
}
function picker() {
  const all = paintPhotos(); if (!all.length) return ""; const p = all[Math.min(UI.from, all.length - 1)], dot = UI.dot && UI.dot.src === p.src ? UI.dot : null;
  return `<div class="pickrow"><p>Point at the paint: drag on your photo, then let go.</p>${all.length > 1 ? `<div>${all.map((x, i) => `<button class="pickchip" data-pickfrom="${i}" aria-pressed="${x.src === p.src}">${x.name}</button>`).join("")}</div>` : ""}
    <div class="pickwrap"><img id="pickImg" src="${p.src}" alt="Drag to pick the paint color" draggable="false">${dot ? `<i class="pickdot" style="left:${dot.x * 100}%;top:${dot.y * 100}%;background:${dot.hex}"></i>` : ""}<canvas class="loupe" width="132" height="132" hidden></canvas></div>
    <p class="pickread muted" role="status">${dot ? `<i style="background:${dot.hex}"></i>Picked: <b>${esc(dot.name)}</b>` : ""}</p></div>`;
}
function sample(img, fx, fy) {      // the middle color of a small patch
  const size = Math.max(3, Math.round(img.naturalWidth / 100)), cv = document.createElement("canvas"); cv.width = cv.height = 9; const g = cv.getContext("2d", { willReadFrequently:true }); g.drawImage(img, fx * img.naturalWidth - size / 2, fy * img.naturalHeight - size / 2, size, size, 0, 0, 9, 9);
  const d = g.getImageData(0, 0, 9, 9).data; return [0, 1, 2].map(i => { const v = []; for (let k = i; k < d.length; k += 4) v.push(d[k]); return v.sort((p, q) => p - q)[40]; });
}
let dragging = null;
function drag(e) {      // the magnifier sits above the finger, so the finger never hides the spot
  const img = dragging, b = img.getBoundingClientRect(), fx = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), fy = Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)), rgb = sample(img, fx, fy), hex = "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("");
  const lens = img.parentNode.querySelector(".loupe"), g = lens.getContext("2d"), span = 132 / 5 * img.naturalWidth / b.width; lens.hidden = false; g.fillStyle = "#000"; g.fillRect(0, 0, 132, 132); g.drawImage(img, fx * img.naturalWidth - span / 2, fy * img.naturalHeight - span / 2, span, span, 0, 0, 132, 132);
  for (const [c, w] of [["#000", 4], ["#fff", 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(66, 66, 9, 0, 7); g.moveTo(66, 40); g.lineTo(66, 56); g.moveTo(66, 76); g.lineTo(66, 92); g.moveTo(40, 66); g.lineTo(56, 66); g.moveTo(76, 66); g.lineTo(92, 66); g.stroke(); }
  lens.style.borderColor = hex; lens.style.left = `${fx * b.width}px`; lens.style.top = `${fy * b.height + (e.clientY > 190 ? -100 : 100)}px`;
  const name = paintName(...rgb), read = img.closest(".pickrow").querySelector(".pickread"); read.innerHTML = `<i style="background:${hex}"></i>${esc(name)}`; UI.dot = { src:img.getAttribute("src"), x:fx, y:fy, hex, name };
}
function drop(apply) { if (!dragging) return; dragging.parentNode.querySelector(".loupe").hidden = true; dragging = null; if (apply && UI.dot) { UI.lcolor = [UI.dot.name]; UI.lmore = 0; draw(); } }
document.addEventListener("pointerdown", e => { if (e.target.id !== "pickImg") return; e.preventDefault(); dragging = e.target; dragging.setPointerCapture(e.pointerId); drag(e); });
document.addEventListener("pointermove", e => { if (dragging) drag(e); });
document.addEventListener("pointerup", () => drop(true));
document.addEventListener("pointercancel", () => drop(false));
// ---- the popup, one step at a time: carded or loose > front or back > camera > result ----
const typeForm = () => `<form class="bar scantype" id="scanForm"><input type="text" id="scanNum" maxlength="40" autocomplete="off" placeholder="Or type a name or number" aria-label="Car name or diecast number" value="${esc(UI.typed)}"><button class="pill-btn">Find</button></form>`;
const pickPhoto = t => `<label class="pill-btn">${t}<input type="file" id="scanPick" accept="image/*" class="scanfile"></label>`;
const back = (step, t = "Back") => `<button class="linkbtn scanback" data-step="${step}">${t}</button>`;
const big = (attrs, art, t, sub) => `<button class="scanpickb" ${attrs}>${art}<b>${t}</b><small>${sub}</small></button>`;
const ART = { carded:'<svg viewBox="0 0 60 60"><path d="M12 9l6-5h24v8h6v44H12z"/><rect x="17" y="34" width="26" height="14" rx="3"/><path d="M20 44c1-5 4-6 10-6s8 2 10 6z"/></svg>', loose:'<svg viewBox="0 0 60 60"><path d="M4 40 3 36c1-3 6-4 16-5.5 5-4 9-6 14-6s10 2 14 5l5 1 5-1v5c.5 2 .3 4-.5 6H51a6 6 0 0 0-12 0H22a6 6 0 0 0-12 0z"/><circle cx="16" cy="40.5" r="4.5"/><circle cx="45" cy="40.5" r="4.5"/></svg>',
  back:'<svg viewBox="0 0 60 60"><path d="M12 9l6-5h24v8h6v44H12z"/><path d="M20 9h14M18 20h24M18 26h24M18 32h16M30 42v8M33 42v8M37 42v8M40 42v8"/></svg>' };
const GUIDE = { front:'<svg class="guide" viewBox="0 0 75 100" preserveAspectRatio="none"><path d="M8 14 18 4h27v8h8l4 0 6 0v84H8z"/><rect x="13" y="66" width="44" height="20" rx="3" class="car"/><path d="M17 82c2-6 6-6 11-7 4-4 12-4 16 0 5 1 8 2 9 7z" class="car"/><path d="M20 91h30" class="car"/></svg>',
  back:'<svg class="guide" viewBox="0 0 75 100" preserveAspectRatio="none"><path d="M8 14 18 4h27v8h8l4 0 6 0v84H8z"/><rect x="17" y="6" width="26" height="6" rx="1.5" class="car"/></svg>' };
// While the app is reading the photos. The spinner and tips move by CSS alone, so they keep going even when the phone is busy.
const TIPS = ["Not the right car? Tap \"Narrow it down\" and pick a color or the wheels.", "The words on the bottom help most. If light bounces off them, tilt the car.", "Not sure who makes it? Leave the maker on Unknown.", "Between two colors? Pick both."];
const loading = () => `<div class="scanload"><i class="spin" aria-hidden="true"></i><p role="status">${UI.busy}</p><div class="scantips" aria-label="Tips">${TIPS.map((t, i) => `<p style="animation-delay:${i * 4}s"><b>Tip:</b> ${esc(t)}</p>`).join("")}</div>${moreHelp()}</div>`;
const HELP = [
  ["Before you take the photo", ["Use even light. A window or a ceiling light is good.", "If light bounces off the plastic or the base, tilt the car until the glare is gone.", "Lay it on a plain surface and fill the outline."]],
  ["Carded cars", ["Back: the best pick for newer mainline cars, because it has the diecast ID. Keep that small code sharp.", "Front: good for the others, like premiums and older cards. The name and the series number help most.", "If the plastic or the car hides the name, tilt the card a little until you can read it. Backing up and using 2x helps too."]],
  ["Loose cars", ["Three photos: the bottom, the side and the front corner. You can skip one.", "The bottom matters most. Check that you can read the words on your screen."]],
  ["Wrong car?", ["Tap \"Narrow it down\" and pick what you can see. For paint, drag on your photo to the color of the car.", "Or type the name or a number from the card into the box and tap Find."]],
  ["After you find it", ["Open the car and tap Garage to add it.", "To make it count on the boards, tap \"Verify with the camera\" on that car. The first time, you also photograph one object that stays put, like a mug."]]
];
// Real misses from testing, and what fixed them. Also shown in the Guide on the main page.
const EXAMPLES = [
  ["diablo", "Yellow Diablo", "There's no name on the bottom, so the first guess was a Camaro.", "Tap \"Narrow it down\" and pick Lamborghini. The Diablo shows up in the choices."],
  ["impala", "Black '59 Impala", "Green windows and a gray design confused the paint, so it showed the white one.", "Tap \"Narrow it down\", then Black. The black ones come up."],
  ["shiny", "Shiny bottom", "Glare can hide the words on a shiny bottom.", "Tilt the car until you can read them, like this. If the name was missed, use \"Retake just the bottom\"."]
];
const examplesHTML = () => `<details class="scanex"><summary>Real examples</summary>${EXAMPLES.map(([img, h, was, fix]) => `<figure><img src="assets/help/${img}.jpg?v=1" alt="${esc(h)}" loading="lazy" width="480" height="320"><figcaption><b>${esc(h)}</b><span>${esc(was)}</span><span><em>Fix:</em> ${esc(fix)}</span></figcaption></figure>`).join("")}</details>`;
window.EMBER_SCAN_EXAMPLES = examplesHTML;
const helpHTML = () => `<div class="scanhelp" role="region" aria-label="Scanning guide">${HELP.map(([h, l]) => `<h4>${h}</h4><ul>${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}${examplesHTML()}</div>`;
const moreHelp = () => `<div class="helpwrap"><button class="pill-btn sm" data-scanhelp aria-expanded="${!!UI.help}">${UI.help ? "Hide help" : "More help"}</button>${UI.help ? helpHTML() : ""}</div>`;
const small = () => !!UI.busy || ["kind", "side"].includes(UI.step || "kind") || !!UI.note && !UI.found.length;      // these screens only take the room they need
const tell = t => { UI.busy = t; const p = $(".scanload [role=status]"); if (p) p.textContent = t; else draw(); };
function html() {
  const s = UI.step || "kind";
  if (s === "kind") return `<section class="scan"><h2>What are you scanning?</h2><div class="scanpicks">${big('data-step="side"', ART.carded, "Carded car", "Still in its package")}${big('data-step="loose"', ART.loose, "Loose car", "Out of the package")}</div>${typeForm()}${moreHelp()}</section>`;
  if (s === "side") return `<section class="scan">${back("kind")}<h2>Which side?</h2><div class="scanpicks">${big('data-step="camera" data-side="back"', ART.back, "Back", "Best pick for newer mainline cars: it has the diecast ID")}${big('data-step="camera" data-side="front"', ART.carded, "Front", "Good for the others, like premiums, and for online pictures")}</div></section>`;
  if (s === "loose") { const i = UI.shot || 0, q = SHOTS[i]; return `<section class="scan">${back(UI.redo ? "looseresult" : "kind")}<h2>${UI.redo ? "Retake the bottom" : `${i + 1} of 3: ${q.name}`}</h2>
    <div class="scancam loose" id="scanCamBox"><video id="scanVideo" autoplay playsinline muted></video>${q.guide}</div>
    ${zoomRow()}<div class="shootrow"><button class="scanshoot" id="scanShoot" aria-label="Take the photo" hidden></button></div>
    <p class="muted">${q.tip}</p><p class="muted" id="scanNoCam" hidden></p>
    <div class="dact"><label class="pill-btn primary" id="scanCamBtn">Open camera<input type="file" id="scanCam" accept="image/*" capture="environment" class="scanfile"></label>${pickPhoto("Choose a photo")}</div>
    <button class="linkbtn" data-looseskip>${UI.redo ? "Keep the old photo" : i < 2 || !UI.shots.some(Boolean) ? "Skip this photo" : "Skip this photo and look"}</button>${i ? "" : typeForm()}</section>`; }
  if (s === "looseresult") return looseHtml();
  if (s === "camera") return `<section class="scan">${back("side")}<h2>${UI.side === "back" ? "Back of the card" : "Front of the card"}</h2>
    <div class="scancam" id="scanCamBox"><video id="scanVideo" autoplay playsinline muted></video>${GUIDE[UI.side] || GUIDE.front}</div>
    ${zoomRow()}<div class="shootrow"><button class="scanshoot" id="scanShoot" aria-label="Take the photo" hidden></button></div>
    <p class="muted">${UI.side === "back" ? "Fit the card in the outline. The small box is where the number sits, so keep it sharp." : "Fit the card in the outline, with the car in the lower box. Name hidden by the plastic? Tilt the card a little until you can read it."}</p>
    <p class="muted" id="scanNoCam" hidden></p>
    <div class="dact"><label class="pill-btn primary" id="scanCamBtn">Open camera<input type="file" id="scanCam" accept="image/*" capture="environment" class="scanfile"></label>${pickPhoto("Choose a photo")}</div></section>`;
  if (UI.busy) return `<section class="scan">${UI.photo ? `<img class="scanshot tiny" src="${UI.photo}" alt="Your photo">` : ""}${loading()}</section>`;
  return `<section class="scan">${UI.photo ? `<img class="scanshot" id="scanShot" src="${UI.photo}" alt="Your photo">${UI.found.length ? `<p class="muted">${UI.looks && !UI.nopaint ? `The paint looks ${esc(UI.looks === "White/Silver" ? UI.tone > .3 ? "White" : UI.tone < -.3 ? "Silver" : "White or silver" : UI.looks)}. If that's wrong, use Narrow it down.` : ""}</p>` : ""}` : ""}
    <p class="warnt" role="status">${UI.note}</p>${matches()}${typeForm()}${moreHelp()}</section>`;
}
// ---- loose cars: three photos, then up to six cars to choose from (the matching is in loose.js) ----
const CARTOP = 'class="guide" viewBox="0 0 75 100"', SHOTS = [
  { name:"the bottom", tip:"Turn the car over and fill the outline. The words on the base say which car it is, so make sure you can read them on the screen. If light bounces off them, tilt the car until it's gone.", guide:`<svg ${CARTOP}><rect x="22" y="10" width="31" height="80" rx="7" class="car"/><path d="M17 20h5v16h-5zM53 20h5v16h-5zM17 64h5v16h-5zM53 64h5v16h-5z" class="car"/><path d="M33 40v22M38 42v18M43 40v22" class="car"/></svg>` },
  { name:"the side", tip:"Straight from the side, close enough to read any words or numbers.", guide:`<svg ${CARTOP}><path d="M5 62 3.5 58c.5-2.5 5-4 11-5.2 5-1 9-1.6 13-2.2 5-3.6 9-5.8 14-6.2 6-.5 11 .8 16 3.6l8 2.2 6-.6-.5 3.4c1 2 1 5 .2 7.4l-2.7 1.6H64a7 7 0 0 0-14 0H26a7 7 0 0 0-14 0z" class="car"/><path d="M31 50.6c4-2.8 7-4.2 11-4.5 4.5-.3 8 .5 12 2.6l-2 2.3z" class="car"/><path d="M42.5 46.2 43 59.5" class="car"/><circle cx="19" cy="62" r="5.4" class="car"/><circle cx="57" cy="62" r="5.4" class="car"/></svg>` },
  { name:"the front corner", tip:"From the front, a little above, so the hood shows.", guide:`<svg ${CARTOP}><path d="M10 44 34 32l24 8 9 16-4 12-22 6-28-14z" class="car"/><path d="M34 32l-2 10 24 10" class="car"/></svg>` }];
function looseStart() { clearNarrow(); Object.assign(UI, { shot:0, shots:[], loose:null, redo:false }); }
async function looseNext(file) {
  if (!UI.redo || file) UI.shots[UI.shot || 0] = file || null; stopLive(); UI.run++;
  if (!UI.redo && UI.shot < 2) { UI.shot++; UI.step = "loose"; draw(); return live(); }
  if (!UI.shots.some(Boolean)) { looseStart(); UI.step = "loose"; draw(); return live(); }
  UI.step = "looseresult"; const run = UI.run, stale = () => run !== UI.run, say = tell, redo = UI.redo && UI.loose, old = redo ? UI.loose.clues : {}; Object.assign(UI, { redo:false, help:false, lopen:"", note:"", found:[], pick:"", looks:"", tone:0, close:false, versions:false, typed:"" }); say("Getting the reader ready. The first time takes longer.");
  try {
    const [base, side, front] = await Promise.all([0, 1, 2].map(i => UI.shots[i] ? openImage(UI.shots[i]) : null)); if (stale()) return; const L = window.EMBER_LOOSE; await L.start(); const clues = redo ? { side:old.side, front:old.front, paint:old.paint, wheels:old.wheels, rim:old.rim } : {}; if (stale()) return;
    if (base) { say("Reading the bottom."); clues.base = await L.readBase(base); if (stale()) return; }
    if (side && !redo) { say("Reading the side."); clues.side = await L.readSide(side); if (stale()) return; }
    if (front && !redo) { say("Reading the front."); clues.front = await L.readFront(front); if (stale()) return; }
    if ((side || front) && !redo) clues.paint = L.paint([side, front], familyOf); if (side) { say("Looking at the wheels."); await new Promise(ok => setTimeout(ok, 30)); const w = window.EMBER_WHEELS.look(side); clues.wheels = w.spokes; clues.rim = w.color; } if (base) clues.metal = L.metal(base);
    say("Looking through Ember's cars."); await new Promise(ok => setTimeout(ok, 30)); UI.loose = { ...L.match(clues), clues }; UI.looks = UI.loose.main || ""; [base, side, front].forEach(i => i && URL.revokeObjectURL(i.src));
  } catch (e) { if (stale()) return; console.warn("loose", e); UI.note = e.message === "picture" ? "One of those files isn't a picture this browser can open." : `The reader couldn't start in this browser. You can still type the name. (Reason: ${esc(String(e && e.message || e).slice(0, 160))})`; }
  UI.busy = ""; draw();
}
const SHADES = { Yellow:["Yellow/Gold", "yellow"], Gold:["Yellow/Gold", "gold"], White:["White/Silver", "white"], Silver:["White/Silver", "silver"], Gray:["White/Silver", "gray"] };      // one family in the catalog, but not the same to the eye
const inColor = (c, k) => { if (k === "Aqua/Teal") { const p = window.EMBER_COLORS.of(c)[0]; return !!p && p.range < 180 && p.h >= 166 && p.h <= 196; } const s = SHADES[k]; if (!s) return c.colorFamily === k; const own = window.EMBER_LOOSE.shadeOf(c); return c.colorFamily === s[0] && (!own || own === s[1]); };
// Every color to pick from, the dot shown on its button, and the colors it is most often mixed up with.
const PAINTS = { Red:["#C8191E", "Orange", "Purple/Pink", "Brown"], Orange:["#F06A14", "Red", "Yellow", "Gold", "Brown"], Yellow:["#F7CC14", "Gold", "Orange", "Green"], Gold:["#C49A3C", "Yellow", "Orange", "Brown"], Green:["#1E8C3C", "Aqua/Teal", "Yellow", "Blue"], "Aqua/Teal":["#2FB9B7", "Blue", "Green"], Blue:["#1E50B4", "Aqua/Teal", "Purple/Pink", "Green"], "Purple/Pink":["#A03A9C", "Blue", "Red"], Brown:["#6E4426", "Orange", "Gold", "Red"], Black:["#17171A", "Gray", "Blue"], White:["#F2F2F0", "Silver", "Gray"], Silver:["#B4B8BC", "Gray", "White"], Gray:["#80848A", "Silver", "Black", "White"], Other:["", "Brown"] };
// Wheels in words. The catalog has thousands of wheel codes, so they are grouped by what can be seen on the car.
const spin = n => c => window.EMBER_WHEELS.countOf(c.wheels || "") === n, code = re => c => re.test(c.wheels || "");
const WHEELS = { "3 spokes":spin(3), "5 spokes":c => spin(5)(c) && !/5 ?DOT/i.test(c.wheels), "5 dots":code(/(^|\D)5 ?DOT/i), "7 spokes":spin(7), "8 spokes":spin(8), "10 spokes or lace":spin(10), "Red line":code(/(^|[^A-Z])(NC)?RL|red ?line/i), "Rubber tires":code(/RR|real rider/i), "Plain black wall":code(/(^|\W)BW/i) };
// Wheel color: the face of the rim. Wheel codes that name no color are black or chrome.
const RIMS = { "Black or silver":["plain", "#3C3E42"], "Gold or yellow":["gold", "#C49A3C"], White:["white", "#F2F2F0"], Orange:["orange", "#F06A14"], Red:["red", "#C8191E"], "Blue, green or other":["other", ""] };
const rimFits = (c, k) => { const own = window.EMBER_WHEELS.rimOf(c.wheels || ""); return k === "plain" ? !own || own === "plain" : own === k; };
const rimName = k => Object.keys(RIMS).find(n => RIMS[n][0] === k) || "";
const SPUN = { 3:"3 spokes", 5:"5 spokes", 7:"7 spokes", 8:"8 spokes", 10:"10 spokes or lace" };
// The colors the scan thinks it saw, as button names: the main paint, and a second one when it covers nearly as much of the car.
function guessed() {
  const P = UI.loose.clues.paint || {}, name = (f, tone, shade) => !f || !tone ? [] : ["Blue", "Green"].includes(f) && tone[0] >= 165 && tone[0] <= 193 ? ["Aqua/Teal"] : f === "Yellow/Gold" ? (shade === "gold" ? ["Gold"] : shade === "yellow" ? ["Yellow"] : ["Yellow", "Gold"]) : f === "White/Silver" ? (shade === "white" ? ["White"] : shade === "gray" ? ["Gray"] : ["White", "Silver"]) : PAINTS[f] ? [f] : [];
  return [...new Set([...name(P.main, P.tone, UI.loose.shade), ...(P.also || []).flatMap(a => name(a.family, a.tone, ""))])];
}
const say = k => k.toLowerCase().replace("/", " or "), either = l => l.map(say).join(" or ");
const any = (list, test) => !list.length || list.some(test);
const looseList = all => window.EMBER_LOOSE.choices(UI.loose, all ? undefined : c => any(UI.lmake, k => c.make === k) && (!UI.lbody || c.body === UI.lbody) && any(UI.lcolor, k => inColor(c, k)) && any(UI.lwheel, k => WHEELS[k](c)) && any(UI.lrim, k => rimFits(c, RIMS[k][0])), !all && UI.lcolor.length ? "picked" : "");
function looseHtml() {
  if (UI.busy) return `<section class="scan">${loading()}</section>`; if (!UI.loose) return `<section class="scan"><h2>That didn't work</h2><p class="warnt" role="status">${UI.note}</p>${typeForm()}${moreHelp()}</section>`;
  if (UI.pick) { UI.found = [byId[UI.pick]]; return `<section class="scan"><button class="linkbtn scanback" data-loosechoices>Back to the choices</button>${matches()}</section>`; }
  const all = looseList(true), lead = all[0], sure = UI.loose.points.get(lead.casting) > 20, clues = UI.loose.clues, colors = guessed(), spun = SPUN[clues.wheels], rim = rimName(clues.rim), m = clues.metal || {}, bottom = m.paint ? `${say(familyOf(...hue2rgb(m.paint)))} bottom` : m.kind === "metal" ? "a metal or chrome bottom" : m.kind ? `${m.kind} bottom` : "";
  const saw = [colors.length ? `${either(colors)} paint` : "", spun ? `${spun.replace(" or lace", " (or lace)")} on the wheels` : "", rim ? `${say(rim)} wheels` : "", bottom, UI.loose.year ? `the year ${UI.loose.year}` : "", UI.loose.country ? `"${UI.loose.country[0].toUpperCase() + UI.loose.country.slice(1)}"` : ""].filter(Boolean);
  const button = (id, text) => `<button class="pill-btn" data-looseopen="${id}" aria-expanded="${UI.lopen === id}">${text}</button>`;
  return `<section class="scan"><h3 class="scanask toproom">${sure ? "Best match" : "Best guess"}</h3>
    <div class="scanbest"><button class="scantile" data-scanpick="${lead.id}">${cardHTML(lead, true)}</button><p class="muted">${facts(lead)}</p><button class="pill-btn primary" data-scanpick="${lead.id}">Yes, this is my car</button></div>
    ${saw.length ? `<p class="muted scansaw">What I saw: ${saw.join(", ")}.${sure ? "" : " I couldn't read a full car name, so check it."}</p>` : ""}${sure || !UI.shots[0] ? "" : '<p class="muted scansaw">Was light bouncing off the bottom? That hides the words.<br><button class="linkbtn" data-looseredo>Retake just the bottom</button></p>'}
    <h3>Not your car?</h3><div class="dact loosego">${button("narrow", "Narrow it down")}${button("others", "See other options")}</div>
    ${UI.lopen === "narrow" ? narrow({ colors, spun, rim, makers:UI.loose.makers, all }) : ""}${UI.lopen ? options(lead) : ""}${typeForm()}${moreHelp()}</section>`;
}
const hue2rgb = ([h, s, v]) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }).map(x => Math.max(x, x * 200 / (255 * v || 1)));      // the hue at full light, so a dark blue bottom still says blue
function narrow({ colors, spun, rim, makers, all, card }) {
  const chip = (kind, k, dot) => `<button class="pickchip" data-loosepick="${kind}" data-value="${esc(k)}" aria-pressed="${UI[kind].includes(k)}">${dot ? `<i style="background:${dot}"></i>` : ""}${esc(k)}</button>`;
  const row = (kind, title, first, every, dot = () => "") => { const show = [...new Set([...first, ...UI[kind]])], rest = every.filter(k => !show.includes(k)); return `<div class="pickrow"><p>${title}</p><div>${kind === "lcolor" ? "" : `<button class="pickchip" data-loosepick="${kind}" data-value="" aria-pressed="${!UI[kind].length}">Unknown</button>`}${show.map(k => chip(kind, k, dot(k))).join("")}${rest.length ? `<select data-looseadd="${kind}" aria-label="Other"><option value="">Other</option>${rest.map(k => `<option>${esc(k)}</option>`).join("")}</select>` : ""}</div></div>`; };
  const near = [...new Set([...colors, ...colors.flatMap(k => PAINTS[k].slice(1))])].slice(0, 7), makes = [...new Set([...makers, ...all.slice(0, 40).map(c => c.make)])].filter(k => k && k !== "Unknown").slice(0, 5), uniq = k => [...new Set(CATALOG.map(c => c[k]).filter(x => x && x !== "Unknown"))].sort();
  return `<div class="picks"><p class="muted">Tap everything that could be right. You can pick more than one.</p>
    ${picker()}
    ${row("lcolor", colors.length ? `We think the color is <b>${either(colors)}</b>.` : "What color is it?", near.length ? near : ["Red", "Blue", "Green", "Yellow", "Black", "White"], Object.keys(PAINTS), k => PAINTS[k][0])}
    ${row("lwheel", spun ? `We think the wheels have <b>${spun}</b>.` : card ? "What are the wheels like?" : "We couldn't count the spokes. What are the wheels like?", [...(spun ? [spun] : []), "3 spokes", "5 spokes", "10 spokes or lace"], Object.keys(WHEELS))}
    ${row("lrim", rim ? `We think the wheel color is <b>${say(rim)}</b>.` : "What color are the wheels?", [...new Set([...(rim ? [rim] : []), "Black or silver", "Gold or yellow", "White"])], Object.keys(RIMS), k => RIMS[k][1])}
    ${row("lmake", makers.size ? `We think the maker is <b>${esc([...makers].slice(0, 2).join(" or "))}</b>.` : "Who makes the real car?", makes, uniq("make"))}
    <div class="pickrow"><p>What type is it?</p><div><select id="looseBody" aria-label="Type"><option value="">Any type</option>${uniq("body").map(k => `<option ${k === UI.lbody ? "selected" : ""}>${esc(k)}</option>`).join("")}</select>${narrowed() ? '<button class="linkbtn" data-looseclear>Clear choices</button>' : ""}</div></div></div>`;
}
function options(lead) {
  const filtered = UI.lopen === "narrow", list = looseList(!filtered).filter(c => c.id !== lead.id), show = list.slice(0, UI.lmore + 6);
  return `<h3>${filtered ? "Cars that fit" : "Other options"}</h3>${show.length ? `<div class="scangrid six">${show.map(tile).join("")}</div>` : '<p class="muted">Nothing fits all of that. Try fewer choices.</p>'}${list.length > show.length ? '<button class="linkbtn" data-loosemore>Show more</button>' : ""}`;
}
function draw() { if (ov && ov.type === "scan") { $("#overlay").classList.toggle("fit", small()); $("#ovbody").innerHTML = html(); } }
// ---- live camera with an outline. Browsers allow it on https pages (and Chrome on this file); anywhere else the phone's own camera opens instead. ----
let stream = null;
// 1x / 2x on the live camera: the camera's own zoom where the browser offers it, otherwise the middle of the picture is cut out.
let crop = 1;      // how much of that cutting is on
const zoomRow = () => `<div class="zoomrow" id="scanZoom" role="group" aria-label="Zoom" hidden>${[1, 2].map(z => `<button class="pickchip" data-zoom="${z}" aria-pressed="${(UI.zoom || 2) === z}">${z}x</button>`).join("")}</div>`;
async function setZoom(z) {
  UI.zoom = z; const track = stream && stream.getVideoTracks()[0], v = $("#scanVideo"); if (!track || !v) return;
  const range = track.getCapabilities && track.getCapabilities().zoom; let done = false;
  if (range && range.max >= z) try { await track.applyConstraints({ advanced:[{ zoom:Math.max(range.min, z) }] }); done = true; } catch (e) {}
  crop = done ? 1 : z; v.style.transform = crop > 1 ? `scale(${crop})` : "";
  $$("#scanZoom [data-zoom]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.zoom === z));
}
const stopLive = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
async function live() {
  stopLive(); const run = UI.run, here = () => run === UI.run && (UI.step === "camera" || UI.step === "loose") && ov && ov.type === "scan";
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("none");
    const s = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment", width:{ ideal:3840 }, height:{ ideal:2880 } }, audio:false });
    if (!here()) return s.getTracks().forEach(t => t.stop());
    stream = s; $("#scanVideo").srcObject = s; $("#scanShoot").hidden = false; $("#scanCamBtn").hidden = true; $("#scanCamBox").classList.add("on"); $("#scanZoom").hidden = false; setZoom(UI.zoom || 2);
    const watch = setInterval(() => { if (!here()) { clearInterval(watch); if (stream === s) stopLive(); else s.getTracks().forEach(t => t.stop()); } }, 400);
  } catch (e) { if (here()) { const n = $("#scanNoCam"); n.hidden = false; n.textContent = e.name === "NotAllowedError" ? "The camera is blocked for this page. Allow it in your browser, or choose a photo." : "The live view with the outline isn't available here, so your phone's own camera opens instead."; } }
}
function shoot() {      // keeps only what the outline view shows
  const v = $("#scanVideo"), b = $("#scanCamBox").getBoundingClientRect(); if (!v || !v.videoWidth) return; const want = b.width / b.height, has = v.videoWidth / v.videoHeight, w = has > want ? v.videoHeight * want : v.videoWidth, h = has > want ? v.videoHeight : v.videoWidth / want;
  const sw = w / crop, sh = h / crop, cv = document.createElement("canvas"); cv.width = sw; cv.height = sh; cv.getContext("2d").drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, sw, sh); cv.toBlob(f => { stopLive(); if (f) UI.step === "loose" ? looseNext(f) : scan(f); }, "image/jpeg", .95);
}
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.overlays.scan = draw;
const find = (text, typed) => match({ lines:String(text).split("\n") }, typed);
window.EMBER_SCAN = { find, familyOf, others, samecar, debug:() => UI.debug, loose:() => UI.loose, kind:() => UI.kind || "",
  photo:async file => { openOverlay("scan"); await scan(file); return { list:UI.found, sure:!UI.close, note:UI.note }; } };      // for photo_tool: one boxed car's photo -> the cars it could be
// kind = what was picked on the first screen, "" if a name was typed there instead
document.addEventListener("click", e => {
  if (e.target.closest("[data-scan]")) { UI.run++; Object.assign(UI, { step:"kind", kind:"", busy:"", note:"", found:[], photo:"", pick:"", typed:"" }); return openOverlay("scan"); }
  const st = e.target.closest("[data-step]"); if (st) { UI.run++; Object.assign(UI, { step:st.dataset.step, kind:{ kind:"", side:"carded", camera:"carded", loose:"loose", looseresult:"loose" }[st.dataset.step] ?? UI.kind, side:st.dataset.side || UI.side, busy:"", note:"", found:[], photo:"", pick:"" }); draw(); if (UI.step === "loose") looseStart(), draw(); if (UI.step === "camera" || UI.step === "loose") live(); return; }
  if (e.target.closest("[data-scanhelp]")) { UI.help = !UI.help; e.target.closest(".helpwrap").outerHTML = moreHelp(); return; }
  if (e.target.closest("[data-looseredo]")) { UI.run++; Object.assign(UI, { redo:true, shot:0, step:"loose" }); draw(); return live(); }
  if (e.target.closest("[data-looseskip]")) return looseNext(null);
  if (e.target.closest("[data-loosemore]")) { UI.lmore += 12; return draw(); }
  const go = e.target.closest("[data-looseopen], [data-loosepick], [data-looseclear]"); if (go) { const d = go.dataset; UI.lmore = 0;
    if (d.looseopen) UI.lopen = UI.lopen === d.looseopen ? "" : d.looseopen; else if ("loosepick" in d) { const l = UI[d.loosepick]; UI[d.loosepick] = !d.value ? [] : l.includes(d.value) ? l.filter(k => k !== d.value) : [...l, d.value]; } else Object.assign(UI, { lmake:[], lbody:"", lcolor:[], lwheel:[], lrim:[] });
    draw(); const again = [...$$(".scan [data-looseopen], .scan [data-loosepick]")].find(b => b.dataset.looseopen === d.looseopen && b.dataset.loosepick === d.loosepick && b.dataset.value === d.value); if (again) again.focus({ preventScroll:true }); return; }
  if (e.target.closest("[data-loosechoices]")) { UI.pick = ""; UI.versions = false; return draw(); }
  if (e.target.closest("#scanShoot")) return shoot();
  const zb = e.target.closest("[data-zoom]"); if (zb) return void setZoom(+zb.dataset.zoom);
  const card = e.target.closest(".scanbest [data-open]"); if (card && ov) { e.stopImmediatePropagation(); ovStack.push({ type:"scan", scroll:$("#ovbox").scrollTop }); return openOverlay("car", card.dataset.open); }
  const from = e.target.closest("[data-pickfrom]"); if (from) { UI.from = +from.dataset.pickfrom; return draw(); }
  const t = e.target.closest("[data-scanpick], [data-scanversions]"); if (!t) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (t.dataset.scanpick) Object.assign(UI, { pick:t.dataset.scanpick, versions:false, lopen:"" }); else UI.versions = !UI.versions;
  draw();
  if (t.dataset.scanpick) $(".scanask").scrollIntoView({ block:"start" });
}, true);
document.addEventListener("input", e => { if (e.target.id === "scanNum") UI.typed = e.target.value; });
document.addEventListener("change", e => { const t = e.target; if ((t.id === "scanCam" || t.id === "scanPick") && t.files[0]) return UI.step === "loose" ? looseNext(t.files[0]) : scan(t.files[0]);
  if (t.id === "looseBody") { UI.lbody = t.value; UI.lmore = 0; draw(); } if (t.dataset.looseadd && t.value) { UI[t.dataset.looseadd] = [...UI[t.dataset.looseadd], t.value]; UI.lmore = 0; draw(); } });
// "7/250" or "mustang 3/10": the card's own numbering, newest first. null = no such number was typed, or no car has it.
function byNumber(t) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(t); if (!m) return null; const same = v => { const n = /^\D*(\d+)\s*\/\s*(\d+)/.exec(v || ""); return !!n && +n[1] === +m[1] && +n[2] === +m[2]; };
  const cars = CATALOG.filter(c => same(c.colNum) || same(c.seriesPosition)).sort((a, b) => same(b.colNum) - same(a.colNum) || (+b.year || 0) - (+a.year || 0)), rest = t.replace(m[0], " ").replace(/#/g, " ").trim(), out = (rest ? EMBER_SEARCH.find(rest, cars) : cars).slice(0, 80);
  return out.length ? out : null;
}
document.addEventListener("submit", e => {
  if (e.target.id !== "scanForm") return; e.preventDefault(); UI.typed = $("#scanNum").value.trim(); if (!/[\p{L}\p{N}]/u.test(UI.typed)) return $("#scanNum").focus(); UI.run++; UI.step = "result"; const hits = byNumber(UI.typed) || EMBER_SEARCH.find(UI.typed, CATALOG).slice(0, 80), r = { list:hits.length ? hits : find(UI.typed, true).list };      // the same search as the catalog; very odd spellings go to the card reader's own matching
  clearNarrow(); UI.nopaint = false; Object.assign(UI, { busy:"", looks:"", tone:0, photo:"", found:r.list, close:false, pick:"", versions:false, note:r.list.length ? "" : "Nothing in Ember's list matches that. Check the spelling or number." }); draw();
});
})();
