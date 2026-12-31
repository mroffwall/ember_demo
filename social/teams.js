// Project Ember: TEAMS. Your one competing team: the card on the Social page, create, join, leave, and the team tag on profiles.
// A team has everything a community has (rules, collection, showcase, highlights, chat, fun boards, co-leaders), drawn by the same screens in
// social.js under the id "t:" + team id. The team's rules limit its collection only, never the rankings.
// The rules and saved state (who is in which team, ranks, points) live in season.js (window.SOC_SEASON.T). Communities are in social.js.
(function () {
const X = window.SOC, D = X.D, Z = window.SOC_SEASON, T = Z.T, U = window.SOC_UI;
const UI = { d:null };                                   // the create / edit form, until it is saved
const teamName = v => String(v || "").trim().slice(0, D.NAME_MAX);
const rankChip = id => { const R = T.rank(id); return `<span class="rankchip k${R.i}">${R.name}</span>`; };
const chatBtn = id => `<button class="pill-btn gochat" data-team="chat" data-id="${id}" aria-label="Open ${esc(T.get(id).name)} chat">Chat</button>`;
const teamRow = (id, extra = "") => { const t = T.get(id); return `<div class="sfrow"><button class="sf" data-team="open" data-id="${id}">${U.gLogo(t)}<span class="sft"><b>${esc(t.name)}</b>${rankChip(id)}<small>${T.people(id).length} of ${Z.CFG.teamMax} members</small></span></button>${extra}</div>`; };

// ---- pieces for the Social page ----
function myTeamBox() {
  const id = T.mine();
  if (!id) return `<section class="socbox"><h3>My team</h3><div class="empty">You're not in a team. Join one or create your own to compete for a team rank.</div><div class="dact"><button class="pill-btn primary" data-team="new">Create a team</button></div></section>`;
  const t = T.get(id), n = T.people(id).length;
  return `<section class="socbox"><h3>My team</h3><div class="sgw"><button class="sg" data-team="open" data-id="${id}"><span class="sgt">${U.gLogo(t)}<b>${esc(t.name)}</b>${rankChip(id)}${U.roleChip(X.myRole("t:" + id))}</span>
    <em>${n} of ${Z.CFG.teamMax} members · ${T.points(id)} rank points${n < Z.CFG.teamMin ? ` · needs ${Z.CFG.teamMin - n} more to compete` : ""}</em></button>${chatBtn(id)}${U.hlStrip("t:" + id)}</div></section>`;
}
const findBox = () => { const ids = T.all().filter(id => id !== T.mine()); return `<section class="socbox"><h3>Find a team ${U.demoTag}</h3>${ids.map(id => teamRow(id)).join("") || '<div class="empty">No other teams yet.</div>'}</section>`; };
const search = hit => T.all().filter(id => hit(T.get(id).name)).map(id => teamRow(id, id === T.mine() ? chatBtn(id) : "")).join("");

// ---- pieces for the team popup, which is the same popup communities use (social.js) ----
function buttons(id) {
  const mine = T.mine() === id, full = T.people(id).length >= Z.CFG.teamMax, role = X.myRole("t:" + id), b = [];
  if (mine) {
    b.push('<button class="pill-btn primary" data-team="ranking">Team ranking</button>');
    if (T.manages(id)) b.push(`<button class="pill-btn" data-team="edit" data-id="${id}">Edit team</button>`);
    if (role !== "member") b.push(`<button class="pill-btn" data-soc="handover" data-id="t:${id}">${role === "co" ? "Step down" : "Hand over leadership"}</button>`);
    b.push(`<button class="pill-btn danger" data-team="leave" data-id="${id}">Leave team</button>`);
  } else b.push(full ? '<button class="pill-btn" disabled>Team is full</button>' : `<button class="pill-btn primary" data-team="join" data-id="${id}">${T.get(id).join === "request" ? "Request to join" : "Join"}</button>`);
  if (!T.leads(id)) b.push(`<button class="pill-btn" data-soc="report" data-id="team:${id}">Report</button>`);
  return b;
}
const needs = id => { const n = T.people(id).length; return n < Z.CFG.teamMin ? `<div class="socnote warn"><span>A team needs ${Z.CFG.teamMin} members to compete. This one has ${n}.</span></div>` : ""; };
const waitText = p => { const w = T.wait(p); return w > 0 ? `ranks in ${w} ${w === 1 ? "day" : "days"}` : ""; };
// Everyone's team shows on their profile by itself. (A community only shows if they feature it.)
const tag = (p, open) => { const id = T.of(p); if (!id) return ""; const t = `${esc(T.get(id).name)} · ${T.rank(id).name}`; return open ? `<button class="tag team" data-team="open" data-id="${id}" title="Team">${t}</button>` : `<span class="tag team" title="Team">${t}</span>`; };

// ---- create: name and logo here, then the shared editor opens for the description, rules and members ----
const form = () => { const d = UI.d; return `<div class="gefield"><label for="tmName">Team name</label><input id="tmName" maxlength="${D.NAME_MAX}" value="${esc(d.name)}" autocomplete="off"></div>
  <div class="gefield"><label>Logo</label><div class="logogrid">${D.GROUP_LOGOS.map((f, i) => `<button type="button" class="logopick" data-team="logo" data-id="${i + 1}" aria-pressed="${d.logo === i + 1}" aria-label="Logo ${i + 1}"><img src="${esc(D.LOGO_DIR + f)}" alt="" onerror="hide(this)"></button>`).join("")}</div></div>
  <div class="gefield"><label for="tmJoin">Who can join</label><select id="tmJoin"><option value="request" ${d.join === "request" ? "selected" : ""}>Leader approves requests</option><option value="open" ${d.join === "open" ? "selected" : ""}>Anyone (open)</option></select></div>`; };
function rNew() {
  const cur = T.mine(), why = X.createProblem();
  $("#ovbody").innerHTML = `<div class="socpop narrow"><h2>Create a team</h2><p class="muted">Teams compete for rank. For sharing cars without competing, create a community instead.</p>
    ${why ? `<div class="socnote warn"><span>${esc(why)}</span></div>` : `${form()}
    <p class="muted">New teams start at Bronze. You need ${Z.CFG.teamMin} members to compete, up to ${Z.CFG.teamMax}, and everyone's cars count after ${Z.CFG.waitDays} days.${cur ? ` You can only be in one team, so you will leave ${esc(T.get(cur).name)}.` : ""}</p>
    <p class="muted" id="tmMsg" role="alert"></p><div class="dact"><button class="pill-btn primary" data-team="create">${cur ? `Leave ${esc(T.get(cur).name)} and create` : "Create team"}</button></div>`}</div>`;
}
const read = () => { UI.d.name = $("#tmName") ? $("#tmName").value : UI.d.name; UI.d.join = $("#tmJoin") ? $("#tmJoin").value : UI.d.join; return UI.d; };

document.addEventListener("click", e => {
  const m = e.target.closest("[data-team]"); if (!m) return; e.stopImmediatePropagation();
  const a = m.dataset.team, id = m.dataset.id, pop = (type, arg) => { U.stackHere(); openOverlay(type, arg); }, done = () => { X.store(); render(); };
  switch (a) {
    case "open": X.note(""); return U.openTab("t:" + id, "over");
    case "chat": return U.openTab("t:" + id, "chat");
    case "ranking": ovStack.length = 0; closeOverlay(); Z.UI.page = "team"; if (state.view === "board") render(); else go("board"); return;
    case "new": UI.d = { name:"", logo:3, join:"request" }; return pop("teamnew");
    case "edit": X.note(""); U.stackHere(); return U.openEditor("t:" + id);
    case "logo": read(); UI.d.logo = +id; return renderOverlay();
    case "create": { const d = read(), n = teamName(d.name), why = !n ? "Give your team a name." : T.taken(n) ? "Another team already has that name." : X.createProblem(); if (why) { $("#tmMsg").textContent = why; return; }
      const nid = T.create({ name:n, logo:d.logo, join:d.join }); X.note(`${n} is ready. Invite at least ${Z.CFG.teamMin - 1} players to start competing.`); X.store(); U.openEditor("t:" + nid); return render(); }
    case "join": { const cur = T.mine(), go2 = () => { X.note(T.join(id)); X.store(); U.openTab("t:" + id, "over"); render(); };
      if (!cur) return go2();
      U.stackHere(); return askConfirm({ title:`Switch to ${T.get(id).name}?`, text:`You can only be in one team, so you will leave <b>${esc(T.get(cur).name)}</b>. Your cars count for the new team after ${Z.CFG.waitDays} days.${T.leaveWarn()}`, ok:"Switch", run:() => { X.note(T.join(id)); done(); } }); }
    case "leave": U.stackHere(); return askConfirm({ title:`Leave ${T.get(id).name}?`, text:`Your cars stop counting for this team right away. In your next team they count after ${Z.CFG.waitDays} days.${T.leaveWarn()}`, ok:"Leave", run:() => { const msg = T.leave(); ovStack.length = 0; X.note(msg); done(); } });
  }
}, true);

const E = window.EMBER_SOCIAL;
Object.assign(E.overlays, { teamnew:rNew });
window.SOC_TEAMS = { myTeamBox, findBox, search, buttons, needs, waitText, tag, rankChip };
})();
