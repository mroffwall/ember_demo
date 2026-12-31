// Project Ember: SETS for your real collection (Garage > Sets). How far along you are, and which cars are missing.
(function () {
const KINDS = { case:"Cases", year:"Years", mini:"Mini sets", five:"5-packs", sth:"Super TH & Super Chase", th:"Treasure Hunt", chase:"Chase", make:"Make", casting:"Casting", body:"Body style", country:"Country", line:"Line" };      // 12, so the buttons make a full grid
const YEARLY = ["case", "year", "mini", "five", "sth", "th", "chase"];      // these belong to one year. The others span years, and the year picker narrows them
const ANY = ["case", "mini", "five", "make", "body", "country", "line"];   // any version of a car counts
const countryName = code => { try { return new Intl.DisplayNames(["en"], { type:"region" }).of(code) || code; } catch (e) { return code; } };
const UI = { kind:"case", q:"", year:"", every:false, all:false, verified:false, shown:30, missing:false, cards:60 };
let idx = null;
// Cases, mini sets, 5-packs, makes, body styles, countries and lines: any version of a car counts. Years, hunts and castings: each release is its own card.
function index() {
  if (idx) return idx;
  const all = new Map();
  const put = (kind, key, name, c, castKey) => { let s = all.get(kind + "|" + key); if (!s) all.set(kind + "|" + key, s = { key:kind + "|" + key, kind, name, year:YEARLY.includes(kind) ? +c.year : 0, casts:new Map(), five:0, total:0 });
    if (!s.casts.has(castKey)) s.casts.set(castKey, []); s.casts.get(castKey).push(c.id); s.total++; if (c.productLine === "5-Pack") s.five++; };
  CATALOG.forEach(c => {
    if (c.unconfirmed || c.special.includes("prototype") || !+c.year) return;
    const cast = c.castingId || c.casting, y = c.year, mb = c.brand === "Matchbox";      // Matchbox years and lines are their own sets (Hot Wheels keys unchanged)
    put("year", mb ? `mb ${y}` : y, mb ? `${y} Matchbox: every release` : `${y}: every release`, c, c.id);
    if (!["", "Unknown", "Fantasy", "Unbranded"].includes(c.make)) put("make", c.make, c.make, c, cast);
    put("casting", cast, c.casting, c, c.id);
    if (!["", "Other"].includes(c.body)) put("body", c.body, c.body, c, cast);
    if (c.origin) put("country", c.origin, countryName(c.origin), c, cast);
    put("line", mb ? `mb ${c.productLine}` : c.productLine, mb ? `Matchbox ${c.productLine}` : c.productLine, c, cast);
    ["sth", "th", "chase"].forEach(k => { if (c.special.includes(k)) put(k, y, `${y} ${{ sth:"Super TH", th:"Treasure Hunt", chase:"Chase" }[k]}`, c, c.id); });
    if (c.special.includes("superChase")) put("sth", `sc ${y}`, `${y} Super Chase`, c, c.id);
    if (c.miniKey) put("mini", `${y}|${c.miniKey}`, `${y} ${c.miniKey}`, c, cast);
    if (c.productLine === "Mainline" && !mb) [c.caseLetter, ...c.alsoInCases].filter(Boolean).forEach(l => put("case", `${y}|${l}`, `${y} Case ${l}`, c, cast));
  });
  all.forEach((s, key) => {
    if (s.kind === "casting" && s.casts.size < 2) return void all.delete(key);      // one version only: nothing to collect
    if (s.kind !== "mini") return;
    if (s.casts.size < 2) return void all.delete(key);
    if (s.five * 2 > s.total) { s.kind = "five"; if (!/5[- ]?pack/i.test(s.name)) s.name += " 5-pack"; }
  });
  return idx = all;
}
const owned = () => new Set(coll.garages.flatMap(g => Object.entries(g.items).filter(([, it]) => it.status === "garage" && (!UI.verified || it.verified)).map(([id]) => id)));
const count = (s, have) => { let n = 0; s.casts.forEach(ids => { if (ids.some(id => have.has(id))) n++; }); return n; };
// A set narrowed to the chosen year (only matters for the sets that span years).
function narrow(s) {
  if (!UI.year || YEARLY.includes(s.kind)) return s;
  const casts = new Map(); s.casts.forEach((ids, k) => { const x = ids.filter(id => String(byId[id].year) === UI.year); if (x.length) casts.set(k, x); });
  return { ...s, casts };
}
// Models (the default): each casting counts once and any version fills its spot. Every version: each release is its own card.
const everyOn = kind => UI.every && ANY.includes(kind);
function mode(s) {
  if (!everyOn(s.kind)) return s;
  const casts = new Map(); s.casts.forEach(ids => ids.forEach(id => casts.set(id, [id])));
  return { ...s, casts };
}
const view = s => mode(narrow(s));
const allYears = () => [...new Set([...index().values()].filter(s => s.kind === "year").map(s => s.year))].sort((a, b) => b - a);
let current = [];
function listHTML() {
  const q = UI.q.trim().toLowerCase(), rows = current.filter(r => !q || r.s.name.toLowerCase().includes(q)), started = rows.filter(r => r.n), yearly = YEARLY.includes(UI.kind);
  // Started: closest to finished first, finished ones after them. All: newest first, or by name for sets that span years.
  const list = UI.all ? rows.slice().sort((a, b) => (yearly ? b.s.year - a.s.year : 0) || a.s.name.localeCompare(b.s.name, undefined, { numeric:true }))
    : started.sort((a, b) => (a.n === a.s.casts.size) - (b.n === b.s.casts.size) || b.n / b.s.casts.size - a.n / a.s.casts.size || b.n - a.n || b.s.year - a.s.year);
  return `<div class="seg wide"><button data-rs="all" data-arg="" aria-pressed="${!UI.all}">Started (${started.length})</button><button data-rs="all" data-arg="1" aria-pressed="${UI.all}">All (${rows.length})</button></div>
    <label class="rscheck"><input type="checkbox" data-rsver${UI.verified ? " checked" : ""}> Count verified cars only</label>
    <p class="count tally">${rows.filter(r => r.n === r.s.casts.size).length} of ${rows.length} finished</p>
    ${list.slice(0, UI.shown).map(({ s, n }) => `<button class="vsetrow${n === s.casts.size ? " full" : ""}" data-rs="set" data-arg="${esc(s.key)}"><span>${esc(s.name)}</span><em>${n === s.casts.size ? "✓ " : ""}${n} / ${s.casts.size}</em><span class="tbar"><i style="width:${n / s.casts.size * 100}%"></i></span></button>`).join("")
      || `<div class="empty">${UI.all || q ? "No sets here." : "You haven't started any of these. Tap All to browse them."}</div>`}
    ${list.length > UI.shown ? '<div class="dact"><button class="pill-btn" data-rs="more">Show more</button></div>' : ""}`;
}
function page() {
  const have = owned(), yearly = YEARLY.includes(UI.kind), ofKind = [...index().values()].filter(s => s.kind === UI.kind), years = yearly ? [...new Set(ofKind.map(s => s.year))].sort((a, b) => b - a) : allYears();
  if (UI.year && !years.map(String).includes(UI.year)) UI.year = "";
  current = ofKind.filter(s => !yearly || !UI.year || s.year === +UI.year).map(view).filter(s => s.casts.size).map(s => ({ s, n:count(s, have) }));
  return `<div class="rskinds">${Object.entries(KINDS).map(([k, t]) => `<button data-rs="kind" data-arg="${k}" aria-pressed="${UI.kind === k}">${t}</button>`).join("")}</div>
    <div class="rsfind"><select data-rsyear aria-label="Year"><option value="">All years</option>${years.map(y => `<option${String(y) === UI.year ? " selected" : ""}>${y}</option>`).join("")}</select>
      <input type="search" data-rsq aria-label="Search sets" placeholder="Search ${KINDS[UI.kind].toLowerCase()}" value="${esc(UI.q)}" autocomplete="off"></div>
    ${ANY.includes(UI.kind) ? `<div class="seg wide rsmode"><button data-rs="every" data-arg="" aria-pressed="${!UI.every}">Models</button><button data-rs="every" data-arg="1" aria-pressed="${UI.every}">Every version</button></div>
    <p class="muted rsmodenote">${UI.every ? "Every release is its own card." : "Each model counts once. Any version of it fills the spot."}</p>` : ""}
    <div id="rslist">${listHTML()}</div>`;
}
function rSet(key) {
  const whole = index().get(key); if (!whole) return;
  const s = view(whole), have = owned(), n = count(s, have), cars = [...s.casts.values()].map(ids => { const mine = ids.find(id => have.has(id)); return { c:byId[mine || ids[0]], mine:!!mine }; });
  if (!YEARLY.includes(s.kind) || everyOn(s.kind)) cars.sort((a, b) => s.kind === "casting" ? b.c.year - a.c.year : a.c.casting.localeCompare(b.c.casting) || a.c.year - b.c.year);
  const list = UI.missing ? cars.filter(x => !x.mine) : cars;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(s.name)}${UI.year && !YEARLY.includes(s.kind) ? ` · ${esc(UI.year)}` : ""}</h2><p class="muted">You have ${n} of ${s.casts.size}.${everyOn(s.kind) ? " Every version counts on its own." : ANY.includes(s.kind) ? " Any version of a car counts." : ""} Tap a car to add it or wishlist it.</p>
    <div class="seg wide"><button data-rs="missing" data-arg="" aria-pressed="${!UI.missing}">All</button><button data-rs="missing" data-arg="1" aria-pressed="${UI.missing}">Missing (${s.casts.size - n})</button></div>
    <div class="grid vgrid">${list.slice(0, UI.cards).map(({ c, mine }) => `<div class="vtile${mine ? "" : " vmissing"}" role="button" tabindex="0" data-rs="car" data-arg="${esc(c.id)}">${cardHTML(c, true)}<small>${mine ? "✓ Have" : "Missing"}</small></div>`).join("") || '<div class="empty">Nothing missing. Set finished.</div>'}</div>
    ${list.length > UI.cards ? '<div class="dact"><button class="pill-btn" data-rs="morecards">Show more</button></div>' : ""}</div>`;
}
const redraw = () => { const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; };
document.addEventListener("click", e => {
  const m = e.target.closest("[data-rs]"); if (!m) return; e.stopImmediatePropagation(); e.preventDefault();
  const a = m.dataset.rs, arg = m.dataset.arg;
  if (a === "kind") { UI.kind = arg; UI.shown = 30; UI.q = ""; return render(); }
  if (a === "all") { UI.all = !!arg; UI.shown = 30; return render(); }
  if (a === "every") { UI.every = !!arg; UI.shown = 30; return render(); }
  if (a === "more") { UI.shown += 30; return render(); }
  if (a === "set") { UI.missing = false; UI.cards = 60; openOverlay("rsset", arg); $("#ovbox").scrollTop = 0; return; }
  if (a === "missing") { UI.missing = !!arg; UI.cards = 60; return redraw(); }
  if (a === "morecards") { UI.cards += 60; return redraw(); }
  if (a === "car") { if (ov) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop }); return openOverlay("car", arg); }
}, true);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('[data-rs="car"]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener("input", e => { if (e.target.matches("[data-rsq]")) { UI.q = e.target.value; UI.shown = 30; $("#rslist").innerHTML = listHTML(); } });      // only the list is redrawn, so you keep typing
document.addEventListener("change", e => {
  if (e.target.matches("[data-rsyear]")) { UI.year = e.target.value; UI.shown = 30; render(); }
  if (e.target.matches("[data-rsver]")) { UI.verified = e.target.checked; render(); }
});
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.overlays.rsset = rSet;
window.EMBER_SETS = { page };
})();
