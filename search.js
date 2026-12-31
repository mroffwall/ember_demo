// Project Ember: SEARCH. The one search behind every search box, so they all behave the same.
//   EMBER_SEARCH.find("59 chevy", cars) -> the cars that match, best match first.
// Every typed word has to match the START of a word on the car, in any order. A short number (59, 510) only counts as part of the name or a year,
// never as a piece of a product number, so "59" can't find diecast #5910. Product numbers match from 4 digits on.
(function () {
const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/×/g, "x").replace(/['’`".]/g, "").replace(/\bgrey\b/g, "gray");
const words = s => { const out = []; plain(s).split(/[^a-z0-9-]+/).forEach(w => { const bits = w.split("-").filter(Boolean); if (bits.length > 1) out.push(bits.join("")); out.push(...bits); }); return out; };      // "p-911" is found as p911, p and 911
const NICK = { Chevrolet:"chevy", Volkswagen:"vw", "Mercedes-Benz":"merc benz", Lamborghini:"lambo", BMW:"beemer bimmer", Cadillac:"caddy", Pontiac:"poncho", Datsun:"nissan", Shelby:"ford" };
const index = new WeakMap();
function cardOf(c) {
  let i = index.get(c); if (i) return i; const name = words(c.casting), make = words(c.make), nick = words(NICK[c.make] || ""), code = plain(c.toyNum).replace(/[^a-z0-9]/g, ""), year = String(c.year || ""), real = String(c.carYear || ""), known = new Set([...name, ...make, code, year]);
  index.set(c, i = { text:` ${words(`${c.casting} ${c.search}`).join(" ")} `, name, make, nick, code, year, real, rest:[...new Set(words(c.search))].filter(w => !known.has(w) && (/[a-z]/.test(w) || w.length < 3 || /^(19|20)\d\d$/.test(w))) }); return i;
}
function word(t, i) {      // how well one typed word fits this car, 0 = not at all
  const n = i.name.indexOf(t); if (n >= 0) return 12 - Math.min(2, n * .5); const num = /^\d+$/.test(t);
  if (num) { if (t === i.real || t.length === 2 && i.real.slice(2) === t) return 10; if (t === i.year) return 7; if (t.length >= 4 && i.code.startsWith(t)) return i.code === t ? 9 : 4; if (t.length === 2 && i.year.slice(2) === t) return 2; if (t.length === 3 && (i.year.startsWith(t) || i.real.startsWith(t))) return 2; }
  if (i.name.some(w => w.startsWith(t))) return 9;
  if (i.make.includes(t) || i.nick.includes(t)) return 8; if (i.make.some(w => w.startsWith(t)) || t.length > 2 && i.nick.some(w => w.startsWith(t))) return 7;
  if (!num && t.length >= 3 && /\d/.test(t) && i.code.startsWith(t) || i.code && t === i.code) return 9;
  if (i.rest.includes(t)) return 4; if (t.length > 1 && i.rest.some(w => w.startsWith(t))) return 3;
  return !num && t.length >= 4 && i.name.some(w => w.includes(t)) ? 1 : 0;      // "wagen" in Volkswagen
}
function near(t, w) {      // one letter wrong, missing, extra or swapped, compared with the start of w
  if (t[0] !== w[0]) return false; const a = t, b = w.slice(0, t.length + 1); for (let i = 1; i <= Math.min(a.length, b.length); i++) if (a[i] !== b[i]) { const l = a.length; return b.startsWith(a.slice(i + 1), i + 1) || b.startsWith(a.slice(i), i + 1) || b.startsWith(a.slice(i + 1), i) || a[i] === b[i + 1] && a[i + 1] === b[i] && b.startsWith(a.slice(i + 2), i + 2) || i >= l; } return true;
}
const sloppy = (t, i) => word(t, i) || (t.length >= 4 && !/\d/.test(t) && [...i.name, ...i.make, ...i.nick].some(w => w.length >= 4 && near(t, w)) ? 1 : 0);
const terms = q => { const out = []; plain(q).split(/[^a-z0-9-]+/).forEach(w => { const j = w.replace(/-/g, ""); if (j) out.push(j); }); return out; };
function rank(T, cars, how) {
  const hits = [], phrase = T.length > 1 ? " " + T.join(" ") : "";
  cars.forEach((c, at) => { const i = cardOf(c); let p = 0; for (const t of T) { const v = how(t, i); if (!v) return; p += v; }
    const full = [...i.make, ...i.name]; let k = -1, run = 0; T.forEach(t => { const n = i.name.findIndex((w, x) => x > k && w.startsWith(t)); if (n >= 0) { if (n === k + 1) run++; k = n; } }); p += run * 1.5; if (T.length === i.name.length && run === T.length || T.length === full.length && T.every((t, x) => t === full[x])) p += 5;      // words in the order of the name, or the whole name
    if (phrase && i.text.includes(phrase)) p += 8;      // typed exactly as it is written ("car culture")
    hits.push([c, p - Math.min(2, i.name.length * .15), at]); });
  return hits.sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(h => h[0]);
}
function find(q, cars) {
  const T = terms(q); if (!T.length) return cars.slice(); const hits = rank(T, cars, word); return hits.length ? hits : rank(T, cars, sloppy);      // nothing at all? allow one wrong letter per word
}
window.EMBER_SEARCH = { find };
})();
