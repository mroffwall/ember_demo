// Order for "rarest first": unreleased prototypes always lead, then diamonds (scores still use diamonds only).
const rareRank = c => (c.special.includes("prototype") ? 10 : 0) + c.dia;
// Project Ember: Social CORE. Saved state, people, group rules, collections, group actions, leaderboard maths. No screens here.
// Screens: social.js (Social page and group popups), boards.js (leaderboards). Uses app.js helpers (CATALOG, byId, h32, garage...)
// only when called, never while loading. Everything is exposed as window.SOC.
(function () {
const D = window.EMBER_SOCIAL_DATA, KEY = "ember.social.v2", DAY = 864e5;
const ROLE = { leader:"Leader", co:"Co-leader", member:"Member" };
let S = null;
const st = () => S || init();

// ---- saved state (this device only) ----
function init() {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const now = Date.now();
  S = Object.assign({ tier:"free", groups:{ crew:{ role:"leader", joined:now - 30 * DAY } }, pins:["crew"],
    friends:[...(window.EMBER_DEMO ? ["offwall"] : []), "maya", "dev", "kai"], arch:{}, gone:{}, mem:{}, over:null, reports:[], note:"", seeded:false,
    made:[], showcase:{}, hl:{}, chat:{}, boards:{}, edit:{}, kicked:{}, added:{}, lb:{ scope:"all", kind:"make", val:"BMW", metric:"unique", rar:"rarity" } }, window.EMBER_DEMO && window.EMBER_DEMO.social ? window.EMBER_DEMO.social() : {}, s || {});      // demo: the communities they start in
  if (!S.seeded) { D.groups.filter(g => g.archived).forEach(g => { S.arch[g.id] = now - 2 * DAY; }); S.seeded = true; }
  if (!S.teams1) { S.teams1 = true; if (S.groups.crew) delete S.groups.crew.created; if (overLimits()) S.over = S.over || now; }   // plan limits changed when teams arrived
  // Drop anything that points at a community or friend that no longer exists (the demo list changes between versions).
  const real = id => allGroups().some(g => g.id === id); Object.keys(S.groups).forEach(id => { if (!real(id)) delete S.groups[id]; });
  S.pins = S.pins.filter(id => S.groups[id]); S.friends = S.friends.filter(id => person(id)); Object.keys(S.arch).forEach(id => { if (!real(id)) delete S.arch[id]; });
  sweep(); return S;
}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st())); } catch (e) {} };
const reset = () => { try { localStorage.removeItem(KEY); } catch (e) {} S = null; init(); };
const note = t => { st().note = t; };

// ---- people and groups ----
const people = () => [...D.friends, ...(D.crowd || [])];
const person = id => id === "me" ? { id:"me", name:"You", me:true, seed:0 } : people().find(p => p.id === id);
const allGroups = () => [...D.groups, ...st().made];      // demo communities plus the ones you created
// A group = its starting data plus whatever the leaders changed (name, blurb, logo, join, rule), saved in st().edit.
// Teams use the same screens as communities (rules, collection, showcase, chat, fun boards). Their id here is "t:" + the team's id.
const isTeam = id => String(id).startsWith("t:"), tid = id => id.slice(2), TM = () => window.SOC_SEASON.T;
const kindOf = id => isTeam(id) ? "team" : "community";
const inGroup = id => isTeam(id) ? TM().mine() === tid(id) : !!st().groups[id];
const teamRole = (id, p) => TM().get(tid(id)).leader === p ? "leader" : (st().mem[id] || {})[p] === "co" ? "co" : "member";
const grp = id => { if (isTeam(id)) { const t = TM().get(tid(id)); return t && Object.assign({ blurb:"", rule:{}, extra:0 }, t, { id }); }  const g = allGroups().find(g => g.id === id); return g && st().edit[id] ? Object.assign({}, g, st().edit[id]) : g; };
// Who is in the group: the starting members, minus kicked, plus invited. (A real server would own this list.)
const roster = gid => { if (isTeam(gid)) return TM().people(tid(gid)).filter(p => p !== "me").map(p => ({ id:p, role:teamRole(gid, p), pinned:true, days:TM().daysIn(p) }));
  const s = st(), g = allGroups().find(g => g.id === gid), k = s.kicked[gid] || [];
  return [...g.members.filter(m => !k.includes(m.id)), ...(s.added[gid] || []).filter(a => !k.includes(a.id)).map(a => ({ id:a.id, role:"member", pinned:a.pinned, days:0 }))]; };
const lim = () => D.TIER_LIMITS[st().tier] || D.TIER_LIMITS.free;
const myIds = () => Object.keys(st().groups).filter(id => !st().gone[id]);
const isArch = id => id in st().arch;
const daysLeft = id => Math.max(0, Math.ceil(D.ARCHIVE_DAYS - (Date.now() - st().arch[id]) / DAY));
const pinned = id => st().pins.includes(id);
const myRole = id => isTeam(id) ? (inGroup(id) ? teamRole(id, "me") : null) : (st().groups[id] || {}).role || null;
const canManage = id => !!myRole(id) && myRole(id) !== "member" && !isArch(id);
const visible = () => allGroups().filter(g => !st().gone[g.id]).map(g => grp(g.id));
function members(gid) {
  const g = grp(gid), o = st().mem[gid] || {};
  const out = roster(gid).map(m => ({ id:m.id, name:person(m.id).name, role:isTeam(gid) ? m.role : o[m.id] || m.role, pinned:m.pinned || o[m.id] === "leader", days:m.days }));
  if (isTeam(gid)) { if (inGroup(gid)) out.push({ id:"me", name:"You", me:true, role:myRole(gid), pinned:true, days:TM().daysIn("me") }); }
  else if (st().groups[gid]) out.push({ id:"me", name:"You", me:true, role:st().groups[gid].role, pinned:pinned(gid), days:Math.max(0, (Date.now() - st().groups[gid].joined) / DAY) });
  const rank = { leader:0, co:1, member:2 };
  return out.sort((a, b) => rank[a.role] - rank[b.role] || b.days - a.days);
}
const memberCount = gid => members(gid).length + (grp(gid).extra || 0);
// Who takes over: a co-leader first, else the longest-standing member, but only someone who has this group pinned.
const successor = gid => members(gid).filter(m => !m.me && m.pinned && m.role !== "leader")
  .sort((a, b) => (a.role === "co" ? 0 : 1) - (b.role === "co" ? 0 : 1) || b.days - a.days)[0];
const pinOf = pid => visible().find(g => roster(g.id).some(m => m.id === pid && (m.pinned || (st().mem[g.id] || {})[pid] === "leader"))) || null;

// ---- rules ----
const inR = (v, lo, hi) => (lo == null || (v && v >= lo)) && (hi == null || (v && v <= hi));
const ruleMatch = (c, r) => (!r.makes || r.makes.includes(c.make)) && (!r.bodies || r.bodies.includes(c.body)) && (!r.origins || r.origins.includes(c.origin))
  && (r.minDia == null || c.dia >= r.minDia) && (r.maxDia == null || c.dia <= r.maxDia)
  && inR(+c.year || 0, r.relMin, r.relMax) && inR(c.carYear || 0, r.carMin, r.carMax)
  && (!r.colors || r.colors.includes(c.colorFamily)) && (!r.lines || r.lines.includes(c.productLine)) && (!r.minis || r.minis.includes(c.miniKey));
const qualifies = (c, g) => ((ruleMatch(c, g.rule) && !(g.block || []).includes(c.id)) || (g.allow || []).includes(c.id));
const span = (lo, hi) => lo != null && hi != null ? `${lo} to ${hi}` : hi != null ? `${hi} or earlier` : `${lo} or later`;
function ruleText(r) {
  const t = [], L = a => a.join(", ");
  if (r.makes) t.push("Make: " + L(r.makes)); if (r.bodies) t.push("Body: " + L(r.bodies)); if (r.origins) t.push("Maker from: " + L(r.origins.map(o => typeof COUNTRY !== "undefined" && COUNTRY[o] || o)));
  if (r.minDia != null || r.maxDia != null) t.push("Rarity: " + (r.maxDia == null ? `${r.minDia}+` : span(r.minDia, r.maxDia)) + " diamonds");
  if (r.carMin != null || r.carMax != null) t.push("Model year: " + span(r.carMin, r.carMax));
  if (r.relMin != null || r.relMax != null) t.push("Diecast released: " + span(r.relMin, r.relMax));
  if (r.colors) t.push("Color: " + L(r.colors)); if (r.lines) t.push("Line: " + L(r.lines)); if (r.minis) t.push("Mini-set: " + L(r.minis));
  return t.length ? t : ["Any car"];
}

// ---- collections (online garage = verified cars + wishlist) ----
const cache = {};
function demoCol(p) {
  if (cache[p.id]) return cache[p.id];
  if (window.EMBER_DEMO) return (cache[p.id] = window.EMBER_DEMO.garage(p));
  const g = [], w = [];
  for (const c of CATALOG) {
    const m = ruleMatch(c, p.theme);
    if (h32(c.id, p.seed) < Math.max(m ? p.pTheme : p.pBase, c.caseLetter && +c.year === 2026 ? D.NEW_CASES : 0)) { if (h32(c.id, p.seed + 1) < p.ver) g.push(c); }    // unverified cars stay offline, so never show
    else if (h32(c.id, p.seed + 2) < (m ? p.pTheme / 6 : p.pBase / 2)) w.push(c);
  }
  return (cache[p.id] = { g, w });
}
function myCol() {      // your online garage and online wishlist (app.js), never the offline ones
  const cars = st => onlineIds(st).map(id => byId[id]); return { g:cars("garage"), w:cars("wishlist") };
}
const colOf = pid => pid === "me" ? myCol() : demoCol(person(pid));
const carsOf = pid => colOf(pid).g;
const groupPeople = gid => [...roster(gid).map(m => m.id), ...(inGroup(gid) ? ["me"] : [])];
// The group's collection: every member's verified cars that fit the rule. who = ids of everyone who owns that car.
function groupCars(gid) {
  const g = grp(gid), seen = new Map();
  groupPeople(gid).forEach(pid => carsOf(pid).forEach(c => { if (!qualifies(c, g)) return; const e = seen.get(c.id) || { c, who:[] }; e.who.push(pid); seen.set(c.id, e); }));
  return [...seen.values()];
}
const likesOf = c => (typeof demoSignals === "function" ? demoSignals(c).likes : 0) + (typeof hype !== "undefined" && hype.votes[c.id] > 0 ? 1 : 0);

// ---- metrics and leaderboards. A leaderboard = rules (which cars count) + a metric (how to score them). ----
const sum = a => a.reduce((x, y) => x + y, 0);
const METRICS = {
  unique: { name:"Variety", unit:"cars", desc:"Different releases. The same model in another color or design counts again.", score:cs => cs.length, car:c => 1 },
  models: { name:"Different Models", unit:"models", desc:"Different castings. Twenty Skylines count as one.", score:cs => new Set(cs.map(c => c.castingId)).size, car:c => 1 },
  rarity: { name:"Rarity Score", unit:"◆", desc:"All diamonds added up.", score:cs => sum(cs.map(c => c.dia)), car:c => c.dia },
  top10:  { name:"Top 10 Rarity", unit:"◆", desc:"Diamonds of your 10 rarest cars, so a big garage doesn't win on size alone.", score:cs => sum(cs.map(c => c.dia).sort((a, b) => b - a).slice(0, 10)), car:c => c.dia },
  liked:  { name:"Most Liked", unit:"likes", desc:"Likes on your cars added up (demo likes).", score:cs => sum(cs.map(likesOf)), car:likesOf }
};
// rows: [{ id, name, score, n, best, rank }], best = the car that scores highest for this metric.
function rank(pids, rules, metric) {
  const M = METRICS[metric] || METRICS.unique;
  const rows = pids.map(pid => { const cs = carsOf(pid).filter(c => rules.every(r => ruleMatch(c, r)));
    const best = cs.reduce((b, c) => !b || M.car(c) > M.car(b) || (M.car(c) === M.car(b) && c.dia > b.dia) ? c : b, null);
    return { id:pid, name:person(pid).name, score:Math.round(M.score(cs) * 100) / 100, n:cs.length, best }; })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.rank = i && r.score === rows[i - 1].score ? rows[i - 1].rank : i + 1; });
  return rows;
}
// Weekly rotation: week 0 starts on a Monday; the board changes every Monday at local midnight and repeats.
const MONDAY0 = new Date(2024, 0, 1).getTime();
const monday = (add = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7 + add).getTime(); };      // by the calendar, so summer time can't shift it an hour
const DM = () => window.EMBER_DEMO, weekNo = () => DM() ? Math.floor((Date.now() - DM().start) / (DM().weekDays * DAY)) : Math.round((monday() - MONDAY0) / (7 * DAY));
const weekly = (off = 0) => window.SOC_SEASON.themeOf(Date.now() + off * (DM() ? DM().weekDays : 7) * DAY);      // same theme as the weekly rank boards (season-plan.js)
const daysToNext = () => Math.max(1, Math.ceil(((DM() ? DM().start + (weekNo() + 1) * DM().weekDays * DAY : monday(7)) - Date.now()) / DAY));

// ---- group actions (each returns nothing; the message goes in st().note) ----
function takePin(gid) {   // "" if pinned, else the reason it can't be
  const s = st(); if (pinned(gid)) return "";
  if (s.pins.length < lim().pins) { s.pins.push(gid); return ""; }
  const free = s.pins.filter(id => myRole(id) === "member");
  if (lim().pins === 1 && free.length) { s.pins = [gid]; return ""; }
  const led = s.pins.filter(id => myRole(id) !== "member").map(id => grp(id).name);
  return lim().pins === 1 && led.length ? `You lead ${led[0]}, and roles only work in your featured community. Hand it over before you feature another one.`
    : `Your plan features ${many(lim().pins)} and they're full. Remove one first${led.length ? ` (hand over ${led.join(" or ")} before you do)` : ""}.`;
}
// Same name if only capitals, spaces or punctuation differ, so nobody can pose as another team.
const nameKeyOf = v => { const s = String(v).normalize("NFKC").toLowerCase(), k = s.replace(/[^\p{L}\p{N}]/gu, ""); return k || s.trim(); }, sameName = (a, b) => nameKeyOf(a) === nameKeyOf(b);
const nameTaken = (gid, n) => isTeam(gid) ? TM().taken(n, tid(gid)) : visible().some(g => g.id !== gid && sameName(g.name, n));
const many = n => `${n} ${n === 1 ? "community" : "communities"}`;
// Teams and communities share one "how many can you create" limit.
const createdCount = () => myIds().filter(id => st().groups[id].created).length + window.SOC_SEASON.T.madeByMe();
const createProblem = () => createdCount() < lim().create ? "" : `Your plan lets you create ${lim().create} ${lim().create === 1 ? "team or community" : "teams or communities"}, and you've used ${lim().create === 1 ? "it" : "them"}.`;
function createGroup(o) {      // returns { id } or { why }
  const s = st(), name = String(o.name || "").trim().slice(0, D.NAME_MAX), why = !name ? "Give your community a name." : nameTaken("", name) ? "Another community already has that name."
    : createProblem() || (myIds().length >= lim().groups ? `Your plan allows ${many(lim().groups)}, and you're in ${myIds().length}. Leave one first.` : "");
  if (why) return { why };
  const id = "c" + Date.now().toString(36); s.made.push({ id, logo:o.logo || 1, name, blurb:"", rule:{}, join:"open", extra:0, members:[] });
  s.groups[id] = { role:"leader", joined:Date.now(), created:true }; const p = takePin(id); if (p) s.pins.push(id); note(`${name} is ready. Set its rules and add friends below.`); return { id };
}
function joinGroup(gid) {
  const s = st(); if (s.groups[gid]) return;
  if (s.over) return note("Choose which communities to keep first. You can't join a new one until you're back under the limit.");
  if (myIds().length >= lim().groups) return note(`Your plan allows ${many(lim().groups)}, and you're in ${myIds().length}. Leave one first${s.tier === "free" ? ", or switch to Plus in the demo tools" : ""}.`);
  if (memberCount(gid) >= D.COMMUNITY_MAX) return note("That community is full.");
  s.groups[gid] = { role:"member", joined:Date.now() };
  note(`You joined ${grp(gid).name}${grp(gid).join === "request" ? " (in the real app a leader would approve you first)" : ""}.`);
}
function dropRole(gid) {      // you stop leading gid but stay in it: next in line takes over, else it's archived
  const s = st(), g = grp(gid), me = s.groups[gid]; if (!me || me.role === "member") return "";
  const was = me.role; me.role = "member";
  if (was === "co") return `You are now a member of ${g.name}.`;
  const nx = successor(gid);
  if (nx) { (s.mem[gid] = s.mem[gid] || {})[nx.id] = "leader"; return `${nx.name} is now the leader of ${g.name}.`; }
  s.arch[gid] = Date.now(); return `Nobody who features ${g.name} could lead it, so it is archived for ${D.ARCHIVE_DAYS} days. A member can claim it by featuring it.`;
}
function leaveGroup(gid) {
  const s = st(), me = s.groups[gid], g = grp(gid); if (!me) return "";
  let msg = `You left ${g.name}.`;
  if (me.role !== "member") {
    if (members(gid).length + (g.extra || 0) < 3 && !successor(gid)) { s.gone[gid] = 1; msg += " It had no other members, so it was deleted."; }
    else msg += " " + dropRole(gid);
  }
  delete s.groups[gid]; s.pins = s.pins.filter(x => x !== gid);
  return msg;
}
function pinGroup(gid) { if (!st().groups[gid]) return; const why = takePin(gid); note(why || `${grp(gid).name} is now featured on your profile.`); }
function unpinGroup(gid) {
  if (myRole(gid) !== "member") return note(`You are ${ROLE[myRole(gid)].toLowerCase()} of ${grp(gid).name}. Hand it over or step down before you stop featuring it.`);
  st().pins = st().pins.filter(x => x !== gid); note(`${grp(gid).name} is no longer featured.`);
}
function handOver(gid) {
  if (isTeam(gid)) return note(TM().handOver(tid(gid)));
  if (myRole(gid) === "leader" && !successor(gid)) return note("No other member features this community, so there is nobody to hand it to yet. Ask a member to feature it first.");
  note(dropRole(gid));
}
function claimGroup(gid) {
  const s = st(); if (!isArch(gid) || !s.groups[gid]) return;
  const why = takePin(gid); if (why) return note(why);
  s.groups[gid].role = "leader"; delete s.arch[gid]; note(`You claimed ${grp(gid).name}. It's active again and featured on your profile.`);
}
// ---- editing a group (leaders and co-leaders). Each one leaves its message in st().note. ----
const RULE_LISTS = ["makes", "bodies", "origins", "colors", "lines", "minis"], RULE_NUMS = ["minDia", "maxDia", "relMin", "relMax", "carMin", "carMax"];
const cleanRule = r => { const o = {}; RULE_LISTS.forEach(k => { if (r[k] && r[k].length) o[k] = r[k].slice(); });
  RULE_NUMS.forEach(k => { const v = r[k]; if (v !== undefined && v !== null && v !== "" && !isNaN(+v)) o[k] = +v; }); return o; };
function ruleProblem(r) {
  const bad = (a, b) => a != null && a !== "" && b != null && b !== "" && +a > +b;
  if (bad(r.minDia, r.maxDia)) return "The lowest diamond count is higher than the highest.";
  if (bad(r.relMin, r.relMax)) return "The first release year is later than the last one.";
  if (bad(r.carMin, r.carMax)) return "The first model year is later than the last one.";
  for (const k of ["minDia", "maxDia"]) if (r[k] != null && r[k] !== "" && (+r[k] < 1 || +r[k] > 5)) return "Diamonds go from 1 to 5.";
  for (const k of ["relMin", "relMax", "carMin", "carMax"]) if (r[k] != null && r[k] !== "" && (+r[k] < 1900 || +r[k] > 2100)) return "Years go from 1900 to 2100.";
  return "";
}
function editGroup(gid, p) {
  if (!canManage(gid)) return note(`Only leaders and co-leaders can edit a ${kindOf(gid)}.`);
  const e = Object.assign({}, st().edit[gid]);
  if (p.name !== undefined) { const n = String(p.name).trim().slice(0, D.NAME_MAX); if (!n) return note(`The ${kindOf(gid)} needs a name.`); if (nameTaken(gid, n)) return note(`Another ${kindOf(gid)} already has that name.`); e.name = n; }
  if (p.blurb !== undefined) e.blurb = String(p.blurb).trim().slice(0, D.BLURB_MAX);
  if (p.logo !== undefined && p.logo >= 1 && p.logo <= D.GROUP_LOGOS.length) e.logo = +p.logo;
  if (p.join === "open" || p.join === "request") e.join = p.join;
  ["allow", "block"].forEach(k => { if (p[k]) e[k] = p[k].filter(id => byId[id]).slice(0, 200); });
  if (p.rule) { const why = ruleProblem(p.rule); if (why) return note(why); e.rule = cleanRule(p.rule); }
  if (isTeam(gid)) TM().edit(tid(gid), e); else st().edit[gid] = e;
  note(`${grp(gid).name} was updated.`);
}
// Roles: only the leader promotes or demotes. A person can only hold a role in the group they have pinned.
function setRole(gid, pid, role) {
  if (myRole(gid) !== "leader" || isArch(gid)) return note("Only the leader can promote or demote.");
  const m = members(gid).find(x => x.id === pid); if (!m || m.me || m.role === "leader") return;
  if (role === "co" && !m.pinned) return note(`${m.name} doesn't feature ${grp(gid).name} on their profile. Roles only work in a person's featured community, so ${m.name} can only be a member until they do.`);
  (st().mem[gid] = st().mem[gid] || {})[pid] = role;
  note(role === "co" ? `${m.name} is now a co-leader.` : `${m.name} is now a member.`);
}
function kick(gid, pid) {
  const r = myRole(gid), m = members(gid).find(x => x.id === pid); if (!m || m.me || !canManage(gid)) return;
  if (m.role === "leader" || (r === "co" && m.role === "co")) return note("You can't remove someone of the same rank or higher.");
  if (isTeam(gid)) { if (st().mem[gid]) delete st().mem[gid][pid]; return note(TM().kick(tid(gid), pid)); }
  const s = st(); (s.kicked[gid] = s.kicked[gid] || []).push(pid); if (s.mem[gid]) delete s.mem[gid][pid];
  note(`${m.name} was removed from ${grp(gid).name}.`);
}
// Demo: a friend you invite joins straight away. (A real server would send an invite they accept.) They pin the group if they have no other pin.
function invite(gid, pid) {
  const s = st(); if (!canManage(gid) || members(gid).some(m => m.id === pid)) return;
  if (isTeam(gid)) return note(TM().invite(tid(gid), pid));
  s.kicked[gid] = (s.kicked[gid] || []).filter(x => x !== pid);
  (s.added[gid] = s.added[gid] || []).push({ id:pid, pinned:!pinOf(pid) }); note(`${person(pid).name} was added to ${grp(gid).name}.`);
}
const canInvite = gid => !canManage(gid) ? [] : isTeam(gid) ? people().filter(p => !TM().of(p.id)) : people().filter(p => st().friends.includes(p.id) && !members(gid).some(m => m.id === p.id));
const optCache = {};
function ruleOptions() {   // what a rule can pick from, read from the catalog the first time
  if (optCache.makes) return optCache;
  const by = k => { const n = new Map(); CATALOG.forEach(c => { if (c[k]) n.set(c[k], (n.get(c[k]) || 0) + 1); }); return [...n.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
  optCache.makes = by("make").sort((a, b) => a.localeCompare(b)); optCache.bodies = by("body"); optCache.origins = by("origin");
  optCache.colors = by("colorFamily"); optCache.lines = by("productLine"); return optCache;
}
const logoUrl = n => D.GROUP_LOGOS[(n || 0) - 1] ? D.LOGO_DIR + D.GROUP_LOGOS[n - 1] : "";
const overLimits = () => myIds().length > lim().groups || st().pins.length > lim().pins;
function setTier(t) {
  const s = st(); s.tier = t;
  if (overLimits()) { s.over = s.over || Date.now(); note(`Your plan allows ${many(lim().groups)} and ${lim().pins} featured. You have ${D.GRACE_DAYS} days to choose what to keep.`); }
  else { s.over = null; note(`Plan switched to ${lim().label}.`); }
}
const overLeft = () => st().over ? Math.max(0, Math.ceil(D.GRACE_DAYS - (Date.now() - st().over) / DAY)) : 0;
const keepDefault = () => [...st().pins, ...myIds().sort((a, b) => st().groups[a].joined - st().groups[b].joined)]
  .filter((x, i, a) => st().groups[x] && a.indexOf(x) === i).slice(0, lim().groups);
function dropExcept(keep, auto) {
  const s = st(), msgs = myIds().filter(id => !keep.includes(id)).map(leaveGroup);
  // Too many pins left: keep the ones you lead first; the rest are unpinned and handed over.
  const order = [...s.pins].sort((a, b) => (myRole(a) === "member") - (myRole(b) === "member"));
  order.slice(lim().pins).forEach(id => { msgs.push(dropRole(id)); s.pins = s.pins.filter(x => x !== id); });
  s.over = null; note(`${auto ? "Time ran out, so we kept " : "Kept "}${keep.map(id => grp(id).name).join(" and ") || "none"}. ${msgs.filter(Boolean).join(" ")}`.trim());
}
function sweep() {
  const s = st(), now = Date.now();
  for (const id of Object.keys(s.arch)) if (now - s.arch[id] > D.ARCHIVE_DAYS * DAY) {
    delete s.arch[id]; s.gone[id] = 1;
    if (s.groups[id]) { delete s.groups[id]; s.pins = s.pins.filter(x => x !== id); note(`${grp(id).name} was deleted: nobody claimed it in ${D.ARCHIVE_DAYS} days.`); }
  }
  if (s.over && now - s.over >= D.GRACE_DAYS * DAY) dropExcept(keepDefault(), true);
}

// ---- showcase and chat ----
const showcaseOf = gid => { const pick = st().showcase[gid]; const all = groupCars(gid);
  if (pick) return { auto:false, cars:pick.slice(0, D.SHOWCASE_MAX).map(id => all.find(e => e.c.id === id)).filter(Boolean) };
  return { auto:true, cars:all.sort((a, b) => rareRank(b.c) - rareRank(a.c)).slice(0, D.SHOWCASE_AUTO) }; };     // until a leader picks: the rarest few
// ---- highlights: the small info boxes under a group. Each returns plain data; social.js draws it. ----
const addedAt = (pid, c) => pid === "me" ? addedOn(c.id) : Date.now() - h32(pid + c.id, 9) * 45 * DAY;   // demo people get made-up dates
const hlKeys = gid => (st().hl[gid] || D.HIGHLIGHT_DEFAULT).filter(k => D.HIGHLIGHTS[k]);
function highlight(gid, key) {
  const g = grp(gid), pids = groupPeople(gid), all = groupCars(gid);
  const best = f => all.reduce((b, e) => !b || f(e) > f(b) ? e : b, null);
  const car = (e, extra = {}) => e ? { key, car:e.c, who:e.who, ...extra } : { key, empty:true };
  switch (key) {
    case "rarest": return car(best(e => rareRank(e.c) * 1e5 - (+e.c.year || 9999)));
    case "latest": { const t = e => Math.max(...e.who.map(p => addedAt(p, e.c))), e = best(t); return e ? car(e, { who:[e.who.reduce((a, b) => addedAt(a, e.c) >= addedAt(b, e.c) ? a : b)], when:t(e) }) : car(null); }
    case "liked": return car(best(e => likesOf(e.c)));
    case "common": return car(best(e => e.who.length * 1e3 + e.c.dia));
    case "oldcar": { const e = best(e => e.c.carYear ? 3e3 - e.c.carYear : -1); return car(e && e.c.carYear ? e : null); }
    case "oldrel": { const e = best(e => +e.c.year ? 3e3 - +e.c.year : -1); return car(e && +e.c.year ? e : null); }
    case "boards": { const rows = [{ name:"Variety", metric:"unique", rule:{} }, ...(st().boards[gid] || [])].slice(0, 3)
        .map(b => { const r = rank(pids, [g.rule, b.rule], b.metric)[0]; return r && r.n ? { name:b.name, pid:r.id, score:r.score, metric:b.metric } : null; }).filter(Boolean);
      return rows.length ? { key, lines:rows } : { key, empty:true }; }
    case "biggest": { const r = rank(pids, [g.rule], "unique")[0]; return r && r.n ? { key, pid:r.id, score:r.n, metric:"unique" } : { key, empty:true }; }
    case "newmember": { const m = members(gid).filter(x => !x.me).sort((a, b) => a.days - b.days)[0]; return m ? { key, pid:m.id } : { key, empty:true }; }
    case "stats": return { key, cars:all.length, members:memberCount(gid), owners:new Set(all.flatMap(e => e.who)).size };
    default: return { key, soon:true };
  }
}
const fmt = (v, M) => `${Number.isInteger(v) ? v : v.toFixed(2).replace(/\.?0+$/, "")}${M.unit === "◆" ? " ◆" : " " + M.unit}`;
function chatOf(gid) {
  if (gid.startsWith("t:")) {      // a team's chat (teams.js)
    const id = gid.slice(2), demo = window.SOC_SEASON.T.people(id).filter(p => p !== "me").slice(0, 5).map((p, i) => ({ from:p, text:D.TEAM_LINES[Math.floor(h32(gid + p, 5) * D.TEAM_LINES.length)], car:null, t:Date.now() - (6 - i) * 36e5, demo:true }));
    return [...demo, ...(st().chat[gid] || [])].sort((a, b) => a.t - b.t);
  }
  const g = grp(gid), msgs = [], now = Date.now();
  roster(gid).forEach((m, i) => { const p = person(m.id), cars = carsOf(m.id).filter(c => qualifies(c, g));
    for (let k = 0; k < 2; k++) {
      const line = D.CHAT_LINES[Math.floor(h32(g.id + m.id + k, 5) * D.CHAT_LINES.length)];
      const car = line.includes("{car}") && cars.length ? cars[Math.floor(h32(g.id + m.id + k, 6) * cars.length)].id : null;
      msgs.push({ from:m.id, text:line.replace(" {car}", "").replace("{car}", ""), car, t:now - (6 - i - k * 3) * 3600e3 - h32(g.id + i + k, 7) * 3600e3, demo:true });
    } });
  return [...msgs, ...(st().chat[gid] || [])].sort((a, b) => a.t - b.t);
}

window.SOC = { sameName, nameTaken, isTeam, tid, kindOf, inGroup, D, DAY, ROLE, st, store, reset, note, people, person, grp, lim, myIds, isArch, daysLeft, pinned, myRole, canManage, visible,
  members, roster, memberCount, successor, editGroup, setRole, kick, invite, canInvite, ruleOptions, ruleProblem, cleanRule, logoUrl, pinOf, ruleMatch, qualifies, ruleText, colOf, carsOf, myCol, groupPeople, groupCars, likesOf,
  highlight, hlKeys, addedAt, fmt, METRICS, rank, weekNo, weekly, daysToNext, joinGroup, createGroup, createProblem, createdCount, many, leaveGroup, pinGroup, unpinGroup, handOver, claimGroup, setTier, overLeft,
  keepDefault, dropExcept, sweep, showcaseOf, chatOf, init };
})();
