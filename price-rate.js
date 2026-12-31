// Project Ember: how one "Price (estimate)" is worked out. Used by price.js in the app and by the script that builds my-photos/price-index.js.
// The cutoffs are starting points to tune.
(function () {
const DAY = 864e5, RECENT = 90, FAST = .25, FAR = 4;
const time = d => new Date(d + "T12:00:00").getTime();
const median = l => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// Leaves out prices far from the others within six months either side (likely the wrong car). Needs 5 to judge. Prices you added yourself always stay.
function clean(list) {
  const t = list.map(s => time(s.d));
  return list.filter((s, i) => { if (s.t !== undefined) return true; const near = list.filter((_, j) => Math.abs(t[j] - t[i]) <= 183 * DAY).map(x => x.p); if (near.length < 5) return true; const m = median(near); return s.p >= m / FAR && s.p <= m * FAR; });
}
// points: [{ p, d, k }] oldest first. flag: 0 steady, 1 rising fast, 2 falling fast, 3 new.
function rate(points, now = Date.now()) {
  const all = clean(points); if (!all.length) return null;
  const age = s => (now - time(s.d)) / DAY, within = (a, b) => all.filter(s => age(s) >= a && age(s) < b);
  const recent = all.filter(s => age(s) <= RECENT), before = within(RECENT + .001, 455), year = all.filter(s => age(s) <= 365);
  let use = year.length ? year : all.slice(-5), flag = 0;
  const sales = recent.filter(s => s.k !== "guide").length;
  if (sales >= 5 && all.every(s => age(s) < 183)) { flag = 3; use = recent; }
  else if (recent.length >= 5 && before.length >= 5) { const ch = median(recent.map(s => s.p)) / median(before.map(s => s.p)) - 1; if (Math.abs(ch) >= FAST) { flag = ch > 0 ? 1 : 2; use = recent; } }
  // A few recent prices far above the car's own history (3 times its middle) are treated as outliers: use the whole history instead.
  if (!flag && use.length < 5 && all.length >= 5) { const usual = median(all.map(s => s.p)), now3 = median(use.map(s => s.p)); if (now3 >= 20 && now3 >= usual * 3) use = all; }
  const ps = use.map(s => s.p).sort((a, b) => a - b), q = f => ps[Math.round(f * (ps.length - 1))], a = within(0, 183).map(s => s.p), b = within(183, 366).map(s => s.p), mine = use.filter(s => s.k !== "guide").length;
  return { v:median(ps), n:use.length, mine, guide:use.length - mine, lo:ps.length > 3 ? q(.25) : ps[0], hi:ps.length > 3 ? q(.75) : ps[ps.length - 1], last:use[use.length - 1].d, old:!year.length,
    trend:!flag && use.length >= 20 && a.length >= 2 && b.length >= 2 ? median(a) / median(b) - 1 : null, flag };
}
window.EMBER_RATE = { rate, clean };
})();
