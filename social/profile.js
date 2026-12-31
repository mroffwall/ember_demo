// Project Ember: YOUR PROFILE (a popup opened from the Main page banner or Social; the page behind stays as it was. Also the settings placeholders) and the ITEM TIMELINE anyone can open to check verification photos.
// The timeline shows the reference photo and the cars verified beside it. Yours are the real photos from verify.js; other people are still demo. Saved on this device under "ember.profile.v1". Loaded after teams.js, before app.js.
(function () {
const X = window.SOC, D = X.D, U = window.SOC_UI, Z = window.SOC_SEASON, H = Z.help, DAY = 864e5, KEY = "ember.profile.v1";
const MIN = 3, MAX = 5;      // showcase size
const UI = { pick:[] };
const FRONT = 3;      // showcase cars in the first row
const myName = () => st().name || "You";
let P = null;
const st = () => { if (!P) { let p = null; try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} P = Object.assign({ showcase:[] }, p || {}); } return P; };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st())); } catch (e) {} };
const mine = () => X.myCol().g;
const showcase = () => { const own = mine(), by = new Map(own.map(c => [c.id, c])), picked = st().showcase.map(id => by.get(id)).filter(Boolean);
  return picked.length ? { auto:false, cars:picked } : { auto:true, cars:own.slice().sort((a, b) => rareRank(b) - rareRank(a)).slice(0, MAX) }; };

// The small bar on the Main page and the profile it opens.
// The whole bar opens the profile, except: an emblem shows its rank in a small popup, and the badge slot lets you pick a badge.
const badgeKey = b => JSON.stringify([!!b.quest, !!b.chal, !!b.season, b.name, b.team, b.when, b.scope, b.who]);      // badges have no id, and their order changes
const SHORT = { champ:"1st", podium:"Podium", ten:"Top 10", fin:"Finisher" };
const badgeFace = b => b.season ? H.emblem(b.rank) : `<span class="pbmedal">${esc(String(b.quest ? b.label : b.chal ? SHORT[b.tier] : `#${b.place}`))}</span>`;
const SLOTS = 2;
const slots2 = () => { if (!st().pins) st().pins = [st().badge || ""]; while (st().pins.length < SLOTS) st().pins.push(""); st().pins.length = SLOTS; return st().pins; };      // the badges shown on your profile banner
const badgeAt = i => Z.st().badges.find(b => badgeKey(b) === slots2()[i]);
let slot = 0;      // which slot the picker is filling
const badgeSlot = i => { const badge = badgeAt(i); return `<button class="pbsym" data-prof="badge" data-id="${i}" aria-label="${badge ? "Change banner badge" : "Choose a badge to show"}" title="${badge ? "Change badge" : "Choose a badge"}">${badge ? badgeFace(badge) : '<span class="pbadd">+<small>Badge</small></span>'}</button>`; };
// The bar on the Main page: your name over your team (its badge shows the team's rank), then your solo and virtual ranks,
// the two badges you picked and 3 showcase cars. The whole bar opens the profile, except a rank (shows it) and a badge slot (picks one).
function banner() {
  const z = Z.st(), team = z.team, t = team && Z.T.get(team), cars = showcase().cars.slice(0, FRONT), vlad = window.EMBER_VBOARD && window.EMBER_VBOARD.lad();
  const tip = (label, lad) => `<span class="pbtip" role="status"><b>${label} rank</b>${Z.CFG.ranks[lad.rank].name} · ${lad.pts} rank points</span>`;
  const rank = (lad, label, cls = "") => `<button class="pbsym rk${cls}" data-prof="tip" aria-label="${label} rank: ${Z.CFG.ranks[lad.rank].name}">${H.emblem(lad.rank)}${tip(label, lad)}</button>`;
  const tlad = t && z.teams[team];
  const teamLine = !t ? '<span class="muted">No team</span>'
    : `<button class="pbsym pbteambadge" data-prof="tip" aria-label="Team rank: ${Z.CFG.ranks[tlad.rank].name}">${Z.teamBadge(tlad.rank)}${tip("Team", tlad)}</button><span>${esc(t.name)}</span>`;
  const slots = cars.map(c => cardHTML(c)).join("") + '<span class="pbslot"></span>'.repeat(FRONT - cars.length);
  return `<div class="pbrow"><section class="pbanner" role="button" tabindex="0" data-prof="open" aria-label="Open my profile">
    <span class="pbid"><span class="pbname">${esc(myName())}</span><span class="pbteam">${teamLine}</span></span>
    <span class="pbmid">${rank(z.solo, "Solo")}${vlad ? rank(vlad, "Virtual", " vr") : "<i></i>"}${[0, 1].map(badgeSlot).join("")}</span>
    ${cars.length ? `<span class="pbcars">${slots}</span>` : '<span class="pbnone">Verify a car to show it here</span>'}</section>
    <button class="pbgear" data-prof="settings" aria-label="Settings" title="Settings">&#9881;&#xFE0E;</button></div>`;
}
// Top of the profile: your banner art (assets/ui/profile-banner.png if you add one), the badges you picked, then your name.
function header() {
  return `<div class="pfhead"><div class="pfart">${artOk("assets/ui/profile-banner.png") ? '<img src="assets/ui/profile-banner.png" alt="" onerror="this.remove()">' : ""}</div><div class="pfbadges">${[0, 1].map(badgeSlot).join("")}</div><h2>${esc(myName())}</h2></div>`;
}
function rBadgePick() {
  const list = Z.st().badges;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Badge on your banner</h2>${list.length ? `<p class="muted">Tap a badge you earned.</p><div class="bgs">${list.map((b, i) => `<div class="pbpick" role="button" tabindex="0" data-prof="badgeset" data-id="${esc(badgeKey(b))}" aria-pressed="${badgeKey(b) === slots2()[slot]}">${H.badgeBtn(b, i)}</div>`).join("")}</div>
    <div class="dact"><button class="pill-btn" data-prof="badgeset" data-id="">Show no badge</button></div>` : '<p class="muted">You haven\'t earned a badge yet. Season, challenge, quest and team badges show up here.</p>'}</div>`;
}
// Settings: your display name, then placeholders that don't do anything yet.
// TODO: save the name properly (tied to an account, unique, checked), not just in this browser.
const SETTINGS = [["Log in and email", "When accounts and email sign-in are connected"], ["Sounds", "If sounds are added"], ["Notifications", "Season, team and community alerts"], ["Privacy", "Who can see your garage and timeline"], ["Privacy Policy", "Not written yet"], ["Terms of Service", "Not written yet"]];
// Seasons: join every new season by itself. Team only for its leader. The switches use the same handlers the boards had (season.js, vboard.js).
function seasonsBox() {
  const z = Z.st(), team = z.team, lead = team && Z.T.leads(team), vl = window.EMBER_VBOARD && window.EMBER_VBOARD.lad();
  const sw = (attr, on, title, sub) => `<label class="setsw"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span><input type="checkbox" ${attr} ${on ? "checked" : ""}></label>`;
  return `<section class="socbox"><h3>Seasons${SOC_INFO.btn("When a new season starts you're joined by yourself, so no board is missed. Joining is final for that season.")}</h3>
    ${sw('data-ssnauto="solo"', z.solo.auto, "Join every Solo season")}${lead ? sw('data-ssnauto="team"', z.teams[team].auto, "Join every Team season", esc(Z.T.get(team).name)) : ""}${vl ? sw("data-vbauto", vl.auto, "Join every Virtual season") : ""}</section>`;
}
function rSettings() {
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Settings</h2>${seasonsBox()}<section class="socbox"><h3>Display name${SOC_INFO.btn("Saved on this device only for now. It will be saved to your account once log in exists.")}</h3>
    <div class="chatform pname"><input id="profName" maxlength="24" value="${esc(st().name || "")}" placeholder="Your display name" autocomplete="off"><button class="pill-btn" data-prof="name">Save name</button></div>
</section>${window.CHAT_SAFE ? window.CHAT_SAFE.settingHTML() : ""}<section class="socbox" id="bkBox"></section><section class="socbox"><button class="pill-btn" data-prof="disclaimer">Disclaimer</button></section><div class="mrows">${SETTINGS.map(([k, v]) => `<div class="mrow setrow later"><span class="sft"><b>${k}</b><small class="muted">${v}</small></span><span class="tag">Later</span></div>`).join("")}</div></div>`;
}
function rProfile() {
  const sc = showcase(), s = X.st(), z = Z.st(), team = z.team;
  const rank = (scope, lad, label) => `<button class="rankcard" data-prof="rank" data-id="${scope}"><small>${label}</small>${lad ? H.emblem(lad.rank, true) : '<span class="emblem big none"></span>'}<b>${lad ? Z.CFG.ranks[lad.rank].name : "No team yet"}</b><em>${lad ? `${lad.pts} rank points` : "Join a team to compete"}</em></button>`;
  const vlad = window.EMBER_VBOARD && window.EMBER_VBOARD.lad();
  const badges = ["solo", "team", "quest", "chal"].map(H.badgeList).join("");
  $("#ovbody").innerHTML = `<div class="socpop pfpop">${header()}<p class="tags pfplan"><span class="tag">${esc(s.tier === "free" ? "Free plan" : s.tier + " plan")}</span></p>
    ${team ? `<button class="pfteam" data-team="open" data-id="${team}">${Z.teamBadge(z.teams[team].rank)}<span><b>${esc(Z.T.get(team).name)}</b><small>${({ leader:"Leader", co:"Co-leader" })[X.myRole("t:" + team)] || "Member"} · ${Z.CFG.ranks[z.teams[team].rank].name} · ${z.teams[team].pts} rank points</small></span></button>` : ""}
    <div class="rankcards two">${rank("solo", z.solo, "Solo rank")}${vlad ? rank("virtual", vlad, "Virtual rank") : ""}</div>
    <section class="socbox"><h3>Showcase${SOC_INFO.btn(sc.auto ? "Your rarest cars, until you pick your own." : "Picked by you.")}${mine().length ? '<button class="pill-btn sm" data-prof="edit">Edit showcase</button>' : ""}</h3>
      ${sc.cars.length ? `<div class="scase" data-n="${sc.cars.length}"><div class="sci">${sc.cars.map(c => `<div class="tile">${cardHTML(c)}</div>`).join("")}</div></div>` : '<div class="empty">Verify a car to show it here.</div>'}</section>
    <section class="socbox"><h3>Team and featured community</h3>
      <p class="tags">${team ? window.SOC_TEAMS.tag("me", true) : '<span class="muted">No team.</span>'}${s.pins.map(id => `<button class="tag pin" data-soc="group" data-id="${id}">${esc(X.grp(id).name)}</button>`).join("") || '<span class="muted">No featured community.</span>'}</p></section>
    <section class="socbox"><h3>Badges</h3>${badges ? `<div class="bgs">${badges}</div>` : '<p class="muted">Season, challenge, quest and team badges show up here.</p>'}
      ${window.EMBER_VIRTUAL ? window.EMBER_VIRTUAL.badgesHTML() : ""}
      ${Z.st().badges.length ? '<div class="dact"><button class="pill-btn" data-prof="badge">Choose banner badge</button></div>' : ""}
      <h4>Achievements <small class="muted">coming later</small></h4><div class="achs later">${D.ACHIEVEMENTS.map(a => `<span class="ach">${esc(a)}</span>`).join("")}</div></section>
    <section class="socbox"><h3>Item timeline</h3><p class="muted">Anyone can open this to compare your verification photos with your reference photo.</p>
      <div class="dact"><button class="pill-btn primary" data-prof="timeline" data-id="me">Open my timeline</button></div></section></div>`;
}
function rPick() {
  const all = mine().slice().sort((a, b) => rareRank(b) - rareRank(a)), n = UI.pick.length, need = Math.min(MIN, all.length);
  $("#ovbody").innerHTML = `<div class="socpop"><h2>My showcase · ${n} picked</h2><p class="muted">Pick ${MIN} to ${MAX} cars from your online garage.</p>
    <div class="dact"><button class="pill-btn primary" data-prof="save" ${n >= need && n ? "" : "disabled"}>Save showcase</button><button class="pill-btn" data-prof="auto">Show my rarest</button></div>
    <div class="grid">${all.slice(0, 120).map(c => `<div class="pickc" data-prof="toggle" data-id="${c.id}" aria-pressed="${UI.pick.includes(c.id)}">${cardHTML(c)}</div>`).join("")}</div></div>`;
}

// ---- the item timeline ----
const DEMO_PROPS = ["Blue ceramic mug", "Brass desk lamp", "Cactus pot", "Red toolbox", "Robot figurine", "Green thermos", "Wooden owl"];
const V = () => window.EMBER_VERIFY;
function propsOf(pid) {
  if (pid === "me") return V().history().map(r => ({ name:r.override ? "Reference photo (emergency override)" : "Reference photo", from:r.from, to:r.to, url:r.url }));
  const now = Date.now(), cut = now - (15 + Math.floor(h32(pid, 61) * 20)) * DAY, a = Math.floor(h32(pid, 62) * DEMO_PROPS.length);
  return [{ name:DEMO_PROPS[a], from:cut - 200 * DAY, to:cut }, { name:DEMO_PROPS[(a + 1) % DEMO_PROPS.length], from:cut, to:0 }];
}
const verifiedAt = (pid, c) => pid === "me" ? V().photo(c.id) ? new Date(V().photo(c.id).day + "T12:00").getTime() : Z.st().seen[c.id] || X.addedAt("me", c) || 0 : X.addedAt(pid, c);
const day = t => t ? H.fmtDay(t) : "";
const refNote = () => V().ref() ? '<p class="muted">You can change your object once every 30 days. Old photos stay here.</p><div class="dact"><button class="pill-btn" data-v="change">Change my object</button><button class="pill-btn danger" data-v="wipe">Delete and start over</button></div>'
  : '<p class="muted">You take your reference photo the first time you verify a car: open a car in your garage and tap "Verify with the camera".</p>';
function rTimeline(pid) {
  const me = pid === "me", p = me ? { name:"You" } : X.person(pid); if (!p) return;
  const cars = X.colOf(pid).g.map(c => ({ c, t:verifiedAt(pid, c) })).sort((a, b) => b.t - a.t), props = propsOf(pid);
  const under = (x, pr) => me ? !!V().photo(x.c.id) && V().ref(x.c.id)?.url === pr.url : x.t >= pr.from && (!pr.to || x.t < pr.to);      // yours: the cars that have a real photo
  const tiles = list => list.length ? `<div class="grid">${list.slice(0, 12).map(x => `<div class="tile ssntile">${cardHTML(x.c)}<small class="muted">${x.t ? `Verified ${day(x.t)}` : ""}</small>${Z.proofBtn(pid, pid, "", x.c)}</div>`).join("")}</div>${list.length > 12 ? `<p class="muted">and ${list.length - 12} more</p>` : ""}` : '<p class="muted">No cars verified in this time.</p>';
  const periods = props.slice().reverse().map(pr => `<section class="socbox"><h3>${esc(pr.name)} <small class="muted">${day(pr.from)} to ${pr.to ? day(pr.to) : "now"}</small></h3>
    ${pr.url ? `<img class="refimg" src="${pr.url}" alt="Reference photo">` : `<div class="refph">${me ? "Photo deleted" : "Reference photo (no photo in the demo)"}</div>`}${tiles(cars.filter(x => under(x, pr)))}</section>`).join("");
  const before = cars.filter(x => me ? !V().photo(x.c.id) : !props.length || x.t < props[0].from);
  $("#ovbody").innerHTML = `<div class="socpop"><h2>${me ? "My" : `${esc(p.name)}'s`} item timeline ${me ? "" : H.DEMO}</h2>${props.length > 1 && Date.now() - props[props.length - 1].from < 30 * DAY ? '<p class="tags"><span class="tag">New reference photo</span></p>' : ""}<p class="muted">The same object must be in the reference photo and in each car's verification photo.</p>
    ${me ? refNote() : ""}${periods}${before.length ? `<section class="socbox"><h3>${me ? "Verified without a photo" : "Before the first reference photo"}</h3>${tiles(before)}</section>` : ""}</div>`;
}

// Disclaimer: the same words as the bottom of Main (index.html, footer.foot), so there's one place to change them.
function rDisclaimer() { const f = document.querySelector(".foot"); $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Disclaimer</h2><div class="discl">${f ? f.innerHTML : ""}</div></div>`; }
Object.assign(window.EMBER_SOCIAL.overlays, { disclaimer:rDisclaimer, profile:rProfile, settings:rSettings, badgepick:rBadgePick, profpick:rPick, proftime:rTimeline });
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".pbanner, .pbpick")) { e.preventDefault(); e.target.click(); } });
document.addEventListener("click", e => {
  const m = e.target.closest("[data-prof]");
  document.querySelectorAll(".pbsym.tipped").forEach(x => { if (x !== m) x.classList.remove("tipped"); });      // a tap elsewhere closes the rank popup
  if (!m) return; e.stopImmediatePropagation();
  const a = m.dataset.prof, id = m.dataset.id;
  switch (a) {
    case "open": return openOverlay("profile");
    case "tip": { m.classList.toggle("tipped"); const t = m.querySelector(".pbtip"); if (!t) return; t.style.translate = "";      // keep the bubble inside the screen
      if (m.classList.contains("tipped")) { const r = t.getBoundingClientRect(), pad = 8, dx = r.left < pad ? pad - r.left : r.right > innerWidth - pad ? innerWidth - pad - r.right : 0; if (dx) t.style.translate = `${Math.round(dx)}px 0`; }
      return; }
    case "badge": if (id !== undefined) slot = +id; else slot = Math.max(0, slots2().indexOf("")); U.stackHere(); return openOverlay("badgepick");
    case "badgeset": { const p = slots2(); if (id) p.forEach((x, i) => { if (x === id) p[i] = ""; }); p[slot] = id; } store(); render(); return closeOverlay();
    case "settings": return openOverlay("settings");
    case "disclaimer": U.stackHere(); return openOverlay("disclaimer");
    case "name": st().name = ($("#profName").value || "").trim().slice(0, 24); store(); render(); return renderOverlay();
    case "rank": ovStack.length = 0; closeOverlay();
      if (id === "virtual") return window.EMBER_SIDE && window.EMBER_SIDE.combined() ? window.EMBER_SIDE.show("virtual") : go("virtual");
      Z.UI.page = id; if (state.view === "board") return render(); return go("board");
    case "edit": UI.pick = showcase().cars.map(c => c.id); U.stackHere(); return openOverlay("profpick");
    case "toggle": { const i = UI.pick.indexOf(id); if (i >= 0) UI.pick.splice(i, 1); else if (UI.pick.length < MAX) UI.pick.push(id); return renderOverlay(); }
    case "save": st().showcase = UI.pick.slice(0, MAX); store(); render(); return closeOverlay();
    case "auto": st().showcase = []; store(); render(); return closeOverlay();
    case "timeline": U.stackHere(); return openOverlay("proftime", id);
  }
}, true);
window.SOC_PROFILE = { UI, st, showcase, banner };
})();
