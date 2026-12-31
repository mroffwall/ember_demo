// Project Ember: NEWS page. Alerts you set (make, model, model years, body, color) and the new or upcoming cars that match, plus this year's cases and series.
// Everything comes from the catalog, so "new" means a car whose release year is this year and "upcoming" one from a later year. The catalog has no
// street dates. Real notifications need a server; until then the News button on Main shows how many matches you haven't looked at. Saved with the app's state.
(function () {
const YEAR = new Date().getFullYear(), MAX_ALERTS = 20, SHOW = 24;
const UI = { when:"", rule:-1, more:false, caseYear:0, draft:{} };
const alerts = () => { if (!state.alerts) { const d = window.EMBER_DEMO && window.EMBER_DEMO.alerts; state.alerts = d ? d.map(a => ({ ...a })) : (state.liked || []).map(make => ({ make })); state.alertSeen = {}; } return state.alerts; };      // demo: starts with demo.js alerts   // makes picked on the old News page become alerts
const seen = () => state.alertSeen || (state.alertSeen = {});
let fresh = null;
const pool = () => fresh || (fresh = CATALOG.filter(c => +c.year >= YEAR));
const fits = (c, a) => (!a.make || c.make === a.make) && (!a.model || EMBER_MODELS.of(c) === a.model) && (!a.from || c.carYear >= a.from) && (!a.to || (c.carYear && c.carYear <= a.to))
  && (!a.body || c.body === a.body) && (!a.color || c.colorFamily === a.color);
const nameOfRule = a => [a.color, a.from || a.to ? (a.from && a.to ? `${a.from}-${a.to}` : a.from ? `${a.from} or newer` : `up to ${a.to}`) : "", a.make, a.model, a.body ? (a.make ? `(${a.body})` : a.body) : ""].filter(Boolean).join(" ") || "Any car";
const own = c => !!entry(c);
const matches = list => pool().filter(c => list.some(a => fits(c, a)));
const unseen = () => matches(alerts()).filter(c => !seen()[c.id]).length;
function badge() {
  const b = $("[data-newsbtn]"); if (!b) return;      // the button is on the Main page
  const n = alerts().length ? unseen() : 0; let t = b.querySelector(".navn");
  if (!n) { if (t) t.remove(); return; }
  if (!t) { t = document.createElement("span"); t.className = "navn"; b.append(t); }
  t.textContent = n > 99 ? "99+" : n; t.setAttribute("aria-label", `${n} new matches`);
}
const opt = (list, v, all) => `<option value="">${all}</option>` + list.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
function form() {
  const d = UI.draft, real = MAKES.filter(m => m !== "Fantasy" && m !== "Unknown");
  return `<div class="filters nform"><select data-nf="make" aria-label="Make">${opt(real, d.make, "Any make")}</select>
    ${d.make ? `<select data-nf="model" aria-label="Model">${opt(EMBER_MODELS.in(d.make), d.model, "Any model")}</select>` : ""}
    <span class="yrs"><input type="number" inputmode="numeric" data-nf="from" min="1880" max="2100" placeholder="Year from" aria-label="Model year from" value="${d.from || ""}">
    <input type="number" inputmode="numeric" data-nf="to" min="1880" max="2100" placeholder="Year to" aria-label="Model year to" value="${d.to || ""}"></span>
    <select data-nf="body" aria-label="Body type">${opt(BODY_TYPES, d.body, "Any body")}</select><select data-nf="color" aria-label="Color">${opt(COLOR_FAMILIES, d.color, "Any color")}</select>
    <button class="pill-btn primary" data-news="add">Add alert</button></div>`;
}
function alertBox() {
  const list = alerts();
  return `<section class="box nbox"><b>My alerts</b><p>Tell us what you like, for example BMWs from 1980 to 1999. The years are model years: when the vehicle came out, not the diecast.</p>${form()}<p class="warnt" id="newsMsg" role="status"></p>
    ${list.length ? `<ul class="alist">${list.map((a, i) => { const m = matches([a]), n = m.filter(c => !seen()[c.id]).length;
      return `<li><button class="pill-btn" data-news="pick" data-id="${i}" aria-pressed="${UI.rule === i}">${esc(nameOfRule(a))} <small>${m.length}</small>${n ? ` <span class="navn">${n}</span>` : ""}</button><button class="pill-btn" data-news="del" data-id="${i}" aria-label="Remove ${esc(nameOfRule(a))}">&times;</button></li>`; }).join("")}</ul>` : ""}
    <p class="muted">For now matches only show inside the app. Phone notifications come with accounts.</p></section>`;
}
function matchBox() {
  const list = alerts(); if (!list.length) return "";
  if (!list[UI.rule]) UI.rule = -1;
  const all = matches(UI.rule < 0 ? list : [list[UI.rule]]), up = all.filter(c => +c.year > YEAR), now = all.filter(c => +c.year === YEAR), when = UI.when || (up.length ? "up" : "now"), cars = (when === "up" ? up : now).slice();
  cars.sort((a, b) => !!seen()[a.id] - !!seen()[b.id] || caseKey(b) - caseKey(a));
  const n = UI.more ? cars.length : SHOW, tab = (k, t, l) => `<button data-news="when" data-id="${k}" aria-pressed="${when === k}">${t} (${l.length})</button>`, left = all.filter(c => !seen()[c.id]).length;
  return `<h2 class="cathead">Matches${UI.rule < 0 ? "" : `: ${esc(nameOfRule(list[UI.rule]))}`}</h2>
    <div class="seg wide">${tab("up", `Upcoming ${YEAR + 1}`, up)}${tab("now", `Out in ${YEAR}`, now)}</div><div class="bar">${UI.rule < 0 ? "" : '<button class="pill-btn" data-news="pick" data-id="-1">All alerts</button>'}${left ? `<button class="pill-btn" data-news="seen">Mark all ${left} as seen</button>` : ""}</div>
    ${cars.length ? `<div class="grid">${cars.slice(0, n).map(c => `<div class="ntile">${seen()[c.id] ? "" : '<span class="newtag">New</span>'}${tile(c)}</div>`).join("")}</div>` : `<div class="empty">No ${when === "up" ? "upcoming" : YEAR} cars match yet.</div>`}
    ${cars.length > n ? `<div class="bar"><button class="pill-btn" data-news="more">Show all ${cars.length}</button></div>` : ""}`;
}
// ---- cases of a year, and the series that are new ----
function caseBox() {
  const years = [...new Set(CATALOG.filter(c => c.caseLetter).map(c => +c.year))].sort((a, b) => b - a); if (!years.length) return "";
  if (!years.includes(UI.caseYear)) UI.caseYear = years.find(y => y <= YEAR) || years[0];
  const cars = CATALOG.filter(c => +c.year === UI.caseYear), none = cars.filter(c => !c.caseLetter && c.brand === "Hot Wheels" && c.productLine === "Mainline" && c.colNumber).length;
  return `<section class="box nbox"><b>Cases</b><div class="bar"><select data-news-year aria-label="Case year">${years.map(y => `<option ${y === UI.caseYear ? "selected" : ""}>${y}</option>`).join("")}</select></div>
    <div class="caseg">${CASE_ORDER.map(l => { const inIt = cars.filter(c => c.caseLetter === l || c.alsoInCases.includes(l)); return `<button class="pill-btn" data-news="case" data-id="${l}" ${inIt.length ? "" : "disabled"}><b>${l}</b><small>${inIt.length ? `${inIt.filter(own).length} / ${inIt.length}` : "–"}</small></button>`; }).join("")}</div>
    <p class="muted">Cars you have or want, out of the cars we know are in that case. Tap one to open it in the Catalog.${none > 20 ? ` ${none} mainline cars from ${UI.caseYear} have no case filled in yet, so these lists are incomplete.` : ""}</p></section>`;
}
function seriesBox() {
  const g = new Map(); pool().filter(c => c.productLine !== "Mainline" && c.miniKey && !/multi-?pack|exclusive|\?/i.test(c.miniKey)).forEach(c => { const k = `${c.year}|${c.miniKey}`; if (!g.has(k)) g.set(k, { key:c.miniKey, year:+c.year, line:c.productLine, n:0 }); g.get(k).n++; });
  const col = y => { const l = [...g.values()].filter(s => s.year === y && s.n > 1).sort((a, b) => (b.line === "Premium") - (a.line === "Premium") || b.n - a.n).slice(0, 14);
    return `<div><h3>${y > YEAR ? `Coming in ${y}` : `Out in ${y}`}</h3>${l.length ? `<ul class="slist">${l.map(s => `<li><button class="linkbtn" data-miniset="${esc(s.key)}">${esc(miniName(s.key))}</button> <small class="muted">${esc(s.line)} · ${s.n} cars</small></li>`).join("")}</ul>` : '<p class="muted">Nothing in the catalog yet.</p>'}</div>`; };
  return `<section class="box nbox"><b>Collections and limited series</b><div class="cols2">${col(YEAR + 1)}${col(YEAR)}</div></section>`;
}
function view() { alerts(); $("#newsBody").innerHTML = `${alertBox()}${matchBox()}<div class="ncols">${caseBox()}${seriesBox()}</div>`; badge(); }
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.views.news = view;
window.EMBER_NEWS = { badge, unseen, fits, nameOfRule };
document.addEventListener("click", e => {
  const m = e.target.closest("[data-news]"); if (!m) return;
  const a = m.dataset.news, id = m.dataset.id, list = alerts(); let msg = "";
  if (a === "add") {
    const d = Object.fromEntries(Object.entries(UI.draft).filter(([, v]) => v));
    if (d.from && d.to && d.from > d.to) [d.from, d.to] = [d.to, d.from];
    if (!Object.keys(d).length) msg = "Pick at least one thing first."; else if (list.length >= MAX_ALERTS) msg = `You can have up to ${MAX_ALERTS} alerts.`;
    else if (list.some(x => nameOfRule(x) === nameOfRule(d))) msg = "You already have that alert."; else { list.push(d); UI.draft = {}; UI.rule = list.length - 1; UI.more = false; }
  } else if (a === "del") { list.splice(+id, 1); UI.rule = -1; }
  else if (a === "pick") { UI.rule = UI.rule === +id ? -1 : +id; UI.more = false; }
  else if (a === "when") { UI.when = id; UI.more = false; }
  else if (a === "more") UI.more = true;
  else if (a === "seen") matches(UI.rule < 0 ? list : [list[UI.rule]]).forEach(c => { seen()[c.id] = 1; });
  else if (a === "case") { clearFilters(); Object.assign(state, { year:String(UI.caseYear), caseF:id, sort:"case" }); return go("catalog"); }
  save(); render(); if (msg) $("#newsMsg").textContent = msg;
});
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.nf;
  if (e.target.matches && e.target.matches("[data-news-year]")) { UI.caseYear = +e.target.value; return render(); }
  if (!k) return;
  UI.draft[k] = k === "from" || k === "to" ? +e.target.value || 0 : e.target.value;
  if (k === "make") { UI.draft.model = ""; render(); const s = $('[data-nf="make"]'); if (s) s.focus(); }
});
})();
