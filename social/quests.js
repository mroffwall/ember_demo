// Project Ember: SOLO EXTRAS. Three things that only touch your Solo rank, never a team's:
//   1. Just for you: 2 personal challenges every 3 days. Nobody else sees them.
//   2. Season quest: one board of 1,000 players for the whole season. You enter cars; cars that fit the quest's mini themes earn stacking bonuses.
//   3. Rewards from the quest (boosts and lives), used in the NEXT season.
// What each quest is about: season-plan.js. The numbers: CFG below. Saved with the season data (season.js calls in here when boards close).
(function () {
const X = window.SOC, Z = window.SOC_SEASON, H = Z.help, DAY = 864e5;
const CFG = {
  personalDays:3, easy:{ cars:2, pts:3 }, hard:{ cars:3, pts:6 },     // hand in this many cars for this many rank points
  board:1000, minCars:5,                                             // players on the quest board; cars you must enter to get a reward
  cars:[15, 18, 21, 24, 27, 30],                                         // cars you can enter, by the rank you START the season with (you only face players of that rank)
  bonus:[0, 2, 5, 10],                                               // extra quest points for a car that fits 0, 1, 2 or all 3 mini themes
  // Rewards by place. to = last place in the band. boosts = how many boards you can boost, by = how much, weeks = how long you have to set them (0 = all season).
  // lives = losses you can cancel. first = everything earns this much more in the season's first week instead.
  rewards:[
    { to:1,    boosts:5, by:1.5,  weeks:0, lives:1 }, { to:2,   boosts:5, by:1.5,  weeks:7, lives:1 }, { to:3,   boosts:5, by:1.5,  weeks:6, lives:1 },
    { to:10,   boosts:5, by:1.4,  weeks:5, lives:1 }, { to:50,  boosts:4, by:1.35, weeks:5, lives:1 }, { to:100, boosts:4, by:1.25, weeks:4, lives:1 },
    { to:250,  boosts:4, by:1.25, weeks:3, lives:0 }, { to:500, boosts:3, by:1.15, weeks:3, lives:0 }, { to:750, boosts:3, by:1.15, weeks:2, lives:0 },
    { to:1000, boosts:0, by:1,    weeks:0, lives:0, first:1.15 }
  ],
  boostMax:{ month:1, week:3 },      // most boosts that can go on monthly / weekly boards in one season. Challenge and 3 day boards have no limit of their own
  threeBy:1.5                        // a boost put on a 3 day board (the personal challenges) is multiplied by this too
};
const st = () => Z.st(), now = () => Z.now(), plural = H.plural;
const UI = { page:0 }, D = window.EMBER_DEMO;

// ---- rewards you are holding: { from, place, boosts, by, until, lives, firstBy, firstUntil, on:{ boardId:1 } } ----
const rew = () => {
  const r = st().rew || (st().rew = { boosts:0, by:1, until:0, lives:0, firstBy:1, firstUntil:0, on:{} });
  if (!r.used) r.used = {};
  Object.keys(r.on).forEach(b => { if (kindOf(b) === "three" && r.on[b] === 1 && +b.split(":")[1] < cycleOf(now())) delete r.on[b]; });      // nothing was handed in: the boost comes back
  return r;
};
const kindOf = board => board.split(":")[0];
const setBoards = () => Object.keys(rew().on).filter(b => rew().on[b] === 1);      // "spent" ones have already been paid out
const setOn = () => setBoards().length;
// Has this kind of board had all the boosts it may get this season? Returned boosts don't count.
const full = board => { const k = kindOf(board), max = CFG.boostMax[k]; return !!max && (rew().used[k] || 0) + setBoards().filter(b => kindOf(b) === k).length >= max; };
const freeBoosts = () => now() < rew().until ? Math.max(0, rew().boosts - setOn()) : 0;
// How much a win on this board is multiplied. Called when a board closes; use() is called only if the board earned points.
function boostFor(board, end) {
  const r = rew();
  if (r.on[board]) return { by:r.by, label:`your ×${r.by} boost`, use:() => { r.boosts--; r.used[kindOf(board)] = (r.used[kindOf(board)] || 0) + 1; }, done:() => { delete r.on[board]; } };
  return null;
}
const firstWeek = t => t <= rew().firstUntil ? rew().firstBy : 1;
function toggleBoost(board) {
  const r = rew();
  if (r.on[board]) { if (r.on[board] === 1 && now() < r.until) delete r.on[board]; }      // once the time is up a set boost stays where it is, or it would be lost
  else if (freeBoosts() > 0 && !full(board)) r.on[board] = 1;
}
function boostBtn(board) { return window.SOC_TRAY.slots(board); }      // the bolt slots: boost-tray.js
function tags() {
  const r = rew(), t = [];
  if (freeBoosts()) t.push(`${plural(freeBoosts(), `×${r.by} boost`)} until ${H.shortDay(r.until - 1)}`); if (setOn()) t.push(`${plural(setOn(), "boost")} set`);
  if (r.lives) t.push(r.lives === 1 ? "1 life" : `${r.lives} lives`); if (r.firstBy > 1 && now() < r.firstUntil) t.push(`×${r.firstBy} on every win until ${H.shortDay(r.firstUntil - 1)}`);
  return t.map(x => `<span class="tag boost">${x}</span>`).join("");
}
// ---- lives: a loss is taken right away; a life gives it back. So waiting to answer never hides a loss. ----
function lost(label, before, after) {      // before / after = { pts, rank, safe } of your Solo ladder
  const n = before.pts - after.pts; if (n > 0 && rew().lives > 0) st().pending = [...(st().pending || []), { label, n, safe:before.safe, asked:false }];
}
function useLife(i) {
  const p = (st().pending || [])[i], r = rew(); if (!p) return;
  if (r.lives > 0) { r.lives--; const L = st().solo; L.pts += p.n; L.rank = H.rankFor(L.pts, L); L.safe = p.safe; H.log({ scope:"solo", d:p.n, title:"Life used", sub:p.label }, false); }
  st().pending.splice(i, 1); if (!r.lives) st().pending = [];
}
const waiting = () => (st().pending || []).length;
function askLife() { if (waiting() && st().pending.some(p => !p.asked) && !ov) { st().pending.forEach(p => { p.asked = true; }); Z.store(); openOverlay("qlife"); } }
function rLife() {
  const p = st().pending || []; if (!p.length) { $("#ovbody").innerHTML = '<div class="socpop narrow"><h2>All settled</h2><p class="muted">No losses waiting.</p></div>'; return; }
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Use a life?</h2><p>You have <b>${rew().lives === 1 ? "1 life" : `${rew().lives} lives`}</b>. A life cancels a loss.</p>
    ${p.map((x, i) => `<section class="socbox"><p>${esc(x.label)}: you lost <b>${x.n} rank points</b>.</p><div class="dact"><button class="pill-btn primary" data-q="life" data-id="${i}">Use a life, get ${x.n} back</button><button class="pill-btn" data-q="keep" data-id="${i}">Keep my life</button></div></section>`).join("")}
    <p class="muted">Lives expire when the season ends. If you haven't decided by then, they are used on your biggest losses for you.</p></div>`;
}

// ---- 1. Just for you ----
const dayNo = t => { const d = new Date(t); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(2024, 0, 1).getTime()) / DAY); };
const cycleOf = t => D ? Math.floor((t - D.start) / (D.personalDays * DAY)) : Math.floor(dayNo(t) / CFG.personalDays);
const weekLen = D ? D.weekDays : 7;      // days in a boost "week" (the demo runs twice as fast)
const cycleEnd = t => D ? D.start + (cycleOf(t) + 1) * D.personalDays * DAY : new Date(2024, 0, 1 + (cycleOf(t) + 1) * CFG.personalDays).getTime();
const ORI = { JP:"Japanese", DE:"German", US:"American", IT:"Italian", GB:"British" };
const COL = ["Red", "Blue", "Green", "Black", "Orange"], BOD = { "Muscle car":"muscle cars", "Sports car":"sports cars", "Truck":"trucks", "Race car":"race cars", "SUV":"SUVs", "Supercar":"supercars", "Van":"vans" };
const DEC = [1960, 1970, 1980, 1990, 2000, 2010];
function ruleList() {
  const one = [], two = [];
  COL.forEach(c => one.push([`${c.toLowerCase()} cars`, { colors:[c] }])); Object.entries(ORI).forEach(([k, n]) => one.push([`${n} cars`, { origins:[k] }])); Object.entries(BOD).forEach(([k, n]) => one.push([n, { bodies:[k] }]));
  DEC.forEach(y => one.push([`${y}s models (by model year)`, { carMin:y, carMax:y + 9 }])); one.push(["diecasts with 2 or more diamonds", { minDia:2 }], ["diecasts released before 2010", { relMax:2009 }]);
  COL.forEach(c => { Object.entries(ORI).forEach(([k, n]) => two.push([`${c.toLowerCase()} ${n} cars`, { colors:[c], origins:[k] }])); Object.entries(BOD).forEach(([k, n]) => two.push([`${c.toLowerCase()} ${n}`, { colors:[c], bodies:[k] }])); });
  Object.entries(ORI).forEach(([k, n]) => DEC.slice(1).forEach(y => two.push([`${n} cars from the ${y}s`, { origins:[k], carMin:y, carMax:y + 9 }])));
  return { one, two };
}
// Cars already handed in this season can't be handed in again.
const handed = () => { const s = st(), k = H.seasonStart(now()); if (!s.handed || s.handed.season !== k) s.handed = { season:k, ids:{} }; return s.handed.ids; };
const fitting = rule => { const used = handed(); return H.myCars().filter(c => !used[c.id] && X.ruleMatch(c, rule)).sort((a, b) => a.dia - b.dia); };
function personal() {
  const s = st(), cyc = cycleOf(now());
  if (!s.seed) s.seed = 1 + Math.floor(Math.random() * 1e9);      // each person gets their own picks
  if (s.personal && s.personal.cycle === cyc && (s.personal.seed === s.seed || s.personal.items.some(i => i.ids.length))) return s.personal;
  const { one, two } = ruleList(), pick = (list, want, salt) => { const sh = list.slice().sort((a, b) => h32(a[0] + s.seed, salt) - h32(b[0] + s.seed, salt));
    return sh.find(r => fitting(r[1]).length >= want) || sh[0]; };       // something you can do now if possible, else something to hunt for
  const a = pick(one, CFG.easy.cars, 5000 + cyc), b = pick(two, 1, 7000 + cyc);
  s.personal = { cycle:cyc, seed:s.seed, items:[{ name:a[0], rule:a[1], n:CFG.easy.cars, pts:CFG.easy.pts, ids:[] }, { name:b[0], rule:b[1], n:CFG.hard.cars, pts:CFG.hard.pts, ids:[] }] };
  Z.store(); return s.personal;
}
function handIn(i, ids) {
  const it = personal().items[i]; if (!it || it.ids.length || !H.inSeason(st().solo)) return;
  const pool = fitting(it.rule), cars = (ids && ids.length ? pool.filter(c => ids.includes(c.id)) : pool).slice(0, it.n); if (cars.length < it.n) return;
  cars.forEach(c => { handed()[c.id] = 1; }); it.ids = cars.map(c => c.id);
  const r = rew(), board = threeId();
  if (r.on[board] === 1) { r.on[board] = "spent"; r.boosts--; }      // one boost covers both challenges of these 3 days
  it.got = Math.round(it.pts * (r.on[board] ? r.by * CFG.threeBy : firstWeek(now())));
  Z.addPoints(st().solo, it.got, now());
  H.log({ scope:"solo", d:it.got, after:st().solo.pts, rank:st().solo.rank, title:"Just for you", sub:`Handed in ${it.n} ${it.name}` }, false);
}
// Choosing the cars for a hand-in. Lowest diamonds first, so the rare ones are easy to keep.
const HS = { i:0, ids:[], all:false };
function rHand(arg) {
  const i = +arg, it = personal().items[i]; if (!it) return;
  const pool = fitting(it.rule), have = new Set(pool.map(c => c.id)); HS.ids = HS.ids.filter(id => have.has(id));
  const on = new Set(HS.ids), full = on.size >= it.n, list = SOC_PICK.apply("hand", pool, c => c, c => c.dia, "fewest"), show = HS.all ? list.length : 60;
  const chosen = HS.ids.map(id => byId[id]).filter(Boolean);
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>Hand in ${it.n} ${esc(it.name)}</h2>${SOC_INFO.btn("Tap cars to put them in the places, hold one to see its details. Fill for me picks your lowest-diamond cars, so the rare ones stay free. A handed-in car can't be handed in again this season. It isn't worn, and it still counts on every other board.")}</div><p class="pcount">+${it.pts} Solo rank points</p>
    <div class="handbar">${SOC_PICK.slots(chosen, it.n, c => `data-q="hsel" data-id="${c.id}"`)}<div class="hbtns"><button class="pill-btn" data-q="hfill">Fill for me</button>${SOC_PICK.go(on.size === it.n ? "Hand in" : `Hand in · ${on.size} of ${it.n}`, 'data-q="hgo"', on.size === it.n)}</div></div>
    ${pool.length > 12 ? SOC_PICK.tools("hand", { sort:"fewest", count:pool.length }) : ""}
    <div class="grid">${list.slice(0, show).map(c => `<div class="tile ssntile pickt" role="button" tabindex="0" data-q="hsel" data-id="${c.id}" data-info="${c.id}" aria-pressed="${on.has(c.id)}" ${on.has(c.id) || !full ? "" : 'aria-disabled="true"'}>${cardHTML(c, true)}<div class="who">${on.has(c.id) ? "✓ Chosen · " : ""}${H.r2(c.dia)} ◆</div></div>`).join("")}</div>
    ${list.length > show ? `<div class="dact"><button class="pill-btn" data-q="hall">Show all ${list.length}</button></div>` : ""}</div>`;
}
const threeId = () => "three:" + cycleOf(now());
const ready = () => H.inSeason(st().solo) ? personal().items.filter(it => !it.ids.length && fitting(it.rule).length >= it.n).length : 0;
function personalBox() {
  const p = personal(), joined = H.inSeason(st().solo), boost = joined && (p.items.some(it => !it.ids.length) || rew().on[threeId()]) ? boostBtn(threeId()) : "";
  return `<section class="socbox"><p class="muted">New challenge in <b>${H.left(cycleEnd(now()))}</b>.</p>${joined ? "" : '<p class="muted"><b>Join the season first, at the top of this page.</b></p>'}
    <div class="qtwo">${p.items.map((it, i) => { const have = it.ids.length ? it.ids.map(id => byId[id]).filter(Boolean) : fitting(it.rule).slice(0, it.n), done = !!it.ids.length;
      return `<div class="qitem${done ? " done" : ""}"><b>Hand in ${it.n} ${esc(it.name)}</b><span class="ths">${have.map(H.thumb).join("")}</span><span class="muted">${done ? `Done, +${it.got} Solo rank points` : `${have.length} of ${it.n} ready · +${it.pts} Solo rank points${rew().on[threeId()] === 1 ? ` <b class="jfypts">×${H.r2(rew().by * CFG.threeBy)} = +${Math.round(it.pts * rew().by * CFG.threeBy)}</b>` : ""}`}</span>
        ${done ? "" : joined && have.length >= it.n ? SOC_BTN.main("Hand in", `data-q="hand" data-id="${i}"`, true) : SOC_BTN.locked("Hand in", SOC_WHY.real(joined ? { what:"hand-in", n:it.n, have:have.length } : { join:true }), joined ? "Not enough cars" : "Not joined yet")}</div>`; }).join("")}</div>${boost ? `<div class="dact">${boost}</div>` : ""}</section>`;
}

// ---- 2. The season quest ----
const questOf = t => { if (D) return D.plan.quest; const P = Z.PLAN, k = H.dayKey(H.seasonStart(t)).slice(0, 7), th = Z.seasonThemeOf(t); return (P.quests || {})[k] || (th && P.rotation.quests.find(q => q.name === th.quest)) || H.turn(P.rotation.quests, Math.floor(H.monthNo(t) / 2)); };
const fits = (c, q) => q.parts.filter(p => X.ruleMatch(c, p.rule));
const worth = (c, q) => c.dia + CFG.bonus[fits(c, q).length];
const RANKS = CFG.cars.length - 1;
// Your entry. The rank is fixed when the season starts, so moving up later changes neither your car limit nor who you face.
function quest() {
  const s = st(), k = H.seasonStart(now());
  if (!s.quest || s.quest.season !== k) s.quest = { season:k, rank:Math.min(s.solo.rank, RANKS), ids:[], at:0 };
  return s.quest;
}
const itemsFrom = (cars, q, cap, pid) => cars.map(c => ({ c, pid, v:worth(c, q) })).sort((a, b) => b.v - a.v).slice(0, cap).map(i => { const n = fits(i.c, q).length; return { ...i, tag:`${H.r2(i.v)} ◆${n ? ` · fits ${n}` : ""}` }; });
const sum = l => H.r2(l.reduce((a, i) => a + i.v, 0));
function myEntry(q, e) { const own = new Set(H.myCars().map(c => c.id)); return itemsFrom(e.ids.filter(id => own.has(id)).map(id => byId[id]).filter(Boolean), q, CFG.cars[e.rank], "me"); }
const N1 = ["Turbo", "Diesel", "Rusty", "Chrome", "Midnight", "Lucky", "Tiny", "Loose", "Carded", "Vintage", "Speedy", "Dusty", "Neon", "Matte", "Primer", "Sunday", "Garage", "Track", "Canyon", "Desert", "Harbor", "Alpine", "Velvet", "Copper", "Cobalt", "Amber", "Shadow", "Silver", "Golden", "Crimson"],
  N2 = ["Tom", "Kim", "Lee", "Ana", "Max", "Zoe", "Sam", "Ray", "Eva", "Gus", "Ivan", "Nora", "Otto", "Pia", "Quinn", "Remy", "Sol", "Tess", "Uma", "Vince", "Wes", "Xan", "Yuki", "Zed", "Bo", "Cleo", "Dina", "Eli", "Faye", "Hugo", "Iris", "Jude", "Kip", "Lena"];
const cache = {};
function qboard(t = now()) {
  const q = questOf(t), k = H.seasonStart(t), e = st().quest && st().quest.season === k ? st().quest : { rank:Math.min(st().solo.rank, RANKS), ids:[], at:0 }, cap = CFG.cars[e.rank];
  const span = H.seasonStart(t, 1) - k, step = Math.min(10, Math.floor((t - k) / span * 10) + 1), key = [k, e.rank, step].join();
  if (!cache.key || cache.key !== key) {        // made-up players. They enter more cars as the season goes on.
    const two = [], one = [], people = X.people(); const CARS = D ? CATALOG.filter(D.ordinary) : CATALOG; CARS.forEach(c => { const n = fits(c, q).length; if (n > 1) two.push(c); if (n) one.push(c); });
    const rows = people.map(p => { const l = itemsFrom(X.carsOf(p.id), q, D && p.id === "offwall" ? cap - 3 : cap, p.id);   // demo: Mr_Offwall leaves 3 spots empty, so 1st is up for grabs
 return { id:p.id, name:p.name, list:l, total:sum(l), at:h32(p.id, 41) }; });
    for (let i = 0; rows.length < CFG.board - 1; i++) {
      const last = D ? ["Pegs", "Wheels", "Shelf", "Cards", "Garage", "Axle", "Loop", "Track", "Case", "Bin", "Lane", "Aisle", "Box", "Hub", "Ramp", "Gear", "Base", "Tampo", "Fender", "Hood", "Coupe", "Wagon", "Racer", "Hauler", "Drift", "Spoiler", "Chrome", "Paint", "Decal", "Stripe", "Blister", "Hook", "Aisle7", "Lot", "Crate"] : N2, name = N1[i % N1.length] + last[Math.floor(i / N1.length) % last.length] + (D && i >= N1.length * last.length ? Math.floor(i / (N1.length * last.length)) + 1 : ""), seed = 9000 + e.rank * 7 + H.monthNo(t) % 997, skill = h32(name, seed), n = Math.round((3 + (cap * 1.9) * Math.pow(skill, 1.2)) * (.3 + .07 * step)), cars = new Map();
      for (let j = 0; j < n; j++) { const a = h32(name + j, seed + 1), from = a < .12 + .33 * skill && two.length ? two : a < .75 ? one : CARS, c = from[Math.floor(h32(name + ":" + j, seed + 2) * from.length)]; if (c) cars.set(c.id, c); }
      const l = itemsFrom([...cars.values()], q, cap, name); rows.push({ id:"q" + i, name, list:l, total:sum(l), at:h32(name, seed + 3) });
    }
    cache.key = key; cache.rows = rows;
  }
  const mine = myEntry(q, e), rows = [...cache.rows, { id:"me", name:"You", me:true, list:mine, total:sum(mine), at:2 }].sort((a, b) => b.total - a.total || a.at - b.at);
  rows.forEach((r, i) => { r.place = i + 1; r.text = `${r.total} ◆`; }); return rows;
}
const bandOf = place => CFG.rewards.find(b => place <= b.to) || CFG.rewards[CFG.rewards.length - 1];
const bandText = b => `${b.first ? `×${b.first} on every win in the first week` : `${b.boosts} boosts of ×${b.by} (${b.weeks ? `set them within ${D ? `${Math.floor(b.weeks * weekLen)} days` : `${b.weeks} weeks`}` : "any time in the season"})`}${b.lives ? ` and ${b.lives === 1 ? "1 life" : `${b.lives} lives`}` : ""}`;
const medal = p => p === 1 ? "1st" : p === 2 ? "2nd" : p === 3 ? "3rd" : p <= 5 ? "Top 5" : p <= 10 ? "Top 10" : "";
const partChips = q => `<div class="chips">${q.parts.map(p => `<span class="chip">${esc(p.name)}</span>`).join("")}</div>`;
function questBox() {
  const q = questOf(now()), e = quest(), cap = CFG.cars[e.rank], all = qboard(), me = all.find(r => r.me), n = me.list.length, rival = D && all.find(r => r.id === "offwall");
  return `<section class="socbox"><h3>${esc(q.name)}</h3><p>Enter up to <b>${cap} cars</b>. Each car earns its diamonds, plus a bonus for the mini themes it fits:</p>${partChips(q)}
    <p class="muted">Time left: <b>${H.left(H.seasonStart(now(), 1))}</b> · ${CFG.board.toLocaleString()} players${SOC_INFO.btn(`Fits one: +${CFG.bonus[1]} · fits two: +${CFG.bonus[2]} · fits all three: +${CFG.bonus[3]}. So a common car that fits everything beats a rare one that doesn't. You play against ${CFG.board.toLocaleString()} players who started the season in ${Z.CFG.ranks[e.rank].name}.`)}</p>
    <div class="qstat"><b>${n ? `${H.nth(me.place)} of ${CFG.board.toLocaleString()}` : "Not entered yet"}</b><span>${n} of ${cap} cars · ${me.total} ◆</span></div>
    ${rival ? `<p class="muted">Mr_Offwall is <b>${H.nth(rival.place)}</b> with ${rival.total} ◆.</p>` : ""}
    <p class="muted">${n >= CFG.minCars ? `Reward if it ended now: ${bandText(bandOf(me.place))}.` : `Enter at least ${CFG.minCars} cars to earn a reward for next season.`}</p>
    ${n || onlineIds("garage").length ? SOC_BTN.main("Choose my cars", 'data-q="pick"', n < cap) : SOC_BTN.locked("Choose my cars", SOC_WHY.real())}${SOC_BTN.icons([["board", "Standings", 'data-q="board"'], ["rewards", "Rewards", 'data-q="rewards"']])}${H.badgeList("quest") ? `<h4>My quest badges</h4><div class="bgs">${H.badgeList("quest")}</div>` : ""}</section>`;
}
function rPick() {
  const q = questOf(now()), e = quest(), cap = CFG.cars[e.rank], all = H.myCars().map(c => ({ c, v:worth(c, q), n:fits(c, q).length })), own = SOC_PICK.apply("quest", all, o => o.c, o => o.v), live = myEntry(q, e), on = new Set(live.map(i => i.c.id)), show = UI.all ? own.length : 60;
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>${esc(q.name)}: my cars</h2>${SOC_INFO.btn("Tap a car to enter it, hold it to see its details. Change them any time until the season ends. Only cars in your online garage can enter.")}</div>${partChips(q)}<p class="pcount"><b>${on.size} of ${cap}</b> entered · <b>${sum(live)} ◆</b></p>
    ${SOC_PICK.tools("quest", { count:all.length, fill:`<button class="pill-btn primary" data-q="best" ${all.length ? "" : "disabled"}>Fill with my best</button>`, clear:`<button class="pill-btn" data-q="none" ${on.size ? "" : "disabled"}>Clear</button>` })}
    ${own.length ? `<div class="grid">${own.slice(0, show).map(o => `<div class="tile ssntile pickt" role="button" tabindex="0" data-q="toggle" data-id="${o.c.id}" data-info="${o.c.id}" aria-pressed="${on.has(o.c.id)}" ${on.has(o.c.id) || on.size < cap ? "" : 'aria-disabled="true"'}>${cardHTML(o.c, true)}<div class="who">${on.has(o.c.id) ? "✓ Entered · " : ""}+${H.r2(o.v)} ◆${o.n ? ` · fits ${o.n}` : ""}</div></div>`).join("")}</div>
      ${own.length > show ? `<div class="dact"><button class="pill-btn" data-q="all">Show all ${own.length}</button></div>` : ""}` : `<div class="empty">${all.length ? "No cars match your search." : "No cars in your online garage yet. Verify a car to put it there."}</div>`}</div>`;
}
const PER = 50;
function rQBoard() {
  const rows = qboard(), pages = Math.ceil(rows.length / PER), me = rows.find(r => r.me); UI.page = Math.max(0, Math.min(pages - 1, UI.page));
  const from = UI.page * PER, ends = Object.fromEntries(CFG.rewards.map((b, i) => [b.to, CFG.rewards[i + 1]])), head = b => `<li class="gap">${bandText(b)}</li>`;
  const nav = `<div class="dact"><button class="pill-btn" data-q="go" data-id="0" ${UI.page ? "" : "disabled"}>Top</button><button class="pill-btn" data-q="go" data-id="${UI.page - 1}" ${UI.page ? "" : "disabled"}>Back</button><span class="muted">${from + 1} to ${Math.min(rows.length, from + PER)}</span><button class="pill-btn" data-q="go" data-id="${UI.page + 1}" ${UI.page < pages - 1 ? "" : "disabled"}>Next</button><button class="pill-btn" data-q="go" data-id="${Math.floor((me.place - 1) / PER)}">My place</button></div>`;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(questOf(now()).name)} ${H.DEMO}</h2><p class="muted">${rows.length.toLocaleString()} players · tap a name to see the cars. The lines show what each group wins for next season.</p>${nav}
    <ol class="lb ssnlb">${head(bandOf(from + 1))}${rows.slice(from, from + PER).map(r => H.row(r, "quest", "x") + (ends[r.place] && r.place < from + PER ? head(ends[r.place]) : "")).join("")}</ol>${nav}</div>`;
}
function rRewards(arg) {
  let lo = 1; const rows = CFG.rewards.map(b => { const h = `<tr><td>${lo === b.to ? H.nth(lo) : `${lo} to ${b.to}`}</td><td>${b.first ? `First week: ×${b.first} on every win` : `${b.boosts} × ${b.by}`}</td><td>${b.first ? `${weekLen} days` : b.weeks ? D ? `${Math.floor(b.weeks * weekLen)} days` : `${b.weeks} weeks` : "All season"}</td><td>${b.lives || "–"}</td></tr>`; lo = b.to + 1; return h; }).join("");
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Season quest rewards</h2><p>You get these when the season ends, to use in the <b>next</b> season. ${arg === "virtual" ? "Virtual rank only." : "Solo rank only."}</p><div class="tw"><table><tr><th>Place</th><th>Boosts</th><th>Time to set them</th><th>Lives</th></tr>${rows}</table></div>
    <ul class="ssnrules"><li><b>Boost:</b> put it on a weekly, monthly, challenge or ${D ? D.personalDays : CFG.personalDays} day board (Just for you). If you earn points there, you earn that much more. If you don't, you get it back.</li><li>Each season, at most ${CFG.boostMax.month} boost can go on a monthly board and ${CFG.boostMax.week} on weekly boards.</li><li>On a 3 day board a boost is also multiplied by ×${CFG.threeBy}, and it covers both challenges.</li><li><b>Life:</b> when a board ends and you lose rank points, a popup asks if you want to use a life to cancel it.</li>
    <li>Boost time starts when the season does, even if you join late. Boosts only work once you've joined.</li><li>Set a boost before its time runs out. After that, boosts already on a board still count.</li><li>A board gets one boost at most.</li><li>Everything left over expires when that season ends.</li><li>The top 10 also get a badge. You need at least ${CFG.minCars} cars entered to earn anything.</li></ul></div>`;
}
// ---- a season ends (called by season.js): lives first, then the quest result. giveRewards runs last. ----
function closeSeason(end) {
  const s = st(), t = end - 1; (s.pending || []).sort((a, b) => b.n - a.n); while (waiting() && rew().lives > 0) { const p = s.pending[0]; useLife(0); } s.pending = [];
  const e = s.quest, q = questOf(t); if (!e || e.season !== H.seasonStart(t)) return null;
  const me = qboard(t).find(r => r.me); if (me.list.length < CFG.minCars) return null;
  H.log({ t, scope:"solo", title:`Season quest: ${q.name}`, sub:`${H.nth(me.place)} of ${CFG.board.toLocaleString()} · ${me.total} ◆`, note:`Reward for next season: ${bandText(bandOf(me.place))}.` });
  window.SOC_SEASON.best1("q", me.place, CFG.board, H.seasonName(t));
  if (medal(me.place)) s.badges.unshift({ quest:true, name:q.name, place:me.place, label:medal(me.place), total:me.total, when:H.seasonName(t), cars:me.list.map(i => [i.c.id, i.tag]) });
  return { place:me.place, from:H.seasonName(t) };
}
function giveRewards(res, start) {
  st().quest = { season:start, rank:Math.min(st().solo.rank, RANKS), ids:[], at:0 };      // fixed now, so opening the app late can't change who you face
  const b = res && bandOf(res.place), over = H.seasonStart(start, 1);
  st().rew = b ? { from:res.from, place:res.place, boosts:b.boosts, by:b.by, until:b.boosts ? (b.weeks ? Math.min(over, start + b.weeks * weekLen * DAY) : over) : 0, lives:b.lives, firstBy:b.first || 1, firstUntil:b.first ? start + weekLen * DAY : 0, on:{} } : null;
}

document.addEventListener("click", ev => {
  const m = ev.target.closest("[data-q]"); if (!m) return; ev.stopImmediatePropagation();
  const a = m.dataset.q, id = m.dataset.id, e = quest(), cap = CFG.cars[e.rank], pop = t => { window.SOC_UI.stackHere(); openOverlay(t); };
  const set = ids => { e.ids = ids.slice(0, cap); e.at = now(); };
  if (a === "pick") { UI.all = false; return pop("qpick"); } if (a === "board") { UI.page = 0; return pop("qboard"); } if (a === "rewards") return pop("qrewards"); if (a === "lifepop") return pop("qlife");
  if (a === "go") { UI.page = +id; renderOverlay(); $("#ovbox").scrollTop = 0; return; }
  if (a === "all") { UI.all = true; return renderOverlay(); }
  if (a === "best") { const q = questOf(now()); set(H.myCars().slice().sort((x, y) => worth(y, q) - worth(x, q)).map(c => c.id)); }
  else if (a === "none") set([]);
  else if (a === "toggle") { const own = new Set(H.myCars().map(c => c.id)), cur = e.ids.filter(x => own.has(x)); if (cur.includes(id)) set(cur.filter(x => x !== id)); else if (own.has(id) && cur.length < cap) set([...cur, id]); }
  else if (a === "hand") { HS.i = +id; HS.ids = []; HS.all = false; window.SOC_UI.stackHere(); return openOverlay("qhand", id); }
  else if (a === "hsel") { const x = HS.ids.indexOf(id), it = personal().items[HS.i]; if (x >= 0) HS.ids.splice(x, 1); else if (it && HS.ids.length < it.n) HS.ids.push(id); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return; }
  else if (a === "hall") { HS.all = true; return renderOverlay(); }
  else if (a === "hfill") { const it = personal().items[HS.i]; if (it) HS.ids = fitting(it.rule).slice().sort((x, y) => x.dia - y.dia).slice(0, it.n).map(c => c.id); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return; }
  else if (a === "hgo") { handIn(HS.i, HS.ids); HS.ids = []; Z.store(); closeOverlay(); return render(); }
  else if (a === "boost") toggleBoost(id);
  else if (a === "life" || a === "keep") { if (a === "life") useLife(+id); else st().pending.splice(+id, 1); Z.store(); if (!waiting()) { closeOverlay(); return render(); } }
  Z.store(); render();
}, true);
Object.assign(window.EMBER_SOCIAL.overlays, { qhand:rHand, qpick:rPick, qboard:rQBoard, qrewards:rRewards, qlife:rLife });
window.SOC_QUESTS = { CFG, cycleOf, ruleList, bandText, qfits:fits, rew, boostFor, boostBtn, firstWeek, tags, lost, waiting, askLife, personal, personalBox, cycleEnd, questBox, questOf, quest, qboard, worth, fits, closeSeason, giveRewards, bandOf, toggleBoost, handIn, ready };
})();
