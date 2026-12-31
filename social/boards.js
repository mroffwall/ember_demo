// Project Ember: LEADERBOARDS. The Leaderboard page (app-wide) and the Leaderboards tab inside a group.
// A leaderboard = rules (which cars count) + a metric (how to score them). Maths: SOC.rank / SOC.METRICS in social-core.js.
// Weekly theme: season-plan.js. Only verified cars count. Everyone here is DEMO data.
(function () {
const X = window.SOC, D = X.D, U = () => window.SOC_UI;
const fmt = X.fmt;
// One leaderboard as a list. gid (optional) makes a person open with "counts in this group" first.
// all (optional, "rar" or "cat") = an all-time board: a name opens the cars behind the score, with their photos.
function table(rows, metric, gid, max = 10, all = "") {
  const M = X.METRICS[metric], me = rows.find(r => r.id === "me"), top = rows.slice(0, max);
  const row = r => `<li class="${r.id === "me" ? "me" : ""}"><span class="rk${r.rank <= 3 ? " r" + r.rank : ""}">${r.rank}</span>
      <button class="lbwho" ${all ? `data-ssn="entry" data-id="all|${all}|${r.id}"` : `data-soc="member" data-id="${gid || ""}|${r.id}"`}>${U().av(X.person(r.id))}<b>${esc(r.name)}</b></button>
      ${r.best ? `<button class="lbbest" data-open="${r.best.id}" title="Their top car here">${nameOf(r.best)}</button>` : '<span class="lbbest muted">—</span>'}
      <em>${fmt(r.score, M)}</em></li>`;
  return `<ol class="lb">${top.map(row).join("")}${me && !top.includes(me) ? `<li class="gap">…</li>${row(me)}` : ""}</ol>`;
}
const crowd = () => ["me", ...(X.st().lb.scope === "friends" ? X.st().friends : X.people().map(p => p.id))];
const decade = y => Math.floor(y / 10) * 10;
// Category boards: what you can pick, and the rule each pick makes.
const KINDS = {
  make:   { name:"Make", vals:() => MAKES.filter(m => m !== "Fantasy" && m !== "Unknown"), rule:v => ({ makes:[v] }) },
  body:   { name:"Body type", vals:() => BODY_TYPES, rule:v => ({ bodies:[v] }) },
  color:  { name:"Color", vals:() => COLOR_FAMILIES, rule:v => ({ colors:[v] }) },
  origin: { name:"Maker from", vals:() => Object.keys(COUNTRY), label:v => COUNTRY[v], rule:v => ({ origins:[v] }) },
  car:    { name:"Model year (decade)", vals:() => [...new Set(CATALOG.filter(c => c.carYear).map(c => decade(c.carYear)))].sort().map(String), label:v => `Model year: ${v}s`, rule:v => ({ carMin:+v, carMax:+v + 9 }) },
  rel:    { name:"Diecast released", vals:() => [...new Set(CATALOG.filter(c => +c.year).map(c => decade(+c.year)))].sort().map(String), label:v => `Released in the ${v}s`, rule:v => ({ relMin:+v, relMax:+v + 9 }) }
};
const metricOpts = (sel, skip = []) => Object.entries(X.METRICS).filter(([k]) => !skip.includes(k))
  .map(([k, M]) => `<option value="${k}" ${k === sel ? "selected" : ""} ${M.soon ? "disabled" : ""}>${esc(M.name)}${M.soon ? " (later)" : ""}</option>`).join("");

// What an all-time board is showing right now (season.js uses this to list the cars behind a score).
function spec(which) {
  const lb = X.st().lb, K = KINDS[lb.kind] || KINDS.make;
  return which === "rar" ? { name:"Rarest collection", metric:lb.rar === "top10" ? "top10" : "rarity", rule:{}, pids:crowd() } : { name:K.label ? K.label(lb.val) : lb.val, metric:lb.metric, rule:K.rule(lb.val), pids:crowd() };
}
// ---- Leaderboard page (app-wide) ----
function rBoard() {
  const s = X.st(), lb = s.lb, K = KINDS[lb.kind] || KINDS.make, vals = K.vals();
  if (!vals.includes(lb.val)) lb.val = vals[0];
  const Z = window.SOC_SEASON, top = Z ? Z.html() : "", pids = crowd();
  if (Z && !Z.isHome()) { $("#boardRoot").innerHTML = top; return; }      // Solo or Team screen: season.js draws it all
  $("#boardRoot").innerHTML = `${top}
    <h3 class="divide"><span>All-time boards${SOC_INFO.btn("For bragging rights. They don't change any rank.")}</span></h3>
    <div class="sochead mid">
      <div class="pills"><button class="pill-btn" data-lb="scope" data-id="all" aria-pressed="${lb.scope !== "friends"}">Everyone</button><button class="pill-btn" data-lb="scope" data-id="friends" aria-pressed="${lb.scope === "friends"}">Friends</button></div></div>
    <div class="socgrid">
      <section class="socbox"><h3>Rarest collection${SOC_INFO.btn(X.METRICS[lb.rar === "top10" ? "top10" : "rarity"].desc)}</h3>
        <div class="pills"><button class="pill-btn" data-lb="rar" data-id="rarity" aria-pressed="${lb.rar !== "top10"}">Rarity Score</button><button class="pill-btn" data-lb="rar" data-id="top10" aria-pressed="${lb.rar === "top10"}">Top 10 Rarity</button></div>
        ${table(X.rank(pids, [{}], spec("rar").metric), spec("rar").metric, "", 10, "rar")}</section>
      <section class="socbox"><h3>Category board${SOC_INFO.btn(X.METRICS[lb.metric].desc)}</h3>
        <div class="lbpick"><select id="lbKind" aria-label="Category">${Object.entries(KINDS).map(([k, x]) => `<option value="${k}" ${k === lb.kind ? "selected" : ""}>${x.name}</option>`).join("")}</select>
          <select id="lbVal" aria-label="${esc(K.name)}">${vals.map(v => `<option value="${esc(v)}" ${v === lb.val ? "selected" : ""}>${esc(K.label ? K.label(v) : v)}</option>`).join("")}</select>
          <select id="lbMetric" aria-label="Ranked by">${metricOpts(lb.metric)}</select></div>
        ${table(X.rank(pids, [K.rule(lb.val)], lb.metric), lb.metric, "", 10, "cat")}</section>
    </div>${Z && Z.tools ? Z.tools() : ""}`;
}

// Internal group badges, just for fun: who leads each of the group's boards right now. { personId:[board names] }
function champs(gid) {
  const g = X.grp(gid), out = {};
  [{ name:"Variety", metric:"unique", rule:{} }, { name:"Rarity", metric:"rarity", rule:{} }, ...(X.st().boards[gid] || [])].forEach(b => {
    const r = X.rank(X.groupPeople(gid), [g.rule, b.rule], b.metric)[0]; if (r && r.score > 0) (out[r.id] = out[r.id] || []).push(b.name); });
  return out;
}
// A group's own weekly theme. It is picked from what the group's rule lets in, so a European group never gets muscle cars.
const poolCache = {};
const poolOf = gid => { const r = X.grp(gid).rule, k = JSON.stringify(r); return poolCache[k] || (poolCache[k] = CATALOG.filter(c => X.ruleMatch(c, r))); };
const DIMS = [
  { of:c => c.make, skip:["Fantasy", "Unknown"], theme:v => ({ name:`${v} week`, rule:{ makes:[v] } }) },
  { of:c => c.body, skip:["Fantasy", "Other"], theme:v => ({ name:`${v}s`.replace(/ys$/, "ies"), rule:{ bodies:[v] } }) },
  { of:c => c.colorFamily, skip:["Other"], theme:v => ({ name:`${v} cars`, rule:{ colors:[v] } }) },
  { of:c => c.origin, skip:[""], theme:v => ({ name:`Cars from ${COUNTRY[v] || v}`, rule:{ origins:[v] } }) },
  { of:c => +c.year ? decade(+c.year) : "", skip:[""], theme:v => ({ name:`Diecasts from the ${v}s`, rule:{ relMin:+v, relMax:+v + 9 } }) }
];
// Values common enough in the group to make a board (at least 4%), but not so common that the theme changes nothing (over 80%).
const valuesIn = (pool, d) => { const n = {}; pool.forEach(c => { const v = d.of(c); if (v != null && !d.skip.includes(String(v))) n[v] = (n[v] || 0) + 1; });
  return Object.keys(n).filter(v => n[v] >= 8 && n[v] >= pool.length * .04 && n[v] <= pool.length * .8).sort(); };
function groupWeek(gid) {
  const wk = X.weekNo(), pool = poolOf(gid), dims = DIMS.map(d => [d, valuesIn(pool, d)]).filter(x => x[1].length), metric = wk % 2 ? "rarity" : "unique";
  if (!dims.length) return { name:"Everything that counts", rule:{}, metric };
  // Take turns: a different kind of theme each week, and the next value each time that kind comes round again. Each group starts elsewhere.
  const start = Math.floor(h32(gid, 31) * 97), [d, vals] = dims[(wk + start) % dims.length];
  return Object.assign(d.theme(vals[(Math.floor((wk + start) / dims.length) + start) % vals.length]), { metric });
}
// ---- Leaderboards tab in a group: weekly (limited by the group's rule), two built-in boards, and the leaders' own boards ----
function groupTab(gid) {
  const g = X.grp(gid), pids = X.groupPeople(gid), wk = groupWeek(gid), own = X.st().boards[gid] || [], can = X.canManage(gid);
  const box = (title, sub, rules, metric, extra = "") => `<section class="socbox"><h3>${esc(title)}${extra}</h3><p class="muted">${esc(sub)}</p>${table(X.rank(pids, [g.rule, ...rules], metric), metric, gid, 5)}</section>`;
  return `<p class="muted">Just for fun: these don't affect any rank. Only members' verified cars that fit this ${X.kindOf(gid)}'s rule count. Members shown here are the demo people in it.</p>
    ${box("This week: " + wk.name, `${X.METRICS[wk.metric].name} · ${X.ruleText(wk.rule).join(" · ")} · changes in ${X.daysToNext()} ${X.daysToNext() === 1 ? "day" : "days"}`, [wk.rule], wk.metric)}
    ${box("Variety", X.METRICS.unique.desc, [], "unique")}
    ${box("Rarity Score", X.METRICS.rarity.desc, [], "rarity")}
    ${own.map((b, i) => box(b.name, `${X.METRICS[b.metric].name} · ${X.ruleText(b.rule).join(" · ")} · made by the leaders`, [b.rule], b.metric,
      can ? ` <button class="pill-btn sm danger" data-lb="del" data-id="${i}">Delete</button>` : "")).join("")}
    ${can ? `<button class="pill-btn primary" data-lb="new" data-id="${gid}">New leaderboard</button>` : '<p class="muted">Leaders and co-leaders can add their own leaderboards.</p>'}`;
}
// ---- New leaderboard (leaders only). Extra filters on top of the group's own rule. ----
function rBoardNew(gid) {
  const sel = (id, label, vals, lab = v => v) => `<label>${label}<select id="${id}"><option value="">Any</option>${vals.map(v => `<option value="${esc(v)}">${esc(lab(v))}</option>`).join("")}</select></label>`;
  const num = (id, label, ph) => `<label>${label}<input id="${id}" type="number" inputmode="numeric" placeholder="${ph}"></label>`;
  const pool = poolOf(gid), has = (vals, of) => { const s = new Set(pool.map(of)); return vals.filter(v => s.has(v)); };      // only offer what the group's cars can be
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>New leaderboard</h2><p class="muted">It only counts cars that already fit ${esc(X.grp(gid).name)}. Leave a field on "Any" to skip it.</p>
    <form class="lbform" data-lbform="${gid}">
      <label>Name<input id="nbName" maxlength="40" placeholder="e.g. Most red Porsches" required></label>
      <label>Ranked by<select id="nbMetric">${metricOpts("unique")}</select></label>
      ${sel("nbMake", "Make", has(KINDS.make.vals(), c => c.make))}${sel("nbBody", "Body type", has(BODY_TYPES, c => c.body))}${sel("nbColor", "Color", has(COLOR_FAMILIES, c => c.colorFamily))}${sel("nbOrigin", "Maker from", has(Object.keys(COUNTRY), c => c.origin), v => COUNTRY[v])}
      <div class="two">${num("nbCarMin", "Model year from", "1960")}${num("nbCarMax", "Model year to", "2009")}</div>
      <div class="two">${num("nbRelMin", "Released from", "1968")}${num("nbRelMax", "Released to", "1999")}</div>
      ${num("nbDia", "At least this many diamonds", "3")}
      <p class="muted" id="nbMsg"></p><div class="dact"><button class="pill-btn primary">Create</button></div></form></div>`;
}
function saveNew(gid) {
  const v = id => ($("#" + id).value || "").trim(), n = id => v(id) === "" ? null : +v(id), r = {};
  if (v("nbMake")) r.makes = [v("nbMake")]; if (v("nbBody")) r.bodies = [v("nbBody")]; if (v("nbColor")) r.colors = [v("nbColor")]; if (v("nbOrigin")) r.origins = [v("nbOrigin")];
  [["nbCarMin", "carMin"], ["nbCarMax", "carMax"], ["nbRelMin", "relMin"], ["nbRelMax", "relMax"], ["nbDia", "minDia"]].forEach(([f, k]) => { if (n(f) != null && !isNaN(n(f))) r[k] = n(f); });
  const why = !v("nbName") ? "Give it a name." : X.ruleProblem(r); if (why) { $("#nbMsg").textContent = why; return; }
  const s = X.st(); (s.boards[gid] = s.boards[gid] || []).push({ name:v("nbName"), metric:v("nbMetric"), rule:r, made:Date.now() });
  X.store(); closeOverlay();
}

document.addEventListener("click", e => {
  const m = e.target.closest("[data-lb]"); if (!m) return; e.stopImmediatePropagation();
  const s = X.st(), a = m.dataset.lb, id = m.dataset.id;
  if (a === "scope") s.lb.scope = id; else if (a === "rar") s.lb.rar = id;
  else if (a === "new") { U().stackHere(); return openOverlay("boardnew", id); }
  else if (a === "del") { const gid = ov.arg, b = (s.boards[gid] || [])[+id]; U().stackHere();
    return askConfirm({ title:"Delete leaderboard?", text:`<b>${esc(b.name)}</b> will be removed for everyone in the ${X.kindOf(ov.arg)}.`, ok:"Delete", run:() => { s.boards[gid].splice(+id, 1); X.store(); openOverlay("group", gid); } }); }
  X.store(); render();
}, true);
document.addEventListener("change", e => { const k = { lbKind:"kind", lbVal:"val", lbMetric:"metric" }[e.target.id]; if (!k) return; X.st().lb[k] = e.target.value; X.store(); render(); });
document.addEventListener("submit", e => { const f = e.target.closest("[data-lbform]"); if (!f) return; e.preventDefault(); saveNew(f.dataset.lbform); });

const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
Object.assign(E.views, { board:rBoard });
Object.assign(E.overlays, { boardnew:rBoardNew });
window.SOC_BOARDS = { groupWeek, groupTab, table, champs, spec };
})();
