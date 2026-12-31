// Project Ember: COMPETITIVE SEASONS. Rules first, screens second. Fills the Board page (called by boards.js).
// Two ladders: Solo (you) and Team (ONE team per person). Communities are social only and never touch this file. Team screens: teams.js.
// Bronze to Diamond: a normal climb with no resets. Champion and up: 2-month seasons, and everyone goes back to the start of Champion. Solo extras (personal challenges, season quest, boosts, lives): quests.js.
// A separate Challenge board (app-wide, variety instead of rarity) gives badges and bonus Solo points.
// Two boards on each ladder: Monthly (new cases, with boosts) and Weekly (a theme). Numbers to change are all in CFG.
// Everything is DEMO: saved on this device under "ember.season.v2", opponents are made up.
(function () {
const X = window.SOC, DAY = 864e5, KEY = "ember.season.v2";
const CFG = {
  // WHAT runs when (cases, boosts, weekly themes, challenges) is in season-plan.js. This block is only HOW it scores.
  boost:1.5,
  // Monthly boards count the cases of the last monthWindow months (this month's and the ones before), so a store that gets a case late still works.
  // Each week of the month also has a bonus category, the same for everyone: up to bonusPicks cars that fit it count on top. Locked when that week ends.
  monthWindow:4, bonusPicks:2,
  leagueSize:50,
  // A season lasts seasonMonths. When it ends, everyone in a rank marked "season" (Champion and up, Solo and Team) goes back to the start of Champion.
  // Ranks below that never reset. Seasons still set when boosts, worn cars and the season quest start over for everyone.
  seasonMonths:2,
  // Every season your first boostWins winning boards earn boostBy times the points. A team also gets boostPicks doubles its leaders put on a board.
  // Only a win uses one up. A pick nobody used goes on the season's last monthly board by itself. Solo gets boosts from the season quest instead.
  boostWins:1, boostPicks:1, boostBy:2,
  // Rank points are a straight line: 1st place earns "win", falling to 0 at the zeroAt mark (4/5 of the way down), then sliding to minus "lose" for last place.
  zeroAt:.8, win:{ month:120, week:30 }, lose:{ month:40, week:10 },
  // Champion and up is 50/50: the top half of the board gains, the bottom half loses, and last place loses 2/3 of what 1st wins. Solo and Team.
  champ:{ zeroAt:.5, lose:{ month:80, week:20 } },
  // Below Champion, winning pays more than losing costs on purpose, so everyone climbs over time.
  // Rank points for a challenge badge. Solo rank only, and a challenge can never cost points.
  challengePts:{ champ:40, podium:30, ten:20, fin:10 },
  // from = points needed. solo = cars that score. week / month = team cars, ...Per = most from one member.
  // from = Solo points needed, team = team points needed (lower, because teams get no challenge points). season = starts over every season.
  // Goal: a collection of 300 to 500 cars reaches Champion in about 1.5 years; about 100 more cars and a well-played season reaches Ultimate Champion.
  // Simulated (docs/social/season_sim_cars.js): 300 to 500 cars, playing 80% of boards, take about 1.5 years to Champion (Solo and Team). With the 50/50 split in
  // Champion, finishing top 10 on 80% of boards reaches Ultimate Champion in about 80% of Solo seasons (with half of the personal challenges; 85% or more with quest boosts too) and 90% of Team seasons. Retune once real people play.
  ranks:[
    { name:"Bronze",   from:0,    team:0,    solo:5,  week:15, weekPer:4, month:35, monthPer:8 },
    { name:"Silver",   from:250,  team:175,  solo:7,  week:17, weekPer:4, month:37, monthPer:8 },
    { name:"Gold",     from:700,  team:500,  solo:10, week:20, weekPer:5, month:40, monthPer:9 },
    { name:"Platinum", from:1250, team:1000, solo:12, week:22, weekPer:5, month:42, monthPer:9 },
    { name:"Diamond",  from:2000, team:1600, solo:15, week:25, weekPer:5, month:45, monthPer:10 },
    { name:"Champion",          season:true, from:2800, team:2400, solo:17, week:27, weekPer:6, month:47, monthPer:10 },
    { name:"Grand Champion",    season:true, from:3000, team:2550, solo:17, week:27, weekPer:6, month:47, monthPer:10 },
    { name:"Ultimate Champion", season:true, from:3200, team:2700, solo:17, week:27, weekPer:6, month:47, monthPer:10 }
  ],
  wearLess:1, wearFloor:.5,             // weekly boards only. 2nd use in a season: wearLess diamonds off. 3rd use and after: wearFloor of its diamonds. Never below that. Full again each season
  joinDays:7,                           // join a season within this many days and the boards already open count. Later, you start with the next board
  teamMin:5, teamMax:30, waitDays:14,   // members needed to compete, most allowed, days in a team before your cars count
  RANK_ART:"assets/ranks/"              // bronze.png, silver.png, ... A missing picture falls back to a plain shield.
};
const PLAN = window.EMBER_SEASON_PLAN, ROT = PLAN.rotation;
if (window.EMBER_DEMO) Object.assign(CFG, { joinDays:window.EMBER_DEMO.joinDays, waitDays:window.EMBER_DEMO.waitDays });
// DEMO BUILD (demo.js, only in the copy friends get): short periods counted from the first time the app was opened, not from the calendar.
const D = window.EMBER_DEMO;
const nth_ = (t, days) => Math.floor((t - D.start) / (days * DAY));
const period = (t, days, add = 0) => D.start + (nth_(t, days) + add) * days * DAY;
// Demo teams. You start in the first one. Teams people create are saved in st().made.
const TEAMS = D && D.teams ? D.teams : { pit:{ name:"Pit Crew", logo:7, join:"request", blurb:"Friends chasing rank together.", rule:{}, leader:"maya", people:[...(D ? ["offwall"] : []), "maya", "dev", "kai", "rosa", "theo"] },
  rats:{ name:"Track Rats", logo:13, join:"open", blurb:"Our collection is track cars only. In the rankings, anything goes.", rule:{ bodies:["Race car"] }, leader:"sth_sam", people:["ivy", "redline_ron", "jdm_jun", "muscle_mo", "sth_sam", "euro_elle", "pegs_pat"] } };
const SOLO_BOTS = ["PegHunter22", "CasePicker", "BlisterBen", "TinyGarage", "LooseLou", "DiecastDee", "AisleNine", "WheelSwapWes", "MintMara", "CardedCarl", "SpinnerSue", "GravityGus", "LoopLena", "RustyRob", "ChromeCleo", "TampoTim", "BasePlateBo", "PegWarmerPete", "CollectorCam", "HotLapHana", "TrackTedd", "BoosterBri", "CurbsideCal", "VintageVic", "RubberRae", "FlameJobFlo", "GarageGwen", "TinyTurbo", "AxleAnnie", "LoopLoopLee", "ScaleSixtyFour"];
const TEAM_BOTS = ["Peg Patrol", "Night Shift", "The Card Backs", "Basement Racers", "Case Crackers", "Orange Track", "Blue Card Crew", "Spare Wheels", "Peg Aisle Club", "Loose Lugnuts", "Garage 64", "Tiny Torque", "Axle Alliance", "Blister Pack", "Shelf Hunters", "Redline Row", "Small Block", "Pocket Rockets", "Die Hard Diecast", "Loop Squad", "Pit Lane Pals", "Checkered Past", "Curb Finds", "Rolling Stock", "Paint Chips", "Zamac Attack", "Full Tilt", "Late Apex", "Slot Machines", "Tampo Town", "Gravity Kings", "Hood Scoops", "Card Corner", "Wheel Deal", "Cold Start", "Gearheads 64", "Bay Three", "Turn Four", "Loose Change", "Hub Cap Heroes", "Shoebox Racers", "Red Tab", "Desk Drifters", "Mini Motors", "Bench Racers", "Clean Peg", "The Long Haul", "Sunday Drivers"];
const KINDS = { month:D ? "Monthly Board (demo: twice as fast)" : "Monthly Board", week:"Weekly Board" }, SCOPES = { solo:"Solo", team:"Team" };
const UI = { page:"home" };

// ---- saved state. The wear log is separate from the garage, so removing a car never resets its timer. ----
let S = null;
const freshBoost = team => ({ boost:CFG.boostWins, pick:team ? CFG.boostPicks : 0, pickOn:"" });      // pickOn = the board the pick is set on, like "week:<its start>"
const ladder = team => ({ pts:0, rank:0, safe:0, rating:50, team:!!team, ...freshBoost(team) });
const blank = () => { const t = Date.now(); return { shift:0, at:t, solo:ladder(), teams:Object.fromEntries(Object.keys(TEAMS).map(id => [id, ladder(true)])), team:D && D.myTeam || "pit", joined:t - 40 * DAY,
  made:{}, tedit:{}, moved:{}, since:{}, log:{ solo:{}, team:{} }, seen:{}, votes:{}, badges:[], sample:false, history:[], news:[], newsSeen:true, picks:{}, seed:0 }; };
const st = () => { if (!S) { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} S = Object.assign(blank(), s || {}); Object.keys(TEAMS).forEach(id => { if (!S.teams[id]) S.teams[id] = ladder(true); }); if (D && !s) demoSetup(S); [S.solo, ...Object.values(S.teams)].forEach(l => { const team = l !== S.solo; if (l.team === undefined) Object.assign(l, { team, ...freshBoost(team) }); l.rank = rankFor(l.pts, l); }); } return S; };
// First open of the demo: already in the season, with the reward their place in last season's quest gave (D.last), and the ranks D.solo / D.team.
function demoSetup(s) {
  [s.solo, ...Object.values(s.teams)].forEach(l => { l.in = seasonStart(D.start); l.at = D.start; l.auto = true; });
  s.at = D.start;
  const L = D.last || { place:250, boosts:4, by:1.25, weeks:3, lives:0 }, days = Math.floor(L.weeks * D.weekDays);
  s.rew = { from:"last season", place:L.place, boosts:L.boosts, by:L.by, until:D.start + L.weeks * D.weekDays * DAY, lives:L.lives, firstBy:1, firstUntil:0, on:{}, used:{} };
  if (D.solo) s.solo.pts = D.solo.pts;
  if (D.team && s.teams[s.team]) s.teams[s.team].pts = D.team.pts;
  const e = { d:null, t:D.start, season:seasonStart(D.start), scope:"solo", title:"Welcome: your reward from last season", sub:`You placed ${L.place}th of 1,000 in the season quest`,
    note:`${L.boosts} boosts of ×${L.by}, to set within ${days} days${L.lives ? `, and ${L.lives} ${L.lives === 1 ? "life" : "lives"}` : ""}. Put one on a board you expect to do well on. Add and verify cars to start scoring.` };
  s.history = [e]; s.news = []; s.newsSeen = true;      // the boosts pop-up on the Solo screen tells them instead
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (x) {}
}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st())); } catch (e) {} };

// ---- the calendar. Weeks start on Monday, months on the 1st. The demo buttons move the clock (shift). ----
const now = () => Date.now() + st().shift;
const weekStart = t => { if (D) return period(t, D.weekDays); const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7).getTime(); };
const nextWeek = t => { if (D) return period(t, D.weekDays, 1); const d = new Date(weekStart(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7).getTime(); };
const monthStart = (t, add = 0) => { if (D) return period(t, D.monthDays, add); const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + add, 1).getTime(); };
const MONDAY0 = new Date(2024, 0, 1).getTime();
const weekNo = t => Math.round((weekStart(t) - MONDAY0) / (7 * DAY));
const monthNo = t => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
const fmtDay = t => new Date(t).toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" });
const shortDay = t => new Date(t).toLocaleDateString("en-US", { month:"short", day:"numeric" });
const monthName = t => D ? `Demo month ${nth_(t, D.monthDays) + 1}` : new Date(t).toLocaleDateString("en-US", { month:"long", year:"numeric" });
const left = t => { const h = Math.max(1, Math.ceil((t - now()) / 36e5)); if (D) return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d ${h % 24}h`; return h < 48 ? `${h} ${h === 1 ? "hour" : "hours"}` : `${Math.ceil(h / 24)} days`; };
const endOf = (kind, t) => kind === "week" ? nextWeek(t) : kind === "season" || kind === "global" ? seasonStart(t, 1) : kind === "three" ? Q().cycleEnd(t) : monthStart(t, 1);
const seasonStart = (t, add = 0) => { if (D) return period(t, D.seasonDays, add); const n = CFG.seasonMonths, m = Math.floor(monthNo(t) / n) * n + add * n; return new Date(Math.floor(m / 12), m % 12, 1).getTime(); };
const seasonName = t => { if (D) return `Demo ${nth_(t, D.seasonDays) + 1}`; const a = new Date(seasonStart(t)), b = new Date(seasonStart(t, 1) - 1), f = d => d.toLocaleDateString("en-US", { month:"short" }); return `${f(a)} to ${f(b)} ${b.getFullYear()}`; };
const startOf = (kind, t) => kind === "week" ? weekStart(t) : kind === "global" ? seasonStart(t) : monthStart(t);

// ---- what each board counts ----
const two = n => String(n).padStart(2, "0"), dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const turn = (list, i) => list[(i % list.length + list.length) % list.length];
// Boards ask for the same day's theme and cases once per car: the last answer is kept (until the plan or demo clock changes).
const MEMO = {};
const memo = (f, k, t) => { const m = MEMO[k] || (MEMO[k] = new Map()); if (m.d !== D || m.p !== PLAN) { m.clear(); m.d = D; m.p = PLAN; } if (m.has(t)) return m.get(t); if (m.size > 300) m.clear(); const v = f(t); m.set(t, v); return v; };
const casesOf = t => memo(casesOf_, "cs", t);
// A month's own cases: season-plan.js > months, else the rotation (12 lines = one per calendar month; a line without a year is that month's year).
const rotMonth = t => { const r = ROT.months.length === 12 ? ROT.months[new Date(t).getMonth()] : turn(ROT.months, monthNo(t)); return r.year ? r : Object.assign({ year:new Date(t).getFullYear() }, r); };
const casesOf_ = t => { if (D) return turn(D.plan.months, nth_(t, D.monthDays)); const p = PLAN.months[dayKey(t).slice(0, 7)]; return p && p.cases ? p : Object.assign({}, rotMonth(t), p || {}); };
// What a monthly board counts: its own month's cases and those of the months before it (CFG.monthWindow in all).
const windowOf = t => memo(m => Array.from({ length:CFG.monthWindow }, (_, i) => Object.assign({ t:monthStart(m, -i) }, casesOf(monthStart(m, -i)))), "win", monthStart(t));
const monShort = t => D ? `M${nth_(t, D.monthDays) + 1}` : new Date(t).toLocaleDateString("en-US", { month:"short" });
// The overall theme of the season a day belongs to (season-plan.js > seasons, else the rotation). Empty before themes began.
const seasonThemeOf = t => { if (D) return null; const s = seasonStart(t), k = dayKey(s).slice(0, 7), name = (PLAN.seasons || {})[k]; if (!ROT.seasons || k < PLAN.seasonsFrom) return null;
  return ROT.seasons.find(x => x.name === name) || turn(ROT.seasons, Math.floor(monthNo(s) / CFG.seasonMonths) + (PLAN.seasonsShift || 0)); };
// A themed season's weeks: 3 follow the theme (F), 2 or 3 cover the regions the theme leaves out (R), the rest come from the normal rotation.
function seasonWeek(t) {
  const s = seasonStart(nextWeek(t) - 1), th = seasonThemeOf(s); if (!th) return null;
  const i = Math.round((weekStart(t) - weekStart(s)) / (7 * DAY)), regions = ROT.regions.filter(r => r.id !== th.region);
  if (i % 3 === 0 && th.focus[i / 3]) return th.focus[i / 3];
  const other = i - Math.floor(i / 3) - 1;                       // 0, 1, 2... among the weeks that don't follow the theme
  return regions[other] || turn(ROT.open, weekNo(t));
}
const themeOf = t => memo(themeOf_, "th", t);
const themeOf_ = t => { if (D) return Object.assign({ metric:"rarity" }, turn(D.plan.weeks, nth_(t, D.weekDays))); const w = PLAN.weeks[dayKey(weekStart(t))] || seasonWeek(t) || turn(ROT.weeks, weekNo(t)), y = new Date(weekStart(t)).getFullYear();
  return Object.assign({ metric:"rarity" }, w, w.thisYear ? { name:`${w.name} ${y}`, rule:Object.assign({}, w.rule, { relMin:y, relMax:y }) } : {}); };
const boostsOf = t => { const all = casesOf(t).boosts || turn(ROT.boosts, monthNo(t)), mid = (monthStart(t) + monthStart(t, 1)) / 2; return { on:t >= mid ? all : all.slice(0, 1), next:t >= mid ? null : all[1], mid }; };
const fits = (c, kind, t) => { if (kind === "week") return X.ruleMatch(c, themeOf(t).rule);
  return windowOf(t).some(k => +c.year === k.year && [c.caseLetter, ...c.alsoInCases].some(l => l && (k.cases || []).includes(l))); };
const boosted = (c, kind, t) => kind === "month" && boostsOf(t).on.some(b => X.ruleMatch(c, b.rule));
const themeName = (kind, t) => kind === "week" ? themeOf(t).name : "Recent cases";
const casesLine = t => `<p class="muted mcases">${windowOf(t).map(m => `<span><b>${esc((m.cases || []).join(" "))}</b> ${monShort(m.t)}${!D && m.year !== new Date(m.t).getFullYear() ? ` (${m.year})` : ""}</span>`).join("")}</p>`;

// ---- monthly bonus picks. Each week of the month has a bonus category, the same for everyone (any car, any year). Up to CFG.bonusPicks
// cars that fit it count on top of the board's normal cars. You choose them during that week; when it ends they're locked, and a missed week is gone.
// Weeks here are days 1-7, 8-14, 15-21 and 22 to the end, so all four sit inside the month. On Team boards the team's best fitting cars go in by themselves.
const BWEEKS = 4;
const bweekStart = (t, i) => { const m = monthStart(t); if (D) return m + i * D.weekDays * DAY; const d = new Date(m); return new Date(d.getFullYear(), d.getMonth(), 1 + 7 * i).getTime(); };
const bweekEnd = (t, i) => i >= BWEEKS - 1 ? monthStart(t, 1) : Math.min(bweekStart(t, i + 1), monthStart(t, 1));
const bweekOf = t => { let i = 0; while (i < BWEEKS - 1 && t >= bweekStart(t, i + 1)) i++; return i; };
const bonusCat = (t, i) => { const p = casesOf(t).bonus, mi = D ? nth_(t, D.monthDays) : monthNo(t); return (p && p[i]) || (ROT.bonus && ROT.bonus.length ? turn(ROT.bonus, mi * BWEEKS + i) : null); };
const bonusFits = (c, t, i) => { const k = bonusCat(t, i); return !!k && X.ruleMatch(c, k.rule || {}); };
const bkey = (scope, t) => `${scope}:${monthStart(t)}`;
const bstore = () => st().bonus || (st().bonus = {});
const bval = (c, t) => r2(c.dia * (boosted(c, "month", t) ? CFG.boost : 1));
// Your bonus cars on this month's board, for the weeks so far. Each car once, and only while it is still in your online garage and fits.
function myBonus(scope, t) {
  const upto = bweekOf(t), have = new Map(myCars().map(c => [c.id, c])), used = new Set(), out = [];
  (bstore()[bkey(scope, t)] || []).forEach((ids, i) => { if (i > upto) return; (ids || []).slice(0, CFG.bonusPicks).forEach(id => { const c = have.get(id); if (c && !used.has(id) && bonusFits(c, t, i)) { used.add(id); out.push({ c, pid:"me", b:boosted(c, "month", t), v:bval(c, t), wk:i }); } }); });
  return out;
}
// Somebody else's (or a team's): the best fitting cars from what they own, most weeks.
function autoBonus(owners, t, seed, skip = new Set()) {
  const upto = bweekOf(t), used = new Set(skip), out = [];
  for (let i = 0; i <= upto; i++) {
    if (seed && h32(seed + ":bw" + i, monthStart(t) % 9973) > .8) continue;      // made-up players miss a week now and then
    let n = 0;
    for (const x of owners.flatMap(([pid, cars]) => cars.filter(c => bonusFits(c, t, i)).map(c => ({ c, pid, b:boosted(c, "month", t), v:bval(c, t), wk:i }))).sort((a, b) => b.v - a.v)) {
      if (n >= CFG.bonusPicks) break; if (used.has(x.c.id)) continue; used.add(x.c.id); out.push(x); n++; }
  }
  return out;
}
// Made-up players have no garage: their bonus cars are drawn from every car that fits, a little better for stronger players.
function botBonus(name, t, skill, pid) {
  const upto = bweekOf(t), out = [], used = new Set();
  for (let i = 0; i <= upto; i++) {
    const k = "b" + monthStart(t) + ":" + i, P = poolCache[k] || (poolCache[k] = CATALOG.filter(c => bonusFits(c, t, i) && (!D || D.ordinary(c)))); if (!P.length || h32(name + ":bw" + i, 77) > .55 + skill * .4) continue;
    for (let n = 0; n < CFG.bonusPicks; n++) { let c = null; for (let j = 0; j < 1 + Math.round(skill * 2); j++) { const x = P[Math.floor(h32(name + i + ":" + n + ":" + j, 91) * P.length)]; if (!c || x.dia > c.dia) c = x; }
      if (c && !used.has(c.id)) { used.add(c.id); out.push({ c, pid:pid || name, b:boosted(c, "month", t), v:bval(c, t), wk:i }); } }
  }
  return out;
}
const withBonus = (list, bonus) => { const ids = new Set(bonus.map(x => x.c.id)); return list.filter(i => !ids.has(i.c.id)).concat(bonus); };

// ---- wear (weekly boards only, because monthly cases change every month) ----
const addMonths = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, d.getDate()).getTime(); };
const rec = (scope, id, t = now()) => { const r = st().log[scope][id]; return r && seasonStart(r.first) === seasonStart(t) ? r : null; };
const worn = (scope, c, t) => { const r = rec(scope, c.id, t); const n = r ? r.n : 0, floor = c.dia * CFG.wearFloor; return !n ? c.dia : r2(n === 1 ? Math.max(c.dia - CFG.wearLess, floor) : floor); };
const fullAgain = (scope, id) => { const r = rec(scope, id); return r ? fmtDay(seasonStart(now(), 1)) : ""; };

// ---- joining a season. Nobody is in until they join; a ladder remembers the season it joined (in) and when (at). ----
const inSeason = (lad, t = now()) => !!lad && lad.in === seasonStart(t);
// Does this board count for this ladder? It belongs to the season it closes in. Joining late leaves out boards that were already open.
function counts(lad, kind, t = now()) {
  const s = seasonStart((kind === "chal" ? chalEnd(t) : endOf(kind, t)) - 1), from = kind === "chal" ? chalStart(t) : startOf(kind, t);
  return !!lad && lad.in === s && (lad.at < s + CFG.joinDays * DAY || from >= lad.at);
}
// Is there still a board this season that a join right now would count?
const worthJoining = () => { const t = now(), s = seasonStart(t); return t < s + CFG.joinDays * DAY || seasonStart(nextWeek(nextWeek(t)) - 1) === s || monthStart(t, 1) < seasonStart(t, 1); };
const roleNow = () => st().team ? X.myRole("t:" + st().team) : "";
const reqOf = lad => lad && lad.req && lad.req.season === seasonStart(now()) ? lad.req : null;
const post = (id, from, text) => { const all = X.st().chat, k = "t:" + id; (all[k] = all[k] || []).push({ from, text, t:Date.now() }); X.store(); };
function joinSeason(scope, by = "me") {
  const lad = L(scope); if (!lad || inSeason(lad)) return;
  lad.in = seasonStart(now()); lad.at = now(); lad.req = null;
  if (scope === "team") post(st().team, by, `We're in for the ${seasonName(now())} season.`);
  store(); render();
}
// Every result goes in the timeline. popup = also show it in the Results popup.
function log(e, popup = true) {
  const s = st(), x = { d:null, note:"", ...e, t:e.t || now() }; x.season = seasonStart(x.t);
  s.history.push(x); if (s.history.length > 400) s.history.shift();
  if (popup) { if (s.newsSeen) { s.news = []; s.newsSeen = false; } s.news.push(x); }
}

// ---- collections ----
let sampleCache = null;
const sample = () => sampleCache || (sampleCache = CATALOG.filter(c => h32(c.id, 301) < (c.caseLetter && +c.year === 2026 ? .16 : c.dia >= 3 ? .02 : .002)));
const myCars = () => st().sample ? sample() : X.myCol().g;
const daysIn = t => (t - st().joined) / DAY;
const waiting = (t = now()) => daysIn(t) < CFG.waitDays;

// ---- scoring ----
const r2 = v => Math.round(v * 100) / 100;
// items: [{ c, pid, v }]. Best by value, at most cap cars, at most per from one person, each release once.
function best(items, cap, per) {
  const out = [], ids = new Set(), by = {};
  for (const it of items.slice().sort((a, b) => b.v - a.v)) {
    if (out.length >= cap) break;
    if (it.v <= 0 || ids.has(it.c.id) || (by[it.pid] || 0) >= per) continue;
    ids.add(it.c.id); by[it.pid] = (by[it.pid] || 0) + 1; out.push(it);
  }
  return out;
}
const total = list => r2(list.reduce((a, i) => a + i.v, 0));
const caps = (scope, kind, rank) => { const R = CFG.ranks[rank]; return scope === "solo" ? [R.solo, R.solo] : [R[kind], R[kind + "Per"]]; };
function itemsOf(pid, scope, kind, t) {
  return (pid === "me" ? myCars() : X.carsOf(pid)).filter(c => fits(c, kind, t)).map(c => { const b = boosted(c, kind, t);
    const base = pid === "me" && kind === "week" ? worn(scope, c, t) : c.dia; return { c, pid, b, v:r2(base * (b ? CFG.boost : 1)) }; });
}
// When a score was reached. Only breaks ties: earlier wins.
const reachedMe = list => list.reduce((m, i) => Math.max(m, i.pid === "me" ? st().seen[i.c.id] || X.addedAt("me", i.c) || 0 : 0), 0);
// ---- the SEASON GLOBAL board: one theme a season, everyone together whatever their rank. Your best 25 cars that fit, by diamonds. No wear.
const GLOBAL = { cars:25, bots:500 };
function globalOf(t) {
  const th = seasonThemeOf(t), i = D ? nth_(t, D.seasonDays) : Math.floor(monthNo(t) / CFG.seasonMonths), found = th && ROT.seasons.find(x => x.name === th.name);
  return found || turn(ROT.seasons, i);
}
const globalItems = (pid, t) => (pid === "me" ? myCars() : X.carsOf(pid)).filter(c => X.ruleMatch(c, globalOf(t).global)).map(c => ({ c, pid, b:false, v:c.dia }));
const globalCache = {};
function globalBots(t) {      // made-up players until there is a server
  const k = seasonStart(t); if (globalCache[k]) return globalCache[k];
  const rule = globalOf(t).global, pool = CATALOG.filter(c => !c.unconfirmed && !c.special.includes("prototype") && (!D || D.ordinary(c)) && X.ruleMatch(c, rule)).sort((a, b) => b.dia - a.dia), seed = 2100 + Math.round(k / DAY) % 9973;
  return globalCache[k] = Array.from({ length:GLOBAL.bots }, (_, i) => {
    const name = SOLO_BOTS[i % SOLO_BOTS.length] + (i < SOLO_BOTS.length ? "" : Math.floor(i / SOLO_BOTS.length) + 1), skill = h32(name, seed), cars = new Map();
    for (let j = 0, n = 3 + Math.floor(skill * 26); j < n && cars.size < GLOBAL.cars; j++) { const c = pool[Math.floor(pool.length * Math.pow(h32(name + ":" + j, seed), 1 + skill * skill * 12))]; if (c) cars.set(c.id, c); }
    return { id:"b:g" + i, name, all:[...cars.values()].map(c => ({ c, pid:name, b:false, v:c.dia })), at:k + h32(name, seed + 1) * 20 * DAY };
  });
}
function globalBoard(t) {
  const k = seasonStart(t), span = seasonStart(t, 1) - k, part = Math.min(1, Math.max(0, (t - k) / span));      // made-up players fill up as the season goes
  const bots = globalBots(t).map(b => { const list = b.all.slice(0, Math.ceil(b.all.length * (.5 + .5 * part))); return { id:b.id, name:b.name, list, total:total(list), at:b.at }; });
  const people = ["me", ...X.people().map(p => p.id)].map(pid => { const list = best(pid === "me" ? myPicks("solo", "global", t, 0).list : globalItems(pid, t), GLOBAL.cars, GLOBAL.cars);
    return { id:pid, name:pname(pid), me:pid === "me", list, total:total(list), at:pid === "me" ? reachedMe(list) : k + h32(pid, 34) * 20 * DAY }; });
  return [...people, ...bots].filter(r => r.total > 0).sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name)).map((r, i) => ({ ...r, place:i + 1 }));
}
// The badge a place earns: the hardest one it reaches. The percent ones need at least 100 players.
const GLOBAL_TIERS = [["1st", 1], ["Top 3", 3], ["Top 5", 5], ["Top 10", 10]];      // season board badges, by place
function globalTier(place, of) {
  return (GLOBAL_TIERS.find(c => place <= c[1]) || [""])[0];
}
function settleGlobal(end) {      // the season's snapshot: your place and the top 10, kept for good
  const s = st(), t = end - 1, rows = globalBoard(t), me = rows.find(r => r.me); if (!me) return;
  const tier = globalTier(me.place, rows.length);
  s.globalSeasons = [{ season:seasonName(t), theme:globalOf(t).name, place:me.place, of:rows.length, score:me.total, tier, top:rows.slice(0, 10).map(r => [r.name, r.total, !!r.me]) }, ...(s.globalSeasons || [])];
  log({ t, scope:"solo", title:`Season board: ${globalOf(t).name}`, sub:`${nth(me.place)} of ${rows.length.toLocaleString()} · ${me.total} ◆`, note:tier ? `You earned the ${tier} badge.` : "" });
}
function globalCard() {
  const t = now(), g = globalOf(t), rows = globalBoard(t), me = rows.find(r => r.me), tier = me ? globalTier(me.place, rows.length) : "", m = myPicks("solo", "global", t, 0), past = st().globalSeasons || [];
  return `<section class="socbox"><h3>${esc(g.name)}</h3><p>${esc(g.globalText)}. Your best ${GLOBAL.cars} count, by diamonds.</p>
    <p class="muted">Time left: <b>${left(endOf("global", t))}</b> · ${rows.length.toLocaleString()} players${SOC_INFO.btn("Every rank plays together. Standings are saved when the season ends. Badges: 1st, Top 3, Top 5, Top 10.")}</p>
    <ol class="lb ssnlb">${topRows(rows, me, "global", "x", "Your placement")}</ol>
    ${me && tier ? `<p><b>On track for the ${tier} badge.</b></p>` : ""}
    ${m.fit.length ? `<p class="muted">${m.chosen.length ? `You chose <b>${m.chosen.length}</b>${m.random.length ? `, and ${m.random.length} are random` : ""}.` : `You haven't chosen, so ${m.random.length} random ${m.random.length === 1 ? "car counts" : "cars count"}.`}</p>` : ""}
    ${m.fit.length ? SOC_BTN.main("Choose my cars", 'data-ssn="choose" data-id="solo|global"', m.chosen.length < Math.min(m.n, m.fit.length)) : SOC_BTN.locked("Choose my cars", SOC_WHY.real())}${SOC_BTN.icons([["board", "Top 100", 'data-ssn="list" data-id="global|x"']])}
    ${past.length ? `<details><summary>Past seasons</summary>${past.map(p => `<h4>${esc(p.theme)} · ${esc(p.season)}: ${nth(p.place)} of ${p.of.toLocaleString()}</h4><ol class="muted">${p.top.map(([n, v, mine]) => `<li>${mine ? "<b>You</b>" : esc(n)} · ${pts(v)}</li>`).join("")}</ol>`).join("")}</details>` : ""}</section>`;
}
// ---- your cars on a weekly or monthly board. The ones you choose go in; the empty places are filled at random from the cars that fit,
// so having good cars only helps if you choose them. The random draw stays the same for one board.
const pickKey = (scope, kind, t) => `${scope}:${kind}:${startOf(kind, t)}`;
function myPicks(scope, kind, t, rank) {
  const s = st(); if (!s.seed) { s.seed = 1 + Math.floor(Math.random() * 1e9); store(); }
  const global = kind === "global", [cap, per] = global ? [GLOBAL.cars, GLOBAL.cars] : caps(scope, kind, rank), n = scope === "solo" ? cap : per, fit = global ? globalItems("me", t) : itemsOf("me", scope, kind, t).filter(i => i.v > 0), want = new Set(s.picks[pickKey(scope, kind, t)] || []);
  const chosen = fit.filter(i => want.has(i.c.id)).sort((a, b) => b.v - a.v).slice(0, n), has = new Set(chosen.map(i => i.c.id)), seed = (s.seed + Math.round(startOf(kind, t) / DAY)) % 999983;
  const random = fit.filter(i => !has.has(i.c.id)).sort((a, b) => h32(a.c.id, seed) - h32(b.c.id, seed)).slice(0, n - chosen.length);
  return { n, fit, chosen, random, list:chosen.concat(random) };
}
function togglePick(scope, kind, id) {
  const s = st(), t = now(), m = myPicks(scope, kind, t, L(scope).rank), ids = m.chosen.map(i => i.c.id), at = ids.indexOf(id);
  if (at >= 0) ids.splice(at, 1); else if (ids.length < m.n) ids.push(id);
  Object.keys(s.picks).forEach(k => { if (+k.split(":")[2] < t - 100 * DAY) delete s.picks[k]; });      // old boards
  s.picks[pickKey(scope, kind, t)] = ids;
}
const pickLine = (scope, kind) => { const m = myPicks(scope, kind, now(), L(scope).rank); if (!m.fit.length) return SOC_BTN.locked("Choose my cars", SOC_WHY.real());
  return `<p class="muted">${m.chosen.length ? `You chose <b>${m.chosen.length}</b>${m.random.length ? `, and ${m.random.length} ${m.random.length === 1 ? "is" : "are"} random` : ""}.` : `You haven't chosen, so ${m.random.length} random ${m.random.length === 1 ? "car counts" : "cars count"}.`}</p>
    ${SOC_BTN.main("Choose my cars", `data-ssn="choose" data-id="${scope}|${kind}"`, m.chosen.length < Math.min(m.n, m.fit.length))}`; };
function rChoose(arg) {
  const [scope, kind] = arg.split("|"), lad = L(scope); if (!lad) return;
  const m = myPicks(scope, kind, now(), lad.rank), on = new Set(m.chosen.map(i => i.c.id)), rnd = new Set(m.random.map(i => i.c.id)), full = on.size >= m.n;
  const pid = "ssn:" + arg, all = SOC_PICK.apply(pid, m.fit, i => i.c, i => i.v), show = UI.more === arg ? all.length : 60;
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>${kind === "global" ? "Season board" : `${SCOPES[scope]} · ${KINDS[kind]}`}: my cars</h2>${SOC_INFO.btn(`Tap a car to choose it, hold it to see its details. Places you leave empty are filled at random from your cars that fit. You can change this until the board closes.${scope === "team" ? " The team's best cars from all members count." : ""}`)}</div>
    <p class="pcount"><b>${on.size} of ${m.n}</b> chosen</p>
    ${SOC_PICK.tools(pid, { count:m.fit.length, fill:`<button class="pill-btn primary" data-ssn="best" data-id="${arg}" ${m.fit.length ? "" : "disabled"}>Fill with my best</button>`, clear:`<button class="pill-btn" data-ssn="unpick" data-id="${arg}" ${on.size ? "" : "disabled"}>Clear</button>` })}
    ${all.length ? `<div class="grid">${all.slice(0, show).map(i => { const is = on.has(i.c.id); return `<div class="tile ssntile pickt" role="button" tabindex="0" data-ssn="car" data-id="${esc(`${arg}|${i.c.id}`)}" data-info="${i.c.id}" aria-pressed="${is}" ${!is && full ? 'aria-disabled="true"' : ""}>${cardHTML(i.c, true)}<div class="who">${is ? "✓ Chosen · " : ""}${kind === "week" && i.v < i.c.dia ? `<s>${i.c.dia}</s> ` : ""}${pts(i.v)}${i.b ? ` · ×${CFG.boost}` : ""}${rnd.has(i.c.id) ? " · random pick" : ""}</div></div>`; }).join("")}</div>
      ${all.length > show ? `<div class="dact"><button class="pill-btn" data-ssn="more" data-id="${arg}">Show all ${all.length}</button></div>` : ""}` : `<div class="empty">${m.fit.length ? "No cars match your search." : "None of your online cars fit this board. Verify a car that does."}</div>`}</div>`;
}
function soloEntry(pid, kind, t, rank) {
  const [cap, per] = caps("solo", kind, rank), bonus = kind !== "month" ? [] : pid === "me" ? myBonus("solo", t) : autoBonus([[pid, X.carsOf(pid)]], t, pid), ids = new Set(bonus.map(x => x.c.id));
  const list = best((pid === "me" ? myPicks("solo", kind, t, rank).list : itemsOf(pid, "solo", kind, t)).filter(i => !ids.has(i.c.id)), cap, per).concat(bonus);
  return { id:pid, name:pid === "me" ? "You" : X.person(pid).name, me:pid === "me", list, total:total(list), at:pid === "me" ? reachedMe(list) : startOf(kind, t) + h32(pid, 31) * 5 * DAY };
}
// ---- teams: who is in which. One team per person, so a person is looked up, never listed twice. ----
const homeTeam = p => (Object.keys(TEAMS).find(id => TEAMS[id].people.includes(p)) || "");
const T = {
  all:() => [...Object.keys(TEAMS), ...Object.keys(st().made)],
  get:id => { const t = TEAMS[id] || st().made[id]; return t && Object.assign({}, t, st().tedit[id]); },
  mine:() => st().team,
  of:p => p === "me" ? st().team : p in st().moved ? st().moved[p] : homeTeam(p),
  people:id => ["me", ...X.people().map(p => p.id)].filter(p => T.of(p) === id).sort((a, b) => (T.get(id).leader === b) - (T.get(id).leader === a)),
  leads:id => !!id && T.get(id).leader === "me" && st().team === id,
  rank:id => { const i = st().teams[id].rank; return { i, name:CFG.ranks[i].name }; },
  points:id => st().teams[id].pts,
  joinedAt:p => p === "me" ? st().joined : st().since[p] || 0,
  wait:(p, t = now()) => Math.max(0, Math.ceil(CFG.waitDays - (t - T.joinedAt(p)) / DAY)),
  madeByMe:() => (st().made[st().team] || {}).by === "me" ? 1 : 0,        // the slot is free again once you leave the team you created
  taken:(name, not) => T.all().some(id => id !== not && X.sameName(T.get(id).name, name)),
  // A new team starts at Bronze. Its hidden matchmaking rating comes from its founder's own solo results, so strong players can't farm beginners.
  create:o => { T.leave(); const s = st(), id = "m" + now().toString(36); s.made[id] = { ...o, leader:"me", by:"me" }; s.teams[id] = Object.assign(ladder(true), { rating:s.solo.rating }); s.team = id; s.joined = now(); store(); return id; },
  daysIn:p => T.joinedAt(p) ? (now() - T.joinedAt(p)) / DAY : 60 + Math.floor(h32(p, 77) * 300),
  manages:id => X.canManage("t:" + id),
  edit:(id, o) => { if (!T.manages(id)) return; st().tedit[id] = Object.assign({}, st().tedit[id], o); store(); },
  invite:(id, p) => { if (!T.manages(id)) return "Only the leaders can invite."; if (T.of(p)) return `${X.person(p).name} is already in a team.`; if (T.people(id).length >= CFG.teamMax) return `Teams have at most ${CFG.teamMax} members.`;
    st().moved[p] = id; st().since[p] = now(); store(); return `${X.person(p).name} joined ${T.get(id).name}. Their cars count in ${CFG.waitDays} days.`; },
  kick:(id, p) => { if (!T.manages(id) || p === "me") return ""; st().moved[p] = ""; store(); return `${X.person(p).name} was removed.`; },
  join:id => { if (T.people(id).length >= CFG.teamMax) return "That team is full."; const t = T.get(id); T.leave(); const s = st(); s.team = id; s.joined = now(); store(); return `You joined ${t.name}${t.join === "request" ? " (in the real app the leader would approve you first)" : ""}. Your cars count in ${CFG.waitDays} days.`; },
  // Who takes over: a co-leader first, else the longest-standing member.
  next:id => T.people(id).filter(p => p !== "me").sort((a, b) => (X.members("t:" + id).find(m => m.id === b).role === "co") - (X.members("t:" + id).find(m => m.id === a).role === "co") || T.daysIn(b) - T.daysIn(a))[0],
  handOver:id => { const g = "t:" + id, m = X.st().mem; if (!T.leads(id)) { if (m[g]) delete m[g].me; return `You are now a member of ${T.get(id).name}.`; }
    const nx = T.next(id); if (!nx) return "There is nobody to hand it to yet."; st().tedit[id] = Object.assign({}, st().tedit[id], { leader:nx }); if (m[g]) delete m[g][nx]; store(); return `${X.person(nx).name} is now the leader of ${T.get(id).name}.`; },
  // Leaving: a leader hands over to a co-leader or the longest-standing member; a team with nobody left is deleted.
  leave:() => { const s = st(), id = s.team; if (!id) return ""; const t = T.get(id), led = T.leads(id), nx = led ? T.next(id) : "", m = X.st().mem["t:" + id]; if (m) delete m.me; s.team = ""; const rest = T.people(id); let msg = `You left ${t.name}.`;
    if (!rest.length) { delete s.made[id]; delete s.teams[id]; delete s.tedit[id]; msg += " It had no other members, so it was deleted."; }
    else if (led) { if (m) delete m[nx]; s.tedit[id] = Object.assign({}, s.tedit[id], { leader:nx }); msg += ` ${X.person(nx).name} is the new leader.`; }
    store(); return msg; },
  leaveWarn:() => { const id = st().team; if (!T.leads(id)) return ""; return T.people(id).length > 1 ? ` ${X.person(T.next(id)).name} becomes the leader.` : " You are the only member, so the team will be deleted."; }
};
const teamPeople = id => T.people(id);
function teamEntry(id, kind, t, rank) {
  const ppl = teamPeople(id), ok = ppl.length >= CFG.teamMin, [cap, per] = caps("team", kind, rank);
  const live = ppl.filter(p => !T.wait(p, t)), bonus = ok && kind === "month" ? autoBonus(live.map(p => [p, p === "me" ? myCars() : X.carsOf(p)]), t) : [];
  const list = ok ? withBonus(best(live.flatMap(p => p === "me" ? myPicks("team", kind, t, rank).list : itemsOf(p, "team", kind, t)), cap, per), bonus) : [];
  return { id:"t:" + id, name:T.get(id).name, me:st().team === id, list, total:total(list), at:Math.max(reachedMe(list), startOf(kind, t) + h32(id, 31) * 5 * DAY) };
}
// Made-up opponents. Better ranks and a higher hidden rating (matchmaking) bring stronger ones.
const botCache = {}, poolCache = {};
function pool(kind, t) { const k = kind + startOf(kind, t); return poolCache[k] || (poolCache[k] = CATALOG.filter(c => fits(c, kind, t) && (!D || D.ordinary(c)))); }
// DEMO (D.spread): opponents score around Mr_Offwall's cars on the same board, from (1 - spread) to (1 + spread) of his score.
// Solo boards: his own cars. Team boards: your team without you, so other teams are about as strong as yours.
const baseCache = {};
function demoBase(scope, kind, t, rank) {
  const [cap, per] = caps(scope, kind, rank), k = [scope, kind, startOf(kind, t), rank, st().team].join();
  if (k in baseCache) return baseCache[k];
  const ppl = scope === "solo" ? [D.base] : st().team ? teamPeople(st().team).filter(p => p !== "me" && !T.wait(p, t)) : [];
  return (baseCache[k] = total(best(ppl.flatMap(p => itemsOf(p, scope, kind, t)), cap, per)));
}
function bot(name, i, scope, kind, t, rank, rating) {
  const [cap, per] = caps(scope, kind, rank), P = pool(kind, t), seed = 900 + Math.round(startOf(kind, t) / DAY) % 9973 + rank * 17, skill = h32(name, seed);
  const base = D && D.spread ? demoBase(scope, kind, t, rank) : 0;
  if (base > 0) {
    const want = base * (1 - D.spread + 2 * D.spread * skill), items = []; let list = [];
    for (let n = 0; n < cap * 4 && P.length && total(list) < want; n++) {
      let c = null; for (let j = 0; j < (n < cap ? 1 : 3); j++) { const x = P[Math.floor(h32(name + n + ":" + j, seed) * P.length)]; if (!c || x.dia > c.dia) c = x; }      // past a full board: better cars, to reach the score
      const b = boosted(c, kind, t); items.push({ c, pid:scope === "solo" ? name : `Member ${n % Math.max(CFG.teamMin, Math.ceil(cap / per) + 1) + 1}`, b, v:r2(c.dia * (b ? CFG.boost : 1)) });
      list = best(items, cap, per);
    }
    return { id:"b:" + i, name, skill, list, total:total(list), at:startOf(kind, t) + h32(name, seed + 1) * 6 * DAY };
  }
  const k = D ? D.botCars(cap, skill) : Math.round(cap * (.35 + 1.1 * skill + .1 * rank + (rating - 50) / 160)), picks = D ? 1 : 1 + Math.round(skill * 1.4) + (scope === "team" && kind === "week" ? 1 : 0), items = [];
  for (let n = 0; n < k && P.length; n++) {
    let c = null; for (let j = 0; j < picks; j++) { const x = P[Math.floor(h32(name + n + ":" + j, seed) * P.length)]; if (!c || x.dia > c.dia) c = x; }
    const b = boosted(c, kind, t); items.push({ c, pid:scope === "solo" ? name : `Member ${n % Math.max(CFG.teamMin, Math.ceil(cap / per) + 1) + 1}`, b, v:r2(c.dia * (b ? CFG.boost : 1)) });
  }
  const list = best(items, cap, per);
  return { id:"b:" + i, name, skill, list, total:total(list), at:startOf(kind, t) + h32(name, seed + 1) * 6 * DAY };
}
const L = scope => scope === "solo" ? st().solo : st().teams[st().team];
function board(scope, kind, t = now()) {
  const lad = L(scope); if (!lad) return [];
  const rank = Math.min(lad.rank, CH), rating = Math.round(lad.rating / 10) * 10, key = [scope, kind, rank, rating, startOf(kind, t), boostsOf(t).on.length].join();
  const real = scope === "solo" ? ["me", ...X.people().map(p => p.id)].map(p => soloEntry(p, kind, t, rank)) : T.all().map(id => teamEntry(id, kind, t, rank));
  const names = scope === "solo" ? SOLO_BOTS : TEAM_BOTS;
  const bots0 = botCache[key] || (botCache[key] = names.slice(0, CFG.leagueSize - real.length).map((n, i) => bot(n, i, scope, kind, t, rank, rating)));
  const bots = kind !== "month" ? bots0 : bots0.map(b => { const list = withBonus(b.list, botBonus(b.name, t, b.skill, scope === "team" ? "Member 1" : b.name)); return Object.assign({}, b, { list, total:total(list) }); });
  const rows = [...real, ...bots].sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.place = i + 1; });
  return rows;
}
// ---- Challenge board: everyone together, whatever their rank. Gives badges and bonus Solo points, never takes any. No wear. ----
const chalStart = t => { if (D) return period(t, D.chalDays); const w = weekStart(t), d = new Date(w); return weekNo(t) % 2 ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7).getTime() : w; };
const chalEnd = t => { if (D) return period(t, D.chalDays, 1); const d = new Date(chalStart(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14).getTime(); };
const chalOf = t => PLAN.challenges[dayKey(chalStart(t))] || turn(ROT.challenges, Math.floor(weekNo(t) / 2));
const oneKey = { year:c => +c.year || "", make:c => ["Fantasy", "Unknown"].includes(c.make) ? "" : c.make, paint:c => c.color === "Unspecified" ? "" : `${c.colorFamily} ${c.body}` };
function chalCars(cars, ch) {       // the cars that count, each with what it counts for
  if (ch.one === "versions") { const by = {}; cars.forEach(c => (by[c.castingId] = by[c.castingId] || []).push(c));
    return Object.values(by).reduce((a, b) => b.length > a.length ? b : a, []).map(c => ({ c, tag:[c.year, c.color].join(" ") })); }
  const seen = new Map(), key = oneKey[ch.one]; cars.forEach(c => { const k = key(c); if (k && (!seen.has(k) || c.dia > seen.get(k).dia)) seen.set(k, c); });
  return [...seen].sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([k, c]) => ({ c, tag:String(k) }));
}
const chalCache = {};
let commonCars = null;
function chalBot(name, i, t) {
  const CARS = D ? commonCars || (commonCars = CATALOG.filter(D.ordinary)) : CATALOG;
  const seed = 1300 + Math.round(chalStart(t) / DAY) % 9973, skill = h32(name, seed), cars = new Map(), add = c => cars.set(c.id, c);
  for (let n = 0, own = D && D.spread ? D.ids.length * (1 - D.spread + 2 * D.spread * skill) : 6 + skill * 70; n < own; n++) add(CARS[Math.floor(h32(name + n, seed) * CARS.length)]);
  const fav = [...cars.values()][0].castingId; CARS.filter(c => c.castingId === fav).slice(0, 1 + Math.round(skill * 11)).forEach(add);
  const list = chalCars([...cars.values()], chalOf(t)).map(x => ({ ...x, pid:name }));
  return { id:"b:" + i, name, list, total:list.length, at:chalStart(t) + h32(name, seed + 1) * 12 * DAY };
}
function chalBoard(t) {
  const ch = chalOf(t), k = chalStart(t), bots = chalCache[k] || (chalCache[k] = SOLO_BOTS.slice(0, CFG.leagueSize - 1 - X.people().length).map((n, i) => chalBot(n, i, t)));
  const real = ["me", ...X.people().map(p => p.id)].map(pid => { const list = chalCars(pid === "me" ? myCars() : X.carsOf(pid), ch).map(x => ({ ...x, pid }));
    return { id:pid, name:pname(pid), me:pid === "me", list, total:list.length, at:pid === "me" ? reachedMe(list) : k + h32(pid, 33) * 12 * DAY }; });
  const rows = [...real, ...bots].sort((a, b) => b.total - a.total || a.at - b.at || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.place = i + 1; }); return rows;
}
const TIERS = { champ:"1st place", podium:"Podium", ten:"Top 10", fin:"Finisher" };
const tierOf = (r, ch) => !r.total ? "" : r.place === 1 ? "champ" : r.place <= 3 ? "podium" : r.place <= 10 ? "ten" : r.total >= ch.goal ? "fin" : "";
const Q = () => window.SOC_QUESTS;
function settleChallenge(end) {
  const s = st(), t = end - 1, ch = chalOf(t), rows = chalBoard(t), me = rows.find(r => r.me), tier = tierOf(me, ch);
  const on = counts(s.solo, "chal", t), board = "chal:" + chalStart(t), b = Q().boostFor(board, end);
  let d = null, note = tier ? `You earned the ${TIERS[tier]} badge.` : "";
  if (tier && on) { const m = b ? b.by : Q().firstWeek(end); d = Math.round(CFG.challengePts[tier] * m); const mv = addPoints(s.solo, d, end); if (m > 1) note += ` ×${m} boost.`; if (mv > 0) note += ` You moved up to ${CFG.ranks[s.solo.rank].name}.`; if (b) b.use(); }
  else if (tier) note += " No rank points, because you hadn't joined the season.";
  if (b) b.done();
  if (me.total) best1("ch", me.place, rows.length, fmtDay(t));
  if (me.total) log({ t, scope:"solo", d, after:s.solo.pts, rank:s.solo.rank, title:`Challenge: ${ch.name}`, sub:`${nth(me.place)} of ${rows.length} · ${me.total} ${ch.unit}`, note });
  if (tier) s.badges.unshift({ chal:true, name:ch.name, unit:ch.unit, tier, place:me.place, total:me.total, when:fmtDay(t), cars:me.list.map(i => [i.c.id, i.tag]) });
}
// All-time boards (drawn by boards.js): the same list shape, so a name opens the cars behind the score.
function allBoard(which) {
  const S2 = window.SOC_BOARDS.spec(which), M = X.METRICS[S2.metric];
  return X.rank(S2.pids, [S2.rule], S2.metric).map(r => { let cs = (r.id === "me" ? X.myCol().g : X.carsOf(r.id)).filter(c => X.ruleMatch(c, S2.rule)).sort((a, b) => M.car(b) - M.car(a) || b.dia - a.dia);
    if (S2.metric === "top10") cs = cs.slice(0, 10);
    if (S2.metric === "models") { const seen = new Set(); cs = cs.filter(c => !seen.has(c.castingId) && seen.add(c.castingId)); }
    return { id:r.id, name:r.name, me:r.id === "me", place:r.rank, total:r.score, text:X.fmt(r.score, M), list:cs.map(c => ({ c, pid:r.id, tag:S2.metric === "unique" || S2.metric === "models" ? "" : X.fmt(M.car(c), M) })) }; });
}
const rowsOf = (scope, kind) => scope === "quest" ? Q().qboard() : scope === "chal" ? chalBoard(now()) : scope === "all" ? allBoard(kind) : scope === "global" ? globalBoard(now()) : shown(scope, kind);
const shown = (scope, kind) => { const rows = board(scope, kind); return counts(L(scope), kind) ? rows : rows.filter(r => !r.me).map((r, i) => ({ ...r, place:i + 1 })); };
// Why a board doesn't count yet (empty = it does).
function outNote(scope, kind) {
  const lad = L(scope), t = now(); if (counts(lad, kind, t)) return "";
  const next = seasonStart(endOf(kind, t) - 1) !== seasonStart(t);
  if (next) return `This board closes next season. Join from ${shortDay(seasonStart(t, 1))} to count it.`;
  return inSeason(lad, t) ? "This board was already open when you joined, so it doesn't count." : "You're not in this board because you haven't joined the season.";
}
const score = (r, scope) => scope === "chal" ? `${r.total} ${chalOf(now()).unit}` : r.text || pts(r.total);
const boardName = (scope, kind) => scope === "global" ? "the Season board" : scope === "quest" ? "the season quest" : scope === "chal" ? `the ${chalOf(now()).name} challenge` : scope === "all" ? `the ${window.SOC_BOARDS.spec(kind).name} board` : `the ${SCOPES[scope]} ${KINDS[kind]}`;
// Points for a place (see zeroAt in CFG). Any place above the zero mark earns at least 1. No score = did not take part = nothing either way.
const markOf = lad => lad && lad.rank >= CH ? CFG.champ : CFG;       // which zero mark and losses apply at this rank
function points(kind, place, size, lad) {
  const M = markOf(lad), W = CFG.win[kind], B = M.lose[kind], z = M.zeroAt * size;
  if (size < 5) return Math.max(1, Math.round(W / 2));              // too few players to rank fairly
  if (place < z) return Math.max(1, Math.round(W * (z - place) / (z - 1)));
  return place <= z ? 0 : -Math.max(1, Math.round(B * (place - z) / (size - z)));
}
const CH = CFG.ranks.findIndex(x => x.season);      // Champion: the first rank with seasons. All seasonal ranks share the same leagues and car limits
const need = (i, lad) => CFG.ranks[i][lad && lad.team ? "team" : "from"];      // points a rank starts at, on this ladder
const rankFor = (pts, lad) => CFG.ranks.reduce((r, x, i) => pts >= need(i, lad) ? i : r, 0);
// Change a ladder's points. A rank can drop, except in the first month after moving up.
function addPoints(lad, d, t) {
  const was = lad.rank; lad.pts = Math.max(0, lad.pts + d);
  if (t < lad.safe) lad.pts = Math.max(lad.pts, need(was, lad));
  lad.rank = rankFor(lad.pts, lad);
  if (lad.rank > was) lad.safe = D ? t + D.safeDays * DAY : addMonths(t, 1);
  return lad.rank - was;
}
const sign = d => d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0";
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

// Close one board. end = the moment it closes; it is scored as it stood just before.
const boardId = (kind, t) => `${kind}:${startOf(kind, t)}`;
function settle(kind, end) {
  const s = st(), t = end - 1, used = { solo:[], team:[] }, res = [];
  for (const scope of Object.keys(SCOPES)) {           // score both ladders before changing anything
    const lad = L(scope); if (!counts(lad, kind, t)) continue;      // not joined: nothing gained, lost or worn
    const rows = board(scope, kind, t), me = rows.find(r => r.me); res.push({ scope, lad, rows, me });
    if (scope === "team" && me.list.some(i => i.pid === "me")) s.helped = `${s.team}:${seasonStart(t)}`;
    if (kind === "week") used[scope] = me.list.filter(i => i.pid === "me").map(i => i.c.id);
  }
  for (const { scope, lad, rows, me } of res) {
    const played = me.total > 0, base = played ? points(kind, me.place, rows.length, lad) : 0, win = base > 0, from = CFG.ranks[lad.rank].name, id = boardId(kind, t), solo = scope === "solo";
    // Which boost applies? One at most: a boost you put on this board, else the season's first win, else a first-week reward.
    const chosen = !solo && lad.pick > 0 && lad.pickOn === id, lastCall = !solo && lad.pick > 0 && !lad.boost && kind === "month" && seasonStart(end) === end, token = solo ? Q().boostFor(id, end) : null;
    let by = 1, why = "";
    if (win) {
      if (token) { by = token.by; why = token.label; token.use(); }
      else if (chosen || lastCall) { by = CFG.boostBy; why = `the team's pick ×${by}`; lad.pick--; }
      else if (lad.boost > 0) { by = CFG.boostBy; why = `first win ×${by}`; lad.boost--; }
      else if (solo && Q().firstWeek(end) > 1) { by = Q().firstWeek(end); why = `first week ×${by}`; }
    } else if (token || chosen) why = "boost returned";
    if (token) token.done(); if (chosen) lad.pickOn = "";
    const d = Math.round(base * by), before = { pts:lad.pts, rank:lad.rank, safe:lad.safe }, mv = addPoints(lad, d, end), who = solo ? "You" : me.name, label = `${kind === "month" ? monthName(t) : "Week of " + shortDay(weekStart(t))}, ${SCOPES[scope]}`;
    const real = lad.pts - before.pts, held = played && real !== d ? (before.pts + d < 0 ? `${sign(d)} held back: rank points can't go below 0.` : `${sign(d)} held back: you can't drop for a month after moving up.`) : "";
    if (played) lad.rating = Math.max(0, Math.min(100, lad.rating + ((rows.length - me.place) / (rows.length - 1) - .5) * 12));
    log({ t, scope, team:solo ? "" : s.team, d:played ? real : null, after:lad.pts, rank:lad.rank, moved:mv, title:`${KINDS[kind]}: ${themeName(kind, t)}`,
      sub:`${label} · ${played ? `${nth(me.place)} of ${rows.length}` : "no cars scored"}`, note:[why, held, mv ? `${who} ${mv > 0 ? "moved up" : "dropped"} from ${from} to ${CFG.ranks[lad.rank].name}.` : ""].filter(Boolean).join(" · ") });
    if (solo && d < 0) Q().lost(`${label}, ${nth(me.place)} of ${rows.length}`, before, lad);
    if (played && (solo || me.list.some(i => i.pid === "me"))) best1(solo ? (kind === "week" ? "sw" : "sm") : kind === "week" ? "tw" : "tm", me.place, rows.length, kind === "month" ? monthName(t) : "week of " + shortDay(weekStart(t)));
    if (solo) st().topRank = Math.max(st().topRank || 0, before.rank, lad.rank);
    // Stacking trophies: your own weekly wins and monthly top 3s, and your team's weekly wins when one of your cars counted.
    const tallyKey = !played ? "" : solo ? (kind === "week" ? (me.place === 1 ? "sw" : "") : me.place <= 3 ? "sm" : "") : kind === "week" && me.place === 1 && me.list.some(i => i.pid === "me") ? "tw" : "";
    if (tallyKey) (s.tally = s.tally || {})[tallyKey] = (s.tally[tallyKey] || 0) + 1;
    if (scope === "team" && kind === "month" && played && me.place <= 3) {
      const by = {}; me.list.forEach(i => { by[i.pid] = (by[i.pid] || 0) + i.v; });
      if (by.me) { const vals = Object.values(by).sort((a, b) => b - a), pos = vals.indexOf(by.me);
        s.badges.unshift({ team:me.name, when:monthName(t), place:me.place, rank:from, pts:r2(by.me), of:me.total, style:pos === 0 ? "gold" : pos < Math.ceil(vals.length / 4) ? "silver" : "plain", cars:me.list.filter(i => i.pid === "me").map(i => [i.c.id, i.v]) }); }
    }
  }
  for (const scope of Object.keys(used)) used[scope].forEach(id => { const r = rec(scope, id, t); s.log[scope][id] = r ? { first:r.first, n:r.n + 1 } : { first:t, n:1 }; });
}
// A season ends. Quest pays out, Champion and up get a badge and go back to the start of Champion, everyone gets fresh boosts. Lower ranks keep their points.
function endSeason(end) {
  settleGlobal(end);
  const s = st(), name = seasonName(end - 1), res = Q().closeSeason(end), mine = [["solo", s.solo, "You"], ...(s.team ? [["team", s.teams[s.team], T.get(s.team).name]] : [])];
  mine.forEach(([scope, l, who]) => { if (l.rank < CH) return;
    if (scope === "solo" ? l.in === seasonStart(end - 1) : s.helped === `${s.team}:${seasonStart(end - 1)}`) s.badges.unshift({ season:true, scope, who, name, rank:l.rank, pts:l.pts });      // a team badge needs one of your cars to have counted this season
    log({ t:end - 1, scope, team:scope === "team" ? s.team : "", reset:true, d:need(CH, l) - l.pts, after:need(CH, l), rank:CH, title:`Season ${name} is over`, sub:`${who} finished in ${CFG.ranks[l.rank].name}`, note:`${who === "You" ? "You start" : "The team starts"} again at the beginning of ${CFG.ranks[CH].name}.` }); });
  [s.solo, ...Object.values(s.teams)].forEach(l => { if (l.rank >= CH) { l.pts = need(CH, l); l.rank = CH; l.safe = D ? end + D.safeDays * DAY : addMonths(end, 1); } Object.assign(l, freshBoost(l.team), { req:null }); if (l.auto) { l.in = end; l.at = end; } });
  Q().giveRewards(res, end);
}
// Close every board that has ended up to now (real time passing, or the demo buttons).
function catchUp() {
  const s = st(), t = now(); if (s.at >= t) return;
  if (t - s.at > 366 * DAY) s.at = t - 366 * DAY;
  let any = false;
  for (;;) { const w = nextWeek(s.at), m = monthStart(s.at, 1), e = Math.min(w, m); if (e > t) break;
    any = true;
    const VB = window.EMBER_VBOARD; if (VB) { if (w === e) { VB.settle("week", e); if (chalEnd(e - 1) === e) VB.settleChal(e); } if (m === e) { VB.settle("month", e); if (seasonStart(e) === e) { VB.settleSeason(e); VB.endSeason(e); } } }      // virtual boards end with the real ones
    if (w === e) { settle("week", e); if (chalEnd(e - 1) === e) settleChallenge(e); } if (m === e) { settle("month", e); if (seasonStart(e) === e) endSeason(e); } s.at = e; }
  s.at = t; if (any) store();
}

// ---- screens ----
const pts = v => `${r2(v)} ◆`;            // a board score is in diamonds; "points" always means rank points
const emblem = (rank, big) => { const n = CFG.ranks[rank].name; return `<span class="emblem k${rank}${big ? " big" : ""}" aria-hidden="true"><b>${n.split(" ").map(x => x[0]).join("")}</b>${artOk(`${CFG.RANK_ART}${n.toLowerCase().replace(/ /g, "-")}.png`) ? `<img src="${CFG.RANK_ART}${n.toLowerCase().replace(/ /g, "-")}.png" alt="" onload="this.parentNode.classList.add('art')" onerror="this.remove()">` : ""}</span>`; };
const thumb = c => `<span class="th" title="${nameOf(c)}"><b>${esc((c.casting.match(/[a-z]/i) || ["?"])[0].toUpperCase())}</b>${artOk(ASSETS.silhouettes[c.silhouette]) ? `<img src="${ASSETS.silhouettes[c.silhouette]}" alt="" onerror="hide(this)">` : ""}${ASSETS.wikiPhotos.enabled && c.imageFile ? `<img src="${esc(ASSETS.wikiPhotos.url(c.imageFile))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="hide(this)">` : ""}</span>`;
const row = (r, scope, kind) => `<li class="${r.me ? "me" : ""}"><button class="ssnrow" data-ssn="entry" data-id="${esc([scope, kind, r.id].join("|"))}">
  <span class="rk${r.place <= 3 ? " r" + r.place : ""}">${r.place}</span><b>${esc(r.name)}</b><span class="ths">${r.list.slice(0, 3).map(i => thumb(i.c)).join("")}</span><em>${score(r, scope)}</em></button></li>`;
// The top 3 and you. In the demo Mr_Offwall is always listed too, so there is someone to chase.
function topRows(rows, me, scope, kind, label) {
  const keep = rows.filter((r, i) => i < 3 || r === me || (D && r.id === "offwall")); let last = 0;
  return keep.map(r => { const gap = r.place > last + 1 ? `<li class="gap">${r === me ? label : "⋯"}</li>` : ""; last = r.place; return gap + row(r, scope, kind); }).join("");
}
const range = (kind, n, lad) => `1st earns ${sign(points(kind, 1, n, lad))} rank points, last loses ${sign(points(kind, n, n, lad))}`;
const DEMO = '<span class="tag isdemo">DEMO</span>';
const bonusChips = t => { const B = boostsOf(t); return window.SOC_TRAY.bonus(B.on, B.next, B.mid); };
function boostLine(t) { const B = boostsOf(t); return `×${CFG.boost} for ${B.on.map(b => b.name).join(" and ")}${B.next ? `. A second boost unlocks ${shortDay(B.mid)}` : ""}`; }
// The quests live inside Solo, so the rank card says when one needs you.
function questLine(lad) {
  if (!lad || !inSeason(lad)) return "";
  const n = Q().ready(), text = n ? `Quests: ${n} ready to hand in` : Q().quest().ids.length ? "" : "Season quest: not entered";
  return text ? `<span class="tag pin">${text}</span>` : "";
}
// Your team's badge IS its rank: the team's picture in a frame that changes as the team ranks up.
// Own art: assets/ranks/team-bronze.png, team-silver.png, ... replaces the plain frame behind the picture.
const teamBadge = (rank, big) => { const t = st().team && T.get(st().team); if (!t) return ""; const n = CFG.ranks[rank].name;
  return `<span class="tb k${rank}${big ? " big" : ""}" title="${esc(t.name)}: ${n}">${artOk(`${CFG.RANK_ART}team-${n.toLowerCase().replace(/ /g, "-")}.png`) ? `<img class="tbframe" src="${CFG.RANK_ART}team-${n.toLowerCase().replace(/ /g, "-")}.png" alt="" onload="this.parentNode.classList.add('art')" onerror="this.remove()">` : ""}${window.SOC_UI.gLogo(t)}<small>${n.split(" ").map(x => x[0]).join("")}</small></span>`; };
function rankCard(scope) {
  const lad = L(scope);
  return `<button class="rankcard" data-ssn="page" data-id="${scope}"><small>${scope === "solo" ? "Your rank" : "Team rank"}</small>${lad ? (scope === "team" ? teamBadge(lad.rank, true) : emblem(lad.rank, true)) : '<span class="emblem big none"></span>'}
    <b>${lad ? CFG.ranks[lad.rank].name : "No team yet"}</b><em>${lad ? `${scope === "team" ? esc(T.get(st().team).name) + " · " : ""}${lad.pts} rank points` : "Join a team to compete"}</em>${lad ? (inSeason(lad) ? window.SOC_TRAY.tray(scope, true) : '<span class="tag warn">Not joined this season</span>') : ""}${scope === "solo" ? questLine(lad) : ""}</button>`;
}
const badgeBtn = (b, i) => b.quest ? `<button class="tbadge chal ${b.place === 1 ? "champ" : b.place <= 3 ? "podium" : "ten"}" data-ssn="badge" data-id="${i}"><b>${b.label}</b><span>${esc(b.name)}</span><small>Season quest · ${b.when}</small></button>` : b.season ? `<button class="tbadge" data-ssn="badge" data-id="${i}">${emblem(b.rank)}<b>${CFG.ranks[b.rank].name}</b><span>${b.scope === "team" ? esc(b.who) : "Solo"}</span><small>${b.name}</small></button>` : b.chal ? `<button class="tbadge chal ${b.tier}" data-ssn="badge" data-id="${i}"><b>${TIERS[b.tier]}</b><span>${esc(b.name)}</span><small>${nth(b.place)} · ${b.when}</small></button>`
  : `<button class="tbadge ${b.style}" data-ssn="badge" data-id="${i}"><b>${nth(b.place)}</b><span>${esc(b.team)}</span><small>${b.when} · ${b.rank}</small></button>`;
const badgeKind = b => b.quest ? "quest" : b.chal ? "chal" : b.season && b.scope === "solo" ? "solo" : "team";
const badgeList = want => st().badges.map((b, i) => badgeKind(b) === want ? badgeBtn(b, i) : "").join("");
function challengeCard() {
  const t = now(), ch = chalOf(t), rows = chalBoard(t), me = rows.find(r => r.me), tier = tierOf(me, ch), mine = badgeList("chal");
  return `<section class="socbox"><h3>${esc(ch.name)}</h3><p>${esc(ch.desc)}</p><p class="muted">Time left: <b>${left(chalEnd(t))}</b>${SOC_INFO.btn(`Everyone plays together, whatever their rank. You can only gain from it, never lose points.${counts(st().solo, "chal", t) ? "" : " Rank points need a joined season."} Badges and Solo rank points: 1st place +${CFG.challengePts.champ}, Podium (2nd and 3rd) +${CFG.challengePts.podium}, Top 10 +${CFG.challengePts.ten}, and Finisher +${CFG.challengePts.fin} for anyone who reaches ${ch.goal} ${ch.unit}.`)}</p>
    <ol class="lb ssnlb">${topRows(rows, me, "chal", "x", "Your placement")}</ol>
    <p>${tier ? `<b>On track for the ${TIERS[tier]} badge.</b> ` : ""}<span class="muted">Finisher at ${ch.goal} ${ch.unit}.</span></p>
    ${SOC_BTN.icons([["board", `All ${rows.length}`, 'data-ssn="list" data-id="chal|x"']], counts(st().solo, "chal", t) ? Q().boostBtn("chal:" + chalStart(t)) : "")}${mine ? `<h4>My challenge badges</h4><div class="bgs">${mine}</div>` : ""}</section>`;
}
function joinBox(scope) {
  const lad = L(scope), t = now(), team = scope === "team", role = team ? roleNow() : "leader", req = reqOf(lad), s0 = seasonStart(t);
  const auto = "";      // auto-join lives in Settings and the join pop-up now
  if (inSeason(lad, t)) return `<div class="joinline"><span class="tag pin">Joined ${seasonName(t)}</span>${auto}</div>`;
  const days = Math.ceil((s0 + CFG.joinDays * DAY - t) / DAY), when = days > 0 ? `Join within <b>${plural(days, "day")}</b> and the boards already open count.` : "You'd start with the next weekly or monthly board.";
  const btn = (a, text, main) => `<button class="pill-btn${main ? " primary" : ""}" data-ssn="${a}" data-id="${scope}">${text}</button>`;
  let body;
  if (!worthJoining()) body = team ? `<p class="muted">No board left this season would count. You can join from ${shortDay(seasonStart(t, 1))}.</p>`
    : `<p class="muted">No board left this season would count, but joining still lets you earn from Just for you until ${shortDay(seasonStart(t, 1))}.</p><div class="dact">${btn("join", "Join this season")}</div>`;
  else if (role === "leader") body = `${req ? `<p><b>${esc(pname(req.by))}</b> asked to join the team to this season.</p>` : ""}<div class="dact">${btn("join", req ? "Approve and join" : "Join this season", true)}${req ? btn("decline", "Decline") : ""}</div>`;
  else if (role === "co") body = !req ? `<p class="muted">The leader or another co-leader has to agree. A second co-leader helps if your leader is away.</p><div class="dact">${btn("ask", "Ask to join this season", true)}</div>`
    : req.by !== "me" ? `<p><b>${esc(pname(req.by))}</b> asked to join.</p><div class="dact">${btn("join", "Approve and join", true)}</div>`
    : `<p class="muted">Your request is waiting for the leader or another co-leader.</p><div class="dact">${btn("demoyes", "Demo: leader approves")}${btn("decline", "Cancel request")}</div>`;
  else body = '<p class="muted">Your leader or co-leaders haven\'t joined the team yet.</p>';
  return `<section class="socbox joinbox"><h3>${team ? "Your team isn't" : "You're not"} in the ${seasonName(t)} season</h3><p>Until ${team ? "the team joins" : "you join"}, no rank points are gained or lost and there is no season badge. ${worthJoining() ? when : ""}</p>${body}${auto}</section>`;
}
function eventCard(e) {
  const d = e.d == null ? "" : `<em class="${e.reset ? "reset" : e.d > 0 ? "up" : e.d < 0 ? "down" : ""}">${sign(e.d)}<small>${e.after != null ? `now ${e.after}` : "rank points"}</small></em>`;
  return `<li class="${e.moved > 0 ? "rankup" : e.moved < 0 ? "rankdown" : ""}"><span><b>${esc(e.title)}</b><small>${esc(e.sub)}</small>${e.note ? `<small>${esc(e.note)}</small>` : ""}</span>${d}</li>`;
}
function rResults() {
  const s = st();
  $("#ovbody").innerHTML = `<div class="socpop evpop"><h2>Results</h2><ul class="events">${s.news.slice(-5).reverse().map(eventCard).join("")}</ul>${s.news.length > 5 ? `<p class="muted">${s.news.length - 5} earlier results are in the season timeline.</p>` : ""}${Q().waiting() ? '<p>You lost rank points and have a life.</p><div class="dact"><button class="pill-btn primary" data-q="lifepop">Use a life</button></div>' : ""}</div>`;
}
function rTimeline(scope) {
  const s = st(), k = seasonStart(now()), mine = s.history.filter(e => e.scope === scope && (scope === "solo" || e.team === s.team)).reverse();
  const list = season => mine.filter(e => e.season === season);
  const net = season => list(season).filter(e => !e.reset).reduce((a, e) => a + (e.d || 0), 0);
  const block = (season, title) => `<h3 class="evhead"><span>${title}: ${seasonName(season)}</span>${list(season).length ? `<em class="${net(season) > 0 ? "up" : net(season) < 0 ? "down" : ""}">${sign(net(season))}</em>` : ""}</h3>${list(season).length ? `<ul class="events">${list(season).map(eventCard).join("")}</ul>` : '<p class="muted">Nothing yet.</p>'}`;
  const last = seasonStart(k, -1), lad = L(scope), N = lad && CFG.ranks[lad.rank + 1];
  const where = lad ? `<div class="evnow">${emblem(lad.rank)}<span><b>${CFG.ranks[lad.rank].name} · ${lad.pts} rank points</b><small>${N ? `${need(lad.rank + 1, lad) - lad.pts} more to ${N.name}` : "Top rank"}</small></span></div>` : "";
  $("#ovbody").innerHTML = `<div class="socpop evpop"><div class="pickhead"><h2>${scope === "solo" ? "Solo" : "Team"} timeline</h2>${SOC_INFO.btn("Newest first. Green is rank points won, red is lost, and \"now\" is where it left you. A loss can be held back: rank points never go below 0, and for a month after moving up you can't drop.")}</div>${where}${block(k, "This season")}${list(last).length ? block(last, "Last season") : ""}</div>`;
}
function showResults() {
  const s = st(); if (ov || state.view !== "board" || s.newsSeen || !s.news.length) return;
  s.newsSeen = true; (s.pending || []).forEach(p => { p.asked = true; }); store(); openOverlay("ssnresults");
}
// Demo only: a practice loss, so a life can be tried without playing a whole season.
function demoLife() {
  const s = st(), l = s.solo, r = Q().rew(); r.lives = Math.max(1, r.lives); l.safe = 0; if (l.pts < 10) { l.pts += 50; l.rank = rankFor(l.pts, l); }
  const before = { pts:l.pts, rank:l.rank, safe:0 }; addPoints(l, -10, now());
  log({ scope:"solo", d:-10, title:"Practice loss (demo)", sub:"Made by the demo tools to try a life" }); Q().lost("Practice loss (demo)", before, l);
}
// Demo only: try your team as a member, co-leader or leader. The real app only lets a leader hand out roles.
const roleTool = () => { const id = st().team; if (!id) return ""; const now2 = X.myRole("t:" + id);
  return `<p class="muted">My role in ${esc(T.get(id).name)}:</p><div class="dact">${[["member", "Member"], ["co", "Co-leader"], ["leader", "Leader"]].map(([k, t]) => `<button class="pill-btn" data-ssn="role" data-id="${k}" aria-pressed="${now2 === k}">${t}</button>`).join("")}</div>`; };
const rankTool = () => `<p class="muted">Jump to a rank:</p><div class="dact">${Object.keys(SCOPES).filter(k => L(k)).map(k => `<label class="muted">${SCOPES[k]} <select data-ssnrank="${k}">${CFG.ranks.map((x, i) => `<option value="${i}" ${L(k).rank === i ? "selected" : ""}>${x.name}</option>`).join("")}</select></label>`).join("")}</div>`;
document.addEventListener("change", e => { const a = e.target.dataset && e.target.dataset.ssnauto; if (a && L(a)) { L(a).auto = e.target.checked; store(); return; } });
document.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.ssnrank, l = k && L(k); if (!l) return; l.rank = +e.target.value; l.pts = need(l.rank, l); l.safe = 0; store(); render(); });
function demoRole(role) {
  const id = st().team, g = "t:" + id, m = X.st().mem; if (!id) return;
  const lead = role === "leader" ? "me" : T.leads(id) ? (TEAMS[id] && T.of(TEAMS[id].leader) === id ? TEAMS[id].leader : T.next(id)) : T.get(id).leader;
  if (!lead) return;                       // alone in the team: someone has to lead it
  st().tedit[id] = Object.assign({}, st().tedit[id], { leader:lead });
  m[g] = m[g] || {}; delete m[g][lead]; if (role === "co") m[g].me = "co"; else delete m[g].me;
  X.store();
}
const tools = () => D ? "" : `<details class="socdemo"><summary>Season demo tools</summary><p class="muted">The demo clock says ${fmtDay(now())}. Ending a week, month or season closes its boards, hands out rank points and wears the cars that scored on weekly boards.</p>
  <div class="dact"><button class="pill-btn" data-ssn="skip" data-id="three">Next personal challenges</button><button class="pill-btn" data-ssn="skip" data-id="week">End week</button><button class="pill-btn" data-ssn="skip" data-id="month">End month</button><button class="pill-btn" data-ssn="skip" data-id="season">End season</button>
  <button class="pill-btn" data-ssn="sample" aria-pressed="${st().sample}">Use a sample collection as mine</button><button class="pill-btn" data-ssn="demolife">Lose a board (try a life)</button>${st().team && roleNow() === "leader" && !inSeason(L("team")) ? '<button class="pill-btn" data-ssn="demoask">A co-leader asks to join</button>' : ""}<button class="pill-btn" data-ssn="plan">Season planner</button><button class="pill-btn danger" data-ssn="reset">Reset seasons</button></div>${rankTool()}${roleTool()}</details>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const boostTag = lad => (lad.boost > 0 ? `<span class="tag boost">×${CFG.boostBy} rank points on your next ${lad.boost === 1 ? "win" : plural(lad.boost, "win")}</span>` : "") + (lad.pick > 0 ? `<span class="tag boost">${lad.pickOn ? "Boost pick set" : `${plural(lad.pick, "boost pick")} to use`}</span>` : "");
const lifeNote = () => Q().waiting() ? `<div class="socnote warn"><span>You lost rank points and have a life you can use.</span><button class="pill-btn" data-q="lifepop">Decide</button></div>` : "";
// The button under a board. On a team only the leaders choose.
function pickBtn(scope, kind) {
  const lad = L(scope); if (!counts(lad, kind)) return ""; if (scope === "solo") return Q().boostBtn(boardId(kind, now())); if (!lad.pick) return "";
  const on = lad.pickOn === boardId(kind, now()), can = T.manages(st().team);
  const tk = window.SOC_TRAY.tok("shield", on ? "set" : "empty", on ? `Team double ×${CFG.boostBy} is on this board` : `Put the team double ×${CFG.boostBy} on this board`, on ? `×${CFG.boostBy}` : "", true);
  return can ? `<button class="bslots" data-ssn="pick" data-id="${scope}|${kind}" aria-pressed="${on}" aria-label="${on ? "Take the team double off this board" : "Put the team double on this board"}">${tk}${on ? "" : '<i class="plus">+</i>'}</button>` : on ? `<span class="bslots">${tk}</span>` : "";
}
const seasonLine = () => `Season: <b>${seasonName(now())}</b>${seasonThemeOf(now()) ? ` · Theme: <b>${esc(seasonThemeOf(now()).name)}</b>` : ""} · ${left(seasonStart(now(), 1))} left${D ? " · demo mode: everything runs twice as fast" : ""}`;
// The Virtual rank card on Board home. It opens the virtual boards (boardside.js), or the Virtual tab if they live there.
function vCard() {
  const V = window.EMBER_VBOARD, lad = V && V.lad(); if (!lad) return "";
  const joined = window.EMBER_VIRTUAL && lad.in === seasonStart(now());
  return `<button class="rankcard" data-vcard="1" data-id="virtual"><small>Virtual rank</small>${emblem(lad.rank, true)}<b>${CFG.ranks[lad.rank].name}</b><em>${lad.pts} rank points</em>${joined ? "" : '<span class="tag warn">Not joined this season</span>'}</button>`;
}
function homeHTML() {
  return `<div class="sochead"><h2>Board ${DEMO}${SOC_INFO.btn("Real uses your verified cars. Virtual (the switch above) uses your virtual cards and has its own rank.")}</h2><p class="muted">${seasonLine()} · Verified cars only.</p></div>${lifeNote()}
    <div class="rankcards">${rankCard("solo")}${rankCard("team")}</div>
`;
}
// Before you're in a board you see what it asks for and how your cars fit, not the standings (there is no league for you yet).
function previewBox(scope, kind, out) {
  const t = now(), lad = L(scope), team = scope === "team", [cap, per] = caps(scope, kind, lad.rank);
  const pids = team ? teamPeople(st().team).filter(p => !T.wait(p, t)) : ["me"], fit = pids.flatMap(p => itemsOf(p, scope, kind, t));
  const top = best(pids.flatMap(p => p === "me" ? myPicks(scope, kind, t, lad.rank).list : itemsOf(p, scope, kind, t)), cap, per), n = new Set(fit.map(i => i.c.id)).size, whose = team ? "the team's" : "your";
  return `<section class="socbox"><h3>${KINDS[kind]}: ${esc(themeName(kind, t))}</h3>
    <p class="muted">Time left: <b>${left(endOf(kind, t))}</b> · ${cap} cars count${team ? `, up to ${per} per member` : ""}</p>${kind === "month" ? bonusChips(t) + casesLine(t) : ""}
    <div class="qstat"><b>${n} of ${whose} cars fit</b>${n ? `<span>${top.length} would score ${pts(total(top))}</span>` : ""}</div>
    ${n ? `<span class="ths">${top.slice(0, 6).map(i => thumb(i.c)).join("")}</span>` : ""}
    ${kind === "week" ? `<p class="muted">Next week: <b>${esc(themeOf(nextWeek(t)).name)}</b></p>` : ""}
    ${kind === "month" ? bonusBox(scope, t) : ""}${pickLine(scope, kind)}
    <p class="muted">${out} Standings show once you're in.</p>
    ${kind === "month" ? SOC_BTN.icons([["points", "Points", `data-ssn="points" data-id="${scope}"`]]) : ""}</section>`;
}
// The monthly bonus: this week's category, the four weeks with what went in, and the button to add yours.
function bonusBox(scope, t) {
  const i = bweekOf(t), cat = bonusCat(t, i); if (!cat) return "";
  const solo = scope === "solo", got = solo ? myBonus(scope, t) : (board(scope, "month", t).find(r => r.me) || { list:[] }).list.filter(x => x.wk != null), wk = w => got.filter(x => x.wk === w);
  const weeks = Array.from({ length:BWEEKS }, (_, w) => { const st2 = w < i ? "past" : w === i ? "now" : "next", c = bonusCat(t, w);
    return `<li class="bw ${st2}"><small>${st2 === "now" ? "This week" : esc(shortDay(bweekStart(t, w)))}</small><b>${st2 === "next" || !c ? "Soon" : esc(c.name)}</b><span class="ths">${wk(w).map(x => thumb(x.c)).join("")}${st2 === "past" && !wk(w).length ? '<em>Missed</em>' : ""}</span></li>`; }).join("");
  return `<div class="mbonus"><div class="mbtop"><b>Bonus: ${esc(cat.name)}</b><small>${left(bweekEnd(t, i))} left · ${CFG.bonusPicks} more cars</small></div><ol class="bweeks">${weeks}</ol>
    ${!solo ? "" : wk(i).length || myCars().some(c => bonusFits(c, t, i)) ? SOC_BTN.main(`Add bonus cars · ${wk(i).length} of ${CFG.bonusPicks}`, `data-ssn="bonus" data-id="${scope}"`, wk(i).length < CFG.bonusPicks) : SOC_BTN.locked(`Add bonus cars · 0 of ${CFG.bonusPicks}`, SOC_WHY.real({ what:"week's bonus" }))}</div>`;
}
function rBonus(scope) {
  const t = now(), i = bweekOf(t), cat = bonusCat(t, i); if (!cat) return;
  const all = bstore()[bkey(scope, t)] || [], mine = (all[i] || []).filter(id => byId[id]), other = new Set(all.filter((x, w) => w !== i).flat());
  const pool = myCars().filter(c => bonusFits(c, t, i) && !other.has(c.id)).map(c => ({ c, v:bval(c, t) })).sort((a, b) => b.v - a.v), on = new Set(mine), full = on.size >= CFG.bonusPicks, show = UI.more === "bonus" ? pool.length : 60;
  const act = c => `data-ssn="bsel" data-id="${esc(scope + "|" + c.id)}"`;
  $("#ovbody").innerHTML = `<div class="socpop"><div class="pickhead"><h2>Bonus: ${esc(cat.name)}</h2>${SOC_INFO.btn(`These count on top of your monthly cars. Any car that fits, any year. When this week ends (in ${left(bweekEnd(t, i))}) they're locked in.`)}</div>
    <div class="handbar">${SOC_PICK.slots(mine.map(id => byId[id]), CFG.bonusPicks, act)}<div class="hbtns"><button class="pill-btn" data-ssn="bbest" data-id="${scope}" ${pool.length ? "" : "disabled"}>Fill with my best</button>${SOC_PICK.go("Done", 'data-ssn="bdone"', true)}</div></div>
    ${pool.length ? `<div class="grid">${pool.slice(0, show).map(x => { const is = on.has(x.c.id); return `<div class="tile ssntile pickt" role="button" tabindex="0" ${act(x.c)} data-info="${x.c.id}" aria-pressed="${is}" ${!is && full ? 'aria-disabled="true"' : ""}>${cardHTML(x.c, true)}<div class="who">${is ? "✓ Chosen · " : ""}${pts(x.v)}</div></div>`; }).join("")}</div>
      ${pool.length > show ? `<div class="dact"><button class="pill-btn" data-ssn="more" data-id="bonus">Show all ${pool.length}</button></div>` : ""}` : '<div class="empty">None of your online cars fit this week\'s bonus.</div>'}</div>`;
}
function toggleBonus(scope, id) {
  const t = now(), i = bweekOf(t), k = bkey(scope, t), all = bstore()[k] || (bstore()[k] = []), ids = all[i] || (all[i] = []), at = ids.indexOf(id);
  if (at >= 0) ids.splice(at, 1); else if (ids.length < CFG.bonusPicks) ids.push(id);
  Object.keys(bstore()).forEach(x => { if (+x.split(":")[1] < t - 100 * DAY) delete bstore()[x]; });      // old months
}
function boardBox(scope, kind) {
  const t = now(), rows = shown(scope, kind), me = rows.find(r => r.me), out = outNote(scope, kind), [cap, per] = caps(scope, kind, L(scope).rank);
  if (out) return previewBox(scope, kind, out);
  return `<section class="socbox"><h3>${KINDS[kind]}: ${esc(themeName(kind, t))}</h3>
    <p class="muted">Time left: <b>${left(endOf(kind, t))}</b> · ${cap} cars count${scope === "team" ? `, up to ${per} per member` : ""} · ${range(kind, rows.length, L(scope))}</p>${kind === "month" ? bonusChips(t) + casesLine(t) : ""}
    <ol class="lb ssnlb">${topRows(rows, me, scope, kind, scope === "solo" ? "Your placement" : "Your team's placement")}</ol>
    ${kind === "month" ? bonusBox(scope, t) : ""}${pickLine(scope, kind)}
    ${SOC_BTN.icons([["board", `All ${rows.length}`, `data-ssn="list" data-id="${scope}|${kind}"`], kind === "month" && ["points", "Points", `data-ssn="points" data-id="${scope}"`]], pickBtn(scope, kind))}</section>`;
}
function progress(scope) {
  const lad = L(scope), R = CFG.ranks[lad.rank], N = CFG.ranks[lad.rank + 1], f = N ? Math.min(1, Math.max(0, (lad.pts - need(lad.rank, lad)) / (need(lad.rank + 1, lad) - need(lad.rank, lad)))) : 1;
  return `<section class="socbox"><h3>Progress</h3><button class="progbtn" data-ssn="ladder" data-id="${scope}" aria-label="See the points needed for every rank"><span class="prog">${emblem(lad.rank)}<span class="track" role="img" aria-label="${Math.round(f * 100)}% of the way"><i style="width:${f * 100}%"></i>${[25, 50, 75].map(x => `<u class="${f * 100 >= x ? "on" : ""}" style="left:${x}%"></u>`).join("")}</span>${N ? emblem(lad.rank + 1) : ""}</span></button>
    <p><b>${N ? `${need(lad.rank + 1, lad) - lad.pts} rank points until ${N.name}` : "Top rank"}</b> <span class="muted">· ${lad.pts} now${lad.safe > now() ? ` · can't drop before ${fmtDay(lad.safe)}` : ""}${lad.rank >= CH ? ` · back to the start of ${CFG.ranks[CH].name} on ${fmtDay(seasonStart(now(), 1))}` : ""}</span></p>${SOC_BTN.icons([["timeline", "Timeline", `data-ssn="timeline" data-id="${scope}"`]])}${scope === "solo" && badgeList("solo") ? `<h4>Past seasons</h4><div class="bgs">${badgeList("solo")}</div>` : ""}</section>`;
}
function rulesHTML(scope) {
  return `<details class="ssnrules"><summary>How this works</summary><ul><li>Only cars in your online garage count: verified cars that you haven't taken offline.</li><li>Choose your own cars on the weekly and monthly boards. Any place you leave empty is filled with a random car that fits.</li><li>Your score is the diamonds on your counted cars, and each release counts once. Your place then earns or loses rank points.</li><li>You play in a league of ${CFG.leagueSize} at your rank. The app matches you with similar results.</li>
    <li>A car that scores on a weekly board counts ${CFG.wearLess} less the next time, and half its diamonds after that. It never goes below half. Every car is full again when a new season starts. Its rarity never changes, and removing it does not reset this.</li>
    <li>Rank points are a straight line: 1st earns the most, it falls to 0 at the ${CFG.zeroAt * 100}% mark, and below that you lose a little more with each place. Below ${CFG.ranks[CH].name}, winning always pays more than losing costs.</li><li>From ${CFG.ranks[CH].name} up it is 50/50: the top half of a board gains, the bottom half loses, and last place loses two thirds of what 1st earns.</li><li>Bronze to Diamond never reset. From Champion up, everyone goes back to the start of Champion every ${CFG.seasonMonths} months, and you keep a badge of the rank you finished in.</li>${scope === "solo"
      ? `<li>Your first win each season earns double rank points. The season quest gives you more boosts, and lives that cancel a loss.</li><li>Personal challenges and the challenge board can only add points.</li>`
      : `<li>Every season your team's first win earns double, and the leaders get 1 more double to put on a board they choose. If that board isn't a win, the pick comes back. If they forget, it goes on the season's last monthly board.</li>`}<li>You only gain or lose rank points after you join the season, and joining is final until it ends. Join in the first ${CFG.joinDays} days to count the boards already open.</li><li>Missing a board costs nothing.</li><li>Ranks can drop, but not in the first month after moving up.</li><li>Ties go to whoever got there first.</li>${scope === "team" ? `<li>You can be in one team. Your cars count after ${CFG.waitDays} days. A team needs ${CFG.teamMin} to ${CFG.teamMax} members.</li><li>Any verified car that fits a board counts, even if it doesn't fit the team's own collection rules.</li>` : ""}</ul></details>`;
}
function teamBox() {
  const s = st(), id = s.team, w = Math.ceil(CFG.waitDays - daysIn(now()));
  const by = {}; board("team", "month").find(r => r.me).list.forEach(i => { by[i.pid] = (by[i.pid] || 0) + i.v; });
  return `<section class="socbox"><h3>Members <small class="muted">${teamPeople(id).length} of ${CFG.teamMax} · diamonds on this month's board</small></h3>
    ${teamPeople(id).length < CFG.teamMin ? `<div class="socnote warn"><span>You need ${CFG.teamMin - teamPeople(id).length} more to compete. A team needs ${CFG.teamMin} members.</span></div>` : ""}
    ${waiting() ? `<div class="socnote warn"><span>Your cars start counting for this team in ${w} ${w === 1 ? "day" : "days"}.</span></div>` : ""}
    <div class="mlist">${teamPeople(id).sort((a, b) => (by[b] || 0) - (by[a] || 0)).map(p => `<button class="sf" data-soc="member" data-id="|${p}">${window.SOC_UI.av(X.person(p))}<span class="sft"><b>${esc(X.person(p).name)}</b><small>${pts(by[p] || 0)}</small></span></button>`).join("")}</div>
    <div class="dact"><button class="pill-btn" data-team="open" data-id="${id}">Team page</button><button class="pill-btn" data-team="chat" data-id="${id}">Team chat</button>${T.manages(id) ? `<button class="pill-btn" data-team="edit" data-id="${id}">Edit team</button>` : ""}</div></section>
    <section class="socbox"><h3>Team badges</h3>${badgeList("team") ? `<div class="bgs">${badgeList("team")}</div>`
      : '<p class="muted">Finish in the top 3 of a monthly team board, with at least one of your cars counting, to earn one.</p>'}</section>`;
}
// The three kinds of board, by what they can do to your rank. Mark + name + one short line.
const GROUPS = { rank:["↕", "Ranked", "Win or lose rank points"], bonus:["↑", "Bonus", "Only adds rank points"], next:["◇", "Next season", "Rewards for next season, no rank points now"], fun:["★", "For fun", "Badges only, no rank points"] };
const groupHead = k => { const [m, n, sub] = GROUPS[k]; return `<div class="grouphd g-${k}"><i aria-hidden="true">${m}</i><b>${n}</b><span>${sub}</span></div>`; };
function pageHTML() {
  const scope = UI.page, lad = L(scope), back = '<button class="backbtn" data-ssn="page" data-id="home">&lsaquo; Board</button>';
  if (!lad) return `<div class="dact">${back}</div><div class="sochead"><h2>Teams ${DEMO}</h2><p class="muted">One team at a time. Your cars count after ${CFG.waitDays} days.</p></div>${window.SOC_TEAMS.myTeamBox()}${window.SOC_TEAMS.findBox()}${tools()}`;
  return `<div class="dact">${back}</div><div class="sochead"><h2>${scope === "solo" ? "Solo" : esc(T.get(st().team).name)}: ${CFG.ranks[lad.rank].name} ${DEMO}</h2><p class="muted">${seasonLine()}</p>${window.SOC_TRAY.tray(scope)}</div>${progress(scope)}${scope === "solo" ? lifeNote() : ""}${joinBox(scope)}
    ${groupHead("rank")}<div class="socgrid">${boardBox(scope, "month")}${boardBox(scope, "week")}</div>${scope === "team" ? teamBox() : `
    ${groupHead("bonus")}<div class="ssnsec"><h3 class="divide d-you"><span>Just for you</span></h3>${Q().personalBox()}</div>
    <div class="ssnsec"><h3 class="divide d-chal"><span>Challenge board</span></h3>${challengeCard()}</div>
    ${groupHead("next")}<div class="ssnsec"><h3 class="divide d-quest"><span>Season quest</span></h3>${Q().questBox()}</div>
    ${groupHead("fun")}<div class="ssnsec"><h3 class="divide d-global"><span>Season board</span></h3>${globalCard()}</div>`}${rulesHTML(scope)}${tools()}`;
}
// Boosts won last season: a pop-up the first time Solo is opened, and a button there to see them again.
const boostsLeft = () => { const r = Q().rew(); return now() < r.until ? Math.max(0, r.boosts - Object.values(r.on).filter(v => v === 1).length) : 0; };
const boostsWaiting = () => { const r = Q().rew(); return UI.page === "solo" && !r.seen && boostsLeft() > 0; };
function showBoosts() { if (ov || state.view !== "board" || !boostsWaiting()) return; Q().rew().seen = true; store(); openOverlay("ssnboosts"); }
function rBoosts() {
  const r = Q().rew(), n = boostsLeft(), max = Q().CFG.boostMax, NAMES = { week:"Weekly board", month:"Monthly board", chal:"Challenge board", three:"Just for you" };
  const set = Object.keys(r.on).filter(b => r.on[b] === 1).map(b => NAMES[b.split(":")[0]]);
  $("#ovbody").innerHTML = `<div class="socpop boostpop"><h2>${r.place ? `You won ${plural(r.boosts, "boost")}` : "My boosts"}</h2>
    ${r.place ? `<p>You placed <b>${nth(r.place)}</b> in the season quest ${r.from === "last season" ? "last season" : `of ${esc(r.from)}`}.</p>` : ""}
    <div class="boostbig">${window.SOC_TRAY.tray("solo", false, true)}</div><p><b>${n}</b> ${n === 1 ? "boost" : "boosts"} left to use, each one ×${r.by}</p>
    ${n ? `<p>Use them within <b>${left(r.until)}</b>.</p>` : now() < r.until ? "<p>All of them are on boards.</p>" : "<p>The time to set them is over.</p>"}
    ${set.length ? `<p>On now: ${set.join(", ")}.</p>` : ""}
    <p class="muted">To use one, tap the empty bolt slots on a board on the Solo screen. A board takes one. Each season you can use ${max.month} on monthly boards and ${max.week} on weekly boards.</p>
    <p class="muted">Tap a bolt on the Solo screen to see this again.</p></div>`;
}
const myBoostsBtn = () => Q().rew().boosts > 0 && now() < Q().rew().until ? `<button class="pill-btn primary myboosts" data-ssn="boosts">My boosts: ${boostsLeft()} left</button>` : "";
// The first time Solo or Team is opened: what that board is, and joining the season.
const introDue = () => (UI.page === "solo" || UI.page === "team") && !(st().intro || {})[UI.page];
function showIntro() { if (ov || state.view !== "board" || !introDue()) return; const scope = UI.page; st().intro = { ...st().intro, [scope]:true }; if (scope === "solo" && boostsWaiting()) Q().rew().seen = true; store(); openOverlay("ssnintro", scope); }      // the intro shows the boosts, so no boosts pop-up after it
function rIntro(scope) {
  const team = scope === "team", lad = L(scope), can = !!lad && !inSeason(lad) && (!team || (roleNow() === "leader" && worthJoining()));
  const tray = window.SOC_TRAY ? window.SOC_TRAY.tray(scope, false, true) : "";
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>${team ? "Team boards" : "Solo boards"}</h2>${tray ? `<div class="introboosts"><b>${team ? "Your team's boosts" : "Your boosts"} this season</b><div class="boostbig">${tray}</div></div>` : ""}<p>${team ? "Your team competes together against other teams, with the best verified cars of all its members." : "You compete on your own with your <b>verified</b> cars, against players of your rank."}</p>
    <ul class="guidel"><li>A weekly board with a theme, and a monthly board with recent cases and a bonus each week.</li><li>Finish high to earn rank points. Finish low and you can lose some.</li>
    <li>You join each season to play. Until then nothing is gained or lost. Once joined you can't leave that season.</li>${team ? `<li>${lad ? "The leader joins the team. Co-leaders can ask." : "Join or create a team first."} A new member's cars count after ${CFG.waitDays} days.</li>` : ""}</ul>
    ${lad && (!team || roleNow() === "leader") ? `<label class="setsw"><span><b>Join every season by itself</b><small>You can change this in Settings.</small></span><input type="checkbox" data-ssnauto="${scope}" ${lad.auto ? "checked" : ""}></label>` : ""}
    <div class="dact stack">${can ? `<button class="pill-btn primary" data-ssn="introjoin" data-id="${scope}">Join this season</button>` : ""}<button class="pill-btn" data-ssn="introno">${can ? "Not now" : "Got it"}</button></div></div>`;
}
const pageOrHome = () => { catchUp(); if (!st().newsSeen && st().news.length) setTimeout(showResults, 0); else if (Q().waiting()) setTimeout(Q().askLife, 0); else if (introDue()) setTimeout(showIntro, 0); else if (boostsWaiting()) setTimeout(showBoosts, 0); return UI.page === "home" ? homeHTML() : pageHTML(); };

// ---- popups: the full list, one player's cars, one car's photos, a badge ----
// Small popups: points for each place, and the climb from rank to rank.
function rPoints(scope) {
  const lad = L(scope); if (!lad) return;
  const n = CFG.leagueSize, rows = [1, 10, 20, 30, 40, 45, 50].map(p => Math.round(p / 50 * n)).map(p => `<tr><td>${nth(p)}</td><td>${sign(points("month", p, n, lad))}</td><td>${sign(points("week", p, n, lad))}</td></tr>`).join("");
  $("#ovbody").innerHTML = `<div class="socpop ptspop"><h2>Point distribution</h2><table><tr><th>Place</th><th>Monthly</th><th>Weekly</th></tr>${rows}</table><p class="muted">Rank points. Places in between follow a straight line.</p></div>`;
}
function rLadder(scope) {
  const lad = L(scope); if (!lad) return;
  const solo = scope === "solo", steps = CFG.ranks.map((r, i) => {
    const gap = i ? `<li class="gap">+${(need(i, lad) - need(i - 1, lad)).toLocaleString()} points</li>` : "";
    const here = i === lad.rank ? `<em>You are here: ${lad.pts.toLocaleString()} points</em>` : i === lad.rank + 1 ? `<em>${(need(i, lad) - lad.pts).toLocaleString()} points to go</em>` : "";
    return `${gap}<li class="step${i === lad.rank ? " me" : ""}">${emblem(i)}<span><b>${r.name}${r.season ? " *" : ""}</b><small>From ${need(i, lad).toLocaleString()} · ${solo ? `${r.solo} cars count` : `cars: ${r.month} monthly (${r.monthPer} each), ${r.week} weekly (${r.weekPer} each)`}</small>${here}</span></li>`; }).join("");
  $("#ovbody").innerHTML = `<div class="socpop ladpop"><h2>${solo ? "Solo" : "Team"} ranks</h2><ol>${steps}</ol><p class="muted">* Starts over every season.</p></div>`;
}
function rList(arg) {
  const [scope, kind] = arg.split("|"), rows = rowsOf(scope, kind), n = rows.length, league = scope !== "chal";
  if (scope === "global") return void ($("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(globalOf(now()).name)}: top 100 ${DEMO}</h2><p class="muted">${n.toLocaleString()} players · ${left(endOf("global", now()))} left · Tap a name to see the cars.</p>
    <ol class="lb ssnlb">${rows.filter(r => r.place <= 100 || r.me).map(r => (r.me && r.place > 101 ? '<li class="gap">Your placement</li>' : "") + row(r, scope, kind)).join("")}</ol></div>`);
  const zones = league ? { [Math.floor(markOf(L(scope)).zeroAt * n)]:"Below here: lose rank points" } : { 10:"Below here: Finisher badge only" };
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${league ? `${SCOPES[scope]} · ${KINDS[kind]}` : esc(chalOf(now()).name)} ${DEMO}</h2><p class="muted">${league ? esc(themeName(kind, now())) + " · " : ""}${left(league ? endOf(kind, now()) : chalEnd(now()))} left · Tap a name to see the cars.</p>
    <ol class="lb ssnlb">${rows.map(r => row(r, scope, kind) + (zones[r.place] ? `<li class="gap">${zones[r.place]}</li>` : "")).join("")}</ol></div>`;
}
const pname = p => p === "me" ? "You" : (X.person(p) || { name:p }).name;
// Photo check. arg = who the score belongs to | owner of the car | team name (or empty) | car id
const proofBtn = (who, pid, team, c) => { const v = st().votes[who + c.id]; return `<button class="pill-btn sm" data-ssn="proof" data-id="${esc([who, pid, c.id, team].join("|"))}">${v ? (v === "ok" ? "You: looks real" : "You: looks wrong") : "Check photos"}</button>`; };
function rEntry(arg) {
  const [scope, kind, id] = arg.split("|"), r = rowsOf(scope, kind).find(x => x.id === id); if (!r) return;
  const known = scope !== "team" && X.person(id), n = UI.more === arg ? r.list.length : 24, team = scope === "team";
  const line = i => [["chal", "all", "quest"].includes(scope) ? esc(i.tag) : pts(i.v), i.b ? `×${CFG.boost}` : "", team ? esc(pname(i.pid)) : ""].filter(Boolean).join(" · ");
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(r.name)} ${DEMO}</h2><p class="muted">${nth(r.place)} on ${esc(boardName(scope, kind))} · <b>${score(r, scope)}</b> from ${r.list.length} ${r.list.length === 1 ? "car" : "cars"}</p>
    ${known ? `<div class="dact"><button class="pill-btn" data-soc="member" data-id="|${id}">${id === "me" ? "View my garage" : "View profile"}</button></div>` : ""}
    ${r.list.length ? `<div class="grid">${r.list.slice(0, n).map(i => { const w = r.me && i.pid === "me" && kind === "week" ? fullAgain(scope, i.c.id) : "";
      return `<div class="tile ssntile">${cardHTML(i.c)}<div class="who">${line(i)}</div>${w ? `<small class="muted">Full again ${w}</small>` : ""}${proofBtn(r.id.startsWith("b:") ? "b:" + r.name : r.id, i.pid, team ? r.name : "", i.c)}</div>`; }).join("")}</div>
      ${r.list.length > n ? `<div class="dact"><button class="pill-btn" data-ssn="more" data-id="${esc(arg)}">Show all ${r.list.length}</button></div>` : ""}` : '<div class="empty">No cars score here yet.</div>'}</div>`;
}
function rProof(arg) {
  const [who, pid, cid, ...rest] = arg.split("|"), team = rest.join("|"), c = byId[cid]; if (!c) return;
  const V = window.EMBER_VERIFY, own = pid === "me" ? V.photo(cid) : null, ref = pid === "me" ? V.ref(cid) : null, none = pid === "me" ? "No photo yet" : "No photo in the demo";
  const v = st().votes[who + cid], vote = (k, t) => `<button class="pill-btn" data-ssn="vote" data-id="${k}" aria-pressed="${v === k}">${t}</button>`;
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>${nameOf(c)}</h2><p class="muted">Verified by ${pid === "me" ? "you" : esc(pname(pid))}${team ? ` (${esc(team)})` : ""}</p>
    <div class="proof"><figure>${own ? `<img src="${own.url}" alt="Verification photo">` : `<div>${none}</div>`}<figcaption>Verification photo${own ? `, ${V.day(own.day)} ${V.codeSeen(cid) ? " · ✓ Code seen" : ""}` : ""}</figcaption></figure><figure>${ref ? `<img src="${ref.url}" alt="Reference photo">` : `<div>${none}</div>`}<figcaption>Reference photo: ${pid === "me" ? "your" : "their"} object and background</figcaption></figure></div>
    <p>The same object must be in both photos. A different background is a reason to look closer.</p>
    ${pid === "me" ? '<p class="muted">This is your car, so others rate it.</p>' : `<div class="dact">${vote("ok", "Looks real")}${vote("bad", "Looks wrong")}</div><p class="muted">Demo: your rating is only saved on this device.</p>`}</div>`;
}
function rBadge(i) {
  const b = st().badges[+i]; if (!b) return;
  if (b.season) { $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>${CFG.ranks[b.rank].name}</h2>${emblem(b.rank, true)}<p><b>${b.scope === "team" ? esc(b.who) : "Solo"}</b> finished the ${b.name} season in ${CFG.ranks[b.rank].name} with ${b.pts} rank points.</p></div>`; return; }
  if (b.quest) { $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(b.name)}: ${b.label}</h2><p class="muted">${nth(b.place)} of 1,000 in the ${b.when} season quest · ${b.total} ◆</p>
    <div class="grid">${b.cars.filter(c => byId[c[0]]).map(c => `<div class="tile">${cardHTML(byId[c[0]])}<div class="who">${esc(c[1])}</div></div>`).join("")}</div></div>`; return; }
  if (b.chal) { $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(b.name)}: ${TIERS[b.tier]}</h2><p class="muted">${nth(b.place)} place · ended ${b.when}</p><p><b>${b.total} ${b.unit}</b> from these cars:</p>
    <div class="grid">${b.cars.filter(c => byId[c[0]]).slice(0, 60).map(c => `<div class="tile">${cardHTML(byId[c[0]])}<div class="who">${esc(c[1])}</div></div>`).join("")}</div></div>`; return; }
  const style = { gold:"Gold trim: the team's biggest contributor", silver:"Silver trim: top quarter of the team", plain:"Contributor" }[b.style];
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${esc(b.team)}: ${nth(b.place)} place</h2><p class="muted">${b.when} · ${b.rank} · ${style}</p><p><b>${r2(b.pts)} of ${r2(b.of)} ◆ (${Math.round(b.pts / b.of * 100)}%)</b> came from these cars:</p>
    <div class="grid">${b.cars.filter(c => byId[c[0]]).map(c => `<div class="tile">${cardHTML(byId[c[0]])}<div class="who">${pts(c[1])}</div></div>`).join("")}</div></div>`;
}
// ---- Season planner (for the developer): what season-plan.js and its rotation will run next, with mistakes flagged ----
function planCheck() {
  const out = [], o = X.ruleOptions(), lists = { makes:o.makes, bodies:o.bodies, origins:o.origins, colors:o.colors, lines:o.lines, minis:null }, nums = ["minDia", "maxDia", "relMin", "relMax", "carMin", "carMax"];
  const rule = (where, r) => { if (!r) return out.push(`${where}: has no rule.`); Object.entries(r).forEach(([k, v]) => { if (nums.includes(k)) { if (typeof v !== "number") out.push(`${where}: ${k} must be a number.`); } else if (!(k in lists)) out.push(`${where}: "${k}" is not a rule.`);
    else if (!Array.isArray(v)) out.push(`${where}: ${k} needs a list, like ["${v}"].`); else if (lists[k]) v.forEach(x => { if (!lists[k].includes(x)) out.push(`${where}: "${x}" is not in the catalog's ${k}.`); }); }); };
  const day = (k, where) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(k), d = m && new Date(+m[1], m[2] - 1, +m[3]); if (!d || dayKey(d.getTime()) !== k) { out.push(`${where}: "${k}" is not a date like 2027-01-04.`); return 0; } return d.getTime(); };
  Object.entries(PLAN.months).forEach(([k, m]) => { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) return out.push(`Month "${k}": write it like 2027-01.`); (m.bonus || []).forEach((b, i) => b && rule(`Month ${k}, bonus week ${i + 1}`, b.rule)); if (m.virtual) rule(`Month ${k}, virtual theme`, m.virtual.rule); if (!m.cases && !m.year) return; if (!m.year || !(m.cases || []).length) return out.push(`Month ${k}: needs a year and cases.`);
    m.cases.forEach(l => { if (!CATALOG.some(c => +c.year === m.year && [c.caseLetter, ...c.alsoInCases].includes(l))) out.push(`Month ${k}: no cars in the catalog for case ${l} of ${m.year}.`); }); (m.boosts || []).forEach(b => rule(`Month ${k}, boost "${b.name}"`, b.rule)); if (m.boosts && m.boosts.length !== 2) out.push(`Month ${k}: needs exactly 2 boosts.`); });
  Object.entries(PLAN.weeks).forEach(([k, w]) => { const t = day(k, "Week"); if (t && weekStart(t) !== t) out.push(`Week ${k}: is not a Monday, so it will never run. That week starts ${dayKey(weekStart(t))}.`); if (!w.name) out.push(`Week ${k}: has no name.`); if (!w.thisYear) rule(`Week ${k}`, w.rule); });
  Object.entries(PLAN.seasons || {}).forEach(([k, n]) => { if (!ROT.seasons.some(s => s.name === n)) out.push(`Season ${k}: there is no season theme called "${n}".`); const m = /^(\d{4})-(\d\d)$/.exec(k), t = m && new Date(+m[1], m[2] - 1, 1).getTime(); if (!t || seasonStart(t) !== t) out.push(`Season ${k}: write the first month of a season, like 2027-01.`); });
  ROT.seasons.forEach(s => { if ((s.focus || []).length !== 3) out.push(`Season theme ${s.name}: needs exactly 3 focus boards.`); (s.focus || []).forEach(w => rule(`Season theme ${s.name}, "${w.name}"`, w.rule)); if (!ROT.quests.some(q => q.name === s.quest)) out.push(`Season theme ${s.name}: there is no quest called "${s.quest}".`); });
  [...ROT.regions, ...ROT.open].forEach(w => { if (!w.thisYear) rule(`Board "${w.name}"`, w.rule); });
  (ROT.bonus || []).forEach(b => rule(`Bonus "${b.name}"`, b.rule)); (ROT.vmonths || []).forEach(b => rule(`Virtual month "${b.name}"`, b.rule));
  if (ROT.months.length !== 12 && ROT.months.some(m => !m.year)) out.push("Rotation months: give 12 lines (January to December), or a year on each line.");
  Object.entries(PLAN.challenges).forEach(([k, c]) => { const t = day(k, "Challenge"); if (t && chalStart(t) !== t) out.push(`Challenge ${k}: is not a start date, so it will never run. The one covering that day starts ${dayKey(chalStart(t))}.`);
    if (!["year", "make", "paint", "versions"].includes(c.one)) out.push(`Challenge ${k}: "one" must be year, make, paint or versions.`); ["name", "desc", "unit", "goal"].forEach(f => { if (!c[f]) out.push(`Challenge ${k}: is missing ${f}.`); }); });
  Object.entries(PLAN.quests || {}).forEach(([k, q]) => { const m = /^(\d{4})-(\d\d)$/.exec(k), t = m && new Date(+m[1], m[2] - 1, 1).getTime(); if (!t || dayKey(t).slice(0, 7) !== k) return out.push(`Quest "${k}": write it like 2027-01.`);
    if (seasonStart(t) !== t) out.push(`Quest ${k}: is not the first month of a season, so it will never run. That season starts ${dayKey(seasonStart(t)).slice(0, 7)}.`); if (!q.name) out.push(`Quest ${k}: has no name.`); if ((q.parts || []).length !== 3) out.push(`Quest ${k}: needs exactly 3 parts.`); (q.parts || []).forEach(x => rule(`Quest ${k}, part "${x.name}"`, x.rule)); });
  return out;
}
function rPlan() {
  const probs = planCheck(), t0 = now(), src = p => p ? '<span class="tag pin">Planned</span>' : '<span class="tag">Rotation</span>', low = (n, want) => n < want ? ` <b class="warnt">Only ${n} cars fit. ${want} or more is safer.</b>` : `${n.toLocaleString()} cars fit`;
  const months = [0, 1, 2, 3].map(i => { const t = monthStart(t0, i), m = casesOf(t); return `<li><b>${monthName(t)}</b> ${src(PLAN.months[dayKey(t).slice(0, 7)])}<span>Cases ${esc((m.cases || []).join(", "))} of ${m.year} · ×${CFG.boost} for ${boostsOf(t).on.concat(boostsOf(t).next || []).map(b => esc(b.name)).join(", then ")}</span><small>${low(pool("month", t).length, 60)}</small></li>`; });
  const weeks = []; for (let t = weekStart(t0), i = 0; i < 12; i++, t = nextWeek(t)) weeks.push(`<li><b>${dayKey(t)}</b> ${src(PLAN.weeks[dayKey(t)])}<span>${esc(themeOf(t).name)}</span><small>${low(pool("week", t).length, 100)}</small></li>`);
  const chals = []; for (let t = chalStart(t0), i = 0; i < 4; i++, t = chalEnd(t)) chals.push(`<li><b>${dayKey(t)}</b> ${src(PLAN.challenges[dayKey(t)])}<span>${esc(chalOf(t).name)} · goal ${chalOf(t).goal} ${esc(chalOf(t).unit)}</span></li>`);
  const quests = [0, 1, 2, 3].map(i => { const t = seasonStart(t0, i), q = Q().questOf(t), all = CATALOG.filter(c => Q().fits(c, q).length === 3).length; return `<li><b>${seasonName(t)}</b> ${src((PLAN.quests || {})[dayKey(t).slice(0, 7)])}<span>${esc(q.name)}: ${q.parts.map(x => esc(x.name)).join(", ")}</span><small>${all < 30 ? `<b class="warnt">Only ${all} cars fit all three. 30 or more is safer.</b>` : `${all.toLocaleString()} cars fit all three`}</small></li>`; });
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Season planner</h2><p class="muted">For you as the developer. To change what is coming, edit <b>ember-app/social/season-plan.js</b> and reload. The first line of each list is running now, so leave it alone.</p>
    ${probs.length ? `<div class="socnote warn" role="alert"><span><b>Fix in season-plan.js:</b><br>${probs.map(esc).join("<br>")}</span></div>` : '<div class="socnote ok"><span>No mistakes found in the plan.</span></div>'}
    <section class="socbox"><h3>Season themes</h3><ul class="planl">${[0, 1, 2, 3, 4, 5].map(i => { const t = seasonStart(t0, i), th = seasonThemeOf(t); return `<li><b>${seasonName(t)}</b> ${src((PLAN.seasons || {})[dayKey(t).slice(0, 7)])}<span>${th ? `${esc(th.name)}: ${th.focus.map(f => esc(f.name)).join(", ")}` : "No theme (before themes began)"}</span></li>`; }).join("")}</ul></section><section class="socbox"><h3>Season quests</h3><ul class="planl">${quests.join("")}</ul></section><section class="socbox"><h3>Monthly boards</h3><ul class="planl">${months.join("")}</ul></section><section class="socbox"><h3>Weekly boards</h3><ul class="planl">${weeks.join("")}</ul></section><section class="socbox"><h3>Challenges</h3><ul class="planl">${chals.join("")}</ul></section></div>`;
}
// Shown in the car popup, only to you.
function carBox(id) {
  const e = garage().items[id], c = byId[id]; let h = "";
  for (const scope of Object.keys(SCOPES)) { const full = fullAgain(scope, id); if (full) h += `<p><b>${SCOPES[scope]} weekly boards:</b> counts ${r2(worn(scope, c, now()))} of ${c.dia} ◆ · Full again ${full}</p>`; }
  if (DEV && e && e.status === "garage") h += `<p><button class="pill-btn sm" data-ssn="verify" data-id="${id}">${e.verified ? "Remove verification (demo)" : "Mark verified (demo)"}</button></p>`;
  if (mineAll()[id] === "garage") { const on = onlineNow(id); h += `<p><b>Online garage:</b> ${on ? "yes, others can see it and it counts" : "no, only you can see it and it doesn't count"} <button class="pill-btn sm" data-net="${on ? "off" : "on"}" data-id="${id}">${on ? "Take offline" : "Put online"}</button></p>`; }
  return h;
}

document.addEventListener("click", e => {
  const m = e.target.closest("[data-ssn]"); if (!m) return; e.stopImmediatePropagation();
  const s = st(), a = m.dataset.ssn, id = m.dataset.id, pop = type => { window.SOC_UI.stackHere(); openOverlay(type, id); };
  if (a === "introjoin") { closeOverlay(); return joinSeason(id); }
  if (a === "introno") return closeOverlay();
  if (a === "list") return pop("ssnlist"); if (a === "entry") return pop("ssnentry"); if (a === "proof") return pop("ssnproof"); if (a === "badge") return pop("ssnbadge"); if (a === "plan") return pop("ssnplan");
  if (a === "timeline") return pop("ssntimeline");
  if (a === "join") { const team = id === "team"; return askConfirm({ title:team ? "Join the team to this season?" : "Join this season?", text:`${team ? "The team" : "You"} can gain and lose rank points until the season ends. You can't leave it once joined.`, ok:"Join", run:() => joinSeason(id) }); }
  if (a === "choose") { UI.more = ""; return pop("ssnchoose"); }
  if (a === "bonus") { UI.more = ""; return pop("ssnbonus"); }
  if (a === "bdone") return closeOverlay();
  if (a === "points") return pop("ssnpoints"); if (a === "ladder") return pop("ssnladder");
  if (a === "boosts") { openOverlay("ssnboosts"); return; }
  if (a === "page") { UI.page = id; render(); scrollTo(0, 0); return; }
  if (a === "vote") { const [who, , cid] = ov.arg.split("|"); if (s.votes[who + cid] === id) delete s.votes[who + cid]; else s.votes[who + cid] = id; }
  else if (a === "more") { UI.more = id; return renderOverlay(); }
  else if (a === "pick") { const [scope, kind] = id.split("|"), lad = L(scope), b = boardId(kind, now()); if (lad && lad.pick && scope === "team" && T.manages(s.team)) lad.pickOn = lad.pickOn === b ? "" : b; }
  else if (a === "role") demoRole(id);
  else if (a === "car") { const [scope, kind, cid] = id.split("|"); togglePick(scope, kind, cid); }
  else if (a === "bsel") { const [scope, cid] = id.split("|"); toggleBonus(scope, cid); }
  else if (a === "unpick") { const [scope, kind] = id.split("|"); delete s.picks[pickKey(scope, kind, now())]; }
  else if (a === "best") { const [scope, kind] = id.split("|"), m = myPicks(scope, kind, now(), kind === "global" ? 0 : L(scope).rank); s.picks[pickKey(scope, kind, now())] = m.fit.slice().sort((x, y) => y.v - x.v).slice(0, m.n).map(i => i.c.id); }
  else if (a === "bbest") { const t = now(), i = bweekOf(t), k = bkey(id, t), all2 = bstore()[k] || (bstore()[k] = []), other = new Set(all2.filter((x, w) => w !== i).flat());
    all2[i] = myCars().filter(c => bonusFits(c, t, i) && !other.has(c.id)).sort((x, y) => bval(y, t) - bval(x, t)).slice(0, CFG.bonusPicks).map(c => c.id); }
  else if (a === "ask") { const l = L("team"); if (l && roleNow() === "co" && !reqOf(l)) { l.req = { by:"me", season:seasonStart(now()) }; post(s.team, "me", `I asked to join us to the ${seasonName(now())} season. The leader or another co-leader has to agree.`); } }
  else if (a === "decline") { const l = L("team"), r = reqOf(l); if (r) { l.req = null; post(s.team, "me", r.by === "me" ? "I cancelled my request to join the season." : "Not joining this season for now."); } }
  else if (a === "demoyes") joinSeason("team", T.get(s.team).leader);
  else if (a === "demoask") { const l = L("team"), who = T.people(s.team).find(p => p !== "me"); if (l && who) { l.req = { by:who, season:seasonStart(now()) }; post(s.team, who, "Can we join this season?"); } }
  else if (a === "demolife") demoLife();
  else if (a === "sample") s.sample = !s.sample;
  else if (a === "skip") { s.shift += endOf(id, now()) - now() + 1000; catchUp(); }
  else if (a === "reset") return askConfirm({ title:"Reset seasons?", text:"Ranks, teams, badges, car timers and the demo clock go back to the start. Your garages are not touched.", ok:"Reset", run:() => { S = blank(); UI.page = "home"; store(); render(); } });
  else if (a === "verify") { const it = garage().items[id]; if (!it || !DEV) return; it.verified = !it.verified; if (it.verified) s.seen[id] = now(); save(); }
  store(); render();
}, true);

const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
Object.assign(E.overlays, { ssnlist:rList, ssnentry:rEntry, ssnproof:rProof, ssnbadge:rBadge, ssnplan:rPlan, ssnpoints:rPoints, ssnladder:rLadder, ssnresults:rResults, ssnboosts:rBoosts, ssntimeline:rTimeline, ssnchoose:rChoose, ssnintro:rIntro, ssnbonus:rBonus });
const help = { seasonStart, seasonName, monthNo, turn, dayKey, left, shortDay, fmtDay, nth, plural, r2, thumb, row, DEMO, badgeList, rankFor, myCars, CH, log, inSeason, emblem, badgeBtn };
function best1(key, place, of, when) { const b = st().bestFinish = st().bestFinish || {}; if (!b[key] || place < b[key].place) b[key] = { place, of, when }; }
// ---- Trophies: one per kind of win. The number stacks and the look goes up a step: Bronze, Silver, Gold, Diamond, Ember. ----
const LOOKS = ["bronze", "silver", "gold", "diamond", "ember"];
const TROPHIES = [      // key, name, wins needed for each look
  ["sw", "Weekly wins", [1, 3, 10, 25, 50]], ["sm", "Monthly top 3", [1, 3, 6, 12, 24]], ["tw", "Team weekly wins", [1, 3, 10, 25, 50]], ["tm", "Team monthly top 3", [1, 3, 6, 12, 24]],
  ["ch", "Challenge podiums", [1, 3, 6, 12, 24]], ["q", "Season quest top places", [1, 2, 4, 8, 12]], ["season", "Champion seasons", [1, 2, 3, 6, 12]], ["g", "Season global badges", [1, 2, 3, 6, 12]]];
function trophyCounts() {
  const s = st(), b = s.badges, n = f => b.filter(f).length;
  return { sw:0, sm:0, tw:0, ...s.tally, tm:n(x => x.team && !x.season && !x.quest && !x.chal), ch:n(x => x.chal && (x.tier === "champ" || x.tier === "podium")), q:n(x => x.quest), season:n(x => x.season && x.scope === "solo"), g:(s.globalSeasons || []).filter(x => x.tier).length };
}
const cap = t => t[0].toUpperCase() + t.slice(1);
// The best finish, shown only from top 10 (top 100 in the 1,000 player quest). The global board counts any finish that earned a badge.
// Champion seasons show the highest rank reached.
function bestText(k) {
  const s = st(), b = s.badges;
  if (k === "season") { const top = Math.max(s.topRank || 0, s.solo.rank, ...b.filter(x => x.season && x.scope === "solo").map(x => x.rank)); return `Highest rank: ${CFG.ranks[top].name}`; }
  if (k === "g") { const won = (s.globalSeasons || []).filter(x => x.tier).sort((x, y) => x.place / x.of - y.place / y.of)[0]; return won ? `Best: ${nth(won.place)} of ${won.of.toLocaleString()} · ${won.season}` : "No badge finish yet"; }
  const old = { tm:x => x.team && !x.season && !x.quest && !x.chal, ch:x => x.chal, q:x => x.quest }[k], min = k === "q" ? 100 : 10;
  const top = [(s.bestFinish || {})[k], ...(old ? b.filter(old) : [])].filter(x => x && x.place && x.place <= min).sort((x, y) => x.place - y.place)[0];
  return top ? `Best: ${nth(top.place)}${top.of && !old ? ` of ${top.of.toLocaleString()}` : ""}${top.when ? ` · ${top.when}` : ""}` : `No top ${min} yet`;
}
function trophies() {
  const have = trophyCounts();
  return `<div class="trophies">${TROPHIES.map(([k, name, steps]) => { const n = have[k], tier = steps.filter(x => n >= x).length, next = steps[tier];
    const fill = next ? Math.round(n / next * 100) : 100;      // the bar always matches the "6 of 12" under it
    return `<div class="trophy ${tier ? LOOKS[tier - 1] : "locked"}"><b>×${n}</b><span>${name}</span><small class="tlook">${tier ? cap(LOOKS[tier - 1]) : "Not earned"}</small>
      <div class="tbar" role="progressbar" aria-label="${name}: toward the next look" aria-valuemin="0" aria-valuemax="${next || n}" aria-valuenow="${n}"><i style="width:${fill}%"></i></div>
      <small>${next ? `${n} of ${next} to ${cap(LOOKS[tier])}` : "Top look reached"}</small><small class="tbest">${esc(bestText(k))}</small></div>`; }).join("")}</div>${(st().globalSeasons || []).filter(x => x.tier).map(x => `<p class="gbadge"><b>${x.tier}</b> ${esc(x.theme)} · ${esc(x.season)} · ${nth(x.place)} of ${x.of.toLocaleString()}</p>`).join("")}`;
}
// The schedule editor (dev_editor/plan.html) changes the plan while the app runs: what was worked out from the old plan is dropped.
function planChanged() { [MEMO, poolCache, botCache, globalCache].forEach(o => Object.keys(o).forEach(k => delete o[k])); }
// The virtual monthly board's theme: season-plan.js > months > virtual, else rotation.vmonths (one line per calendar month).
const vmonthOf = t => { const p = casesOf(t).virtual; if (p) return p; const L = ROT.vmonths || []; if (!L.length) return { name:"Any card", rule:{} };
  return D ? turn(L, nth_(t, D.monthDays)) : L.length === 12 ? L[new Date(t).getMonth()] : turn(L, monthNo(t)); };
// How worn a car is on weekly boards, the worst of Solo and Team: 0 = full, 1 = one diamond less, 2 = half. For the mark on cards (app.js).
const wornLevel = id => Math.max(0, ...Object.keys(SCOPES).map(sc => { const r = rec(sc, id); return r ? Math.min(2, r.n) : 0; }));
window.SOC_SEASON = { vmonthOf, boosted, botBonus, bonusFits, wornLevel, worn, fullAgain, bweekOf, bweekStart, bweekEnd, bonusCat, windowOf, BWEEKS, planChanged, casesOf, boostsOf, monthStart, nextWeek, weekStart, monthName, dayKey, GLOBAL_TIERS, tools, groupHead, chalStart, chalOf, chalCars, tierOf, TIERS, globalOf, globalTier, seasonName, emblem, teamBadge, thumb, seasonStart, startOf, left, X, best1, trophies, trophyCounts, help, store, T, themeOf, seasonThemeOf, planCheck, PLAN, CFG, UI, st, html:pageOrHome, proofBtn, chalBoard, chalEnd, rowsOf, isHome:() => UI.page === "home", carBox, board, best, points, addPoints, ladder, rec, worn, now, pool, catchUp, counts, endOf, saw:id => { st().seen[id] = now(); store(); } };
})();
