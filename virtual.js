// Project Ember: VIRTUAL CARDS and REVIEWS. Packs, the virtual collection, and checking other people's verification photos.
// Everything is saved on this device. Other reviewers and the cars you review are MADE UP until there is a server. Loaded before app.js.
(function () {
const KEY = "ember.virtual.v1", DAY = 864e5;
// ---- every number in one place ----
const CFG = {
  odds:[["p", .1], [5, 1], [4, 4.9], [3, 12], [2, 27], [1, 55]],      // percent for each card in a pack; "p" = prototype
  better:1.3,                                                          // 10-credit and set packs: 3 diamonds and up this much more often
  starter:window.EMBER_DEMO && window.EMBER_DEMO.starterPacks || 5, starterSize:3,
  dailyPacks:2, dailyDays:3,                                           // 2 free packs of 1 or 2 cards a day; up to 3 days wait unopened
  verifyPerDay:3, verifyThree:1 / 3, reviewWait:60000,                 // a verify pack is 2 cards, sometimes 3
  smallCost:5, smallSize:3, bigCost:10, bigSize:5, correctPerDay:10,   // review credits
  recycle:{ 1:1, 2:2, 3:5, 4:15, 5:50, p:200 },
  boxes:[["1 to 3 diamonds", 10, [[1, 70], [2, 25], [3, 5]]], ["2 to 4 diamonds", 25, [[2, 70], [3, 25], [4, 5]]], ["3 to 4 diamonds", 60, [[3, 80], [4, 20]]],
    ["4 to 5 diamonds", 200, [[4, 90], [5, 10]]], ["5 diamonds only", 800, [[5, 100]]]],
  featured:{ mini:2, five:2, case:1 }, featuredShare:.25, setSize:[4, 10], setPack:5,
  perDay:15, perDayOut:5,
  window:20, minJudged:10, warn:80, out:70, outDays:30, streakOut:5,
};
const OBJECTS = [["☕", "Mug"], ["🌵", "Cactus"], ["🦆", "Rubber duck"], ["⏰", "Clock"], ["🎲", "Dice"], ["🕯️", "Candle"]];
const NAMES = ["CardKeeper", "SealedShelf", "OpenBox", "PegScout", "VanFan", "RedShelf"];
const today = () => new Date().toDateString();
let st = {};
try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
st = { cards:{}, queue:null, points:0, credit:st.matches || 0, waiting:{}, approved:[], owed:0, day:"", daily:"", got:{}, history:[], until:0, streak:0, cur:null, problems:[], news:[], paid:{}, featured:null, ...st };
const pack = (from, n, better) => ({ from, n, better:!!better });
if (!st.queue) st.queue = Array.from({ length:st.packs ?? CFG.starter }, () => pack("Starter", CFG.starterSize));
delete st.packs; delete st.matches;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const freshDay = () => ({ verify:0, correct:0, done:0 });
const roll = () => {
  if (st.day !== today()) { st.day = today(); st.got = {}; }
  st.got = { ...freshDay(), ...st.got };
  if (st.daily === today()) return;
  const days = st.daily ? Math.min(CFG.dailyDays, Math.max(1, Math.round((new Date(today()) - new Date(st.daily)) / DAY))) : 1;
  const room = CFG.dailyPacks * CFG.dailyDays - st.queue.filter(p => p.from === "Daily").length;
  for (let i = 0; i < Math.min(room, days * CFG.dailyPacks); i++) st.queue.push(pack("Daily", Math.random() < .5 ? 1 : 2));
  st.daily = today(); keep();
};
const tell = t => { st.news = [t, ...st.news].slice(0, 4); };
const UI = { shown:60, badges:"all", page:"home", pack:[], title:"", meta:{}, torn:false, at:0, dir:[], ans:{}, result:null };
// ---- cards ----
const isProto = c => c.special.includes("prototype");
const tierOf = c => isProto(c) ? "p" : Math.max(1, Math.min(5, Math.floor(c.dia)));
let pools = null;
const poolOf = t => { if (!pools) { pools = {}; CATALOG.forEach(c => { if (!c.unconfirmed) (pools[tierOf(c)] = pools[tierOf(c)] || []).push(c.id); }); } return pools[t] || pools[1] || []; };
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const weight = Object.fromEntries(CFG.odds);
function fromOdds(odds) { let r = Math.random() * 100; for (const [t, p] of odds) { if (r < p) return pickOne(poolOf(t)); r -= p; } return pickOne(poolOf(odds[odds.length - 1][0])); }
const boosted = () => { const o = CFG.odds.map(([t, p]) => [t, t === "p" || t >= 3 ? p * CFG.better : p]); o[o.length - 1][1] = 100 - o.slice(0, -1).reduce((a, x) => a + x[1], 0); return o; };
// s = how many copies came from starter packs: those can't be traded (trade.js). Copies from before 2026-12-31 weren't counted, so they can.
const add = (id, starter) => { const x = st.cards[id] || {}; st.cards[id] = { n:(x.n || 0) + 1, at:Date.now(), ...(x.s || starter ? { s:(x.s || 0) + (starter ? 1 : 0) } : {}) }; };
// ---- sets: a mini-set or 5-pack of one year, and a mainline case. Complete = one of every casting in it, any version. ----
let idx = null;
function sets() {
  if (idx) return idx;
  const all = new Map(), of = new Map(), years = {};
  const put = (key, info, c) => { let s = all.get(key); if (!s) all.set(key, s = { key, ...info, casts:new Map(), five:0, total:0 }); const k = c.castingId || c.casting; if (!s.casts.has(k)) s.casts.set(k, []); s.casts.get(k).push(c.id); s.total++; if (c.productLine === "5-Pack") s.five++; };
  CATALOG.forEach(c => {
    if (c.unconfirmed || isProto(c) || !+c.year) return;
    years[c.year] = (years[c.year] || 0) + 1;
    if (c.miniKey) put(`m|${c.year}|${c.miniKey}`, { type:"mini", name:c.miniKey, year:+c.year }, c);
    if (c.productLine === "Mainline") [c.caseLetter, ...c.alsoInCases].filter(Boolean).forEach(l => put(`c|${c.year}|${l}`, { type:"case", name:`Case ${l}`, year:+c.year }, c));
  });
  all.forEach((s, key) => {
    if (s.type === "mini" && (s.casts.size < CFG.setSize[0] || s.casts.size > CFG.setSize[1])) return void all.delete(key);
    if (s.type === "mini" && s.five * 2 > s.total) s.type = "five";
    s.casts.forEach(ids => ids.forEach(id => { if (!of.has(id)) of.set(id, []); of.get(id).push(key); }));
  });
  return idx = { all, of, years };
}
const title = s => `${s.year} ${s.name}${s.type === "five" && !/5[- ]?pack/i.test(s.name) ? " 5-pack" : ""}`;
const haveIn = (s, owned) => [...s.casts.values()].filter(ids => ids.some(id => owned.has(id))).length;
const owned = () => new Set(Object.keys(st.cards));
// The season's featured sets: the same for everyone, picked from the newest two years that have them.
const seasonKey = () => { const d = new Date(); return `${d.getFullYear()}-${Math.floor(d.getMonth() / 2) + 1}`; };
const hash = t => [...t].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
function featured() {
  const key = seasonKey(), X = sets();
  if (st.featured && st.featured.season === key && st.featured.keys.every(k => X.all.has(k))) return st.featured.keys.map(k => X.all.get(k));
  const keys = [];
  Object.entries(CFG.featured).forEach(([type, n]) => {
    const list = [...X.all.values()].filter(s => s.type === type && s.year <= new Date().getFullYear()), top = Math.max(0, ...list.map(s => s.year));
    list.filter(s => s.year >= top - 1).sort((a, b) => hash(key + a.key) - hash(key + b.key)).slice(0, n).forEach(s => keys.push(s.key));
  });
  st.featured = { season:key, keys }; keep(); return keys.map(k => X.all.get(k));
}
// one casting of a set, then one of its versions, with rarer versions (a TH in a case) coming up less
function fromCast(ids) { const w = ids.map(id => weight[tierOf(byId[id])] || 1); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < ids.length; i++) { if (r < w[i]) return ids[i]; r -= w[i]; } return ids[0]; }
function draw(odds) {
  if (Math.random() < CFG.featuredShare) { const casts = featured().flatMap(s => [...s.casts.values()]); if (casts.length) return fromCast(pickOne(casts)); }
  return fromOdds(odds);
}
function aimed(have) {      // a missing car from the unfinished set you're closest to completing
  const X = sets(), touched = new Set([...have].flatMap(id => X.of.get(id) || []));
  const best = [...touched].map(k => X.all.get(k)).map(s => ({ s, n:haveIn(s, have) })).filter(x => x.n < x.s.casts.size && !st.paid[x.s.key])
    .sort((a, b) => b.n / b.s.casts.size - a.n / a.s.casts.size || (a.s.casts.size - a.n) - (b.s.casts.size - b.n))[0];
  return best ? fromCast(pickOne([...best.s.casts.values()].filter(ids => !ids.some(id => have.has(id))))) : null;
}
function cardsFor(p) {
  if (p.from !== "Set") return Array.from({ length:p.n }, () => draw(p.better ? boosted() : CFG.odds));
  const have = owned(), got = [], one = aimed(have);
  if (one) { got.push(one); have.add(one); }
  for (let tries = 0; got.length < p.n && tries < 500; tries++) { const id = draw(boosted()); if (!have.has(id)) { got.push(id); have.add(id); } }
  return got;
}
function complete(ids) {      // pays each finished set once, however the cards arrived
  const X = sets(), have = owned();
  [...new Set(ids.flatMap(id => X.of.get(id) || []))].forEach(k => {
    const s = X.all.get(k); if (st.paid[k] || haveIn(s, have) < s.casts.size) return;
    st.paid[k] = Date.now(); st.queue.unshift(pack("Set", CFG.setPack, true));
    tell(`You completed ${esc(title(s))}${s.type === "case" ? " and earned its badge" : ""}. A set pack is waiting.`);
  });
}
function reveal(ids, name, meta) {
  UI.pack = ids.map(id => { const fresh = !st.cards[id]; add(id, meta && meta.from === "Starter"); return { id, fresh }; }); UI.title = name; UI.meta = meta; UI.torn = false; UI.at = 0; UI.dir = []; complete(ids); keep(); render(); ovStack.length = 0; openOverlay("vpack"); $("#ovbox").scrollTop = 0;
}
const packName = p => `${p.from} pack`;
function openPack() { roll(); const p = st.queue.shift(); if (p) reveal(cardsFor(p), packName(p), p); }
function openBox(i) { const [name, cost, odds] = CFG.boxes[i]; if (st.points < cost) return; st.points -= cost; reveal([fromOdds(odds)], `${name} box`, { from:"Box", n:1 }); }
const real = c => cardHTML(c, true).replace(/<span class="stat [gw]">.*?<\/span>/, "").replace(/data-status="\w+"/, 'data-status="none"').replace(/aria-pressed="\w+"/, 'aria-pressed="false"');      // a real car's card, without your garage marks: used in reviews
const face = c => real(c).replace('<div class="in">', '<span class="vmark" title="Virtual card">V</span><div class="in">');      // your virtual cards only
const vtile = (id, note) => `<div class="vtile"><button class="vwrap" data-virt="card" data-arg="${esc(id)}">${face(byId[id])}</button>${note ? `<small>${note}</small>` : ""}</div>`;
// ---- verifying earns packs ----
const earns = n => n <= 10 || (n <= 100 ? (n - 10) % 5 === 0 : (n - 100) % 10 === 0);
function nextPackIn(n) { let k = 1; while (!earns(n + k)) k++; return k; }
function sync() {
  roll(); let changed = false;
  const V = window.EMBER_VERIFY, live = new Set();
  coll.garages.forEach(g => Object.entries(g.items).forEach(([id, it]) => { if (it.status === "garage" && it.verified && byId[id] && (it.verifiedAt || (V && V.photo(id)))) live.add(id); }));
  live.forEach(id => { if (!st.waiting[id] && !st.approved.includes(id)) { st.waiting[id] = Date.now(); changed = true; } });
  Object.keys(st.waiting).forEach(id => {
    if (!live.has(id)) { delete st.waiting[id]; changed = true; return; }
    if (Date.now() - st.waiting[id] < CFG.reviewWait) return;
    delete st.waiting[id]; st.approved.push(id); changed = true;
    if (earns(st.approved.length)) { st.owed++; tell(`${nameOf(byId[id])} passed review and earned a pack.`); } else tell(`${nameOf(byId[id])} passed review.`);
  });
  const give = Math.min(st.owed, CFG.verifyPerDay - (st.got.verify || 0));
  if (give > 0) { st.owed -= give; for (let i = 0; i < give; i++) st.queue.push(pack("Verify", Math.random() < CFG.verifyThree ? 3 : 2)); st.got.verify += give; changed = true; }
  if (st.until && Date.now() >= st.until) { endOut("Your review timeout has ended."); changed = true; }
  if (changed) keep();
  return changed;
}
// ---- reviewing ----
const out = () => st.until > Date.now();
const endOut = msg => { st.until = 0; st.streak = 0; st.history = []; tell(msg); };
const left = () => { roll(); return Math.max(0, (out() ? CFG.perDayOut : CFG.perDay) - st.got.done); };
const accuracy = () => { const all = st.history.reduce((t, h) => t + h.w, 0); return all ? Math.round(st.history.reduce((t, h) => t + h.ok * h.w, 0) / all * 100) : 100; };
const judged = () => st.history.length >= CFG.minJudged;
const warned = () => judged() && accuracy() < CFG.warn;
const simVote = truth => { const r = Math.random(); return r < .92 ? truth : r < .97 ? "unsure" : truth === "yes" ? "no" : "yes"; };
function makeItem() {
  const cars = CATALOG.filter(c => c.imageFile && !isProto(c) && !c.unconfirmed && c.dia <= 3), claim = pickOne(cars);
  const bad = Math.random() < .3 ? pickOne(["car", "object", "screen"]) : "", ref = Math.floor(Math.random() * OBJECTS.length);
  const near = cars.filter(c => c.body === claim.body && c.casting !== claim.casting);
  return { claim:claim.id, shown:bad === "car" ? pickOne(near.length ? near : cars.filter(c => c.casting !== claim.casting)).id : claim.id,
    ref, obj:bad === "object" ? (ref + 1 + Math.floor(Math.random() * (OBJECTS.length - 1))) % OBJECTS.length : ref, screen:bad === "screen",
    truth:bad ? "no" : "yes", test:Math.random() < (out() ? .5 : .2), owner:pickOne(NAMES) };
}
const count = (v, x) => v.filter(y => y === x).length;
function answer() {
  const it = st.cur, a = UI.ans; if (!it || [0, 1, 2].some(i => !a[i])) return;
  const mine = [a[0], a[1], a[2]].includes("no") ? "no" : [a[0], a[1], a[2]].includes("unsure") ? "unsure" : "yes", timedOut = out();
  // who counts: you and two others, or three others while you are in a timeout. A split brings two more.
  const votes = Array.from({ length:timedOut ? 3 : 2 }, () => simVote(it.truth)); if (!timedOut) votes.push(mine);
  let final = count(votes, "yes") === 3 ? "approved" : count(votes, "no") === 3 ? "rejected" : "";
  if (!final) { votes.push(simVote(it.truth), simVote(it.truth)); final = count(votes, "yes") >= 4 ? "approved" : "developer"; }
  if (final !== "approved" && !it.test) st.problems = [{ ...it, votes }, ...st.problems].slice(0, 20);
  const maj = it.test ? it.truth : count(votes, "yes") > count(votes, "no") ? "yes" : count(votes, "no") > count(votes, "yes") ? "no" : "";
  const ok = mine === "unsure" || !maj ? null : mine === maj ? 1 : 0;
  let credit = false, note = "";
  st.got.done++;
  if (ok !== null) { st.history = [...st.history, { ok, w:it.test ? 2 : 1 }].slice(-CFG.window); }
  if (ok && st.got.correct < CFG.correctPerDay) { st.got.correct++; st.credit++; credit = true; }
  if (timedOut && it.test && ok !== null) { st.streak = ok ? st.streak + 1 : 0; if (st.streak >= CFG.streakOut) { endOut("Your test photos were all right, so your timeout ended early."); note = "Your timeout is over."; } }
  else if (!timedOut && judged() && accuracy() < CFG.out) {
    const n = new Date(), seasonEnd = new Date(n.getFullYear(), n.getMonth() - n.getMonth() % 2 + 2, 1).getTime();
    st.until = Math.max(seasonEnd, Date.now() + CFG.outDays * DAY); st.streak = 0; note = "You are now in a review timeout.";
  }
  UI.result = { mine, final, ok, credit, note, test:it.test, counted:!timedOut }; UI.ans = {}; st.cur = null; keep(); render();
}
const standing = () => {
  if (out()) return `<div class="socnote warn"><span><b>Review timeout until ${new Date(st.until).toLocaleDateString("en-US", { month:"short", day:"numeric" })}.</b> Your votes don't count, but correct answers still earn. Get ${CFG.streakOut} test photos right in a row to end it early (${st.streak} so far).</span></div>`;
  if (judged() && accuracy() < CFG.warn) return `<div class="socnote warn"><span><b>Careful.</b> Your recent accuracy is ${accuracy()}%. Below ${CFG.out}% you get a timeout.</span></div>`;
  return "";
};
const QS = ["Is it the same car as the card?", "Is their reference object in the photo?", "Is it a real photo, not a screen or a printed picture?"];
const shot = (car, obj, screen) => `<div class="vshot${screen ? " screen" : ""}">${car ? `<img src="${esc(ASSETS.wikiPhotos.url(byId[car].imageFile))}" alt="Their car" referrerpolicy="no-referrer" data-name="${nameOf(byId[car])}" onerror="this.outerHTML='<b class=vname>'+this.dataset.name+'</b>'">` : ""}<span>${OBJECTS[obj][0]}<small>${OBJECTS[obj][1]}</small></span></div>`;
function rReview() {
  const el = $("#ovbody"), head = `<h2>Review</h2><p class="demo">Pretend version: made-up people and drawn objects.</p>${standing()}`;
  if (UI.result) { const r = UI.result; el.innerHTML = `<div class="socpop narrow">${head}
    <h3>${r.ok === 1 ? "✓ You matched" : r.ok === 0 ? "✗ You didn't match" : "No score for this one"}</h3>
    <p>${r.test ? "This was a test photo with a known answer." : r.final === "approved" ? "The car was approved." : r.final === "rejected" ? "All reviewers said no, so it goes to the developer to confirm." : "The reviewers disagreed, so it goes to the developer."}${r.counted ? "" : " Your vote didn't count."}</p>
    ${r.credit ? `<p><b>+1 credit</b> (${st.credit} now)</p>` : r.ok ? `<p class="muted">Today's ${CFG.correctPerDay} credits are already earned.</p>` : ""}${r.note ? `<p><b>${r.note}</b></p>` : ""}
    <div class="dact stack">${left() ? '<button class="pill-btn primary" data-virt="next">Next one</button>' : "<p class='muted'>That's all for today.</p>"}</div></div>`; return; }
  if (!left()) { el.innerHTML = `<div class="socpop narrow">${head}<p>That's all for today. Come back tomorrow.</p></div>`; return; }
  if (!st.cur) { st.cur = makeItem(); keep(); }
  const it = st.cur, c = byId[it.claim];
  if (!c || !byId[it.shown]) { st.cur = null; return rReview(); }
  el.innerHTML = `<div class="socpop narrow">${head}<p class="muted">${left()} left today · owner's name is hidden</p>
    <div class="vrev"><figure><div class="vclaim">${real(c)}</div><figcaption>The card they claim</figcaption></figure>
    <figure>${shot("", it.ref, false)}<figcaption>Their reference photo</figcaption></figure></div>
    <figure class="vbig">${shot(it.shown, it.obj, it.screen)}<figcaption>Their verification photo</figcaption></figure>
    ${QS.map((q, i) => `<div class="vq"><p>${q}</p><div class="seg wide">${["yes", "no", "unsure"].map(v => `<button data-virt="ans" data-arg="${i}:${v}" aria-pressed="${UI.ans[i] === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>`).join("")}
    <div class="dact stack"><button class="pill-btn primary" data-virt="send" ${[0, 1, 2].some(i => !UI.ans[i]) ? "disabled" : ""}>Send review</button></div></div>`;
}
function rProblems() {      // developer only: rejected and split cases, your word is final
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Problem cases</h2><p class="demo">Developer view. Pretend cases.</p>${st.problems.map((p, i) => byId[p.claim] && byId[p.shown] ? `<section class="socbox"><div class="vrev"><figure><div class="vclaim">${real(byId[p.claim])}</div><figcaption>Claimed</figcaption></figure><figure>${shot(p.shown, p.obj, p.screen)}<figcaption>Photo · reference was ${OBJECTS[p.ref][1].toLowerCase()}</figcaption></figure></div>
    <p class="muted">${count(p.votes, "yes")} yes · ${count(p.votes, "no")} no · ${count(p.votes, "unsure")} unsure</p><div class="dact"><button class="pill-btn" data-virt="rule" data-arg="${i}">Approve</button><button class="pill-btn" data-virt="rule" data-arg="${i}">Reject</button></div></section>` : "").join("") || "<p class='muted'>Nothing to decide.</p>"}</div>`;
}
// ---- popups ----
const LOOK = { Starter:"teal", Daily:"ember", Verify:"green", Review:"violet", Set:"gold", Prize:"blue", Rank:"red", Box:"steel", Test:"steel" };
// Your own pictures (assets/virtual, see the README there) replace the drawn ones. Looked for once when the app opens.
const ART = {};
["starter", "daily", "verify", "review", "set", "prize", "rank", "box"].map(n => "pack-" + n).concat("card-back", ["boards", "review", "cards", "shop", "sets", "help"].map(n => "tile-" + n), [1, 2, 3, 4, 5].map(n => "box-" + n))
  .forEach(n => { if (!artOk(`assets/virtual/${n}.png`)) return; const i = new Image(); i.onload = () => { ART[n] = i.src; try { if (state.view === "virtual" && !ov) render(); } catch (e) {} }; i.src = `./assets/virtual/${n}.png`; });
const pic = n => ART[n] ? `<img class="vart" src="${ART[n]}" alt="">` : "";
const art = (from, n, better, cls = "") => { const mine = pic("pack-" + from.toLowerCase());
  return mine ? `<span class="pk mine ${from === "Box" ? "isbox" : ""} ${cls}">${mine}</span>`
    : `<span class="pk ${LOOK[from] || "steel"} ${from === "Box" ? "isbox" : ""} ${cls}"><i class="pk-top"></i><span class="pk-body"><small>EMBER</small><b>${from === "Box" ? "POINT BOX" : from.toUpperCase()}</b><em>${n} ${n === 1 ? "CARD" : "CARDS"}</em>${better ? "<u>BETTER ODDS</u>" : ""}</span><i class="pk-bot"></i></span>`; };
const back = () => pic("card-back") || "<span>V</span>";
// Opening: the sealed pack first. Then the cards sit in a stack; the top one turns over, and a tap or a swipe sends it aside. At the end, all of them together.
const note = p => p.fresh ? "NEW" : "You had this one";
function rPack() {
  const m = UI.meta, el = $("#ovbody");
  if (!UI.torn) { el.innerHTML = `<div class="socpop vstage"><h2>${esc(UI.title)}</h2><button class="vpackbtn" data-virt="tear" aria-label="Open the pack">${art(m.from, m.n, m.better, "big")}</button><p class="vtap">Tap to open</p></div>`; return; }
  if (UI.at >= UI.pack.length) { el.innerHTML = `<div class="socpop vstage"><h2>${esc(UI.title)}</h2><div class="vdeal n${Math.min(UI.pack.length, 3)}">${UI.pack.map(p => `<div class="got t${tierOf(byId[p.id])}"><button class="vfront" data-virt="card" data-arg="${esc(p.id)}">${face(byId[p.id])}<small>${note(p)}</small></button></div>`).join("")}</div>
      <div class="vbtns">${st.queue.length ? `<button class="gbtn" data-virt="open">Open next (${st.queue.length})</button>` : ""}<button class="gbtn alt" data-virt="done">Done</button></div></div>`; return; }
  el.innerHTML = `<div class="socpop vstage"><h2>${esc(UI.title)}</h2><button class="vstack" data-virt="swipe" aria-label="Next card">${UI.pack.map(p => `<span class="sc t${tierOf(byId[p.id])}"><span class="vback">${back()}</span><span class="vfront">${face(byId[p.id])}</span></span>`).join("")}</button>
    <p class="vnote" aria-live="polite"></p><p class="vtap">Tap or swipe for the next card</p>${UI.pack.length > 1 ? '<div class="vbtns"><button class="gbtn alt" data-virt="all">Skip to all</button></div>' : ""}</div>`;
  layStack();
}
// Where each card of the stack sits. Only classes and positions change here, so nothing replays.
function layStack() {
  [...document.querySelectorAll("#ovbody .sc")].forEach((c, i) => { const k = i - UI.at;
    c.classList.toggle("gone", k < 0); c.style.zIndex = 50 - i; c.style.opacity = k < 0 || k > 3 ? 0 : 1;
    c.style.transform = k < 0 ? `translateX(${(UI.dir[i] || -1) * 130}%) rotate(${(UI.dir[i] || -1) * 14}deg)` : `translateY(${Math.min(k, 3) * 9}px) scale(${1 - Math.min(k, 3) * .035})`;
    if (k === 0) c.classList.add("up"); });
  const n = document.querySelector("#ovbody .vnote"); if (n) n.textContent = `${UI.at + 1} of ${UI.pack.length} · ${note(UI.pack[UI.at])}`;
}
function nextCard(dir) {
  if (UI.at >= UI.pack.length) return;
  UI.dir[UI.at] = dir; UI.at++;
  if (UI.at < UI.pack.length) return layStack();
  const c = document.querySelectorAll("#ovbody .sc")[UI.at - 1]; if (c) { c.style.opacity = 0; c.style.transform = `translateX(${dir * 130}%) rotate(${dir * 14}deg)`; }
  setTimeout(() => { if (ov && ov.type === "vpack") renderOverlay(); }, 280);
}
let drag = null, dragged = false;
document.addEventListener("pointerdown", e => { const s = e.target.closest && e.target.closest(".vstack"); dragged = false; if (!s) return; const c = s.querySelectorAll(".sc")[UI.at]; if (!c) return;
  drag = { x:e.clientX, c, id:e.pointerId, dx:0 }; try { s.setPointerCapture(e.pointerId); } catch (err) {} });
document.addEventListener("pointermove", e => { if (!drag || e.pointerId !== drag.id) return; drag.dx = e.clientX - drag.x; if (Math.abs(drag.dx) < 8) return; dragged = true;
  drag.c.classList.add("held"); drag.c.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 22}deg)`; });
const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; d.c.classList.remove("held"); if (!dragged) return;
  if (e.type === "pointerup" && Math.abs(d.dx) > 60) nextCard(Math.sign(d.dx)); else layStack(); };
document.addEventListener("pointerup", drop); document.addEventListener("pointercancel", drop);
// The same popup as a real car, to look only: the card keeps its V corner, and nothing can be added to a collection from it.
function rOne(id) {
  const c = byId[id], have = (st.cards[id] || {}).n || 0, t = tierOf(c);
  rCar(c, { card:face(c), other:x => `<div data-virt="card" data-arg="${esc(x.id)}">${cardHTML(x)}</div>`,
    top:`<p class="muted"><b>Virtual card.</b> ${have ? `You have ${have}.` : "You don't have this one."} It never counts as a real car.</p>
      ${have ? `<div class="dact"><button class="pill-btn" data-virt="recycle" data-arg="${esc(id)}">Recycle one for ${CFG.recycle[t]} ${CFG.recycle[t] === 1 ? "point" : "points"}</button></div>` : ""}` });
}
function rSet(key) {
  const s = sets().all.get(key), have = owned();
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(title(s))}</h2><p class="muted">${haveIn(s, have)} of ${s.casts.size}. Any version of a car counts.</p><div class="grid vgrid">${[...s.casts.values()].map(ids => {
    const mine = ids.find(id => have.has(id)); return `<div class="${mine ? "" : "vmissing"}">${vtile(mine || ids[0], mine ? "Have" : "Missing")}</div>`; }).join("")}</div></div>`;
}
// ---- badges ----
const YEAR_STEPS = [25, 50, 75, 100];
function badges(have) {
  const X = sets(), done = { mini:0, five:0, case:[] }, byYear = {};
  [...new Set([...have].flatMap(id => X.of.get(id) || []))].forEach(k => { const s = X.all.get(k); if (haveIn(s, have) < s.casts.size) return; if (s.type === "case") done.case.push(title(s)); else done[s.type]++; });
  have.forEach(id => { const c = byId[id]; if (c && !c.unconfirmed && !isProto(c) && +c.year) byYear[c.year] = (byYear[c.year] || 0) + 1; });
  const years = Object.entries(byYear).map(([y, n]) => [y, YEAR_STEPS.filter(p => n * 100 >= X.years[y] * p).pop()]).filter(x => x[1]);
  return { ...done, years };
}
function badgeBox(name, have, real) {
  const b = badges(have), chips = [...b.case.map(t => `${t}`), ...b.years.map(([y, p]) => `${y} · ${p}%`), ...(b.mini ? [`${b.mini} mini-${b.mini === 1 ? "set" : "sets"}`] : []), ...(b.five ? [`${b.five} ${b.five === 1 ? "5-pack" : "5-packs"}`] : [])];
  return `<p class="vbh">${name}</p>${chips.length ? `<div class="vbadges">${chips.map(t => `<span class="vbadge${real ? " real" : ""}">${esc(t)}</span>`).join("")}</div>` : '<p class="muted">None yet.</p>'}`;
}
const realCars = () => new Set(coll.garages.flatMap(g => Object.entries(g.items).filter(([id, it]) => byId[id] && it.status === "garage" && it.verified).map(([id]) => id)));
// ---- the Virtual tab: a home screen with the pack in the middle, and a screen each for the boards, the shop, sets and help ----
const PAGES = { boards:"Boards", shop:"Shop", sets:"Sets", help:"How it works" };
const tile = (page, name, note, badge) => `<button class="vmode m-${page}" data-virt="page" data-arg="${page}">${pic("tile-" + page) || '<i aria-hidden="true"></i>'}<b>${name}</b><small>${note}</small>${badge ? `<u>${badge}</u>` : ""}</button>`;
function home(have) {
  const next = st.queue[0], wait = Object.keys(st.waiting).length, B = window.EMBER_VBOARD, place = B && B.place(), more = st.queue.length - 1, done = featured().filter(s => st.paid[s.key]).length;
  return `${B ? B.banner() : ""}
    <div class="vpurse"><span><b>${Object.keys(st.cards).length}</b>cards</span><span><b>${st.points}</b>points</span><span><b>${st.credit}</b>credits</span></div>
    <div class="vshelf">${next ? `<button class="vpackbtn" data-virt="open" aria-label="Open ${esc(packName(next))}">${more > 1 ? art(st.queue[2].from, st.queue[2].n, st.queue[2].better, "behind two") : ""}${more > 0 ? art(st.queue[1].from, st.queue[1].n, st.queue[1].better, "behind") : ""}${art(next.from, next.n, next.better, "big float")}</button><p><b>${st.queue.length}</b> ${st.queue.length === 1 ? "pack" : "packs"} ready · tap to open</p>`
      : `<span class="vempty">No packs right now</span><p>${CFG.dailyPacks} free packs arrive every day.</p>`}</div>
    <div class="vmodes">${tile("boards", "Boards", place ? `${place} this week` : "Virtual ladder")}
      <button class="vmode m-review" data-virt="review">${pic("tile-review") || '<i aria-hidden="true"></i>'}<b>Review</b><small>${left()} waiting</small>${left() ? `<u>${left()}</u>` : ""}</button>
      <button class="vmode m-cards" data-virt="garage">${pic("tile-cards") || '<i aria-hidden="true"></i>'}<b>My cards</b><small>${Object.keys(st.cards).length} collected</small></button>
      ${tile("shop", "Shop", "Boxes and packs", CFG.boxes.filter(x => st.points >= x[1]).length || st.credit >= CFG.smallCost ? "!" : "")}
      ${tile("sets", "Sets", `${done} of ${featured().length} featured`)}${tile("help", "How it works", "Odds and rules")}${window.EMBER_TRADE ? window.EMBER_TRADE.hubBtn("vmode m-trade") : ""}</div>
    ${out() || warned() ? standing() : ""}${st.news[0] ? `<p class="vnews">${st.news[0]}</p>` : ""}${wait || st.owed ? `<p class="muted">${wait ? `${wait} verified ${wait === 1 ? "car is" : "cars are"} waiting for review. ` : ""}${st.owed ? `${st.owed} more ${st.owed === 1 ? "pack comes" : "packs come"} tomorrow.` : ""}</p>` : ""}`;
}
function shop() {
  const redeem = (kind, cost, size, better) => `<button class="vitem" data-virt="redeem" data-arg="${kind}" ${st.credit >= cost ? "" : "disabled"}>${art("Review", size, better, "small")}<b>${cost} credits</b></button>`;
  return `<div class="vpurse"><span><b>${st.points}</b>points</span><span><b>${st.credit}</b>credits</span></div>
    <h4>Review packs</h4><p class="muted">Correct reviews give credits. ${st.got.correct} of ${CFG.correctPerDay} earned today.</p><div class="vitems">${redeem("small", CFG.smallCost, CFG.smallSize, false)}${redeem("big", CFG.bigCost, CFG.bigSize, true)}</div>
    <h4>Point boxes</h4><p class="muted">One random card. Recycle cards to get points.</p><div class="vitems">${CFG.boxes.map(([name, cost], i) => `<button class="vitem" data-virt="box" data-arg="${i}" ${st.points >= cost ? "" : "disabled"}>${pic("box-" + (i + 1)) || `<span class="vbox b${i}">◆</span>`}<small>${name}</small><b>${cost} points</b></button>`).join("")}</div>`;
}
function setsPage(have) {
  return `<p class="muted">Featured this season. About 1 card in 4 comes from these.</p>${featured().map(s => { const got = haveIn(s, have); return `<button class="vsetrow" data-virt="set" data-arg="${esc(s.key)}"><span>${esc(title(s))}</span><em>${st.paid[s.key] ? "✓ " : ""}${got} / ${s.casts.size}</em><span class="tbar"><i style="width:${got / s.casts.size * 100}%"></i></span></button>`; }).join("")}
    <p class="muted">Finishing any mini-set, 5-pack or case gives a set pack.</p>`;
}
const helpPage = () => { const done = st.approved.length; return `<ul class="guidel">
  <li>Chance per card: 1 diamond 55%, 2 diamonds 27%, 3 diamonds 12%, 4 diamonds 4.9%, 5 diamonds 1%, prototype 0.1%. About 1 card in 4 is from a featured set instead.</li>
  <li>${CFG.dailyPacks} free packs every day. They wait up to ${CFG.dailyDays} days.</li>
  <li>Verified cars that pass review earn a pack of 2 or 3: each of the first 10, then every 5th up to 100, then every 10th. ${done} passed so far, next pack in ${nextPackIn(done)} more.</li>
  <li>Correct reviews give credits, up to ${CFG.correctPerDay} a day. Spend ${CFG.smallCost} now or save ${CFG.bigCost} for a bigger pack with better odds.</li>
  <li>Recycle a card for points, then open a point box. Prototypes come from packs only.</li>
  <li>Finish a mini-set, 5-pack or case to get ${CFG.setPack} cards you don't have, with better odds.</li>
  <li>Boards: a separate virtual rank. Weekly boards share the real theme; monthly boards count any card. A card that counted on a weekly board is worth less the next week.</li>
  <li>Review: three people check each car. If they disagree, two more look. Under ${CFG.out}% accuracy means a timeout.${judged() ? ` Yours is ${accuracy()}%.` : ""}</li>
  <li>Trading will be between real players only, once there are accounts.</li></ul>`; };
function view() {
  sync(); const el = $("#virtRoot"), have = owned(), page = PAGES[UI.page] ? UI.page : "home";
  if (page === "boards" && window.EMBER_SIDE && window.EMBER_SIDE.combined()) { UI.page = "home"; return view(); }
  const body = page === "home" ? home(have) : page === "boards" ? window.EMBER_VBOARD.page() : page === "shop" ? shop() : page === "sets" ? setsPage(have) : helpPage();
  el.innerHTML = `<div class="vgame">${page === "home" ? "" : `<div class="vbar"><button class="backbtn" data-virt="page" data-arg="home">&lsaquo; Back</button><h3>${PAGES[page]}</h3></div>`}${body}
    ${DEV && page === "home" ? `<p><button class="linkbtn" data-virt="test">Developer: add 5 packs, 20 credits, 500 points</button> · <button class="linkbtn" data-virt="problems">Problem cases (${st.problems.length})</button> · <button class="linkbtn" data-virt="reset">Reset virtual</button></p>` : ""}</div>`;
}
document.addEventListener("click", e => {
  const m = e.target.closest("[data-virt]"); if (!m) return; e.stopImmediatePropagation(); e.preventDefault();
  const a = m.dataset.virt, arg = m.dataset.arg;
  if (a === "open") return openPack();
  if (a === "page" && arg === "boards" && window.EMBER_SIDE && window.EMBER_SIDE.combined()) return window.EMBER_SIDE.show("virtual");
  if (a === "page") { UI.page = arg; render(); return window.scrollTo(0, 0); }
  if (a === "tear") { m.classList.add("tearing"); setTimeout(() => { UI.torn = true; if (ov && ov.type === "vpack") renderOverlay(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650); return; }
  if (a === "swipe") { if (!dragged) nextCard(-1); dragged = false; return; }
  if (a === "all") { UI.at = UI.pack.length; return renderOverlay(); }
  if (a === "done") { ovStack.length = 0; return closeOverlay(); }
  if (a === "review" && window.EMBER_DEMO) return demoReview();
  if (a === "review") { UI.result = null; UI.ans = {}; return openOverlay("vreview"); }
  if (a === "ans") { const [i, v] = arg.split(":"); UI.ans[i] = v; return renderOverlay(); }
  if (a === "send") { answer(); $("#ovbox").scrollTop = 0; return; }
  if (a === "next") { UI.result = null; renderOverlay(); $("#ovbox").scrollTop = 0; return; }
  if (a === "card") { if (ov) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop }); return openOverlay("vcard", arg); }
  if (a === "more") { UI.shown += 60; return render(); }
  if (a === "garage") { state.gmode = "virtual"; save(); return go("collection"); }
  if (a === "badges") { UI.badges = arg; return render(); }
  if (a === "problems") return openOverlay("vproblems");
  if (a === "rule") { st.problems.splice(+arg, 1); keep(); return render(); }
  if (a === "test") { for (let i = 0; i < 5; i++) st.queue.unshift(pack("Test", 3)); st.credit += 20; st.points += 500; keep(); return render(); }
  if (a === "redeem") { const big = arg === "big", cost = big ? CFG.bigCost : CFG.smallCost; if (st.credit < cost) return; st.credit -= cost; st.queue.unshift(pack("Review", big ? CFG.bigSize : CFG.smallSize, big)); return openPack(); }
  if (a === "box") return openBox(+arg);
  if (a === "set") return openOverlay("vset", arg);
  if (a === "reset") return askConfirm({ title:"Reset virtual cards?", text:"Your virtual cards, packs, points and review record on this device go back to the start.", ok:"Reset", run:() => { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); } });
  if (a === "recycle") {
    const c = byId[arg], t = tierOf(c); ovStack.length = 0; closeOverlay();
    return askConfirm({ title:"Recycle this card?", text:`<b>${nameOf(c)}</b>: one copy is removed and you get ${CFG.recycle[t]} points.`, ok:"Recycle",
      run:() => { const x = st.cards[arg]; if (!x) return; if (--x.n < 1) delete st.cards[arg]; else if (x.s > x.n) x.s = x.n; st.points += CFG.recycle[t]; keep(); render(); } });
  }
}, true);
setInterval(() => { try { if (sync() && !ov && ["virtual", "main"].includes(state.view)) render(); } catch (e) { console.warn("virtual", e); } }, 5000);
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.views.virtual = view;
// DEMO: reviewing isn't ready yet. Tapping Review gives the credits a perfect run through today's reviews would have earned.
function demoReview() {
  const n = left(), add = Math.max(0, Math.min(n, CFG.correctPerDay - st.got.correct));
  st.got.done += n; st.got.correct += add; st.credit += add; keep(); render();
  askConfirm({ notice:true, safe:true, ok:"OK", run:() => {}, title:"Review is still being built",
    text:add ? `In the meantime you got the credits you'd have earned by reviewing all of today's cars: <b>+${add} ${add === 1 ? "credit" : "credits"}</b> (${st.credit} now).` : `You already have today's review credits (${st.credit} now). Come back tomorrow for more.` });
}
Object.assign(E.overlays, { vreview:rReview, vpack:rPack, vcard:rOne, vproblems:rProblems, vset:rSet });
// For the Garage tab and the profile.
const boards = () => window.SOC_SEASON ? `<p class="vbh">Real boards</p>${window.SOC_SEASON.trophies()}` : "";
const badgesHTML = which => `${which === "real" ? "" : badgeBox("Virtual", owned())}${which === "virtual" ? "" : badgeBox("Real (verified cars)", realCars(), true) + boards()}`;
const badgePage = () => `<div class="seg wide">${[["all", "All"], ["virtual", "Virtual"], ["real", "Real"]].map(([k, t]) => `<button data-virt="badges" data-arg="${k}" aria-pressed="${UI.badges === k}">${t}</button>`).join("")}</div>
  <section class="box nbox">${badgesHTML(UI.badges)}<p class="muted">Finish a mini-set, 5-pack, mainline case or part of a year to earn a badge. Virtual badges come from virtual cards, real ones from verified cars and your boards.</p></section>`;
window.EMBER_VIRTUAL = { state:() => st, keep, face, give:(from, n, better) => st.queue.unshift(pack(from, n, better)), waiting:() => { sync(); return left(); }, CFG, badgesHTML, badgePage,
  owned:() => Object.keys(st.cards).filter(id => byId[id]).sort((a, b) => st.cards[b].at - st.cards[a].at),
  tile:id => vtile(id, st.cards[id].n > 1 ? `×${st.cards[id].n}` : ""), shown:() => UI.shown, resetShown:() => { UI.shown = 60; },
  // trade.js: one copy of each card in give leaves (a starter copy is never the one that goes), each card in get arrives as a tradeable copy
  trade:(give, get) => { give.forEach(id => { const x = st.cards[id]; if (!x) return; if (--x.n < 1) delete st.cards[id]; else if (x.s > x.n) x.s = x.n; }); get.forEach(id => add(id)); complete(get); keep(); } };
})();
