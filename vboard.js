// Project Ember: VIRTUAL SOLO BOARDS. A rank ladder just for virtual cards, with the same ranks and rank points as the real solo boards.
// The other players are MADE UP until there is a server. Weeks and seasons end together with the real boards (social/season.js calls settle).
(function () {
const SS = () => window.SOC_SEASON, V = () => window.EMBER_VIRTUAL, DAY = 864e5;
// ---- every number in one place ----
const CFG = {
  league:50,
  bots:2.5,                        // made-up players look at this many more cards per pick than on real boards, so virtual is harder
  rankPack:5,                      // a new rank you haven't reached before: a pack with better odds
  prize:{ week:["3-card", 3, false], month:["5-card better-odds", 5, true] }, prizePlace:10,
};
const KIND = { week:"Weekly Board", month:"Monthly Board", chal:"Challenge board", three:"Just for you", global:"Season board", quest:"Season quest", life:"Life used" };
const BOTS = ["PackRat", "FoilFinn", "DrawDana", "ShinyShay", "MintMoss", "CardJo", "PullPia", "RollRay", "SleeveSam", "HoloHank", "TopDeckTy", "BinderBea", "SetSeeker", "LuckyLu", "RarityRex", "WrapperWren", "SwapSid", "DeckDax", "CornerCato", "VaultVi"];
const st = () => { const S = V().state(); if (!S.vb) { S.vb = { lad:Object.assign(SS().ladder(), window.EMBER_DEMO && window.EMBER_DEMO.vsolo || {}), since:SS().now(), log:{}, picks:{}, results:[], peak:0, seed:1 + Math.floor(Math.random() * 1e9) }; const D = window.EMBER_DEMO, L = D && D.last;
    if (L) S.vb.rew = { from:"last season", place:L.place, boosts:L.boosts, by:L.by, until:D.start + L.weeks * D.weekDays * DAY, lives:L.lives, firstBy:1, firstUntil:0, on:{}, used:{} };      // demo: the same quest reward as the real side
    V().keep(); } if (S.vb.lad.boost === undefined) S.vb.lad.boost = SS().CFG.boostWins; return S.vb; };
const R = () => SS().CFG.ranks;
const chIndex = () => R().findIndex(x => x.season);
const r2 = v => Math.round(v * 100) / 100;
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const startOf = (kind, t) => SS().startOf(kind, t);
const boardKey = (kind, t) => `${kind}:${startOf(kind, t)}`;
const joined = (t = SS().now()) => st().lad.in === SS().seasonStart(t);
function join() { const lad = st().lad; if (joined()) return; lad.in = SS().seasonStart(SS().now()); lad.at = SS().now(); V().keep(); render(); }
// Weekly boards follow the same theme as the real ones. Monthly works like the real one (×1.5 boosts, weekly bonus picks), but counts a theme instead of
// recent cases, because cards come from random packs (season-plan.js > rotation.vmonths, or months > virtual).
const themeName = (kind, t) => kind === "week" ? SS().themeOf(t).name : SS().vmonthOf(t).name;
const fits = (c, kind, t) => SS().X.ruleMatch(c, (kind === "month" ? SS().vmonthOf(t) : SS().themeOf(t)).rule || {});
const mval = (c, t) => r2(c.dia * (SS().boosted(c, "month", t) ? SS().CFG.boost : 1));
// ---- monthly bonus picks, the same weeks and categories as the real monthly board ----
const BP = () => SS().CFG.bonusPicks;
const vbkey = t => "month:" + SS().startOf("month", t);
const vbstore = () => st().bonus || (st().bonus = {});
function myBonus(t) {
  const upto = SS().bweekOf(t), have = new Set(V().owned()), used = new Set(), out = [];
  (vbstore()[vbkey(t)] || []).forEach((ids, i) => { if (i > upto) return; (ids || []).slice(0, BP()).forEach(id => { const c = byId[id]; if (c && have.has(id) && !used.has(id) && SS().bonusFits(c, t, i)) { used.add(id); out.push({ c, v:mval(c, t), wk:i }); } }); });
  return out;
}
const withBonus = (list, bonus) => { const ids = new Set(bonus.map(x => x.c.id)); return list.filter(i => !ids.has(i.c.id)).concat(bonus); };
const worn = (c, t) => { const r = st().log[c.id], C = SS().CFG; if (!r || SS().seasonStart(r.first) !== SS().seasonStart(t)) return c.dia;
  return r2(r.n === 1 ? Math.max(c.dia - C.wearLess, c.dia * C.wearFloor) : c.dia * C.wearFloor); };
const capOf = () => R()[Math.min(st().lad.rank, chIndex())].solo;
function mine(kind, t) {
  const s = st(), cap = capOf(), fit = V().owned().map(id => byId[id]).filter(c => c && fits(c, kind, t)).map(c => ({ c, v:kind === "week" ? worn(c, t) : mval(c, t) })).filter(i => i.v > 0);
  const want = new Set(s.picks[boardKey(kind, t)] || []), chosen = fit.filter(i => want.has(i.c.id)).sort((a, b) => b.v - a.v).slice(0, cap), has = new Set(chosen.map(i => i.c.id)), seed = (s.seed + Math.round(startOf(kind, t) / DAY)) % 999983;
  const random = fit.filter(i => !has.has(i.c.id)).sort((a, b) => h32(a.c.id, seed) - h32(b.c.id, seed)).slice(0, cap - chosen.length);      // places you leave empty are filled at random
  return { cap, fit, chosen, random, list:chosen.concat(random) };
}
const cache = {};
const total = list => r2(list.reduce((a, i) => a + i.v, 0));
function bots(kind, t) {
  const rank = Math.min(st().lad.rank, chIndex()), cap = R()[rank].solo, key = [kind, startOf(kind, t), rank].join();
  if (cache[key]) return cache[key];
  const pool = CATALOG.filter(c => !c.unconfirmed && !c.special.includes("prototype") && fits(c, kind, t)), seed = 4100 + Math.round(startOf(kind, t) / DAY) % 9973 + rank * 17;
  return cache[key] = Array.from({ length:CFG.league - 1 }, (_, i) => {
    const name = BOTS[i % BOTS.length] + (i < BOTS.length ? "" : Math.floor(i / BOTS.length) + 1), skill = h32(name, seed), cars = new Map();
    const picks = 1 + Math.round((skill * 1.6 + rank * .35) * CFG.bots), n = Math.max(1, Math.round(cap * (.3 + .9 * skill + .08 * rank)));
    for (let k = 0; k < n && cars.size < cap && pool.length; k++) { let c = null; for (let j = 0; j < picks; j++) { const x = pool[Math.floor(h32(name + k + ":" + j, seed) * pool.length)]; if (!c || x.dia > c.dia) c = x; } cars.set(c.id, c); }
    const list = [...cars.values()].map(c => ({ c, v:kind === "month" ? mval(c, t) : c.dia })).sort((a, b) => b.v - a.v);
    return { id:"b" + i, name, skill, list, total:total(list), at:startOf(kind, t) + h32(name, seed + 1) * 5 * DAY };
  });
}
function board(kind, t = SS().now()) {
  const month = kind === "month", me = (month ? withBonus(mine(kind, t).list, myBonus(t)) : mine(kind, t).list).slice().sort((a, b) => b.v - a.v);
  const others = month ? bots(kind, t).map(b => { const list = withBonus(b.list, SS().botBonus(b.name, t, b.skill * CFG.bots / 2.5)); return Object.assign({}, b, { list, total:total(list) }); }) : bots(kind, t);
  return [{ id:"me", name:"You", me:true, list:me, total:total(me), at:startOf(kind, t) + DAY }, ...others]
    .sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name)).map((r, i) => ({ ...r, place:i + 1 }));
}
// ---- the end of a board ----
function settle(kind, end) {
  const s = st(), t = end - 1, key = boardKey(kind, t); if (end <= s.since || !SS().counts(s.lad, kind, t)) return release(key);      // not joined: nothing gained, lost or worn
  const rows = board(kind, t), me = rows.find(r => r.me); if (!me.total) return release(key);      // no cards that fit: nothing won or lost
  const lad = s.lad, from = lad.rank, base = SS().points(kind, me.place, rows.length, lad), w = winBy(key, end, base > 0, true), d = Math.round(base * w.by), before = { pts:lad.pts, safe:lad.safe };
  SS().addPoints(lad, d, end); if (d < 0) lost(`${KIND[kind]}: ${themeName(kind, t)}, ${nth(me.place)} of ${rows.length}`, before.pts - lad.pts, before.safe);
  const real = lad.pts - before.pts, held = real !== d ? (before.pts + d < 0 ? `${sign(d)} held back: rank points can't go below 0` : `${sign(d)} held back: no drop for a month after moving up`) : "";
  const won = [];
  if (me.place <= CFG.prizePlace) { const [label, n, better] = CFG.prize[kind]; V().give("Prize", n, better); won.push(`a ${label} pack`); }
  if (lad.rank > s.peak) { s.peak = lad.rank; V().give("Rank", CFG.rankPack, true); won.push(`a ${R()[lad.rank].name} rank pack`); }
  if (kind === "week") me.list.forEach(i => { const r = s.log[i.c.id], same = r && SS().seasonStart(r.first) === SS().seasonStart(t); s.log[i.c.id] = same ? { first:r.first, n:r.n + 1 } : { first:t, n:1 }; });
  s.results = [{ kind, t, name:themeName(kind, t), place:me.place, of:rows.length, score:me.total, d:real, after:lad.pts, from, to:lad.rank, won:won.join(" and "), why:[w.why, held].filter(Boolean).join(" · ") }, ...s.results].slice(0, 20);
  V().keep();
}
function endSeason(end) {
  const s = st(), lad = s.lad, CH = chIndex(); if (end <= s.since) return;
  if (lad.rank >= CH) { lad.pts = R()[CH].from; lad.rank = CH; }
  if (lad.auto) { lad.in = SS().seasonStart(end); lad.at = end; }
  lad.boost = SS().CFG.boostWins;
  V().keep();
}
// ---- BONUS AND SEASON BOARDS for virtual cards: Just for you (every 3 days), the 2-week Challenge board and the Season board.
// They follow the real ones (same rules for the hand-ins, same challenge, same season theme) but count your virtual cards.
// Just for you and the Challenge board can only add virtual rank points. The Season board gives badges only. Numbers: quests.js CFG (hand-ins), season.js CFG.challengePts.
const Q = () => window.SOC_QUESTS;
const SEASONB = { cards:25, bots:300 };
const botName = i => BOTS[i % BOTS.length] + (i < BOTS.length ? "" : Math.floor(i / BOTS.length) + 1);
const ownedCards = () => [...new Set(V().owned())].map(id => byId[id]).filter(Boolean);
function rankPack(won) { const s = st(), lad = s.lad; if (lad.rank > s.peak) { s.peak = lad.rank; V().give("Rank", CFG.rankPack, true); won.push(`a ${R()[lad.rank].name} rank pack`); } }
// Just for you. Cards handed in this season can't be handed in again until the next one.
const handed = () => { const s = st(), k = SS().seasonStart(SS().now()); if (!s.handed || s.handed.season !== k) s.handed = { season:k, ids:{} }; return s.handed.ids; };
const fitting = rule => { const used = handed(); return ownedCards().filter(c => !used[c.id] && SS().X.ruleMatch(c, rule)).sort((a, b) => a.dia - b.dia); };
function personal() {
  const s = st(), q = Q(), cyc = q.cycleOf(SS().now());
  if (s.personal && s.personal.cycle === cyc) return s.personal;
  const { one, two } = q.ruleList(), C = q.CFG;
  const pick = (list, want, salt) => { const sh = list.slice().sort((a, b) => h32(a[0] + s.seed, salt) - h32(b[0] + s.seed, salt)); return sh.find(r => fitting(r[1]).length >= want) || sh[0]; };
  const a = pick(one, C.easy.cars, 5100 + cyc), b = pick(two, 1, 7100 + cyc);
  s.personal = { cycle:cyc, items:[{ name:a[0], rule:a[1], n:C.easy.cars, pts:C.easy.pts, ids:[] }, { name:b[0], rule:b[1], n:C.hard.cars, pts:C.hard.pts, ids:[] }] };
  V().keep(); return s.personal;
}
function handIn(i, ids) {
  const it = personal().items[i], t = SS().now(); if (!it || it.ids.length || !joined(t)) return;
  const pool = fitting(it.rule), cards = (ids && ids.length ? pool.filter(c => ids.includes(c.id)) : pool).slice(0, it.n); if (cards.length < it.n) return;
  cards.forEach(c => { handed()[c.id] = 1; }); it.ids = cards.map(c => c.id);
  const r = rew(), C = Q().CFG, bd = "three:" + Q().cycleOf(t);
  if (r.on[bd] === 1) { r.on[bd] = "spent"; r.boosts--; }
  it.got = Math.round(it.pts * (r.on[bd] ? r.by * C.threeBy : t <= r.firstUntil ? r.firstBy : 1));
  const s = st(), from = s.lad.rank, won = []; SS().addPoints(s.lad, it.got, t); rankPack(won);
  s.results = [{ kind:"three", t, name:`Hand in ${it.n} ${it.name}`, d:it.got, after:s.lad.pts, from, to:s.lad.rank, won:won.join(" and ") }, ...s.results].slice(0, 20);
  V().keep();
}
// The Challenge board: the same challenge as the real one, against made-up virtual players.
const chalCache = {};
function chalBot(name, i, t) {
  const Z = SS(), seed = 2300 + Math.round(Z.chalStart(t) / DAY) % 9973, skill = h32(name, seed), cars = new Map();
  for (let n = 0; n < 10 + skill * 200; n++)      // virtual players open lots of packs, so they own more than real players do
    { const c = CATALOG[Math.floor(h32(name + n, seed) * CATALOG.length)]; cars.set(c.id, c); }
  const fav = [...cars.values()][0].castingId; CATALOG.filter(c => c.castingId === fav).slice(0, 1 + Math.round(skill * 9)).forEach(c => cars.set(c.id, c));
  const list = Z.chalCars([...cars.values()], Z.chalOf(t));
  return { id:"c" + i, name, list, total:list.length, at:Z.chalStart(t) + h32(name, seed + 1) * 12 * DAY };
}
function chalRows(t = SS().now()) {
  const Z = SS(), k = Z.chalStart(t), ch = Z.chalOf(t), bots = chalCache[k] || (chalCache[k] = Array.from({ length:CFG.league - 1 }, (_, i) => chalBot(botName(i), i, t)));
  const list = Z.chalCars(ownedCards(), ch);
  return [{ id:"me", name:"You", me:true, list, total:list.length, at:k + DAY }, ...bots].sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name))
    .map((r, i) => ({ ...r, place:i + 1, text:`${r.total} ${ch.unit}` }));
}
function settleChal(end) {
  const s = st(), t = end - 1, Z = SS(); if (end <= s.since) return;
  const ch = Z.chalOf(t), rows = chalRows(t), me = rows.find(r => r.me); if (!me.total) return release("chal:" + Z.chalStart(t));
  const tier = Z.tierOf(me, ch), on = Z.counts(s.lad, "chal", t), from = s.lad.rank, won = []; let d = 0;
  const key = "chal:" + Z.chalStart(t); let why = "";
  if (tier && on) { const w = winBy(key, end, true, false); why = w.why; d = Math.round(Z.CFG.challengePts[tier] * w.by); Z.addPoints(s.lad, d, end); rankPack(won); } else release(key);
  if (tier) { (s.badges = s.badges || []).unshift({ kind:"chal", name:ch.name, tier, label:Z.TIERS[tier], place:me.place, when:Z.help.fmtDay(t) }); won.unshift(`the ${Z.TIERS[tier]} badge`); }
  s.results = [{ kind:"chal", t, name:ch.name, place:me.place, of:rows.length, d, after:s.lad.pts, from, to:s.lad.rank, won:won.join(" and "), why }, ...s.results].slice(0, 20);
  V().keep();
}
// The Season board: the season's theme, your best 25 virtual cards by diamonds, every rank together. Badges only.
const seasonCache = {};
function seasonBots(t) {
  const Z = SS(), k = Z.seasonStart(t); if (seasonCache[k]) return seasonCache[k];
  const rule = Z.globalOf(t).global, pool = CATALOG.filter(c => !c.unconfirmed && !c.special.includes("prototype") && Z.X.ruleMatch(c, rule)).sort((x, y) => y.dia - x.dia), seed = 3100 + Math.round(k / DAY) % 9973;
  return seasonCache[k] = Array.from({ length:SEASONB.bots }, (_, i) => { const name = botName(i), skill = h32(name, seed), cards = new Map();
    for (let j = 0, n = 2 + Math.floor(skill * 26); j < n && cards.size < SEASONB.cards && pool.length; j++) { const c = pool[Math.floor(pool.length * Math.pow(h32(name + ":" + j, seed), 1 + skill * skill * 12))]; if (c) cards.set(c.id, c); }
    return { id:"g" + i, name, all:[...cards.values()].map(c => ({ c, v:c.dia })).sort((a, b) => b.v - a.v), at:k + h32(name, seed + 1) * 20 * DAY }; });
}
function seasonRows(t = SS().now()) {
  const Z = SS(), k = Z.seasonStart(t), part = Math.min(1, Math.max(0, (t - k) / (Z.seasonStart(t, 1) - k))), rule = Z.globalOf(t).global;
  const mine2 = ownedCards().filter(c => Z.X.ruleMatch(c, rule)).map(c => ({ c, v:c.dia })).sort((a, b) => b.v - a.v).slice(0, SEASONB.cards);
  const bots2 = seasonBots(t).map(b => { const list = b.all.slice(0, Math.ceil(b.all.length * (.5 + .5 * part))); return { id:b.id, name:b.name, list, total:total(list), at:b.at }; });
  return [{ id:"me", name:"You", me:true, list:mine2, total:total(mine2), at:k + DAY }, ...bots2].filter(r => r.total > 0 || r.me)
    .sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name)).map((r, i) => ({ ...r, place:i + 1 }));
}
function settleSeason(end) {
  const s = st(), t = end - 1, Z = SS(); if (end <= s.since) return;
  seasonRewards(end, closeQuest(end));      // next season's bolts and lives come from the season quest, like Solo
  const rows = seasonRows(t), me = rows.find(r => r.me); if (!me.total) return V().keep();
  const tier = Z.globalTier(me.place, rows.length), name = Z.globalOf(t).name;
  if (tier) (s.badges = s.badges || []).unshift({ kind:"global", name, tier, label:tier, place:me.place, when:Z.seasonName(t) });
  s.results = [{ kind:"global", t, name, place:me.place, of:rows.length, d:0, won:tier ? `the ${tier} badge` : "" }, ...s.results].slice(0, 20);
  V().keep();
}
// ---- BOOSTS AND LIVES for virtual, the same as Solo: the ×2 first win each season, plus bolts, lives and a head start
// won by your place on the virtual Season board, to use the next season. Rules and numbers are the real ones (quests.js CFG, season.js CFG).
const rew = () => {
  const s = st(), r = s.rew || (s.rew = { boosts:0, by:1, until:0, lives:0, firstBy:1, firstUntil:0, on:{}, used:{} }); if (!r.on) r.on = {}; if (!r.used) r.used = {};
  Object.keys(r.on).forEach(b => { if (b.split(":")[0] === "three" && r.on[b] === 1 && +b.split(":")[1] < Q().cycleOf(SS().now())) delete r.on[b]; });      // nothing was handed in: the boost comes back
  return r;
};
const setBoards = () => Object.keys(rew().on).filter(b => rew().on[b] === 1);
const freeBoosts = () => SS().now() < rew().until ? Math.max(0, rew().boosts - setBoards().length) : 0;
const fullK = board => { const k = board.split(":")[0], max = Q().CFG.boostMax[k]; return !!max && (rew().used[k] || 0) + setBoards().filter(b => b.split(":")[0] === k).length >= max; };
function toggleBoost(board) { const r = rew(); if (r.on[board]) { if (r.on[board] === 1 && SS().now() < r.until) delete r.on[board]; } else if (freeBoosts() > 0 && !fullK(board)) r.on[board] = 1; V().keep(); }
const release = board => { if (rew().on[board] === 1) delete rew().on[board]; };      // a board you didn't play gives its bolt back
// How much a win is multiplied, one thing at most: a bolt on this board, else the season's first win (weekly and monthly only), else a head start.
function winBy(board, end, win, first) {
  const r = rew(), lad = st().lad, C = SS().CFG; let by = 1, why = "";
  if (r.on[board] === 1) { if (win) { const k = board.split(":")[0]; by = r.by; why = `×${r.by} boost`; r.boosts--; r.used[k] = (r.used[k] || 0) + 1; } else why = "boost returned"; delete r.on[board]; }
  else if (win && first && lad.boost > 0) { by = C.boostBy; why = `first win ×${by}`; lad.boost--; }
  else if (win && end - 1 <= r.firstUntil && r.firstBy > 1) { by = r.firstBy; why = `head start ×${by}`; }
  return { by, why };
}
// Lives: a loss is taken right away; a life gives it back.
function lost(label, n, safe) { if (n > 0 && rew().lives > 0) st().pending = [...(st().pending || []), { label, n, safe }]; }
function useLife(i) {
  const s = st(), p = (s.pending || [])[i], r = rew(); if (!p) return;
  if (r.lives > 0) { r.lives--; s.lad.pts += p.n; s.lad.rank = SS().help.rankFor(s.lad.pts, s.lad); s.lad.safe = p.safe; s.results = [{ kind:"life", t:SS().now(), name:p.label, d:p.n }, ...s.results].slice(0, 20); }
  s.pending.splice(i, 1); if (!r.lives) s.pending = []; V().keep();
}
const waitingLife = () => (st().pending || []).length;
// The season ends: lives left are used on the biggest losses, then the Season board place sets next season's rewards.
function seasonRewards(end, me) {
  const s = st(), q = Q(), C = q.CFG, D2 = window.EMBER_DEMO, weekLen = D2 ? D2.weekDays : 7, over = SS().seasonStart(end, 1);
  (s.pending || []).sort((a, b) => b.n - a.n); while (waitingLife() && rew().lives > 0) useLife(0); s.pending = [];
  const b = me && me.list.length >= C.minCars ? (C.rewards.find(x => me.place <= x.to) || C.rewards[C.rewards.length - 1]) : null;
  s.rew = b ? { from:SS().seasonName(end - 1), place:me.place, boosts:b.boosts, by:b.by, until:b.boosts ? (b.weeks ? Math.min(over, end + b.weeks * weekLen * DAY) : over) : 0, lives:b.lives, firstBy:b.first || 1, firstUntil:b.first ? end + weekLen * DAY : 0, on:{}, used:{} } : null;
  return b;
}
const bandOfPlace = place => { const R2 = Q().CFG.rewards; return R2.find(x => place <= x.to) || R2[R2.length - 1]; };
// ---- VIRTUAL SEASON QUEST: the same quest as the real one (name, 3 mini themes, bonuses, 1,000 players, reward bands), with your virtual cards.
// Your place wins next season's virtual bolts, lives or head start. Numbers: quests.js CFG.
function vquest() {
  const s = st(), k = SS().seasonStart(SS().now()), top = Q().CFG.cars.length - 1;
  if (!s.quest || s.quest.season !== k) s.quest = { season:k, rank:Math.min(s.lad.rank, top), ids:[] };      // the rank is fixed at the start, so moving up later changes neither the card limit nor who you face
  return s.quest;
}
const qCap = e => Q().CFG.cars[e.rank];
const qItems = (cards, q, cap) => cards.map(c => ({ c, v:Q().worth(c, q) })).sort((a, b) => b.v - a.v).slice(0, cap).map(i => { const n = Q().qfits(i.c, q).length; return { ...i, tag:`${r2(i.v)} ◆${n ? ` · fits ${n}` : ""}` }; });
const qEntry = (q, e) => { const own = new Set(V().owned()); return qItems(e.ids.filter(id => own.has(id)).map(id => byId[id]).filter(Boolean), q, qCap(e)); };
const qCache = {};
function qRows(t = SS().now()) {
  const q = Q().questOf(t), k = SS().seasonStart(t), s = st(), e = s.quest && s.quest.season === k ? s.quest : { rank:Math.min(s.lad.rank, Q().CFG.cars.length - 1), ids:[] }, cap = qCap(e);
  const step = Math.min(10, Math.floor((t - k) / (SS().seasonStart(t, 1) - k) * 10) + 1), key = [k, e.rank, step].join();
  if (qCache.key !== key) {        // made-up virtual players. They enter more cards as the season goes on.
    const two = [], one = []; CATALOG.forEach(c => { const n = Q().qfits(c, q).length; if (n > 1) two.push(c); if (n) one.push(c); });
    const rows = [], seed = 9500 + e.rank * 7 + Math.round(k / DAY) % 997;
    for (let i = 0; rows.length < Q().CFG.board - 1; i++) {
      const name = botName(i), skill = h32(name, seed), n = Math.round((3 + cap * 1.9 * Math.pow(skill, 1.2)) * (.3 + .07 * step)), cards = new Map();
      for (let j = 0; j < n; j++) { const a = h32(name + j, seed + 1), from = a < .12 + .33 * skill && two.length ? two : a < .75 ? one : CATALOG, c = from[Math.floor(h32(name + ":" + j, seed + 2) * from.length)]; if (c) cards.set(c.id, c); }
      const l = qItems([...cards.values()], q, cap); rows.push({ id:"q" + i, name, list:l, total:total(l), at:h32(name, seed + 3) });
    }
    qCache.key = key; qCache.rows = rows;
  }
  const mine2 = qEntry(q, e);
  return [...qCache.rows, { id:"me", name:"You", me:true, list:mine2, total:total(mine2), at:2 }].sort((a, b) => b.total - a.total || a.at - b.at).map((r, i) => ({ ...r, place:i + 1 }));
}
// Season end: quest badge for the top 10, and the result that sets next season's rewards.
function closeQuest(end) {
  const s = st(), t = end - 1, e = s.quest; if (!e || e.season !== SS().seasonStart(t)) return null;
  const q = Q().questOf(t), me = qRows(t).find(r => r.me); if (me.list.length < Q().CFG.minCars) return null;
  const medal = me.place === 1 ? "1st" : me.place === 2 ? "2nd" : me.place === 3 ? "3rd" : me.place <= 5 ? "Top 5" : me.place <= 10 ? "Top 10" : "";
  if (medal) (s.badges = s.badges || []).unshift({ kind:"quest", name:q.name, tier:me.place <= 1 ? "champ" : me.place <= 3 ? "podium" : "ten", label:medal, place:me.place, when:SS().seasonName(t) });
  s.results = [{ kind:"quest", t, name:q.name, place:me.place, of:Q().CFG.board, d:0, won:[medal ? `the ${medal} badge` : "", Q().bandText(bandOfPlace(me.place))].filter(Boolean).join(" and ") }, ...s.results].slice(0, 20);
  return me;
}
const QS = { all:false };
function questBox(t) {
  const q = Q().questOf(t), e = vquest(), cap = qCap(e), rows = qRows(t), me = rows.find(r => r.me), n = me.list.length, C = Q().CFG, mineB = badgeBtns("quest");
  return `<section class="socbox"><h3>${esc(q.name)}</h3><p>Enter up to <b>${cap} cards</b>. Each card earns its diamonds, plus a bonus for the mini themes it fits:</p>
    <div class="chips">${q.parts.map(p => `<span class="chip">${esc(p.name)}</span>`).join("")}</div>
    <p class="muted">Time left: <b>${SS().left(SS().seasonStart(t, 1))}</b> · ${C.board.toLocaleString()} players${SOC_INFO.btn(`Fits one: +${C.bonus[1]} · fits two: +${C.bonus[2]} · fits all three: +${C.bonus[3]}. So a common card that fits everything beats a rare one that doesn't. You play against ${C.board.toLocaleString()} players who started the season in ${R()[e.rank].name}.`)}</p>
    <div class="qstat"><b>${n ? `${nth(me.place)} of ${C.board.toLocaleString()}` : "Not entered yet"}</b><span>${n} of ${cap} cards · ${me.total} ◆</span></div>
    <p class="muted">${n >= C.minCars ? `Reward if it ended now: ${Q().bandText(bandOfPlace(me.place))}.` : `Enter at least ${C.minCars} cards to earn a reward for next season.`}</p>
    ${n || ownedCards().length ? SOC_BTN.main("Choose my cards", 'data-vb="qpick"', true) : SOC_BTN.locked("Choose my cards", SOC_WHY.virtual({ owned:0 }), "No cards to choose")}${SOC_BTN.icons([["board", "Standings", 'data-vb="all" data-arg="quest"'], ["rewards", "Rewards", 'data-vb="qrewards"']])}${mineB ? `<h4>My quest badges</h4><div class="bgs">${mineB}</div>` : ""}</section>`;
}
function rQPick() {
  const t = SS().now(), q = Q().questOf(t), e = vquest(), cap = qCap(e), own = SOC_PICK.apply("vquest", ownedCards().map(c => ({ c, v:Q().worth(c, q), n:Q().qfits(c, q).length })), o => o.c, o => o.v);
  const on = new Set(qEntry(q, e).map(i => i.c.id)), show = QS.all ? own.length : 90;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(q.name)}: my cards</h2><div class="chips">${q.parts.map(p => `<span class="chip">${esc(p.name)}</span>`).join("")}</div><p class="pcount"><b>${on.size} of ${cap}</b> entered · <b>${total(qEntry(q, e))} ◆</b>${SOC_INFO.btn("Tap a card to enter it, hold it to see its details. Change them any time until the season ends.")}</p>
    ${SOC_PICK.tools("vquest", { count:own.length, fill:button("qbest", "", "Fill with my best", true), clear:`<button class="pill-btn" data-vb="qnone" ${on.size ? "" : "disabled"}>Clear</button>` })}
    ${own.length ? `<div class="grid vgrid">${own.slice(0, show).map(o => `<button class="vpick pickt" data-info="${esc(o.c.id)}" data-infokind="virtual" data-vb="qtoggle" data-arg="${esc(o.c.id)}" aria-pressed="${on.has(o.c.id)}" ${on.has(o.c.id) || on.size < cap ? "" : 'aria-disabled="true"'}>${V().face(o.c)}<small>${on.has(o.c.id) ? "✓ Entered" : `+${r2(o.v)} ◆${o.n ? ` · fits ${o.n}` : ""}`}</small></button>`).join("")}</div>
      ${own.length > show ? `<div class="dact">${button("qall", "", `Show all ${own.length}`)}</div>` : ""}` : `<div class="empty">${ownedCards().length ? "No cards match your search." : "No virtual cards yet. Open a pack to get some."}</div>`}</div>`;
}
// My boosts (virtual): the same pop-up as Solo's.
function rVBoosts() {
  const r = rew(), n = freeBoosts(), max = Q().CFG.boostMax, NAMES = { week:"Weekly board", month:"Monthly board", chal:"Challenge board", three:"Just for you" };
  const set = setBoards().map(b => NAMES[b.split(":")[0]]);
  $("#ovbody").innerHTML = `<div class="socpop boostpop"><h2>${r.place && !r.seen ? `You won ${r.boosts === 1 ? "1 boost" : `${r.boosts} boosts`}` : "My boosts"}</h2>
    ${r.place ? `<p>You placed <b>${nth(r.place)}</b> in the virtual season quest of ${esc(r.from)}.</p>` : ""}
    <div class="boostbig">${window.SOC_TRAY.tray("virtual", false, true)}</div><p><b>${n}</b> ${n === 1 ? "boost" : "boosts"} left to use, each one ×${r.by}</p>
    ${n ? `<p>Use them within <b>${SS().left(r.until)}</b>.</p>` : SS().now() < r.until ? "<p>All of them are on boards.</p>" : "<p>The time to set them is over.</p>"}
    ${set.length ? `<p>On now: ${set.join(", ")}.</p>` : ""}
    <p class="muted">To use one, tap the empty bolt slots on a board on the virtual page. A board takes one. Each season you can use ${max.month} on monthly boards and ${max.week} on weekly boards.</p></div>`;
  r.seen = true; V().keep();
}
const rowsOf = (kind, t = SS().now()) => kind === "quest" ? qRows(t) : kind === "chal" ? chalRows(t) : kind === "global" ? seasonRows(t) : board(kind, t);
// ---- screens ----
const emblem = (i, big) => SS().emblem(i, big);
function banner() {      // your rank and the way to the next one, at the top of the Virtual tab
  const lad = st().lad, rank = R()[lad.rank], next = R()[lad.rank + 1], lo = rank.from, pct = next ? Math.max(0, Math.min(100, (lad.pts - lo) / (next.from - lo) * 100)) : 100;
  return `<button class="vrank" data-vb="ladder">${emblem(lad.rank, true)}<span><small>Virtual rank</small><b>${rank.name}</b><span class="tbar"><i style="width:${pct}%"></i></span><small>${next ? `${next.from - lad.pts} points to ${next.name}` : "Top rank"}${joined() ? "" : " · not joined this season"}</small></span></button>`;
}
const row = (r, kind) => `<li class="${r.me ? "me" : ""}"><button class="ssnrow" data-vb="entry" data-arg="${kind}|${r.id}"><span class="rk${r.place <= 3 ? " r" + r.place : ""}">${r.place}</span><b>${esc(r.name)}</b><span class="ths">${r.list.slice(0, 3).map(i => SS().thumb(i.c)).join("")}</span><em>${r.text || `${r.total} ◆`}</em></button></li>`;
let tab = "week";      // which board the open pop-up is about
const sign = d => d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0";
const DEMO = '<span class="tag isdemo">DEMO</span>';
const button = (a, arg, text, main) => `<button class="pill-btn${main ? " primary" : ""}" data-vb="${a}" data-arg="${arg}">${text}</button>`;
function progress() {
  const lad = st().lad, N = R()[lad.rank + 1], lo = R()[lad.rank].from, f = N ? Math.min(1, Math.max(0, (lad.pts - lo) / (N.from - lo))) : 1;
  return `<section class="socbox"><h3>Progress</h3><button class="progbtn" data-vb="ladder" aria-label="See the points needed for every rank"><span class="prog">${emblem(lad.rank)}<span class="track" role="img" aria-label="${Math.round(f * 100)}% of the way"><i style="width:${f * 100}%"></i>${[25, 50, 75].map(x => `<u class="${f * 100 >= x ? "on" : ""}" style="left:${x}%"></u>`).join("")}</span>${N ? emblem(lad.rank + 1) : ""}</span></button>
    <p><b>${N ? `${N.from - lad.pts} rank points until ${N.name}` : "Top rank"}</b> <span class="muted">· ${lad.pts} now</span></p>${SOC_BTN.icons([["timeline", "Timeline", 'data-vb="timeline"']])}</section>`;
}
function joinBox(t) {
  const s = st(), auto = "";      // auto-join lives in Settings and the join pop-up now
  if (joined(t)) return `<div class="joinline"><span class="tag pin">Joined ${SS().seasonName(t)}</span>${auto}</div>`;
  return `<section class="socbox joinbox"><h3>You're not in the ${SS().seasonName(t)} season</h3><p>Until you join, no virtual rank points are gained or lost.</p><div class="dact">${button("join", "", "Join this season", true)}</div>${auto}</section>`;
}
// The monthly bonus, like the real one: this week's category, the four weeks, and the button to add yours.
function bonusBox(t) {
  const Z = SS(), i = Z.bweekOf(t), cat = Z.bonusCat(t, i); if (!cat) return "";
  const got = myBonus(t), wk = w => got.filter(x => x.wk === w);
  const weeks = Array.from({ length:Z.BWEEKS }, (_, w) => { const s2 = w < i ? "past" : w === i ? "now" : "next", c = Z.bonusCat(t, w);
    return `<li class="bw ${s2}"><small>${s2 === "now" ? "This week" : esc(Z.help.shortDay(Z.bweekStart(t, w)))}</small><b>${s2 === "next" || !c ? "Soon" : esc(c.name)}</b><span class="ths">${wk(w).map(x => Z.thumb(x.c)).join("")}${s2 === "past" && !wk(w).length ? "<em>Missed</em>" : ""}</span></li>`; }).join("");
  return `<div class="mbonus"><div class="mbtop"><b>Bonus: ${esc(cat.name)}</b><small>${Z.left(Z.bweekEnd(t, i))} left · ${BP()} more cards</small></div><ol class="bweeks">${weeks}</ol>
    ${wk(i).length || V().owned().some(id => byId[id] && Z.bonusFits(byId[id], t, i)) ? SOC_BTN.main(`Add bonus cards · ${wk(i).length} of ${BP()}`, 'data-vb="bonus"', wk(i).length < BP()) : SOC_BTN.locked(`Add bonus cards · 0 of ${BP()}`, SOC_WHY.virtual({ owned:ownedCards().length, what:"week's bonus" }), "No cards to choose")}</div>`;
}
function rBonus() {
  const Z = SS(), t = Z.now(), i = Z.bweekOf(t), cat = Z.bonusCat(t, i); if (!cat) return;
  const all = vbstore()[vbkey(t)] || [], mineIds = (all[i] || []).filter(id => byId[id]), other = new Set(all.filter((x, w) => w !== i).flat()), on = new Set(mineIds), full = on.size >= BP();
  const pool = V().owned().map(id => byId[id]).filter(c => c && Z.bonusFits(c, t, i) && !other.has(c.id)).sort((a, b) => mval(b, t) - mval(a, t));
  const act = c => `data-vb="bsel" data-arg="${esc(c.id)}"`;
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>Bonus: ${esc(cat.name)}</h2>${SOC_INFO.btn(`These count on top of your monthly cards. Any card that fits. When this week ends (in ${Z.left(Z.bweekEnd(t, i))}) they're locked in.`)}</div>
    <div class="handbar">${SOC_PICK.slots(mineIds.map(id => byId[id]), BP(), act)}<div class="hbtns"><button class="pill-btn" data-vb="vbbest" ${pool.length ? "" : "disabled"}>Fill with my best</button>${SOC_PICK.go("Done", 'data-vb="bdone"', true)}</div></div>
    ${pool.length ? `<div class="grid vgrid">${pool.slice(0, 120).map(c => { const is = on.has(c.id); return `<button class="vpick pickt" data-info="${esc(c.id)}" data-infokind="virtual" ${act(c)} aria-pressed="${is}" ${is || !full ? "" : 'aria-disabled="true"'}>${V().face(c)}<small>${is ? "✓ Chosen" : `${mval(c, t)} ◆`}</small></button>`; }).join("")}</div>`
      : '<div class="empty">None of your virtual cards fit this week\'s bonus.</div>'}</div>`;
}
function boardBox(kind, t) {
  const s = st(), rows = board(kind, t), me = rows.find(r => r.me), m = mine(kind, t), counts = SS().counts(s.lad, kind, t);
  const keep = rows.filter(r => r.place <= 3 || r.me); let prev = 0;
  const pick = m.fit.length ? `<p class="muted">${m.chosen.length ? `You chose <b>${m.chosen.length}</b>${m.random.length ? `, and ${m.random.length} ${m.random.length === 1 ? "is" : "are"} random` : ""}.` : `You haven't chosen, so ${m.random.length} random ${m.random.length === 1 ? "card counts" : "cards count"}.`}</p>
    ${SOC_BTN.main("Choose my cards", `data-vb="choose" data-arg="${kind}"`, m.chosen.length < Math.min(m.cap, m.fit.length))}` : SOC_BTN.locked("Choose my cards", SOC_WHY.virtual({ owned:ownedCards().length }), "No cards to choose");
  const B = kind === "month" ? SS().boostsOf(t) : null, chips = B ? window.SOC_TRAY.bonus(B.on, B.next, B.mid) : "";
  const head = `<h3>${KIND[kind]}: ${esc(themeName(kind, t))}</h3>${chips}<p class="muted">Time left: <b>${SS().left(SS().endOf(kind, t))}</b> · ${m.cap} cards count`;
  if (!counts) return `<section class="socbox">${head}</p>
    <div class="qstat"><b>${m.fit.length} of your cards fit</b>${m.list.length ? `<span>${m.list.length} would score ${total(m.list)} ◆</span>` : ""}</div>
    ${m.list.length ? `<span class="ths">${m.list.slice(0, 6).map(i => SS().thumb(i.c)).join("")}</span>` : ""}
    ${kind === "month" ? bonusBox(t) : ""}${pick}<p class="muted">${joined(t) ? "This board was already open when you joined, so it doesn't count." : "You're not in this board because you haven't joined the season."} Standings show once you're in.</p>
    ${kind === "month" ? SOC_BTN.icons([["points", "Points", 'data-vb="points" data-arg="month"']]) : ""}</section>`;
  return `<section class="socbox">${head} · 1st earns ${sign(SS().points(kind, 1, rows.length, s.lad))} rank points, last loses ${sign(SS().points(kind, rows.length, rows.length, s.lad))}</p>
    <ol class="lb ssnlb">${keep.map(r => { const gap = r.place > prev + 1 ? `<li class="gap">${r.me ? "Your placement" : "⋯"}</li>` : ""; prev = r.place; return gap + row(r, kind); }).join("")}</ol>
    ${kind === "month" ? bonusBox(t) : ""}${pick}${SOC_BTN.icons([["board", `All ${rows.length}`, `data-vb="all" data-arg="${kind}"`], kind === "month" && ["points", "Points", 'data-vb="points" data-arg="month"']], window.SOC_TRAY.slots(boardKey(kind, t), "virtual"))}</section>`;
}
// The list on a card: the top 3 and you.
function topList(rows, kind) { let prev = 0; return rows.filter(r => r.place <= 3 || r.me).map(r => { const gap = r.place > prev + 1 ? `<li class="gap">${r.me ? "Your placement" : "⋯"}</li>` : ""; prev = r.place; return gap + row(r, kind); }).join(""); }
const BADGE_TIER = { "1st":"champ", "Top 3":"podium", "Top 5":"ten", "Top 10":"ten" };
const badgeBtns = kind => (st().badges || []).filter(b => b.kind === kind).map(b => `<span class="tbadge chal ${b.kind === "chal" ? b.tier : BADGE_TIER[b.tier] || "ten"}"><b>${esc(b.label)}</b><span>${esc(b.name)}</span><small>${nth(b.place)} · ${esc(b.when)}</small></span>`).join("");
function personalBox(t) {
  const p = personal(), on = joined(t);
  return `<section class="socbox"><p class="muted">New challenge in <b>${SS().left(Q().cycleEnd(t))}</b>.</p>${on ? "" : '<p class="muted"><b>Join the season first, at the top of this page.</b></p>'}
    <div class="qtwo">${p.items.map((it, i) => { const done = !!it.ids.length, have = done ? it.ids.map(id => byId[id]).filter(Boolean) : fitting(it.rule).slice(0, it.n), ok = on && have.length >= it.n;
      return `<div class="qitem${done ? " done" : ""}"><b>Hand in ${it.n} ${esc(it.name)}</b><span class="ths">${have.map(SS().thumb).join("")}</span><span class="muted">${done ? `Done, +${it.got} virtual rank points` : `${have.length} of ${it.n} ready · +${it.pts} virtual rank points${rew().on["three:" + Q().cycleOf(t)] === 1 ? ` <b class="jfypts">×${r2(rew().by * Q().CFG.threeBy)} = +${Math.round(it.pts * rew().by * Q().CFG.threeBy)}</b>` : ""}`}</span>
        ${done ? "" : ok ? SOC_BTN.main("Hand in", `data-vb="hand" data-arg="${i}"`, true) : SOC_BTN.locked("Hand in", SOC_WHY.virtual(on ? { owned:ownedCards().length, what:"hand-in", n:it.n, have:have.length } : { join:true }), on ? "Not enough cards" : "Not joined yet")}</div>`; }).join("")}</div>${on && (p.items.some(it => !it.ids.length) || rew().on["three:" + Q().cycleOf(t)]) ? `<div class="dact">${window.SOC_TRAY.slots("three:" + Q().cycleOf(t), "virtual")}</div>` : ""}</section>`;
}
function chalBox(t) {
  const Z = SS(), ch = Z.chalOf(t), rows = chalRows(t), me = rows.find(r => r.me), tier = me.total ? Z.tierOf(me, ch) : "", P = Z.CFG.challengePts, mineB = badgeBtns("chal");
  return `<section class="socbox"><h3>${esc(ch.name)}</h3><p>${esc(ch.desc)}</p><p class="muted">Time left: <b>${Z.left(Z.chalEnd(t))}</b>${SOC_INFO.btn(`Everyone plays together, whatever their rank. You can only gain from it, never lose points.${Z.counts(st().lad, "chal", t) ? "" : " Rank points need a joined season."}`)}</p>
    <ol class="lb ssnlb">${topList(rows, "chal")}</ol>
    <p>${tier ? `<b>On track for the ${Z.TIERS[tier]} badge.</b> ` : ""}<span class="muted">Badges and virtual rank points: 1st place +${P.champ}, Podium (2nd and 3rd) +${P.podium}, Top 10 +${P.ten}, and Finisher +${P.fin} for anyone who reaches ${ch.goal} ${ch.unit}.</span></p>
    ${SOC_BTN.icons([["board", `All ${rows.length}`, 'data-vb="all" data-arg="chal"']], Z.counts(st().lad, "chal", t) ? window.SOC_TRAY.slots("chal:" + Z.chalStart(t), "virtual") : "")}${mineB ? `<h4>My challenge badges</h4><div class="bgs">${mineB}</div>` : ""}</section>`;
}
function seasonBox(t) {
  const Z = SS(), g = Z.globalOf(t), rows = seasonRows(t), me = rows.find(r => r.me), tier = me.total ? Z.globalTier(me.place, rows.length) : "", mineB = badgeBtns("global");
  const shown = me.total ? rows : rows.filter(r => !r.me).map((r, i) => ({ ...r, place:i + 1 }));
  return `<section class="socbox"><h3>${esc(g.name)}</h3><p>${esc(g.globalText)}. Your best ${SEASONB.cards} cards count, by diamonds.</p>
    <p class="muted">Time left: <b>${Z.left(Z.seasonStart(t, 1))}</b> · ${shown.length.toLocaleString()} players${SOC_INFO.btn("Every rank plays together. Standings are saved when the season ends. Badges: 1st, Top 3, Top 5, Top 10.")}</p>
    <ol class="lb ssnlb">${topList(shown, "global")}</ol>
    ${me.total ? `<p>${tier ? `<b>On track for the ${tier} badge.</b> ` : ""}<span class="muted">Badges: 1st, Top 3, Top 5, Top 10.</span></p>` : '<p class="muted">None of your virtual cards fit yet.</p>'}
    ${SOC_BTN.icons([["board", "Top 100", 'data-vb="all" data-arg="global"']])}${mineB ? `<h4>My season badges</h4><div class="bgs">${mineB}</div>` : ""}</section>`;
}
function page() {      // laid out like the real Solo page: progress, joining, monthly, weekly
  const s = st(), t = SS().now(), lad = s.lad;
  if (!s.intro) setTimeout(showIntro, 0);
  else if (freeBoosts() && !rew().seen) setTimeout(() => { if (!ov) openOverlay("vboosts"); }, 0);      // new boosts from last season: show them once
  return `<div class="vboards soc"><div class="sochead"><h2>Virtual: ${R()[lad.rank].name} ${DEMO}</h2><p class="muted">Season: <b>${SS().seasonName(t)}</b> · ${SS().left(SS().seasonStart(t, 1))} left · Virtual cards only.</p>${window.SOC_TRAY.tray("virtual")}</div>${waitingLife() ? '<div class="socnote warn"><span>You lost rank points and have a life you can use.</span><button class="pill-btn" data-vb="lifepop">Decide</button></div>' : ""}
    ${progress()}${joinBox(t)}${SS().groupHead("rank")}<div class="socgrid">${boardBox("month", t)}${boardBox("week", t)}</div>
    ${SS().groupHead("bonus")}<div class="ssnsec"><h3 class="divide d-you"><span>Just for you</span></h3>${personalBox(t)}</div>
    <div class="ssnsec"><h3 class="divide d-chal"><span>Challenge board</span></h3>${chalBox(t)}</div>
    ${SS().groupHead("next")}<div class="ssnsec"><h3 class="divide d-quest"><span>Season quest</span></h3>${questBox(t)}</div>
    ${SS().groupHead("fun")}<div class="ssnsec"><h3 class="divide d-global"><span>Season board</span></h3>${seasonBox(t)}</div>
    <details class="ssnrules"><summary>How this works</summary><ul><li>Only your virtual cards count. This rank is separate from your real one.</li><li>Choose your own cards on each board. Empty places are filled at random from your cards that fit.</li><li>You play in a league of ${CFG.league} (made up for now).</li><li>Top ${CFG.prizePlace} on the weekly board wins a ${CFG.prize.week[0]} pack, on the monthly board a ${CFG.prize.month[0]} pack. Reaching a new rank wins a pack too.</li><li>A card that counted on a weekly board is worth less the next time, until the new season.</li><li>Just for you and the Challenge board can only add virtual rank points. The Season board gives badges only.</li><li>Your place in the Season quest wins boosts and lives for next season, like the real one.</li><li>Your first win each season earns double.</li><li>You only gain or lose rank points after you join the season.</li></ul></details></div>`;
}
function rTimeline() {
  const s = st();
  const lad = s.lad, N = R()[lad.rank + 1];
  $("#ovbody").innerHTML = `<div class="socpop evpop"><div class="pickhead"><h2>Virtual timeline</h2>${SOC_INFO.btn("Newest first. Green is virtual rank points won, red is lost, and \"now\" is where it left you. A loss can be held back: rank points never go below 0, and for a month after moving up you can't drop.")}</div>
    <div class="evnow">${emblem(lad.rank)}<span><b>${R()[lad.rank].name} · ${lad.pts} rank points</b><small>${N ? `${N.from - lad.pts} more to ${N.name}` : "Top rank"}</small></span></div>
    ${s.results.length ? `<ul class="events">${s.results.map(x => `<li class="${x.to > x.from ? "rankup" : x.to < x.from ? "rankdown" : ""}"><span><b>${esc(x.name)}</b><small>${KIND[x.kind]}${x.place ? ` · ${nth(x.place)} of ${x.of}` : ""}${x.won ? ` · won ${x.won}` : ""}</small>${x.why ? `<small>${esc(x.why)}</small>` : ""}${x.to > x.from ? `<small>Moved up to ${R()[x.to].name}.</small>` : x.to < x.from ? `<small>Dropped to ${R()[x.to].name}.</small>` : ""}</span><em class="${x.d > 0 ? "up" : x.d < 0 ? "down" : ""}">${sign(x.d)}<small>${x.after != null ? `now ${x.after}` : "rank points"}</small></em></li>`).join("")}</ul>` : '<p class="muted">Nothing yet.</p>'}</div>`;
}
function rPoints() {
  const lad = st().lad, n = CFG.league, rows = [1, 10, 20, 30, 40, 45, 50].map(p => `<tr><td>${nth(p)}</td><td>${sign(SS().points("month", p, n, lad))}</td><td>${sign(SS().points("week", p, n, lad))}</td></tr>`).join("");
  $("#ovbody").innerHTML = `<div class="socpop ptspop"><h2>Point distribution</h2><table><tr><th>Place</th><th>Monthly</th><th>Weekly</th></tr>${rows}</table><p class="muted">Rank points. Places in between follow a straight line.</p></div>`;
}
// ---- popups ----
// The first time you open the virtual boards: what they are, and joining.
function showIntro() { if (ov || !(state.view === "virtual" || (state.view === "board" && window.EMBER_SIDE && window.EMBER_SIDE.onVirtual())) || st().intro) return; st().intro = true; if (freeBoosts()) rew().seen = true; V().keep(); openOverlay("vintro"); }      // the intro shows the boosts, so no boosts pop-up after it
function rIntro() {
  const tray = window.SOC_TRAY ? window.SOC_TRAY.tray("virtual", false, true) : "";
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Virtual boards</h2>${tray ? `<div class="introboosts"><b>Your boosts this season</b><div class="boostbig">${tray}</div></div>` : ""}<p>A rank ladder just for your <b>virtual cards</b>, separate from your real rank.</p>
    <ul class="guidel"><li>A weekly board and a monthly board, ${CFG.league} players each (made up for now).</li><li>Your best ${capOf()} cards count. Higher ranks count more.</li><li>Top ${CFG.prizePlace} and every new rank win packs.</li><li>You join each season to play. Until then nothing is gained or lost. Once joined you can't leave that season.</li></ul>
    <label class="setsw"><span><b>Join every season by itself</b><small>You can change this in Settings.</small></span><input type="checkbox" data-vbauto ${st().lad.auto ? "checked" : ""}></label>
    <div class="dact stack">${joined() ? "" : '<button class="pill-btn primary" data-vb="introjoin">Join this season</button>'}<button class="pill-btn" data-vb="introno">${joined() ? "Got it" : "Not now"}</button></div></div>`;
}
function rLadder() {
  const lad = st().lad;
  $("#ovbody").innerHTML = `<div class="socpop ladpop"><h2>Virtual ranks</h2><ol>${R().map((r, i) => `<li class="step${i === lad.rank ? " me" : ""}">${emblem(i)}<span><b>${r.name}${r.season ? " *" : ""}</b><small>From ${r.from.toLocaleString()} points · ${r.solo} cards count</small></span></li>`).reverse().join("")}</ol><p class="muted">* Starts over every season. Virtual rank is separate from your real rank.</p></div>`;
}
function rAll() { const t = SS().now(), rows = rowsOf(tab, t), list = tab === "global" || tab === "quest" ? rows.filter(r => r.place <= 100 || r.me) : rows, name = tab === "quest" ? Q().questOf(t).name : tab === "chal" ? SS().chalOf(t).name : tab === "global" ? SS().globalOf(t).name : themeName(tab, t);
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${KIND[tab]}</h2><p class="muted">${esc(name)} · made-up players</p><ol class="lb ssnlb">${list.map(r => row(r, tab)).join("")}</ol></div>`; }
function rEntry(arg) {
  const [kind, id] = arg.split("|"), r = rowsOf(kind).find(x => x.id === id); if (!r) return;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(r.name)}</h2><p class="muted">${nth(r.place)} · <b>${r.total} ◆</b> from ${r.list.length} ${r.list.length === 1 ? "card" : "cards"}</p><div class="grid vgrid">${r.list.map(i => `<div class="vtile">${V().face(i.c)}<small>${i.tag != null ? esc(i.tag) : `${i.v} ◆`}</small></div>`).join("")}</div></div>`;
}
// Choosing the cards for a hand-in. Lowest diamonds first, so the rare ones are easy to keep.
const HS = { i:0, ids:[] };
function rHand(arg) {
  const i = +arg, it = personal().items[i]; if (!it) return;
  const pool = fitting(it.rule), have = new Set(pool.map(c => c.id)); HS.ids = HS.ids.filter(id => have.has(id));
  const on = new Set(HS.ids), full = on.size >= it.n;
  const chosen = HS.ids.map(id => byId[id]).filter(Boolean);
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>Hand in ${it.n} ${esc(it.name)}</h2>${SOC_INFO.btn("Tap cards to put them in the places, hold one to see its details. Fill for me picks your lowest-diamond cards, so the rare ones stay free. A handed-in card can't be handed in again this season. It isn't worn, and it still counts on every other board.")}</div><p class="pcount">+${it.pts} virtual rank points</p>
    <div class="handbar">${SOC_PICK.slots(chosen, it.n, c => `data-vb="hsel" data-arg="${esc(c.id)}"`)}<div class="hbtns"><button class="pill-btn" data-vb="hfill">Fill for me</button>${SOC_PICK.go(on.size === it.n ? "Hand in" : `Hand in · ${on.size} of ${it.n}`, 'data-vb="hgo"', on.size === it.n)}</div></div>
    <div class="grid vgrid">${pool.slice(0, 120).map(c => `<button class="vpick pickt" data-info="${esc(c.id)}" data-infokind="virtual" data-vb="hsel" data-arg="${esc(c.id)}" aria-pressed="${on.has(c.id)}" ${on.has(c.id) || !full ? "" : 'aria-disabled="true"'}>${V().face(c)}<small>${on.has(c.id) ? "✓ Chosen" : `${c.dia} ◆`}</small></button>`).join("")}</div></div>`;
}
function rLife() {
  const p = st().pending || []; if (!p.length) { $("#ovbody").innerHTML = '<div class="socpop narrow"><h2>All settled</h2><p class="muted">No losses waiting.</p></div>'; return; }
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Use a life?</h2><p>You have <b>${rew().lives === 1 ? "1 life" : `${rew().lives} lives`}</b>. A life cancels a loss.</p>
    ${p.map((x, i) => `<section class="socbox"><p>${esc(x.label)}: you lost <b>${x.n} virtual rank points</b>.</p><div class="dact"><button class="pill-btn primary" data-vb="life" data-arg="${i}">Use a life, get ${x.n} back</button><button class="pill-btn" data-vb="keep" data-arg="${i}">Keep my life</button></div></section>`).join("")}
    <p class="muted">Lives expire when the season ends. If you haven't decided by then, they are used on your biggest losses for you.</p></div>`;
}
function rChoose() {
  const t = SS().now(), m = mine(tab, t), on = new Set(m.chosen.map(i => i.c.id)), list = SOC_PICK.apply("vb:" + tab, m.fit, i => i.c, i => i.v);
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>Choose my cards</h2>${SOC_INFO.btn("Tap a card to choose it, hold it to see its details. Empty places are filled at random from your cards that fit.")}</div><p class="pcount"><b>${on.size} of ${m.cap}</b> chosen</p>
    ${SOC_PICK.tools("vb:" + tab, { count:m.fit.length, fill:`<button class="pill-btn primary" data-vb="vbest" data-arg="${tab}" ${m.fit.length ? "" : "disabled"}>Fill with my best</button>`, clear:`<button class="pill-btn" data-vb="vclear" data-arg="${tab}" ${on.size ? "" : "disabled"}>Clear</button>` })}
    <div class="grid vgrid">${list.slice(0, 120).map(i => `<button class="vpick pickt" data-info="${esc(i.c.id)}" data-infokind="virtual" data-vb="pick" data-arg="${esc(i.c.id)}" aria-pressed="${on.has(i.c.id)}">${V().face(i.c)}<small>${on.has(i.c.id) ? "✓ Chosen" : `${tab === "week" && i.v < i.c.dia ? `<s>${i.c.dia}</s> ` : ""}${i.v} ◆`}</small></button>`).join("")}</div></div>`;
}
document.addEventListener("click", e => {
  const m = e.target.closest("[data-vb]"); if (!m) return; e.stopImmediatePropagation(); e.preventDefault();
  const a = m.dataset.vb, arg = m.dataset.arg;
  if (a === "join") return askConfirm({ title:"Join this season?", text:"You can gain and lose virtual rank points until the season ends. You can't leave it once joined.", ok:"Join", run:join });
  if (a === "introjoin") { closeOverlay(); return join(); }
  if (a === "introno") return closeOverlay();
  if (a === "boost") { toggleBoost(arg); return render(); }
  if (a === "boosts") return openOverlay("vboosts");
  if (a === "qrewards") return openOverlay("qrewards", "virtual");
  if (a === "qpick") { QS.all = false; return openOverlay("vqpick"); }
  if (a === "qall") { QS.all = true; return renderOverlay(); }
  if (a === "qbest" || a === "qnone" || a === "qtoggle") {
    const t = SS().now(), q = Q().questOf(t), e = vquest(), cap = qCap(e), own = new Set(V().owned()), cur = e.ids.filter(x => own.has(x));
    if (a === "qbest") e.ids = ownedCards().sort((x, y) => Q().worth(y, q) - Q().worth(x, q)).slice(0, cap).map(c => c.id);
    else if (a === "qnone") e.ids = [];
    else e.ids = cur.includes(arg) ? cur.filter(x => x !== arg) : cur.length < cap && own.has(arg) ? [...cur, arg] : cur;
    V().keep(); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return render();
  }
  if (a === "lifepop") return openOverlay("vlife");
  if (a === "life" || a === "keep") { if (a === "life") useLife(+arg); else { st().pending.splice(+arg, 1); V().keep(); } if (!waitingLife()) closeOverlay(); else renderOverlay(); return render(); }
  if (a === "hand") { HS.i = +arg; HS.ids = []; return openOverlay("vhand", arg); }
  if (a === "hsel") { const x = HS.ids.indexOf(arg), it = personal().items[HS.i]; if (x >= 0) HS.ids.splice(x, 1); else if (it && HS.ids.length < it.n) HS.ids.push(arg); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return; }
  if (a === "hgo") { handIn(HS.i, HS.ids); HS.ids = []; closeOverlay(); return render(); }
  if (a === "bonus") return openOverlay("vbonus");
  if (a === "bdone") return closeOverlay();
  if (a === "bsel") { const t = SS().now(), i = SS().bweekOf(t), k = vbkey(t), all = vbstore()[k] || (vbstore()[k] = []), ids = all[i] || (all[i] = []), x = ids.indexOf(arg);
    if (x >= 0) ids.splice(x, 1); else if (ids.length < BP()) ids.push(arg);
    Object.keys(vbstore()).forEach(key => { if (+key.split(":")[1] < t - 100 * DAY) delete vbstore()[key]; });
    V().keep(); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return render(); }
  if (a === "ladder") return openOverlay("vladder");
  if (a === "timeline") return openOverlay("vtime");
  if (a === "points") return openOverlay("vpoints");
  if (a === "all") { tab = arg; return openOverlay("vlist"); }
  if (a === "choose") { tab = arg; return openOverlay("vchoose"); }
  if (a === "entry") { if (ov) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop }); return openOverlay("ventry", arg); }
  if (a === "vbest" || a === "vclear") { const t = SS().now(), s = st(), x = mine(arg, t); s.picks[boardKey(arg, t)] = a === "vclear" ? [] : x.fit.slice().sort((p, q) => q.v - p.v).slice(0, x.cap).map(i => i.c.id); V().keep(); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return render(); }
  if (a === "vbbest") { const t = SS().now(), Z = SS(), i = Z.bweekOf(t), k = vbkey(t), all = vbstore()[k] || (vbstore()[k] = []), other = new Set(all.filter((x, w) => w !== i).flat());
    all[i] = V().owned().map(id => byId[id]).filter(c => c && Z.bonusFits(c, t, i) && !other.has(c.id)).sort((p, q) => mval(q, t) - mval(p, t)).slice(0, BP()).map(c => c.id); V().keep(); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return render(); }
  if (a === "hfill") { const it = personal().items[HS.i]; if (it) HS.ids = fitting(it.rule).slice().sort((p, q) => p.dia - q.dia).slice(0, it.n).map(c => c.id); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return; }
  if (a === "pick") {
    const t = SS().now(), s = st(), x = mine(tab, t), ids = x.chosen.map(i => i.c.id), at = ids.indexOf(arg);
    if (at >= 0) ids.splice(at, 1); else if (ids.length < x.cap) ids.push(arg);
    s.picks = { ["week:" + startOf("week", t)]:s.picks["week:" + startOf("week", t)] || [], ["month:" + startOf("month", t)]:s.picks["month:" + startOf("month", t)] || [] };      // old boards are dropped
    s.picks[boardKey(tab, t)] = ids; V().keep(); const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; return render();
  }
}, true);
document.addEventListener("change", e => { if (e.target.matches("[data-vbauto]")) { st().lad.auto = e.target.checked; V().keep(); } });
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
Object.assign(E.overlays, { vqpick:rQPick, vboosts:rVBoosts, vlife:rLife, vhand:rHand, vintro:rIntro, vladder:rLadder, vlist:rAll, ventry:rEntry, vchoose:rChoose, vtime:rTimeline, vpoints:rPoints, vbonus:rBonus });
// trade.js: cards you can't trade until the season resets, with the reason. Only cards you chose count; random fills don't.
function inUse() {
  const s = st(), t = SS().now(), out = {};
  ["week", "month"].forEach(k => ((s.picks || {})[boardKey(k, t)] || []).forEach(id => { out[id] = "On a board"; }));
  (vbstore()[vbkey(t)] || []).forEach(ids => (ids || []).forEach(id => { out[id] = "Bonus card"; }));
  (vquest().ids || []).forEach(id => { out[id] = "In the season quest"; });
  Object.keys(handed()).forEach(id => { out[id] = "Handed in"; });
  return out;
}
window.EMBER_VBOARD = { inUse, rew, lad:() => st().lad, banner, page, settle, settleChal, settleSeason, endSeason, place:() => { const r = board("week").find(x => x.me); return r.total ? nth(r.place) : ""; } };
})();
