// Project Ember: Social SCREENS. Social page, group popup (Overview / Chat / Collection / Leaderboards tabs),
// member popup, showcase picker, keep-groups popup, report popup. Rules and data: social-core.js (window.SOC).
// The Leaderboards tab and the Leaderboard page are drawn by boards.js (window.SOC_BOARDS).
(function () {
const X = window.SOC, D = X.D;
const UI = { gtab:"over", sort:"rarity", mode:"person", shown:{}, mtab:"here", msort:"", share:false, shareQ:"", q:"" };
const sync = () => { X.store(); render(); };          // render() is app.js: redraws the page and any open popup

// ---- small view helpers (also used by boards.js) ----
const av = p => p.me ? '<i class="av me">You</i>' : `<i class="av" style="--h:${(p.seed * 37) % 360}">${esc(p.name[0])}</i>`;
const fmt = X.fmt;
const roleChip = r => !r || r === "member" ? "" : `<span class="rl r-${r}">${X.ROLE[r]}</span>`;
const gStatus = id => X.isArch(id) ? `<span class="tag warn">Archived · ${X.daysLeft(id)} ${X.daysLeft(id) === 1 ? "day" : "days"} left</span>` : "";
const demoTag = '<span class="tag isdemo" title="Made-up data until accounts and a server exist">DEMO</span>';
const mem1 = n => `${n} ${n === 1 ? "member" : "members"}`;
const names = ids => ids.map(id => X.person(id).name);
const whoLine = ids => { const n = names(ids); return n.length > 2 ? `${n[0]}, ${n[1]} +${n.length - 2}` : n.join(", "); };
// A card with whose collection it is from underneath it.
const ownTile = (c, ids) => `<div class="tile own">${cardHTML(c)}<div class="who" title="${esc(names(ids).join(", "))}">${esc(whoLine(ids))}</div></div>`;
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "now" : m < 60 ? m + "m" : m < 1440 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d"; };
const more = (n, shown, key) => n > shown ? `<button class="pill-btn" data-soc="more" data-id="${esc(key)}">Show more (${n - shown} left)</button>` : "";
const shown = key => UI.shown[key] || 12;
const gLogo = (g, big) => { const u = X.logoUrl(g.logo); return `<span class="glogo${big ? " big" : ""}">${u ? `<img src="${esc(u)}" alt="" onerror="hide(this)">` : `<b>${esc(g.name[0])}</b>`}</span>`; };
window.SOC_UI = { av, roleChip, demoTag, ownTile, gLogo, hlStrip:id => hlStrip(id), openTab:(gid, tab) => { UI.gtab = tab; UI.share = false; UI.shown = {}; stackHere(); openOverlay("group", gid); const l = $("#chatLog"); if (l) l.scrollTop = l.scrollHeight; }, openEditor:gid => { const g = X.grp(gid); UI.gtab = "over"; UI.ge = { name:g.name, blurb:g.blurb || "", logo:g.logo || 0, join:g.join, rule:JSON.parse(JSON.stringify(g.rule)) }; openOverlay("gedit", gid); } };

// ---- highlights: small info boxes under a group (what shows is the leaders' choice) ----
const hlPerson = (gid, pid, label, main, sub) => `<div class="hlbox" role="button" tabindex="0" data-soc="member" data-id="${gid}|${pid}">${av(X.person(pid))}<div class="hlt"><small>${esc(label)}</small><b>${main}</b>${sub ? `<em>${sub}</em>` : ""}</div></div>`;
function hlChip(gid, h) {
  const meta = D.HIGHLIGHTS[h.key], label = meta.name;
  if (h.soon) return `<div class="hlbox off later"><i class="av ph">?</i><div class="hlt"><small>${esc(label)}</small><b>Coming later</b></div></div>`;
  if (h.empty) return `<div class="hlbox off later"><i class="av ph">–</i><div class="hlt"><small>${esc(label)}</small><b>Nothing yet</b></div></div>`;
  if (h.car) { const c = h.car, bits = [h.key === "rarest" ? `${c.dia} ◆` : h.key === "liked" ? `${X.likesOf(c)} likes` : h.key === "oldcar" ? `model year ${c.carYear}` : h.key === "oldrel" ? `released ${c.year}` : h.key === "common" ? `${h.who.length} members` : "",
      h.key === "latest" ? `${esc(X.person(h.who[0]).name)}${h.when ? " · " + ago(h.when) : ""}` : h.who.length > 1 ? `${esc(X.person(h.who[0]).name)} +${h.who.length - 1}` : esc(X.person(h.who[0]).name)].filter(Boolean);
    return `<div class="hlbox" role="button" tabindex="0" data-open="${c.id}"><div class="mc">${cardHTML(c)}</div><div class="hlt"><small>${esc(label)}</small><b>${nameOf(c)}</b><em>${bits.join(" · ")}</em></div></div>`; }
  if (h.lines) return `<div class="hlbox wide" role="button" tabindex="0" data-soc="gtabopen" data-id="${gid}|boards"><div class="hlt"><small>${esc(label)}</small><ul>${h.lines.map(l => `<li><span>${esc(l.name)}</span><b>${esc(X.person(l.pid).name)}</b> ${fmt(l.score, X.METRICS[l.metric])}</li>`).join("")}</ul></div></div>`;
  if (h.key === "stats") return `<div class="hlbox"><i class="av ph">#</i><div class="hlt"><small>${esc(label)}</small><b>${h.cars} cars</b><em>${h.members} members · ${h.owners} with cars here</em></div></div>`;
  if (h.key === "biggest") return hlPerson(gid, h.pid, label, esc(X.person(h.pid).name), `${h.score} cars`);
  return hlPerson(gid, h.pid, label, esc(X.person(h.pid).name), "");
}
const hlStrip = gid => `<div class="hlstrip">${X.hlKeys(gid).map(k => hlChip(gid, X.highlight(gid, k))).join("")}${X.canManage(gid) ? `<button class="hledit" data-soc="hledit" data-id="${gid}" title="Choose what shows here">Edit</button>` : ""}</div>`;

// ---- Social page ----
// One search box for people and groups. Every word typed has to match.
function searchRes() {
  const q = UI.q.trim().toLowerCase().split(/\s+/).filter(Boolean); if (!q.length) return "";
  const s = X.st(), hit = text => q.every(t => text.toLowerCase().includes(t));
  const ppl = D.friends.filter(f => hit(f.name)).sort((a, b) => s.friends.includes(b.id) - s.friends.includes(a.id));
  const grps = X.visible().filter(g => hit([g.name, g.blurb || "", ...X.ruleText(g.rule)].join(" "))).sort((a, b) => !!s.groups[b.id] - !!s.groups[a.id]);
  const person = f => { const isF = s.friends.includes(f.id);
    return `<div class="sfrow"><button class="sf" data-soc="member" data-id="|${f.id}">${av(f)}<span class="sft"><b>${esc(f.name)}</b>${isF ? '<span class="tag">Friend</span>' : ""}<small>${esc(f.bio || "")}</small></span></button>${isF ? "" : `<button class="pill-btn" data-soc="addf" data-id="${f.id}">Add</button>`}</div>`; };
  const group = g => `<div class="sfrow"><button class="sf" data-soc="group" data-id="${g.id}">${gLogo(g)}<span class="sft"><b>${esc(g.name)}</b>${s.groups[g.id] ? '<span class="tag">Joined</span>' : ""}${gStatus(g.id)}<small>${mem1(X.memberCount(g.id))}</small></span></button>${s.groups[g.id] ? chatBtn(g.id) : ""}</div>`;
  const teams = window.SOC_TEAMS.search(hit);
  return `<section class="socbox">${ppl.length ? `<h3>People ${demoTag}</h3>${ppl.map(person).join("")}` : ""}${teams ? `<h3>Teams ${demoTag}</h3>${teams}` : ""}${grps.length ? `<h3>Communities ${demoTag}</h3>${grps.map(group).join("")}` : ""}${ppl.length || teams || grps.length ? "" : '<div class="empty">No people, teams or communities match.</div>'}</section>`;
}
const chatBtn = id => `<button class="pill-btn gochat" data-soc="gochat" data-id="${id}" aria-label="Open ${esc(X.grp(id).name)} chat">Chat</button>`;
function rSocial() {
  const s = X.st(); X.sweep();
  const L = X.lim(), mine = X.myIds();
  const wish = new Set(X.myCol().w.map(c => c.id)), hits = new Map();
  s.friends.forEach(fid => X.carsOf(fid).forEach(c => { if (wish.has(c.id)) { const e = hits.get(c.id) || { c, who:[] }; e.who.push(fid); hits.set(c.id, e); } }));
  $("#socRoot").innerHTML = `
    ${s.note ? `<div class="socnote" role="status"><span>${esc(s.note)}</span><button data-soc="dismiss" aria-label="Dismiss">&times;</button></div>` : ""}
    ${s.over ? `<div class="socnote warn" role="alert"><span><b>Over your plan's limit.</b> Your plan allows ${X.many(L.groups)} and ${L.pins} featured; you're in ${mine.length} with ${s.pins.length} featured. ${X.overLeft()} ${X.overLeft() === 1 ? "day" : "days"} left to choose, then we keep your featured communities and the ones you've been in longest.</span><button class="pill-btn" data-soc="keep">Choose communities</button></div>` : ""}
    <div class="sochead"><h2>Social ${demoTag}</h2><button class="pill-btn" data-prof="open">My profile</button>
      <p class="muted">Team <b>${window.SOC_SEASON.T.mine() ? 1 : 0}/1</b> · Communities <b>${mine.length}/${L.groups}</b> · Created <b>${X.createdCount()}/${L.create}</b></p></div>
    <input id="socQ" class="socq" type="search" placeholder="Search friends, teams or communities" aria-label="Search friends, teams or communities" value="${esc(UI.q)}" autocomplete="off">
    <div id="socRes">${searchRes()}</div>
    <div class="socgrid">
      <div class="soccol">${window.EMBER_TRADE ? window.EMBER_TRADE.socialBox() : ""}${window.SOC_TEAMS.myTeamBox()}
      <section class="socbox b-groups"><h3>My communities${SOC_INFO.btn("Share cars and chat. Communities have no ranks.")}</h3>
        ${mine.length ? mine.map(id => { const g = X.grp(id), n = X.myCol().g.filter(c => X.qualifies(c, g)).length;
          return `<div class="sgw"><button class="sg" data-soc="group" data-id="${id}"><span class="sgt">${gLogo(g)}<b>${esc(g.name)}</b>${X.pinned(id) ? '<span class="tag pin">Featured</span>' : ""}${roleChip(X.myRole(id))}${gStatus(id)}</span>
            <small>${esc(X.ruleText(g.rule).join(" · "))}</small><em>${n} of your verified ${n === 1 ? "car counts" : "cars count"} · ${mem1(X.memberCount(id))}</em></button>${chatBtn(id)}${hlStrip(id)}</div>`; }).join("")
          : '<div class="empty">You are not in a community. Pick one under Discover, or create your own.</div>'}
        <div class="dact"><button class="pill-btn" data-soc="newgroup">Create a community</button></div>
      </section>
      <section class="socbox b-friends"><h3>Friends <small class="muted">${s.friends.length}</small></h3>
        ${s.friends.length ? s.friends.map(fid => { const f = X.person(fid), c = X.colOf(fid), p = X.pinOf(fid);
          return `<button class="sf" data-soc="member" data-id="|${fid}">${av(f)}<span class="sft"><b>${esc(f.name)}</b>${window.SOC_TEAMS.tag(fid)}${p ? `<span class="tag pin">${esc(p.name)}</span>` : ""}<small>${c.g.length} verified · ${c.w.length} wishlist</small></span></button>`; }).join("")
          : '<div class="empty">No friends yet. Search above to add someone.</div>'}
      </section>
      </div><div class="soccol">
      <section class="socbox b-wish"><h3>Friends who own your wishlist cars</h3>
        ${hits.size ? `<div class="grid">${[...hits.values()].slice(0, 12).map(e => ownTile(e.c, e.who)).join("")}</div>`
          : '<div class="empty">Add cars to your wishlist. When a friend owns one, it shows up here with their name.</div>'}
      </section>
      ${window.SOC_TEAMS.findBox()}
      <section class="socbox b-find"><h3>Discover communities ${demoTag}</h3>
        ${X.visible().filter(g => !s.groups[g.id]).map(g => `<button class="sg" data-soc="group" data-id="${g.id}"><span class="sgt">${gLogo(g)}<b>${esc(g.name)}</b>${gStatus(g.id)}</span><small>${esc(g.blurb)}</small><em>${esc(X.ruleText(g.rule).join(" · "))} · ${mem1(X.memberCount(g.id))}</em></button>`).join("") || '<div class="empty">Nothing to discover.</div>'}
      </section></div>
    </div>
    ${window.EMBER_DEMO ? "" : `<details class="socdemo"><summary>Demo tools</summary>
      <p class="muted">Only here to try the rules without accounts or payments.</p>
      <div class="dact"><button class="pill-btn" data-soc="tier" data-id="free" aria-pressed="${s.tier === "free"}">Plan: Free</button><button class="pill-btn" data-soc="tier" data-id="plus" aria-pressed="${s.tier === "plus"}">Plan: Plus</button>
      <button class="pill-btn" data-soc="skip" ${s.over || Object.keys(s.arch).length ? "" : "disabled"}>Skip 3 days</button><button class="pill-btn danger" data-soc="reset">Reset Social demo</button></div></details>`}`;
}

// ---- create a community: only a name here, then the editor opens for the logo, rules and members ----
function rGroupNew() {
  const L = X.lim(), why = X.createProblem() || (X.myIds().length >= L.groups ? `Your plan allows ${X.many(L.groups)}, and you're in ${X.myIds().length}. Leave one first.` : "");
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Create a community</h2><p class="muted">A place to share cars and chat, with its own rules and fun leaderboards. It has no rank. To compete, create a team instead.</p>
    ${why ? `<div class="socnote warn"><span>${esc(why)}</span></div>` : `<div class="gefield"><label for="cgName">Name</label><input id="cgName" maxlength="${D.NAME_MAX}" autocomplete="off"></div><p class="muted">Up to ${D.COMMUNITY_MAX} members. You choose the logo, rules and members next.</p>
    <p class="muted" id="cgMsg" role="alert"></p><div class="dact"><button class="pill-btn primary" data-soc="creategroup">Create community</button></div>`}</div>`;
}
// ---- group popup ----
function rGroup(gid) {
  const s = X.st(), g = X.grp(gid); if (!g) return;
  const team = X.isTeam(gid), mine = X.inGroup(gid), tabs = mine ? [["over", "Overview"], ["chat", "Chat"], ["col", "Collection"], ["boards", "Leaderboards"]] : [];
  if (!mine) UI.gtab = "over";
  const body = { over:groupOverview, chat:groupChat, col:groupCollection, boards:id => window.SOC_BOARDS.groupTab(id) }[UI.gtab](gid);
  $("#ovbody").innerHTML = `<div class="socpop">
    <div class="phead">${gLogo(g, true)}<div><h2>${esc(g.name)} ${demoTag}</h2><p class="muted">${esc(g.blurb)}</p>
      <p class="tags">${roleChip(X.myRole(gid))}${team ? window.SOC_TEAMS.rankChip(X.tid(gid)) : ""}<span class="tag">${team ? "Team" : "Community"}</span>${X.pinned(gid) ? '<span class="tag pin">Featured</span>' : ""}${gStatus(gid)}<span class="tag">${g.join === "request" ? "Request to join" : "Open"}</span><span class="tag">${mem1(X.memberCount(gid))}</span></p></div></div>
    ${s.note && (mine || team) ? `<div class="socnote" role="status"><span>${esc(s.note)}</span><button data-soc="dismiss" aria-label="Dismiss">&times;</button></div>` : ""}
    ${X.isArch(gid) ? `<div class="socnote warn"><span><b>This community has no leader.</b> It is read-only and will be deleted in ${X.daysLeft(gid)} ${X.daysLeft(gid) === 1 ? "day" : "days"}. A member can claim it by featuring it.</span></div>` : ""}
    ${tabs.length ? `<div class="gtabs pills" role="tablist">${tabs.map(([k, t]) => `<button class="pill-btn" role="tab" data-soc="gtab" data-id="${k}" aria-pressed="${UI.gtab === k}">${t}</button>`).join("")}</div>` : ""}
    ${body}</div>`;
}
function groupOverview(gid) {
  const s = X.st(), g = X.grp(gid), team = X.isTeam(gid), mine = X.inGroup(gid), role = X.myRole(gid), sc = X.showcaseOf(gid), mem = X.members(gid), champ = window.SOC_BOARDS.champs(gid), btns = [];
  if (team) btns.push(...window.SOC_TEAMS.buttons(X.tid(gid)));
  else if (!mine) btns.push(`<button class="pill-btn primary" data-soc="join" data-id="${gid}">${g.join === "request" ? "Request to join" : "Join"}</button>`);
  else {
    if (X.canManage(gid)) btns.push(`<button class="pill-btn primary" data-soc="gedit" data-id="${gid}">Edit community</button>`);
    if (X.isArch(gid)) btns.push(`<button class="pill-btn primary" data-soc="claim" data-id="${gid}">Claim leadership</button>`);
    btns.push(X.pinned(gid) ? `<button class="pill-btn" data-soc="unpin" data-id="${gid}">Stop featuring</button>` : `<button class="pill-btn" data-soc="pin" data-id="${gid}">Feature on profile</button>`);
    if (role !== "member") btns.push(`<button class="pill-btn" data-soc="handover" data-id="${gid}">${role === "co" ? "Step down" : "Hand over leadership"}</button>`);
    btns.push(`<button class="pill-btn danger" data-soc="leave" data-id="${gid}">Leave community</button>`);
  }
  if (!team) btns.push(`<button class="pill-btn" data-soc="report" data-id="group:${gid}">Report</button>`);
  return `<div class="dact">${btns.join("")}</div>${team ? window.SOC_TEAMS.needs(X.tid(gid)) : ""}
    <section class="socbox"><h3>Showcase${SOC_INFO.btn(sc.auto ? "The rarest cars, until a leader picks." : "Picked by the leaders.")}
      ${X.canManage(gid) ? `<button class="pill-btn sm" data-soc="showpick" data-id="${gid}">Edit showcase</button>` : ""}</h3>
      ${sc.cars.length ? `<div class="scase" data-n="${sc.cars.length}"><div class="sci">${sc.cars.map(e => ownTile(e.c, e.who)).join("")}</div></div>` : `<div class="empty">No verified cars here match this ${X.kindOf(gid)} yet.</div>`}</section>
    <section class="socbox"><h3>Highlights <small class="muted">what the leaders chose to show</small></h3>${hlStrip(gid)}</section>
    <section class="socbox"><h3>What counts here</h3><div class="chips">${X.ruleText(g.rule).map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>
      <p class="muted">${(g.allow || []).length || (g.block || []).length ? `Leader exceptions: ${(g.allow || []).length} allowed by hand, ${(g.block || []).length} blocked. ` : ""}Only verified cars count, automatically.${team ? " This only limits the team's collection, showcase and fun boards. In the rankings, all your verified cars can count." : ""}</p></section>
    <section class="socbox"><h3>Members <small class="muted">tap someone to see their cars</small></h3>
      <div class="mlist">${mem.map(m => `<button class="sf" data-soc="member" data-id="${gid}|${m.id}">${av(X.person(m.id))}<span class="sft"><b>${esc(m.name)}</b>${roleChip(m.role)}${(champ[m.id] || []).map(n => `<span class="tag champ" title="Leads this ${X.kindOf(gid)}'s ${esc(n)} board">${esc(n)} #1</span>`).join("")}<small>${X.carsOf(m.id).filter(c => X.qualifies(c, g)).length} cars count here${team && window.SOC_TEAMS.waitText(m.id) ? ` · ${window.SOC_TEAMS.waitText(m.id)}` : ""}</small></span><span class="ach tiny" title="Achievements come later">★</span></button>`).join("")}</div>
      ${g.extra ? `<p class="muted">and ${g.extra} more (demo number)</p>` : ""}</section>`;
}
function groupChat(gid) {
  const msgs = X.chatOf(gid), ro = X.isArch(gid);
  const q = UI.shareQ.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pool = q.length ? EMBER_SEARCH.find(q.join(" "), CATALOG).slice(0, 8) : X.myCol().g.slice(0, 8);
  const CS = window.CHAT_SAFE;
  return `<p class="muted">${demoTag} Demo chat: your messages and photos are saved on this device only. A real chat needs the server (later).</p>
    <div class="chatbox${ro ? " ro" : ""}"><div class="chat" id="chatLog">${msgs.map(m => { const p = X.person(m.from), c = m.car && byId[m.car];
      return `<div class="msg${m.from === "me" ? " me" : ""}">${av(p)}<div class="mb"><b>${esc(p.name)}</b><small>${ago(m.t)}</small>${m.text ? `<p>${esc(CS.show(m.text))}</p>` : ""}${CS.photoHTML(m)}${c ? `<div class="chatcar">${cardHTML(c)}</div>` : ""}${CS.actions(gid, m)}</div></div>`; }).join("")}</div>
    ${ro ? '</div><p class="muted">Archived communities are read-only.</p>' : `
    ${UI.share ? `<div class="share"><input id="chatShareQ" type="search" placeholder="Search the catalog to share a car" value="${esc(UI.shareQ)}" autocomplete="off">
      <div class="shareres" id="chatShareRes">${shareRes(pool, q.length)}</div></div>` : ""}
    ${CS.tools(gid)}
    <form class="chatform" data-socform="chat" data-id="${gid}">${CS.camBtn(gid)}<button type="button" class="cbtn" data-soc="share" aria-pressed="${UI.share}" aria-label="Share a car" title="Share a car">${CS.carIcon}</button>
      <input id="chatIn" maxlength="300" placeholder="Message" autocomplete="off"><button class="pill-btn primary">Send</button></form></div>`}`;
}
const shareRes = (pool, searched) => (searched ? "" : `<p class="muted">${pool.length ? "Your verified cars. Type to search the whole catalog." : "Type to search the catalog."}</p>`)
  + pool.map(c => `<button class="cmpr" data-soc="sharecar" data-id="${c.id}"><span>${nameOf(c)}<small>${esc(c.line)}</small></span><em>Share</em></button>`).join("")
  + (searched && !pool.length ? '<p class="muted">No cars match.</p>' : "");
const SORTS = { rarity:["Rarity", "rarity"], liked:["Most liked", "liked"], newest:["Newest release", null], oldcar:["Oldest model year", null] };
const carSort = { rarity:(a, b) => rareRank(b) - rareRank(a), liked:(a, b) => X.likesOf(b) - X.likesOf(a), newest:(a, b) => (+b.year || 0) - (+a.year || 0),
  oldcar:(a, b) => (a.carYear || 9999) - (b.carYear || 9999) };
function groupCollection(gid) {
  if (!SORTS[UI.sort]) UI.sort = "rarity";
  const g = X.grp(gid), srt = carSort[UI.sort], M = SORTS[UI.sort][1] && X.METRICS[SORTS[UI.sort][1]];
  const head = `<div class="colbar"><label class="muted">Sort <select id="gcSort">${Object.entries(SORTS).map(([k, [t]]) => `<option value="${k}" ${k === UI.sort ? "selected" : ""} ${k === "value" ? "disabled" : ""}>${t}</option>`).join("")}</select></label>
    <div class="pills"><button class="pill-btn" data-soc="gcmode" data-id="person" aria-pressed="${UI.mode === "person"}">By member</button><button class="pill-btn" data-soc="gcmode" data-id="all" aria-pressed="${UI.mode === "all"}">All together</button></div></div>`;
  if (UI.mode === "all") {
    const all = X.groupCars(gid).sort((a, b) => srt(a.c, b.c)), k = gid + ":all";
    return head + `<p class="muted">${all.length} different cars. The name under each card is whose collection it's in.</p><div class="grid">${all.slice(0, shown(k)).map(e => ownTile(e.c, e.who)).join("") || '<div class="empty">Nothing yet.</div>'}</div>${more(all.length, shown(k), k)}`;
  }
  const rows = X.groupPeople(gid).map(pid => { const cs = X.carsOf(pid).filter(c => X.qualifies(c, g)).sort(srt); return { pid, cs, score:M && !M.soon ? M.score(cs) : cs.length }; })
    .sort((a, b) => b.score - a.score);
  return head + rows.map(r => { const p = X.person(r.pid), k = gid + ":" + r.pid;
    return `<section class="socbox pcol"><h3><button class="linkbtn" data-soc="member" data-id="${gid}|${r.pid}">${av(p)} ${esc(p.name)}</button><small class="muted">${r.cs.length} ${r.cs.length === 1 ? "car" : "cars"}${M && !M.soon ? ` · ${Math.round(r.score * 100) / 100} ${M.unit}` : ""}</small></h3>
      <div class="grid">${r.cs.length ? r.cs.slice(0, shown(k)).map(c => cardHTML(c)).join("") : '<div class="empty">No cars that count here yet.</div>'}</div>${more(r.cs.length, shown(k), k)}</section>`; }).join("");
}

// Sorting inside someone's garage or wishlist.
const MSORTS = [["", "Sort: their order"], ["rare", "Rarest first"], ["special", "STH, TH and Chase first"], ["year", "Newest first"], ["name", "Name A-Z"]];
const sortTheirs = list => UI.msort === "year" ? list.slice().sort((a, b) => (+b.year || 0) - (+a.year || 0)) : COL_SORTS[UI.msort] ? list.slice().sort(COL_SORTS[UI.msort]) : list;
const msortMenu = () => `<select class="msort" data-msort aria-label="Sort their cars">${MSORTS.map(([v, t]) => `<option value="${v}" ${UI.msort === v ? "selected" : ""}>${t}</option>`).join("")}</select>`;
// ---- member popup (a friend, a group member or a leaderboard person). arg = "groupId|personId" (groupId may be empty). ----
function rMember(arg) {
  const [gid, pid] = arg.split("|"), p = X.person(pid), g = gid && X.grp(gid); if (!p) return;
  const col = X.colOf(pid), s = X.st(), here = g ? col.g.filter(c => X.qualifies(c, g)) : null, pin = pid === "me" ? null : X.pinOf(pid);
  const role = g && (X.members(gid).find(m => m.id === pid) || {}).role;
  if (!g && UI.mtab === "here") UI.mtab = "g";
  const tabs = [...(g ? [["here", `Counts in ${g.name}`, here.length]] : []), ["g", "Garage (verified)", col.g.length], ["w", "Wishlist", col.w.length]];
  const list = sortTheirs(UI.mtab === "here" ? here : UI.mtab === "w" ? col.w : col.g), k = "m:" + arg + ":" + UI.mtab;
  const mineW = new Set(X.myCol().w.map(c => c.id)), hits = pid === "me" ? [] : col.g.filter(c => mineW.has(c.id));
  const isF = s.friends.includes(pid), isDemoFriend = D.friends.some(f => f.id === pid);
  $("#ovbody").innerHTML = `<div class="socpop">
    <div class="phead">${av(p)}<div><h2>${esc(p.name)} ${pid === "me" ? "" : demoTag}</h2>${p.bio ? `<p class="muted">${esc(p.bio)}</p>` : ""}
      <p class="tags">${roleChip(role)}${window.SOC_TEAMS.tag(pid, true)}${pid === "me" ? s.pins.map(id => `<button class="tag pin" data-soc="group" data-id="${id}">${esc(X.grp(id).name)}</button>`).join("") : ""}${pin ? `<button class="tag pin" data-soc="group" data-id="${pin.id}">${esc(pin.name)}</button>` : ""}</p></div></div>
    <section class="socbox"><h3>Achievements <small class="muted">coming later</small></h3><div class="achs later">${D.ACHIEVEMENTS.map(a => `<span class="ach" title="Placeholder">${esc(a)}</span>`).join("")}</div></section>
    ${hits.length ? `<div class="socnote ok"><span>${esc(p.name)} owns ${hits.length} ${hits.length === 1 ? "car" : "cars"} on your wishlist.</span></div>` : ""}
    ${pid === "me" ? "" : `<div class="dact"><button class="pill-btn" data-prof="timeline" data-id="${pid}">Item timeline</button></div>`}
    <div class="pills">${tabs.map(([k2, t, n]) => `<button class="pill-btn" data-soc="mtab" data-id="${k2}" aria-pressed="${UI.mtab === k2}">${esc(t)} ${n}</button>`).join("")}</div>
    ${list.length > 1 ? msortMenu() : ""}
    <div class="grid">${UI.mtab === "w" || !list.length ? grid(list.slice(0, shown(k)), "Nothing here yet.") : list.slice(0, shown(k)).map(c => `<div class="tile ssntile">${cardHTML(c)}${window.SOC_SEASON.proofBtn(pid, pid, "", c)}</div>`).join("")}</div>${more(list.length, shown(k), k)}
    ${pid === "me" ? "" : `<div class="dact">${isDemoFriend ? (isF ? `<button class="pill-btn" data-soc="unfriend" data-id="${pid}">Remove friend</button>` : `<button class="pill-btn primary" data-soc="addf" data-id="${pid}">Add friend</button>`) : ""}${window.EMBER_TRADE ? window.EMBER_TRADE.profileBtn(pid) : ""}<button class="pill-btn" data-soc="report" data-id="person:${pid}">Report</button></div>`}</div>`;
}
// ---- showcase picker: leaders pick up to SHOWCASE_MAX cars from the group collection ----
function rShowPick(gid) {
  const all = X.groupCars(gid).sort((a, b) => b.c.dia - a.c.dia), pick = UI.pick || [], need = Math.min(D.SHOWCASE_MIN, all.length), good = pick.length >= need && pick.length > 0;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Edit showcase · ${pick.length} picked</h2>
    <p class="muted">Pick ${D.SHOWCASE_MIN} to ${D.SHOWCASE_MAX} cars from the ${X.kindOf(gid)}'s collection to show off. Rarest first. Cars with the owner's name under them.</p>
    <div class="dact"><button class="pill-btn primary" data-soc="showsave" data-id="${gid}" ${good ? "" : "disabled"}>Save showcase</button><button class="pill-btn" data-soc="showauto" data-id="${gid}">Go back to automatic</button></div>
    <div class="grid">${all.map(e => `<div class="pickc" data-soc="showtoggle" data-id="${e.c.id}" aria-pressed="${pick.includes(e.c.id)}">${ownTile(e.c, e.who)}</div>`).join("") || '<div class="empty">No cars to pick yet.</div>'}</div></div>`;
}
function rHlEdit(gid) {
  const sel = UI.hl || [];
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>${X.isTeam(gid) ? "Team" : "Community"} highlights</h2><p class="muted">Pick up to ${D.HIGHLIGHT_MAX}. They show under the ${X.kindOf(gid)} on the Social page and on its Overview.</p>
    <div>${Object.entries(D.HIGHLIGHTS).map(([k, v]) => `<label class="keeprow${v.soon ? " off" : ""}"><input type="checkbox" data-hl="${k}" ${sel.includes(k) ? "checked" : ""} ${v.soon ? "disabled" : ""}><span><b>${esc(v.name)}</b><small class="muted">${esc(v.desc)}</small></span></label>`).join("")}</div>
    <p class="muted" id="hlMsg"></p><div class="dact"><button class="pill-btn primary" data-soc="hlsave" data-id="${gid}">Save</button><button class="pill-btn" data-soc="hlreset" data-id="${gid}">Use the default</button></div></div>`;
}
function rKeep() {
  const L = X.lim(), ids = X.myIds(), keep = X.keepDefault();
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Choose communities to keep</h2><p class="muted">Your plan allows ${X.many(L.groups)} and ${L.pins} featured. The rest are left. If you lead more than that, the extra ones go to the next in line.</p>
    <div>${ids.map(id => `<label class="keeprow"><input type="checkbox" data-keep="${id}" ${keep.includes(id) ? "checked" : ""}><span><b>${esc(X.grp(id).name)}</b> ${roleChip(X.myRole(id))} ${X.pinned(id) ? '<span class="tag pin">Featured</span>' : ""}</span></label>`).join("")}</div>
    <p class="muted" id="keepMsg"></p><div class="dact"><button class="pill-btn primary" data-soc="keepsave">Save</button></div></div>`;
}
function rReport() {
  const r = UI.report || {};
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Report ${esc(r.label || "")}</h2><p class="muted">Pick a reason. In this demo it is saved on this device only. Later it goes to the developer dashboard.</p>
    <div class="dact stack">${D.REPORT_REASONS.map((t, i) => `<button class="pill-btn" data-soc="doreport" data-id="${i}">${esc(t)}</button>`).join("")}</div></div>`;
}

// ---- group editor: look (logo, name, description), rules, and members. Text and rules are a draft (UI.ge) until Save; member changes happen right away. ----
const RULE_NAMES = { makes:"Make", bodies:"Body", origins:"Maker from", colors:"Color", lines:"Line" };
const optLabel = (k, v) => k === "origins" && typeof COUNTRY !== "undefined" && COUNTRY[v] ? COUNTRY[v] : v;
const geCount = rule => { const seen = new Set(); X.groupPeople(ov.arg).forEach(p => X.carsOf(p).forEach(c => { if (X.qualifies(c, { rule:X.cleanRule(rule), allow:UI.ge.allow, block:UI.ge.block })) seen.add(c.id); })); return seen.size; };
const gePrev = () => { const n = geCount(UI.ge.rule); return `${n} ${n === 1 ? "verified car" : "verified cars"} from the members would count with these rules.`; };
// Exceptions: single cars a leader lets in (even if they don't fit) or keeps out (even if they do).
const exRes = () => { const q = (UI.exQ || "").trim().toLowerCase().split(/\s+/).filter(Boolean); if (!q.length) return '<p class="muted">Type to search for a car.</p>';
  const found = EMBER_SEARCH.find(q.join(" "), CATALOG).slice(0, 8);
  return found.map(c => `<div class="mrow"><span class="sft"><b>${nameOf(c)}</b><small class="muted">${esc([c.year, c.color, c.line].filter(Boolean).join(" · "))}</small></span><span class="mbtn"><button type="button" class="pill-btn sm" data-soc="geex" data-id="allow|${c.id}">Allow</button><button type="button" class="pill-btn sm danger" data-soc="geex" data-id="block|${c.id}">Block</button></span></div>`).join("") || '<p class="muted">No cars match.</p>'; };
function exBox(gid) {
  const d = UI.ge, chips = (k, label) => `<div class="gefield"><label>${label}</label><div class="chips">${d[k].length ? d[k].filter(id => byId[id]).map(id => `<button type="button" class="chip x" data-soc="geexrm" data-id="${k}|${id}" title="Take it off this list">${nameOf(byId[id])} (${byId[id].year}) &times;</button>`).join("") : '<span class="muted">None</span>'}</div></div>`;
  return `<section class="socbox"><h3>Exceptions <small class="muted">single cars</small></h3>${chips("allow", "Always counts")}${chips("block", "Never counts")}
    <input id="geExQ" type="search" placeholder="Search a car to allow or block" value="${esc(UI.exQ || "")}" autocomplete="off"><div class="mrows" id="geExRes">${exRes()}</div></section>`;
}
function rGEdit(gid) {
  if (!UI.ge.allow) { const g = X.grp(gid); UI.ge.allow = [...(g.allow || [])]; UI.ge.block = [...(g.block || [])]; UI.exQ = ""; }
  const d = UI.ge, r = d.rule, o = X.ruleOptions(), isL = X.myRole(gid) === "leader", mem = X.members(gid), inv = X.canInvite(gid), s = X.st();
  const list = k => { const cur = r[k] || [], free = o[k].filter(v => !cur.includes(v));
    return `<div class="gefield"><label>${RULE_NAMES[k]}</label><div class="chips">${cur.length ? cur.map(v => `<button type="button" class="chip x" data-soc="germ" data-id="${k}|${esc(v)}" title="Take it out">${esc(optLabel(k, v))} &times;</button>`).join("") : '<span class="muted">Any</span>'}</div>
      <select data-geadd="${k}" aria-label="Add ${RULE_NAMES[k].toLowerCase()}"><option value="">Add…</option>${free.map(v => `<option value="${esc(v)}">${esc(optLabel(k, v))}</option>`).join("")}</select></div>`; };
  const val = k => r[k] == null ? "" : r[k];
  const dia = (k, lbl) => `<select data-gerule="${k}" aria-label="${lbl}"><option value="">Any</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${val(k) !== "" && +val(k) === n ? "selected" : ""}>${n}</option>`).join("")}</select>`;
  const yr = (k, lbl) => `<input type="number" inputmode="numeric" min="1900" max="2100" placeholder="Any" data-gerule="${k}" value="${val(k)}" aria-label="${lbl}">`;
  const rows = mem.map(m => { const can = !m.me && (isL ? m.role !== "leader" : m.role === "member");
    const b = !can ? "" : [isL && m.role === "member" ? `<button type="button" class="pill-btn sm" data-soc="gepromote" data-id="${gid}|${m.id}">Make co-leader</button>` : "",
      isL && m.role === "co" ? `<button type="button" class="pill-btn sm" data-soc="gedemote" data-id="${gid}|${m.id}">Demote</button>` : "",
      `<button type="button" class="pill-btn sm danger" data-soc="gekick" data-id="${gid}|${m.id}">Remove</button>`].join("");
    return `<div class="mrow">${av(X.person(m.id))}<span class="sft"><b>${esc(m.name)}</b>${roleChip(m.role)}${m.role !== "leader" && !m.pinned && !m.me ? '<small class="muted">does not feature this community, so can only be a member</small>' : ""}</span><span class="mbtn">${b}</span></div>`; }).join("");
  $("#ovbody").innerHTML = `<div class="socpop">
    <h2>Edit ${esc(X.grp(gid).name)}</h2>
    <p class="muted">${isL ? "You lead this " + X.kindOf(gid) + ", so you can change everything." : "As a co-leader you can edit the " + X.kindOf(gid) + " and remove members. Only the leader can promote or demote."}</p>
    ${s.note ? `<div class="socnote" role="status"><span>${esc(s.note)}</span><button data-soc="dismiss" aria-label="Dismiss">&times;</button></div>` : ""}
    <section class="socbox"><h3>Look</h3>
      <div class="gefield"><label>Logo</label><div class="logogrid">${D.GROUP_LOGOS.map((f, i) => `<button type="button" class="logopick" data-soc="gelogo" data-id="${i + 1}" aria-pressed="${d.logo === i + 1}" aria-label="Logo ${i + 1}" title="Logo ${i + 1}"><img src="${esc(D.LOGO_DIR + f)}" alt="" onerror="hide(this)"></button>`).join("")}</div></div>
      <div class="gefield"><label for="geName">Name</label><input id="geName" data-ge="name" maxlength="${D.NAME_MAX}" value="${esc(d.name)}"></div>
      <div class="gefield"><label for="geBlurb">Description <small class="muted" id="geCount">${d.blurb.length}/${D.BLURB_MAX}</small></label><textarea id="geBlurb" data-ge="blurb" rows="2" maxlength="${D.BLURB_MAX}">${esc(d.blurb)}</textarea></div>
      <div class="gefield"><label for="geJoin">Who can join</label><select id="geJoin" data-ge="join"><option value="open" ${d.join === "open" ? "selected" : ""}>Anyone (open)</option><option value="request" ${d.join === "request" ? "selected" : ""}>Leaders approve requests</option></select></div></section>
    <section class="socbox"><h3>What counts here <small class="muted">a car counts if it fits every rule you set</small></h3>
      ${X.isTeam(gid) ? '<p class="muted">These rules choose what shows in the team collection. They never affect the rankings: there, every verified car your members own can count.</p>' : ""}
      ${["makes", "bodies", "origins", "colors", "lines"].map(list).join("")}
      <div class="gefield"><label>Rarity (diamonds)</label><div class="gepair">${dia("minDia", "Fewest diamonds")}<span class="muted">to</span>${dia("maxDia", "Most diamonds")}</div></div>
      <div class="gefield"><label>Model year <small class="muted">when the vehicle came out, not the diecast</small></label><div class="gepair">${yr("carMin", "Model year from")}<span class="muted">to</span>${yr("carMax", "Model year to")}</div></div>
      <div class="gefield"><label>Diecast released <small class="muted">when Hot Wheels made it</small></label><div class="gepair">${yr("relMin", "Released from year")}<span class="muted">to</span>${yr("relMax", "Released to year")}</div></div>
      <p class="muted" id="gePrev">${gePrev()}</p></section>
    ${exBox(gid)}
    <section class="socbox"><h3>Members <small class="muted">changes here happen right away</small></h3>
      <div class="mrows">${rows}</div>${X.grp(gid).extra ? `<p class="muted">and ${X.grp(gid).extra} more (demo number, so they can't be edited)</p>` : ""}
      <h4>${X.isTeam(gid) ? "Invite players without a team" : "Add a friend"} ${demoTag}</h4>${inv.length ? `<div class="dact">${inv.map(p => `<button type="button" class="pill-btn sm" data-soc="geinvite" data-id="${gid}|${p.id}">+ ${esc(p.name)}</button>`).join("")}</div>` : `<p class="muted">${X.isTeam(gid) ? "Nobody is free right now." : "All your friends are already in, or you have none yet."}</p>`}</section>
    <p class="muted" id="geMsg" role="alert"></p>
    <div class="dact"><button class="pill-btn primary" data-soc="gesave">Save changes</button><button class="pill-btn" data-soc="gecancel">Cancel</button></div></div>`;
}

// ---- events (these listeners run before app.js's) ----
const SOC_POPS = ["group", "member", "friend", "showpick", "boardnew", "hledit", "gedit", "ssnlist", "ssnentry", "ssnproof", "ssnbadge", "ssnplan", "ssnresults", "ssnboosts", "profile", "badgepick", "profpick", "proftime", "teamnew", "groupnew"];
const stackHere = () => { if (ov && SOC_POPS.includes(ov.type)) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop }); };
window.SOC_UI.stackHere = stackHere;
document.addEventListener("click", e => {
  const t = e.target, m = t.closest("[data-soc]");
  if (!m) { if (ov && SOC_POPS.includes(ov.type) && t.closest("#ovbody .card, #ovbody [data-open]") && !t.closest("[data-set]")) stackHere(); return; }   // a car opened from a social popup comes back to it
  e.stopImmediatePropagation();
  const s = X.st(), a = m.dataset.soc, id = m.dataset.id;
  const ask = (title, text, ok, run) => { stackHere(); askConfirm({ title, text, ok, run:() => { run(); sync(); } }); };      // Cancel goes back to the popup the question came from
  switch (a) {
    case "group": X.note(""); stackHere(); UI.gtab = "over"; UI.shown = {}; return openOverlay("group", id);
    case "gochat": window.CHAT_SAFE.reset(); stackHere(); UI.gtab = "chat"; UI.share = false; UI.shown = {}; openOverlay("group", id); { const l = $("#chatLog"); if (l) l.scrollTop = l.scrollHeight; } return;
    case "member": stackHere(); UI.mtab = id.split("|")[0] ? "here" : "g"; return openOverlay("member", id);
    case "gtab": window.CHAT_SAFE.reset(); UI.gtab = id; UI.share = false; renderOverlay(); if (id === "chat") { const l = $("#chatLog"); if (l) l.scrollTop = l.scrollHeight; } return;
    case "mtab": UI.mtab = id; return renderOverlay();
    case "gcmode": UI.mode = id; return renderOverlay();
    case "more": UI.shown[id] = shown(id) + 24; return renderOverlay();
    case "dismiss": s.note = ""; return sync();
    case "addf": if (!s.friends.includes(id)) s.friends.push(id); X.note(`${X.person(id).name} was added to your friends.`); return sync();
    case "unfriend": return ask("Remove friend?", `<b>${esc(X.person(id).name)}</b> will be removed from your friends.`, "Remove", () => { s.friends = s.friends.filter(x => x !== id); X.note(`${X.person(id).name} was removed.`); });
    case "newgroup": stackHere(); return openOverlay("groupnew");
    case "creategroup": { const r = X.createGroup({ name:$("#cgName").value }); if (r.why) { $("#cgMsg").textContent = r.why; return; } X.store();
      const g = X.grp(r.id); UI.ge = { name:g.name, blurb:"", logo:g.logo, join:g.join, rule:{} }; openOverlay("gedit", r.id); return render(); }
    case "join": X.joinGroup(id); return sync();
    case "pin": X.pinGroup(id); return sync();
    case "unpin": X.unpinGroup(id); return sync();
    case "claim": X.claimGroup(id); return sync();
    case "handover": X.handOver(id); return sync();
    case "leave": { const r = X.myRole(id), nx = X.successor(id);
      const warn = r === "member" ? "" : nx ? ` ${nx.name} will become the leader.` : " Nobody who features this community can take over, so it will be archived for 7 days, then deleted if nobody claims it.";
      return ask(`Leave ${X.grp(id).name}?`, `You will no longer count toward this community.${warn}`, "Leave", () => { X.note(X.leaveGroup(id)); ovStack.length = 0; closeOverlay(); }); }
    case "tier": X.setTier(id); return sync();
    case "skip": if (s.over) s.over -= D.GRACE_DAYS * X.DAY; Object.keys(s.arch).forEach(k => { s.arch[k] -= D.GRACE_DAYS * X.DAY; }); X.sweep(); return sync();
    case "keep": return openOverlay("keep");
    case "keepsave": { const keep = [...document.querySelectorAll("[data-keep]:checked")].map(x => x.dataset.keep);
      if (keep.length > X.lim().groups) { $("#keepMsg").textContent = `Pick at most ${X.lim().groups}.`; return; }
      closeOverlay(); X.dropExcept(keep, false); return sync(); }
    case "showpick": UI.pick = [...(s.showcase[id] || X.showcaseOf(id).cars.map(e => e.c.id))]; stackHere(); return openOverlay("showpick", id);
    case "showtoggle": { const p = UI.pick, i = p.indexOf(id); if (i >= 0) p.splice(i, 1); else if (p.length < D.SHOWCASE_MAX) p.push(id); return renderOverlay(); }
    case "showsave": if (!UI.pick.length) return; s.showcase[ov.arg] = UI.pick.slice(0, D.SHOWCASE_MAX); X.store(); closeOverlay(); return render();
    case "showauto": delete s.showcase[ov.arg]; X.store(); closeOverlay(); return render();
    case "gedit": { const g = X.grp(id); UI.ge = { name:g.name, blurb:g.blurb || "", logo:g.logo || 0, join:g.join, rule:JSON.parse(JSON.stringify(g.rule)) }; stackHere(); return openOverlay("gedit", id); }
    case "geex": { const [k, c] = id.split("|"); ["allow", "block"].forEach(x => { UI.ge[x] = UI.ge[x].filter(y => y !== c); }); if (UI.ge[k].length < 200) UI.ge[k].push(c); return renderOverlay(); }
    case "geexrm": { const [k, c] = id.split("|"); UI.ge[k] = UI.ge[k].filter(y => y !== c); return renderOverlay(); }
    case "gelogo": UI.ge.logo = +id; return renderOverlay();
    case "germ": { const i = id.indexOf("|"), k = id.slice(0, i), v = id.slice(i + 1); UI.ge.rule[k] = (UI.ge.rule[k] || []).filter(x => x !== v); if (!UI.ge.rule[k].length) delete UI.ge.rule[k]; return renderOverlay(); }
    case "gesave": { const d = UI.ge, why = !d.name.trim() ? `The ${X.kindOf(ov.arg)} needs a name.` : X.nameTaken(ov.arg, d.name) ? `Another ${X.kindOf(ov.arg)} already has that name.` : X.ruleProblem(d.rule); if (why) { $("#geMsg").textContent = why; return; }
      X.editGroup(ov.arg, { name:d.name, blurb:d.blurb, logo:d.logo, join:d.join, rule:d.rule, allow:d.allow, block:d.block }); X.store(); closeOverlay(); return render(); }
    case "gecancel": return closeOverlay();
    case "gepromote": case "gedemote": { const [g2, p2] = id.split("|"); X.setRole(g2, p2, a === "gepromote" ? "co" : "member"); return sync(); }
    case "gekick": { const [g2, p2] = id.split("|"); return ask(`Remove ${X.person(p2).name}?`, `They will leave <b>${esc(X.grp(g2).name)}</b> and their cars stop counting here.`, "Remove", () => X.kick(g2, p2)); }
    case "geinvite": { const [g2, p2] = id.split("|"); X.invite(g2, p2); return sync(); }
    case "hledit": UI.hl = [...X.hlKeys(id)]; stackHere(); return openOverlay("hledit", id);
    case "hlsave": s.hl[id] = [...UI.hl]; X.store(); closeOverlay(); return render();
    case "hlreset": delete s.hl[id]; X.store(); closeOverlay(); return render();
    case "gtabopen": { const [g2, tab] = id.split("|"); UI.gtab = tab; UI.shown = {}; stackHere(); return openOverlay("group", g2); }
    case "share": { const typed = $("#chatIn") ? $("#chatIn").value : ""; UI.share = !UI.share; UI.shareQ = ""; renderOverlay(); if ($("#chatIn")) $("#chatIn").value = typed; } { const i = $("#chatShareQ"); if (i) i.focus(); } return;
    case "sharecar": postChat(ov.arg, "", id); UI.share = false; return;
    case "report": { const [type, rid] = id.split(":"); UI.report = { type, id:rid, label:type === "msg" ? `A message from ${X.person(rid).name}` : type === "group" ? X.grp(rid).name : type === "team" ? window.SOC_SEASON.T.get(rid).name : X.person(rid).name }; stackHere(); return openOverlay("report"); }
    case "doreport": s.reports.push({ ...UI.report, reason:D.REPORT_REASONS[+id], time:Date.now() }); X.note(`Thanks. ${UI.report.label} was reported (demo: saved on this device).`); X.store(); closeOverlay(); return;
    case "reset": return ask("Reset the Social demo?", "Friends, communities, chat, showcases, boards and reports go back to the starting demo. Your garages are not touched.", "Reset", () => X.reset());
  }
}, true);
function postChat(gid, text, car) {
  if (text) { const c = window.CHAT_SAFE.clean(text); if (c.hid.length) X.note(`We hid ${window.CHAT_SAFE.said(c.hid)} from your message to keep you safe.`); text = c.text; }
  if (!text && !car) return;
  const s = X.st(); (s.chat[gid] = s.chat[gid] || []).push({ from:"me", text, car:car || null, t:Date.now() });
  X.store(); renderOverlay(); const l = $("#chatLog"); if (l) l.scrollTop = l.scrollHeight; const i = $("#chatIn"); if (i) i.focus();
}
document.addEventListener("submit", e => { const f = e.target.closest("[data-socform=chat]"); if (!f) return; e.preventDefault(); const i = $("#chatIn"); postChat(f.dataset.id, i.value.trim().slice(0, 300), null); });
// editor fields: keep the draft up to date (no redraw, so typing keeps its place)
function geField(e) {
  const t = e.target, d = UI.ge; if (!d || !ov || !t.dataset) return;      // !ov: closing the popup can fire one last change
  if (t.dataset.ge) { d[t.dataset.ge] = t.value; if (t.dataset.ge === "blurb") { const c = $("#geCount"); if (c) c.textContent = `${t.value.length}/${D.BLURB_MAX}`; } }
  else if (t.dataset.gerule) { if (t.value === "") delete d.rule[t.dataset.gerule]; else d.rule[t.dataset.gerule] = +t.value; const p = $("#gePrev"); if (p) p.textContent = gePrev(); }
  else if (t.dataset.geadd && e.type === "change" && t.value) { const k = t.dataset.geadd; d.rule[k] = [...(d.rule[k] || []), t.value]; renderOverlay(); }
}
document.addEventListener("input", geField); document.addEventListener("change", geField);
document.addEventListener("input", e => { if (e.target.id !== "socQ") return; UI.q = e.target.value; $("#socRes").innerHTML = searchRes(); });
document.addEventListener("input", e => { if (e.target.id === "geExQ") { UI.exQ = e.target.value; $("#geExRes").innerHTML = exRes(); } });
document.addEventListener("input", e => { if (e.target.id !== "chatShareQ") return; UI.shareQ = e.target.value;
  const q = UI.shareQ.trim().toLowerCase().split(/\s+/).filter(Boolean); $("#chatShareRes").innerHTML = shareRes(q.length ? EMBER_SEARCH.find(q.join(" "), CATALOG).slice(0, 8) : X.myCol().g.slice(0, 8), q.length); });
document.addEventListener("change", e => {
  if (e.target.matches("[data-msort]")) { UI.msort = e.target.value; return renderOverlay(); }
  if (e.target.id === "gcSort") { UI.sort = e.target.value; renderOverlay(); }
  const k = e.target.dataset && e.target.dataset.hl; if (!k) return;
  UI.hl = UI.hl || []; const i = UI.hl.indexOf(k);
  if (e.target.checked && i < 0) { if (UI.hl.length >= D.HIGHLIGHT_MAX) { e.target.checked = false; $("#hlMsg").textContent = `Up to ${D.HIGHLIGHT_MAX}. Untick one first.`; return; } UI.hl.push(k); }
  if (!e.target.checked && i >= 0) UI.hl.splice(i, 1);
  $("#hlMsg").textContent = "";
});
// Enter or Space on a clickable highlight box works like a click
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".hlbox[role=button]")) { e.preventDefault(); e.target.click(); } });

const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
Object.assign(E.views, { social:rSocial });
Object.assign(E.overlays, { groupnew:rGroupNew, gedit:rGEdit, hledit:rHlEdit, group:rGroup, member:rMember, friend:id => rMember("|" + id), showpick:rShowPick, keep:rKeep, report:rReport });
})();
