// Project Ember: PRICE CHECK. A log of what each car really SOLD for, loose and carded kept apart, with a chart, a trend and today's price.
// Nothing here is made up: no sales = no price. A guess from similar cars is always labeled as a guess and never counts in a total.
// The log is saved on this device under "ember.prices.v1" until accounts exist. Sales can also be shipped with the app: load a file before this one
// that sets window.EMBER_PRICE_LOG = { "<releaseId>": [ { p:32, d:"2026-12-01", k:"loose", c:"Good", s:"Mercari", t:"listing title" } ] }.
// One sale: p = price in US dollars without shipping, d = day it sold, k = "loose" or "carded", c = condition, s = site, t = title, x = "ask" when it is only an asking price.
(function () {
const KEY = "ember.prices.v1", DAY = 864e5, PER = 24;
const UI = { q:"", sort:"value", page:0, one:"", range:"all", off:{}, demo:false, add:"", found:null, all:false };
const KINDS = { loose:"Loose", carded:"Carded" }, CONDS = ["Mint", "Near mint", "Good", "Played with", "Restored or custom"], SITES = ["eBay", "Mercari", "Facebook", "Whatnot", "hobbyDB", "Auction house", "Shop or show", "Other"];
const RANGES = { "6m":["6 months", 183], "1y":["1 year", 365], "5y":["5 years", 1826], all:["All", 0] };

// ---- MSRP comes from msrp.js. A * means it is not the known price, and the note says so. each = one car's share of a pack (the middle, when MSRP is a range), low = the same from the lowest price. ----
const msrpOf = c => { const m = EMBER_MSRP.of(c); return m.none ? m : { ...m, each:(m.v + (m.hi || m.v)) / 2 / m.n, low:m.v / m.n }; };
const msrpText = m => m.none ? m.none : usd(m.v) + (m.hi > m.v ? ` to ${usd(m.hi)}` : "") + (m.star ? "*" : "");
const STAR = "* Not the known price. This range is an estimate based on what earlier cars like it cost around that year.";
const starLine = () => `<p class="muted pstar">* MSRP is an estimate${window.SOC_INFO ? SOC_INFO.btn(STAR.slice(2)) : ""}</p>`;      // the long note sits behind (i)

// ---- the log ----
let L = null;
const st = () => { if (!L) { try { L = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} L = Object.assign({ cars:{}, mine:{} }, L || {}); if (!L.cars) L.cars = {}; if (!L.mine) L.mine = {}; } return L; };
const store = () => { MEMO.clear(); GMEMO.clear(); try { localStorage.setItem(KEY, JSON.stringify(st())); return true; } catch (e) { return false; } };
const time = d => new Date(d + "T12:00:00").getTime(), today = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
// The app's estimates come in 128 small files (my-photos/estimates/N.js). A file loads only when a car's
// price page opens. Lists, totals and sorting use my-photos/price-index.js: one line per car, worked out the same way as price() below.
const SHARDS = 128, EPOCH = Date.UTC(2000, 0, 1), SALES = {}, GOT = {}, ASKED = {}, MEMO = new Map(), GMEMO = new Map();
const dayIso = n => new Date(EPOCH + n * DAY).toISOString().slice(0, 10);
const shardOf = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % SHARDS; };
window.EMBER_ESTIMATES_LOADED = (n, data) => { for (const id in data) { const a = data[id], out = []; for (let i = 0; i < a.length; i += 2) out.push({ p:a[i], d:dayIso(a[i + 1]), k:"sale" }); SALES[id] = out; } GOT[n] = true; MEMO.clear(); GMEMO.clear(); };
const SUM = () => window.EMBER_PRICE_SUM;
const shippedHere = id => !SUM() || !SUM()[id] || GOT[shardOf(id)];      // false = this car has shipped sales that aren't loaded yet
function loadSales(id) {          // fetch the file holding this car's sales; redraw its page when it arrives
  const n = shardOf(id); if (GOT[n] || ASKED[n]) return; ASKED[n] = true;
  const sc = document.createElement("script"); sc.src = `./my-photos/estimates/${n}.js`;
  sc.onload = () => { if (UI.one && shardOf(UI.one) === n) drawOne(); }; sc.onerror = () => { GOT[n] = true; if (UI.one && shardOf(UI.one) === n) drawOne(); };
  document.head.appendChild(sc);
}
const shipped = id => (window.EMBER_PRICE_LOG || {})[id] || SALES[id] || [];
const logOf = id => [...shipped(id), ...(st().cars[id] || [])].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
const usd = v => v.toLocaleString("en-US", { style:"currency", currency:"USD" }), day = d => new Date(time(d)).toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" });
const median = l => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// Today's price for one kind = the middle of the last 12 months' sales. Fewer than 3 there: the latest 5 sales, however old.
function stats(list, kind) {
  const all = list.filter(s => s.k === kind && s.x !== "ask" && s.c !== "Restored or custom"); if (!all.length) return null;
  const now = Date.now(), year = all.filter(s => now - time(s.d) <= 365 * DAY), use = year.length >= 3 ? year : all.slice(-5), ps = use.map(s => s.p).sort((a, b) => a - b), q = f => ps[Math.round(f * (ps.length - 1))];
  const half = (a, b) => all.filter(s => { const n = (now - time(s.d)) / DAY; return n >= a && n < b; }).map(s => s.p), a = half(0, 183), b = half(183, 366);
  return { v:median(ps), n:use.length, total:all.length, lo:ps.length > 3 ? q(.25) : ps[0], hi:ps.length > 3 ? q(.75) : ps[ps.length - 1], old:year.length < 3 && now - time(use[use.length - 1].d) > 365 * DAY, last:use[use.length - 1].d,
    trend:a.length >= 3 && b.length >= 3 ? median(a) / median(b) - 1 : null };
}
// No sales of this kind yet: the middle price of similar cars that do have sales (same brand and line, released within 2 years, rarity within 3/4 diamond).
let byLine = null;      // cars with a price, by product line
function guess(c) {
  if (GMEMO.has(c.id)) return GMEMO.get(c.id);
  if (!byLine || !GMEMO.size) { byLine = new Map(); Object.keys({ ...(SUM() || {}), ...(window.EMBER_PRICE_LOG || {}), ...st().cars }).forEach(id => { const x = byId[id]; if (!x) return; if (!byLine.has(x.productLine)) byLine.set(x.productLine, []); byLine.get(x.productLine).push(x); }); }
  const vals = (byLine.get(c.productLine) || []).filter(x => x.id !== c.id && x.brand === c.brand && Math.abs(x.year - c.year) <= 2 && Math.abs(x.dia - c.dia) <= .75).map(x => worth(x)).filter(v => v != null);
  const g = vals.length >= 3 ? { v:median(vals), n:vals.length } : null; GMEMO.set(c.id, g); return g;
}
const mine = id => { const n = copiesOf(garage().items[id]); return st().mine[id] || (n.carded && !n.loose ? "carded" : "loose"); };           // is your own car loose or still on its card? What you picked here wins, then what the garage says.
const worth = c => { const e = price(c); return e ? e.v : null; };

// Your own cars: every copy counts, loose ones at the loose price and carded ones at the carded price. A copy whose kind has no sales yet is left out, not guessed.
const pile = c => { const v = worth(c); if (v == null) return null; const n = copiesOf(garage().items[c.id]), k = Math.max(1, n.carded + n.loose); return { v:v * k, n:k }; };

// ---- telling versions apart. One diecast number often covers many colors (the 1968 Custom Camaro, 6208, has about 20), so the color goes into
// every search. ----
const FINISH = /\b(spectraflame|metalflake|metallic|pearl(escent)?|enamel|matte|flat|satin|gloss(y)?|candy|chrome|zamac|bright|medium|color|paint|unpainted)\b/ig;
const colorOf = c => { if (!c.color || c.color === "Unspecified") return ""; const first = c.color.split(/\s*(?:\/|,|&| and | with | over )\s*/i)[0].replace(/\([^)]*\)/g, " "), plain = first.replace(FINISH, " ").replace(/\s+/g, " ").trim(); return (plain || first).trim().toLowerCase().replace("anti-freeze", "antifreeze").replace("grey", "gray"); };
let byNumber = null;                      // casting + diecast number -> its releases
const versions = c => { if (!c.toyNum) return [c]; if (!byNumber) { byNumber = new Map(); CATALOG.forEach(x => { if (x.toyNum) { const k = x.castingId + "|" + x.toyNum; byNumber.has(k) ? byNumber.get(k).push(x) : byNumber.set(k, [x]); } }); } return byNumber.get(c.castingId + "|" + c.toyNum) || [c]; };
const colorsHere = c => [...new Set(versions(c).map(colorOf).filter(Boolean))];
const needsColor = c => colorsHere(c).length > 1 && !!colorOf(c);
const sameColor = c => versions(c).filter(x => x.id !== c.id && x.year === c.year && colorOf(x) === colorOf(c)).length;      // versions a listing's title can't tell apart
const searchText = c => [c.brand || "Hot Wheels", c.casting, c.year, c.toyNum, needsColor(c) ? colorOf(c) : ""].filter(Boolean).join(" ");
const ebay = (c, sold) => "https://www.ebay.com/sch/i.html?" + new URLSearchParams({ _nkw:searchText(c), ...(sold ? { LH_Sold:"1", LH_Complete:"1" } : {}) });      // a link to the public search page only
const mercari = c => "https://www.mercari.com/search/?" + new URLSearchParams({ keyword:searchText(c) });


// ---- example data, so the page can be judged before real sales exist. Kept in memory only and always marked. ----
function example() {
  const wob = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }, out = [], n = Date.now(); for (let i = 0; i < 46; i++) { const k = i % 4 ? "loose" : "carded", ago = Math.round(1400 * (1 - i / 46) + wob(i) * 20), up = 1 + (1 - ago / 1400) * .55; out.push({ p:Math.round((k === "loose" ? 24 : 150) * up * (.72 + wob(i + 99) * .56) * 100) / 100, d:new Date(n - ago * DAY).toISOString().slice(0, 10), k, c:CONDS[Math.floor(wob(i + 500) * 4)], s:"Example", t:"Example sale" }); }
  return out;
}

// ---- guide values: from price guides. Shown with their source; never counted in a total or a guess. ----
// window.EMBER_GUIDE["<releaseId>"] = { v: guide value, d: day collected, est: 1 when borrowed from other colors, m: [["2026-11", price, sales], ...] }
const guideOf = id => (window.EMBER_GUIDE || {})[id];
const monthName = m => new Date(m + "-15T12:00:00").toLocaleDateString("en-US", { month:"short", year:"numeric" });
// Guide figures as points on the same timeline as your sales. They are estimates, drawn and listed as their own kind, never as loose or carded sales.
const guidePts = id => { const g = guideOf(id); if (!g) return []; const t = today(), at = m => { const d = m + "-15"; return d > t ? t : d; };
  return [...(g.m || []).map(([m, p]) => ({ p, d:at(m), k:"guide", s:"", c:"" })), ...(g.h || []).map(([d, p]) => ({ p, d, k:"guide", s:"", c:"" })), ...(g.v ? [{ p:g.v, d:g.d, k:"guide", s:"", c:"" }] : [])]; };
// ONE price per car: the middle of your sold prices and the guide figures together. Last 12 months if there are any, else the latest 5. Always an estimate.
const kindOf = s => s.k === "guide" ? "guide" : s.x === "ask" ? "ask" : "sale";
const pointsOf = id => [...logOf(id).filter(s => s.x !== "ask" && s.c !== "Restored or custom"), ...guidePts(id)].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
function price(c) {
  if (MEMO.has(c.id)) return MEMO.get(c.id);
  const own = (st().cars[c.id] || []).length, sum = SUM() && SUM()[c.id];
  if (sum && (!own || !shippedHere(c.id))) {      // no sales of your own (or theirs aren't loaded yet): the line made with the app's data
    if (own) loadSales(c.id);
    const [v, n, mine, lo, hi, last, old, trend, flag] = sum, e = settle(c, { v, n, mine, guide:n - mine, lo, hi, last:dayIso(last), old:!!old, trend, flag:flag || 0 });
    MEMO.set(c.id, e); return e;
  }
  const r = EMBER_RATE.rate(pointsOf(c.id)), e = r && settle(c, r); MEMO.set(c.id, e); return e;
}
// "New release" only for cars from this year or last: an older car with only recent prices isn't new.
const settle = (c, e) => { if (e.flag === 3 && !(+c.year >= new Date().getFullYear() - 1)) e.flag = 0; return e; };
// What to say under the price. 1 to 4 prices is rough, whatever else is true.
const noteOf = (c, e) => e.n <= 1 && guideOf(c.id)?.est ? "Based on other colors of this car" : e.n < 5 ? "Rough estimate" : ["", "Rising fast", "Falling fast", "New release, price still settling"][e.flag] || (e.old ? "Older data" : "");
// A price far above cars like it (same line, within 2 years, about the same rarity) gets a warning. $20 and up, 5 times the usual.
const high = (c, e) => { if (e.v < 20) return false; const g = guess(c); return !!g && e.v >= g.v * 5; };
const HIGH = "Unusually high for cars like this";
const small = t => t ? `<small>${t}</small>` : "";
const NOTE = "Estimates are based on public sources, archives and public forums. Don't treat a price as fact. A car might be worth more or less than what is shown, so always check sold listings yourself and make an educated decision. Treat this as a rough guide, not actual market value. Some cars are much more popular than others, so they have a lot more estimates behind their price.";
addEventListener("DOMContentLoaded", () => { const n = document.getElementById("priceNoteI"); if (n && window.SOC_INFO) n.innerHTML = SOC_INFO.btn(NOTE, "About these prices"); });      // the full note sits behind (i)
// One point per month: the middle of every price that month, whatever it came from. Asking prices and restored cars are left out.
const months = list => { const g = new Map(), t = today(); list.filter(s => s.x !== "ask" && s.c !== "Restored or custom").forEach(s => { const m = s.d.slice(0, 7); if (!g.has(m)) g.set(m, []); g.get(m).push(s.p); });
  return [...g.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([m, ps]) => ({ m, d:m + "-15" > t ? t : m + "-15", p:median(ps), n:ps.length })); };
// The line: each month's typical price. With few prices a month (under 4 on average) it also takes in the two months either side, so one odd sale doesn't make a spike.
const trend = list => { const ms = months(list), pts = list.filter(s => s.x !== "ask" && s.c !== "Restored or custom"); if (!ms.length || pts.length >= 4 * ms.length) return ms;
  const idx = m => +m.slice(0, 4) * 12 + +m.slice(5, 7); return ms.map(m => { const ps = pts.filter(s => Math.abs(idx(s.d.slice(0, 7)) - idx(m.m)) <= 2).map(s => s.p); return { ...m, p:median(ps) }; }); };
// At most MAXDOTS dots: each month keeps its share, spread across its price range, so the cloud keeps its shape.
const MAXDOTS = 200;
// Bubbles: sales in the same month at about the same price (within roughly 15%) make one bubble; its size shows how many.
const bubbles = list => { const g = new Map(), t = today(); list.forEach(s => { const k = s.d.slice(0, 7) + "|" + Math.round(Math.log(Math.max(s.p, .01)) / Math.log(1.15)); if (!g.has(k)) g.set(k, []); g.get(k).push(s); });
  return [...g.values()].map(l => { const m = l[0].d.slice(0, 7); return { m, d:m + "-15" > t ? t : m + "-15", p:median(l.map(s => s.p)), n:l.length, one:l.length === 1 ? l[0] : null }; }); };
const thin = dots => { if (dots.length <= MAXDOTS) return dots; const g = new Map(); dots.forEach(s => { const m = s.d.slice(0, 7); if (!g.has(m)) g.set(m, []); g.get(m).push(s); });
  const out = []; g.forEach(l => { const k = Math.max(1, Math.round(l.length * MAXDOTS / dots.length)), o = l.slice().sort((a, b) => a.p - b.p); for (let i = 0; i < k; i++) out.push(o[Math.floor((i + .5) * o.length / k)]); }); return out; };
const fromText = e => `${e.n} ${e.n === 1 ? "estimate" : "estimates"}`;

// ---- pieces of the screen ----
const none = '<span class="muted">No estimates</span>', cell = (t, v) => `<div><small>${t}</small>${v}</div>`;
const arrow = t => t == null ? "" : Math.abs(t) < .03 ? '<span class="ptr">▬ Steady</span>' : `<span class="ptr ${t > 0 ? "up" : "down"}">${t > 0 ? "▲ Up" : "▼ Down"} ${Math.round(Math.abs(t) * 100)}%</span>`;
const priceCell = c => { const e = price(c), g = !e && guess(c); return cell("Price (estimate)", e ? `${usd(e.v)} ${arrow(e.trend)}${small(high(c, e) ? HIGH : noteOf(c, e))}` : g ? `<span class="muted">~${usd(g.v)}</span><small>Guess from ${g.n} similar cars</small>` : '<span class="muted">No price yet</span>'); };
const retailCell = c => { const m = msrpOf(c); return cell("MSRP", m.none ? `<span class="muted">${m.none}</span>` : `${msrpText(m)}<small>${m.what ? `for the ${m.what}` : c.year || "year unknown"}</small>`); };
const cells = c => `<div class="pcells two">${priceCell(c)}${retailCell(c)}</div>`;
const links = c => `<div class="plinks">${[["Sold on eBay", ebay(c, true)], ["For sale on eBay", ebay(c, false)], ["Mercari", mercari(c)]].map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`).join("")}</div>`;
const sub = c => esc([c.year, c.variant, c.color !== "Unspecified" ? c.color : "", tagOf(c)].filter(Boolean).join(" · "));
const row = c => `<li class="pcar"><div class="pcard">${cardHTML(c)}</div><div class="pinfo"><button class="pname" data-pricecar="${c.id}"><b>${nameOf(c)}</b><small>${sub(c)}</small></button>${cells(c)}<div class="plinks"><button class="linkbtn" data-pricecar="${c.id}">Price chart</button><a href="${esc(ebay(c, true))}" target="_blank" rel="noopener noreferrer">Sold on eBay</a></div></div></li>`;
// The garage total: every copy counts at the car's price. Cars with no price are left out (never guessed).
function total(cars, copies) {
  let sum = 0, priced = 0, extra = 0;
  cars.forEach(c => { const v = worth(c); if (v == null) return; const k = copies ? Math.max(1, copies(c)) : 1; sum += v * k; priced++; extra += k - 1; });
  return { sum, priced, n:cars.length, extra };
}
// The price line near the top of a car's popup: the estimate, its trend and MSRP. Pressing it opens the chart.
const strip = c => { const e = price(c), g = !e && guess(c), m = msrpOf(c);
  const val = e ? `<b>${usd(e.v)}</b>${arrow(e.trend)}${small(high(c, e) ? HIGH : noteOf(c, e))}` : g ? `<b class="muted">~${usd(g.v)}</b><small>Guess from ${g.n} similar cars</small>` : '<b class="muted">No price yet</b>';
  return `<button class="pstrip" data-pricecar="${c.id}" aria-label="Price and chart for ${nameOf(c)}"><span class="psv"><small>Price (estimate)</small>${val}</span><span class="psm"><small>MSRP</small>${m.none ? `<span class="muted">${m.none}</span>` : msrpText(m)}</span><span class="pgo">Chart &rsaquo;</span></button>${m.star ? `${starLine()}` : ""}`; };
// The small line under a card in the Catalog and Garage: price and trend arrow. Nothing at all when there is no price.
const tag = c => { const e = price(c); if (!e) return "";
  const t = e.trend == null || Math.abs(e.trend) < .03 ? "" : e.trend > 0 ? '<span class="ptr up" aria-label="up">▲</span>' : '<span class="ptr down" aria-label="down">▼</span>';
  return `<button class="tprice" data-pricecar="${c.id}" title="Price (estimate). Tap for the chart."><b>${usd(e.v)}</b>${t}</button>`; };
// The small price box in a car's popup. Pressing it opens that car here.
const box = c => `<section class="dsec pbox"><h3>Price</h3><button class="pboxb" data-pricecar="${c.id}">${cells(c)}<span class="pgo">Price chart</span></button>${msrpOf(c).star ? `${starLine()}` : ""}</section>`;

// ---- the chart: every sale is a dot, the line is the middle of the last 3 sales, the dashed line is what it cost new ----
let geo = null;
// The line: at the end of each month, take every price so far, drop the lowest 15% and highest 15%, and average the middle 70%. Far-off prices (a mint card, a damaged car) don't move it.
// Cut by count from both ends: cutting by distance in dollars mostly removes high prices and pulls the line down.
const middle = ps => { const s = ps.slice().sort((a, b) => a - b), k = Math.round(s.length * .15), near = s.slice(k, s.length - k); return near.reduce((a, p) => a + p, 0) / near.length; };
const averages = list => { const so = []; return months(list).map(m => { list.filter(s => s.x !== "ask" && s.c !== "Restored or custom" && s.d.slice(0, 7) === m.m).forEach(s => so.push(s.p)); return { ...m, p:middle(so), n:so.length }; }).filter(m => m.n >= 5); };      // starts at 5 prices, so the first few can't swing it
function chart(c, list, withLine = true) {
  UI.dash = false; const span = RANGES[UI.range][1], from = span ? Date.now() - span * DAY : 0, all = averages(list), shown = all.filter(s => time(s.d) >= from), every = list.filter(s => s.x !== "ask" && s.c !== "Restored or custom" && time(s.d) >= from), dots = bubbles(every), most = Math.max(1, ...dots.map(b => b.n));
  if (!shown.length) { geo = null; return `<div class="pempty">${all.length ? "No prices in this view. Pick a longer time." : "No prices yet."}</div>`; }
  const r = msrpOf(c).each, W = Math.max(300, Math.min(1000, ($("#priceOne").clientWidth || 700) - 32)), H = W < 500 ? 220 : 280, pad = { l:10, r:58, t:14, b:26 };
  const ts = every.map(s => time(s.d)), t0 = Math.min(...ts), t1 = Math.max(...ts), ps = every.map(s => s.p).sort((a, b) => a - b), raw = Math.max(ps[Math.floor(.95 * (ps.length - 1))], ...(withLine ? shown.map(s => s.p) : [])) * 1.15, step = [1, 2, 2.5, 5, 10].map(x => x * 10 ** Math.floor(Math.log10(raw / 4))).find(x => raw / x <= 5) || raw, top = Math.ceil(raw / step) * step;
  const x = t => pad.l + (t1 === t0 ? .5 : (t - t0) / (t1 - t0)) * (W - pad.l - pad.r), y = p => H - pad.b - p / top * (H - pad.t - pad.b);
  UI.dash = !!(r && r / top > .004 && r < top);
  let g = ""; for (let p = 0; p <= top + 1e-9; p += step) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(p)}" y2="${y(p)}" class="gl"/><text x="${W - pad.r + 8}" y="${y(p) + 4}">$${step < 1 ? p.toFixed(2) : step % 1 ? p.toFixed(1) : p.toLocaleString()}</text>`;
  const n = W < 500 ? 3 : 5, days = (t1 - t0) / DAY; for (let i = 0; i < n && days > 1; i++) { const t = t0 + (t1 - t0) * i / (n - 1); g += `<text x="${x(t)}" y="${H - 7}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${new Date(t).toLocaleDateString("en-US", { month:"short", year:"numeric" })}</text>`; }
  if (UI.dash) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(r)}" y2="${y(r)}" class="rl"/>`;
  // every price is a small dot (the few far above the rest sit on the top edge); the line is the typical price each month
  geo = { W, H, pad, pts:dots.map(s => ({ s, x:x(time((s.one || s).d)), y:y(Math.min(s.p, top)), r:Math.min(12, 2.5 + 1.8 * Math.sqrt(s.n - 1)) })) };
  geo.months = Object.fromEntries(all.map(m => [m.m, m])); geo.shownN = dots.length; geo.allN = every.length;
  geo.pts.sort((a, b) => b.r - a.r).forEach(p => { g += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" class="dt pt"/>`; });
  const mp = (withLine ? shown : []).map(s => [x(time(s.d)), y(s.p)]);
  if (mp.length > 1) g += `<path class="ln est" d="M${mp.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L")}"/>`;
  else if (mp.length) g += `<circle cx="${mp[0][0].toFixed(1)}" cy="${mp[0][1].toFixed(1)}" r="4.5" class="dt sale"/>`;
  return `<div class="pchart"><svg id="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price by month for ${nameOf(c)}.">${g}<g class="cross" hidden><line id="pcx" y1="${pad.t}" y2="${H - pad.b}"/><line id="pcy" x1="${pad.l}" x2="${W - pad.r}"/><circle id="pcd" r="7"/></g>${UI.demo ? `<text x="${W / 2}" y="${H / 2}" class="wm">EXAMPLE, NOT REAL PRICES</text>` : ""}</svg><div class="ptip" id="ptip" hidden></div></div>`;
}
const form = c => `<div class="pform"><div class="bar"><label>Price <input type="number" id="pfP" min="0.01" step="0.01" inputmode="decimal" placeholder="32.00"></label><label>Date sold <input type="date" id="pfD" max="${today()}" value="${today()}"></label>
    <label>Condition <select id="pfC"><option value="">Not said</option>${CONDS.map(x => `<option>${x}</option>`).join("")}</select></label>
    <label>Where <select id="pfS">${SITES.map(x => `<option>${x}</option>`).join("")}</select></label><label>Type <select id="pfX"><option value="">Sold price</option><option value="ask">Asking price only</option></select></label><button class="pill-btn primary" data-pl="save">Save</button></div><p class="muted">Leave shipping out. Asking prices are shown, but never count toward the price.</p></div>`;
function focus(c) {
  const wait = !UI.demo && !shippedHere(c.id); if (wait) loadSales(c.id);
  const list = UI.demo ? example() : logOf(c.id), n = sameColor(c), r = msrpOf(c), s = UI.demo ? null : price(c), hd = `<div class="phead1"><small>Price (estimate)</small><b>${s ? usd(s.v) : "–"}</b>${s ? `${high(c, s) ? `<span class="warnt">${HIGH}. Check sold listings before trusting it.</span>` : ""}${noteOf(c, s) ? `<span class="warnt">${noteOf(c, s)}</span>` : ""}${s.trend != null ? `<span>${arrow(s.trend)} vs. 6 months before</span>` : ""}${s.n > 1 ? `<span class="muted">${s.n < 5 ? "Range" : "Most between"} ${usd(s.lo)} ${s.n < 5 ? "to" : "and"} ${usd(s.hi)}</span>` : ""}<span class="muted">Latest price ${day(s.last)}</span>` : '<span class="muted">No price yet</span>'}</div>`;
  const tier = UI.demo ? 99 : s ? s.n : 0, graph = tier >= 5;      // under 5 prices: no graph; the line needs more than 10 (see lined)
  const line = UI.demo ? list : EMBER_RATE.clean([...list, ...guidePts(c.id)].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), hasGuide = line.length > list.length;
  const lined = UI.demo || line.length > 10;
  const log = months(line).reverse(), show = UI.all ? log : log.slice(0, 12), own = st().cars[c.id] || [];
  return `<section class="box pone"><div class="ptop"><div class="pcard">${cardHTML(c)}</div><div class="pinfo"><div class="bar"><button class="pname" data-open="${c.id}"><b>${nameOf(c)}</b><small>${sub(c)}</small></button><button class="pclose" data-price="close" aria-label="Close this car">&times;</button></div>
      </div></div>
      <div class="pheads two">${hd}<div class="phead1"><small>MSRP${c.year ? `, ${c.year}` : ""}</small><b${r.none ? ' class="txt"' : ""}>${msrpText(r)}</b>${r.what ? `<span class="muted">For the ${r.what}, about ${usd(r.each)} a car</span>` : ""}${r.none ? '<span class="muted">So there is no MSRP</span>' : ""}</div></div>
    ${r.star ? `${starLine()}` : ""}
    ${UI.demo ? '<div class="socnote warn"><span><b>This is an example.</b> None of these prices are real.</span><button class="pill-btn" data-pl="demo">Hide example</button></div>' : ""}
    ${line.length && graph ? `<div class="bar pctl"><div class="seg">${Object.entries(RANGES).map(([k, v]) => `<button data-pl="range" data-id="${k}" aria-pressed="${UI.range === k}">${v[0]}</button>`).join("")}</div></div>` : ""}
    ${wait ? '<p class="muted">Loading estimates…</p>' : graph ? chart(c, line, lined) : s ? '<p class="muted">Too few prices to draw a graph.</p>' : chart(c, line, false)}
    ${line.length && graph ? `<p class="muted">Each bubble is the estimates from one month at about the same price; bigger means more estimates.${lined ? " The line is the average price over time, leaving out the highest and lowest outliers." : ""}${UI.dash ? " The dashed line is MSRP for one car." : ""}</p>` : ""}${s ? `<p class="muted pnote">${NOTE}</p>` : ""}
    ${UI.demo ? "" : `<div class="dact"><button class="pill-btn${UI.add === "one" ? "" : " primary"}" data-pl="one" aria-expanded="${UI.add === "one"}">Add a price</button>${list.length || window.EMBER_DEMO ? "" : '<button class="pill-btn" data-pl="demo">Show an example</button>'}</div>${UI.add === "one" ? form(c) : ""}<p id="priceMsg" class="warnt" role="status"></p>`}
    ${links(c)}<p class="muted">Searches for: ${esc(searchText(c))}${n ? `<br>${n} other ${n === 1 ? "version has" : "versions have"} the same number, year and color, so check the photos.` : ""}</p>
    ${own.length && !UI.demo ? `<h3>Prices you added</h3><div class="tw"><table class="plog"><tr><th>Date</th><th>Price</th><th>Condition</th><th></th></tr>${own.slice().reverse().map(s => `<tr><td>${day(s.d)}</td><td><b>${usd(s.p)}</b>${s.x === "ask" ? " <small>asking</small>" : ""}</td><td>${esc(s.c || "Not said")}</td><td><button class="pill-btn sm" data-pl="del" data-id="${own.indexOf(s)}" aria-label="Delete the ${usd(s.p)} price from ${day(s.d)}">&times;</button></td></tr>`).join("")}</table></div>` : ""}
    </section>`;
}
function rows() {
  const src = state.psrc;
  const list = EMBER_SEARCH.find(UI.q, src === "catalog" ? CATALOG : inGarage(src === "wishlist" ? "wishlist" : "garage"));      // cars without a price keep this order, best match first
  // Popular = heat, the same score the Catalog's "Heat: hottest first" uses (wishlists, likes, dislikes). Ties go to the higher price.
  if (UI.sort === "popular") { const k = new Map(list.map(c => [c, heatOf(c).score])), w = new Map(list.map(c => [c, worth(c) ?? -1]));
    return list.slice().sort((a, b) => k.get(b) - k.get(a) || w.get(b) - w.get(a)); }
  if (UI.sort === "value") { const w = new Map(list.map(c => [c, worth(c) ?? -1])); return list.slice().sort((a, b) => w.get(b) - w.get(a)); }
  return list.slice().sort(UI.sort === "name" ? (a, b) => a.casting.localeCompare(b.casting) : (a, b) => (+b.year || 0) - (+a.year || 0));
}
// Page buttons: first, 5 back, 1 back, 1 on, 5 on, last. A jump past either end stops at that end.
const pager = pages => { const at = UI.page, b = (step, label, name, off) => `<button class="pill-btn sm" data-price="${step}" aria-label="${name}" ${off ? "disabled" : ""}>${label}</button>`;
  return `<div class="bar ppager">${b("first", "&laquo;", "First page", !at)}${b(-5, "&minus;5", "Back 5 pages", !at)}${b(-1, "Prev", "Previous page", !at)}<span class="muted">Page ${(at + 1).toLocaleString()} of ${pages.toLocaleString()}</span>${b(1, "Next", "Next page", at >= pages - 1)}${b(5, "+5", "Forward 5 pages", at >= pages - 1)}${b("last", "&raquo;", "Last page", at >= pages - 1)}</div>`; };
let shownFor = "";      // the car whose boxes are on screen
function drawOne() {      // redrawing the same car (chart range, a line on or off) keeps a half-typed sale
  const c = byId[UI.one], typed = shownFor === UI.one ? [...$$("#priceOne .pform [id]")].filter(e => e.matches("input, select, textarea")).map(e => [e.id, e.value]) : [];
  $("#priceOne").innerHTML = c ? focus(c) : ""; shownFor = UI.one;
  typed.forEach(([id, v]) => { const e = $("#" + id); if (e) e.value = v; });
}
function draw() {
  const list = rows(), own = state.psrc === "collection", priced = list.map(own ? pile : worth).filter(x => x != null), known = own ? priced.map(x => x.v) : priced, extra = own ? priced.reduce((a, x) => a + x.n - 1, 0) : 0, sum = known.reduce((a, v) => a + v, 0), pages = Math.max(1, Math.ceil(list.length / PER)), src = state.psrc, saved = Object.values(st().cars).reduce((a, l) => a + l.length, 0);
  UI.pages = pages; UI.page = Math.min(UI.page, pages - 1); drawOne();
  $("#priceSum").innerHTML = `<div class="qstat"><b>${known.length ? (src === "catalog" ? `${known.length.toLocaleString()} ${known.length === 1 ? "car has" : "cars have"} a price` : usd(sum)) : "No prices yet"}</b><span>${src === "catalog" ? `out of ${list.length.toLocaleString()}` : `${known.length.toLocaleString()} of ${list.length.toLocaleString()} cars in this ${src === "wishlist" ? "wishlist" : "collection"} have a price · estimate${extra ? ` · ${extra} extra ${extra === 1 ? "copy" : "copies"} counted too` : ""}`}</span></div>
    <div class="seg wide"><button data-pl="export" ${saved ? "" : "disabled"}>Save a backup (${saved})</button><button data-pl="import">Load a backup</button><input type="file" id="priceFile" accept=".json,application/json" hidden></div><p id="priceBk" class="muted" role="status"></p>`;
  $("#priceRows").innerHTML = list.length ? `<ul class="plist">${list.slice(UI.page * PER, (UI.page + 1) * PER).map(row).join("")}</ul>${pages > 1 ? pager(pages) : ""}`
    + `${starLine()}`
    : `<div class="empty">${UI.q ? "No cars match." : src === "wishlist" ? "Your wishlist is empty." : "No cars in this garage yet."}</div>`;
}
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.views.price = () => { $$("[data-ps]").forEach(b => b.setAttribute("aria-pressed", b.dataset.ps === state.psrc)); draw(); };
window.EMBER_PRICE = { usd, cells, total, strip, tag, ebayUrl:ebay, logOf, stats, guess, worth, msrpOf, box, searchText };
const calm = () => Object.assign(UI, { add:"", found:null, all:false, demo:false, off:{} });
// After closing a car, scroll the list back so the row you opened sits where it was.
function backToRow() { const k = UI.back; UI.back = null; if (!k) return; const b = $(`#priceRows .pcar [data-pricecar="${k.id}"]`), r = b && b.closest(".pcar"); if (r) scrollBy(0, r.getBoundingClientRect().top - k.top); }
function show(id) { calm(); UI.one = id; const x = byId[id], e = x && price(x); UI.range = e && e.flag ? "6m" : "all"; ovStack.length = 0; closeOverlay(); if (state.view === "price") draw(); else go("price"); $("#priceOne").scrollIntoView({ block:"start" }); }
function add(id, sales) { const l = st().cars[id] || (st().cars[id] = []); sales.forEach(s => l.push(s)); return store(); }
const good = s => s && s.p > 0 && s.p < 1e6 && /^\d{4}-\d\d-\d\d$/.test(s.d) && !isNaN(time(s.d)) && s.d <= today() && s.k !== "guide";
const say = (m, where = "#priceMsg") => { const e = $(where); if (e) e.textContent = m; };

document.addEventListener("click", e => {
  const b = e.target.closest("[data-pricecar]"); if (b) { e.stopImmediatePropagation();
    const r = state.view === "price" && b.closest("#priceRows .pcar"); UI.back = r ? { id:b.dataset.pricecar, top:r.getBoundingClientRect().top } : null;      // where to come back to in the list
    return show(b.dataset.pricecar); }
  if (e.target.closest("[data-ps]")) UI.page = 0;
  const m = e.target.closest("[data-price]"); if (m) { if (m.dataset.price === "close") { UI.one = ""; calm(); draw(); backToRow(); }
    else { const s = m.dataset.price, last = (UI.pages || 1) - 1; UI.page = s === "first" ? 0 : s === "last" ? last : Math.max(0, Math.min(last, UI.page + +s)); UI.back = null; draw(); $("#priceRows").scrollIntoView(); } return; }
  const l = e.target.closest("[data-pl]"); if (!l) return; const a = l.dataset.pl, id = l.dataset.id, car = UI.one;
  if (a === "one") { UI.add = UI.add === a ? "" : a; return drawOne(); }
  if (a === "range") UI.range = id; else if (a === "tog") UI.off[id] = !UI.off[id]; else if (a === "all") UI.all = true; else if (a === "demo") { UI.demo = !UI.demo; UI.add = ""; UI.off = {}; UI.range = "all"; }
  else if (a === "save") {
    const s = { p:Math.round(+$("#pfP").value * 100) / 100, d:$("#pfD").value, k:"sale", c:$("#pfC").value, s:$("#pfS").value, t:"" }; if ($("#pfX").value) s.x = "ask";
    if (!(s.p > 0)) return say("Type the price first."); if (!s.d || s.d > today()) return say("Pick the day it sold. It can't be in the future."); if (!good(s)) return say("Check the price and date.");
    const ok = add(car, [s]); if (ok) shownFor = ""; draw(); return say(ok ? `Saved ${usd(s.p)}.` : "Couldn't save on this device. Storage may be full.");
  } else if (a === "del") { const own = st().cars[car], s = own && own[+id]; if (!s) return; return askConfirm({ title:"Delete this price?", text:`${usd(s.p)}, ${day(s.d)}.`, ok:"Delete", run:() => { own.splice(own.indexOf(s), 1); if (!own.length) delete st().cars[car]; store(); draw(); } }); }
  else if (a === "mine") { st().mine[car] = id; store(); return draw(); }
  else if (a === "export") { const u = URL.createObjectURL(new Blob([JSON.stringify({ ember:"prices", v:1, ...st() })], { type:"application/json" })), k = document.createElement("a"); k.href = u; k.download = `ember-prices-${today()}.json`; k.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); return; }
  else if (a === "import") return $("#priceFile").click();
  drawOne();
}, true);
document.addEventListener("input", e => { if (e.target.id === "priceQ") { UI.q = e.target.value; UI.page = 0; clearTimeout(UI.t); UI.t = setTimeout(draw, 200); } });
document.addEventListener("change", e => {
  const t = e.target; if (t.id === "priceSort") { UI.sort = t.value; UI.page = 0; draw(); }
  if (t.dataset && t.dataset.pf) UI.found[+t.dataset.pf].on = t.checked;
  if (t.dataset && t.dataset.pfk) UI.found[+t.dataset.pfk].k = t.value;
  if (t.id === "priceFile" && t.files[0]) t.files[0].text().then(x => {      // a backup adds to the log and never replaces it
    const o = JSON.parse(x); if (o.ember !== "prices" || !o.cars) throw 0; let n = 0;
    Object.entries(o.cars).forEach(([id, l]) => { if (!byId[id] || !Array.isArray(l)) return; const have = new Set(logOf(id).map(s => [s.p, s.d, s.k, s.t, s.x].join("|")));
      l.filter(good).forEach(s => { if (have.has([s.p, s.d, s.k, s.t, s.x].join("|"))) return; (st().cars[id] = st().cars[id] || []).push({ p:s.p, d:s.d, k:s.k, c:CONDS.includes(s.c) ? s.c : "", s:String(s.s || "").slice(0, 30), t:String(s.t || "").slice(0, 140), ...(s.x === "ask" ? { x:"ask" } : {}) }); n++; }); });
    store(); draw(); say(`Added ${n} ${n === 1 ? "price" : "prices"} from the backup.`, "#priceBk");
  }).catch(() => say("That file isn't an Ember price backup.", "#priceBk"));
});
// Crosshair: jumps to the nearest sale, by mouse or finger. Arrow keys are not needed because the log below lists the same sales.
function hover(e) {
  const v = e.target.closest && e.target.closest("#pchart"), tip = $("#ptip"), cr = $("#pchart .cross"); if (!v || !geo) { if (tip) tip.hidden = true; if (cr) cr.setAttribute("hidden", ""); return; }
  const b = v.getBoundingClientRect(), k = geo.W / b.width, mx = (e.clientX - b.left) * k, my = (e.clientY - b.top) * k, p = geo.pts.reduce((m, q) => { const d = Math.hypot(q.x - mx, (q.y - my) * .6); return d < m[1] ? [q, d] : m; }, [null, 1e9])[0];
  cr.removeAttribute("hidden"); $("#pcx").setAttribute("x1", p.x); $("#pcx").setAttribute("x2", p.x); $("#pcy").setAttribute("y1", p.y); $("#pcy").setAttribute("y2", p.y); $("#pcd").setAttribute("cx", p.x); $("#pcd").setAttribute("cy", p.y);
  tip.hidden = false; const mm = (geo.months || {})[p.s.d.slice(0, 7)];
  tip.innerHTML = p.s.one ? `<b>${usd(p.s.p)}</b><span>${day(p.s.one.d)}</span>${mm ? `<small>Typical that month: ${usd(mm.p)}</small>` : ""}` : `<b>${p.s.n} estimates around ${usd(p.s.p)}</b><span>${monthName(p.s.m)}</span>${mm ? `<small>Typical that month: ${usd(mm.p)}</small>` : ""}`;
  const left = p.x / k; tip.style.left = `${Math.max(0, Math.min(b.width - tip.offsetWidth, left > b.width / 2 ? left - tip.offsetWidth - 14 : left + 14))}px`; tip.style.top = `${Math.max(0, p.y / k - tip.offsetHeight - 10)}px`;
}
document.addEventListener("pointermove", hover); document.addEventListener("pointerdown", hover);
window.addEventListener("resize", () => { if (state.view === "price" && UI.one && !UI.add) { clearTimeout(UI.r); UI.r = setTimeout(drawOne, 150); } });
})();
