// Project Ember: BOOST TRAY. Symbols instead of text for everything that multiplies a score.
// One symbol per kind, each with three looks: on (ready to use), set (placed on a board, dashed ring), off (used or expired, gray).
//   bolt    = season quest boosts (you place them)        heart  = lives
//   flag    = first win ×2 (automatic, Solo and Team)    shield = team double (leaders place it)
//   sparkle = monthly bonus cars ×1.5 (on the board)      rocket = head start (×N on every win in the first week)
// Used by season.js (rank cards, page header, board cards, team pick) and quests.js (boost slots on boards).
// To remove: delete this file and its line in index.html, and restore season.js / quests.js from _backups/before-boost-tray-2026-12-29.
(function () {
const P = {
  bolt:'<path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5z"/>',
  heart:'<path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.2 0 3.7 1.3 5.1 3 1.4-1.7 2.9-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/>',
  flag:'<path d="M5.5 21.5v-18M5.5 4h12l-2.5 4.5 2.5 4.5h-12"/>',
  shield:'<path d="M12 2.8 19.5 5.6v5.9c0 4.6-3.2 8.4-7.5 9.7-4.3-1.3-7.5-5.1-7.5-9.7V5.6z"/>',
  sparkle:'<path d="M11 3.5 12.9 9.1 18.5 11l-5.6 1.9L11 18.5 9.1 12.9 3.5 11l5.6-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  rocket:'<path d="M9.5 14.5 6.8 11.8C8.4 7.3 12.3 3 20.5 3.5c.5 8.2-3.8 12.1-8.3 13.7zM6.8 11.8H3.5l2.5-3.3h4M12.2 17.2v3.3l3.3-2.5v-4M6 15.5c-1.5.8-2 3.2-2 4.5 1.3 0 3.7-.5 4.5-2"/><circle cx="15" cy="9" r="1.6"/>'
};
// Your own art: assets/boosts/<name>.png (bolt, heart, flag, shield, sparkle, rocket). A picture that's there replaces the drawn symbol; a missing one keeps it.
const ART = "assets/boosts/";
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${P[k]}</svg>`
  + (artOk(`${ART}${k}.png`) ? `<img class="bart" src="${ART}${k}.png" alt="" onload="this.parentNode.classList.add('art')" onerror="this.remove()">` : "");
const r2 = v => Math.round(v * 100) / 100;
// One token. state: on | set | off | empty. x = the small number in the corner (the multiplier).
const tok = (k, state, title, x = "", sm = false, by = "") => `<span class="bt b-${k} s-${state}${sm ? " sm" : ""}" data-tip="${k}" data-by="${esc(String(by || x).replace("×", ""))}" data-note="${esc(title)}" aria-label="${esc(title)}">${icon(k)}${x ? `<i>${x}</i>` : ""}</span>`;
const many = (n, k, state, title, x, sm, by) => Array.from({ length:n }, (_, i) => tok(k, state, title, i ? "" : x, sm, by || x)).join("");
const Z = () => window.SOC_SEASON, Q = () => window.SOC_QUESTS;

// The bolts you hold: ready, placed on a board, and used or expired.
const rewOf = side => side === "virtual" ? window.EMBER_VBOARD.rew() : Q().rew();      // virtual has its own bolts and lives (vboard.js)
function bolts(side) {
  const r = rewOf(side), now = Z().now(), set = Object.keys(r.on).filter(b => r.on[b] === 1).length, used = Object.values(r.used || {}).reduce((a, b) => a + b, 0);
  const live = now < r.until, unset = Math.max(0, r.boosts - set);
  return { by:r.by, until:r.until, live, on:live ? unset : 0, set, off:used + (live ? 0 : unset) };
}
const ladder = scope => { if (scope === "virtual") return window.EMBER_VBOARD && window.EMBER_VBOARD.lad(); const s = Z().st(); return scope === "solo" ? s.solo : s.team && s.teams[s.team]; };
const by = () => Z().CFG.boostBy;

// The whole tray. compact = the small version on the rank cards on Board home (no dates, smaller tokens).
function tray(scope, compact = false, still = false) {
  const lad = ladder(scope); if (!lad) return "";
  const out = [], sm = compact;
  if (scope === "solo" || scope === "virtual") {
    const b = bolts(scope), r = rewOf(scope), now = Z().now(), H = Z().help;
    if (b.on + b.set + b.off) out.push(`<span class="btg">${many(b.on, "bolt", "on", `Boost ×${b.by}: ready to put on a board`, `×${b.by}`, sm)}${many(b.set, "bolt", "set", `Boost ×${b.by}: on a board`, b.on ? "" : `×${b.by}`, sm)}${many(b.off, "bolt", "off", "Boost: used or expired", "", sm)}${!compact && b.on ? `<small>${H.shortDay(b.until - 1)}</small>` : ""}</span>`);
    if (r.lives) out.push(`<span class="btg">${many(r.lives, "heart", "on", "Life: cancels one loss of rank points", "", sm)}</span>`);
    if (r.firstBy > 1 && now < r.firstUntil) out.push(`<span class="btg">${tok("rocket", "on", `Head start: ×${r.firstBy} on every win until ${H.shortDay(r.firstUntil - 1)}`, `×${r.firstBy}`, sm)}${compact ? "" : `<small>${H.shortDay(r.firstUntil - 1)}</small>`}</span>`);
  } else if (lad.pick || lad.pickOn) {
    out.push(`<span class="btg">${tok("shield", lad.pick > 0 ? (lad.pickOn ? "set" : "on") : "off", lad.pick > 0 ? (lad.pickOn ? `Team double ×${by()}: on a board` : `Team double ×${by()}: the leaders put it on a board`) : `Team double: used`, `×${by()}`, sm)}</span>`);
  }
  out.push(`<span class="btg">${many(Math.max(1, lad.boost), "flag", lad.boost > 0 ? "on" : "off", lad.boost > 0 ? `First win ×${by()}: your next win this season` : `First win ×${by()}: used this season`, `×${by()}`, sm)}</span>`);
  const inner = out.join("");
  if (compact) return `<span class="btray sm">${inner}</span>`;
  return `<div class="btray" data-side="${scope}">${inner}</div>`;
}

// Boost slots on one board (Solo). Weekly and monthly boards show the whole season's allowance:
// gray = used on an earlier board, thin ring = on another board of this kind, dashed = on THIS board, empty = free. Tap to put a boost on or take it off.
function slots(board, side = "real") {
  const q = Q(), r = rewOf(side), C = q.CFG, k = board.split(":")[0], on = !!r.on[board], b = bolts(side), act = side === "virtual" ? `data-vb="boost" data-arg="${board}"` : `data-q="boost" data-id="${board}"`;
  const max = C.boostMax[k] || 1, used = C.boostMax[k] ? (r.used[k] || 0) : 0;
  const others = C.boostMax[k] ? Object.keys(r.on).filter(x => x !== board && r.on[x] === 1 && x.split(":")[0] === k).length : 0;
  if (!on && !b.on && !used && !others) return "";
  const empty = Math.max(0, max - used - others - (on ? 1 : 0)), x = `×${r.by}`;
  const html = many(used, "bolt", "off", "Used on an earlier board", "", true) + many(others, "bolt", "else", "On another board", "", true)
    + (on ? tok("bolt", "set", `Boost ${x} is on this board`, x, true) : "") + many(empty, "bolt", "empty", "Free slot", "", true);
  const can = on ? Z().now() < r.until : b.on > 0 && empty > 0;
  const btn = can ? `<button class="bslots" ${act} aria-pressed="${on}" aria-label="${on ? `Take the ${x} boost off this board` : `Put a ${x} boost on this board`}">${html}${on ? "" : `<i class="plus">+</i>`}</button>`
    : `<span class="bslots">${html}</span>`;
  if (k !== "three") return btn;
  // Just for you only: a boost here is multiplied once more (CFG.threeBy). Shown as its own chip next to the bolt, lit once a bolt is on.
  const tot = r2(r.by * C.threeBy), tip = on ? `Just for you only: your ${x} boost counts ×${C.threeBy} more here, ×${tot} in all` : `Just for you only: a boost put here counts ×${C.threeBy} more`;
  return `<span class="bjfy">${btn}<span class="jfyx${on ? " on" : ""}" data-tip="jfy" data-by="${C.threeBy}" data-note="${esc(tip)}" title="${esc(tip)}"><i aria-hidden="true">+</i><b>×${C.threeBy}</b><small>Just for you</small></span>${on ? `<span class="jfytot">= ×${tot}</span>` : ""}</span>`;
}

// Monthly bonus cars: one sparkle chip each. A locked one is gray with its unlock date.
const bonus = (list, next, mid) => { const x = Z().CFG.boost, tip = (n, note) => `data-tip="sparkle" data-by="${x}" data-note="${esc(`${n}: ${note}`)}"`;
  return `<span class="bchips">${list.map(b => `<span class="bchip" ${tip(b.name, "on now")}>${icon("sparkle")}×${x} ${esc(b.name)}</span>`).join("")}${next ? `<span class="bchip off" ${tip(next.name, `unlocks ${Z().help.shortDay(mid)}`)}>${icon("sparkle")}×${x} ${esc(next.name)} · ${Z().help.shortDay(mid)}</span>` : ""}</span>`; };

// ---- The tiny pop-up: tap a symbol (tray, rank card, bonus chip) and a bubble over it says what it is. Tap anywhere to close it.
// The bolt slots on boards are left alone: tapping one puts a boost on or takes it off.
const TIPS = {
  bolt:x => [`Boost ×${x}`, "From the season quest. Tap an empty bolt slot on a board to use it. If that board doesn't pay, you get it back."],
  heart:() => ["Life", "Cancels one loss of rank points."],
  flag:x => [`First win ×${x}`, "Your first win this season earns double rank points."],
  shield:x => [`Team double ×${x}`, "Your leaders put it on one board. A win there earns double."],
  sparkle:x => [`Bonus cars ×${x}`, `Cars that match score ${x}× their diamonds on this month's board.`],
  rocket:x => [`Head start ×${x}`, "Every win in the first week earns more."],
  jfy:x => [`Just for you ×${x}`, `Only on Just for you: a boost you put here counts ×${x} more. No other board gets this.`]
};
let tipEl = null;
const closeTip = () => { if (tipEl) { tipEl.remove(); tipEl = null; } };
function openTip(el) {
  closeTip();
  const k = el.dataset.tip, [name, what] = TIPS[k](el.dataset.by || ""), note = (el.dataset.note || "").split(": ").slice(1).join(": ") || "";
  const side = el.closest(".btray") && !el.closest(".rankcard") && !el.closest(".boostbig") ? el.closest(".btray").dataset.side : "";
  const more = k !== "bolt" ? "" : side === "solo" ? '<button class="pill-btn sm" data-ssn="boosts">My boosts</button>' : side === "virtual" ? '<button class="pill-btn sm" data-vb="boosts">My boosts</button>' : "";
  tipEl = document.createElement("div"); tipEl.className = `btip b-${k}`; tipEl.setAttribute("role", "tooltip");
  tipEl.innerHTML = `<b>${esc(name)}</b>${esc(what)}${note && note.toLowerCase() !== what.toLowerCase().replace(/\.$/, "") ? `<small>${esc(note.charAt(0).toUpperCase() + note.slice(1))}</small>` : ""}${more}`;
  document.body.appendChild(tipEl);
  const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = document.documentElement.clientWidth;
  const left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)), above = r.top - h - 10 > 4;
  tipEl.style.left = left + scrollX + "px"; tipEl.style.top = (above ? r.top - h - 10 : r.bottom + 10) + scrollY + "px";
  tipEl.style.setProperty("--ax", (r.left + r.width / 2 - left) + "px"); tipEl.classList.add(above ? "up" : "down");
}
// window + capture: runs before the page's own taps, so tapping a symbol on a rank card doesn't open the Solo page.
window.addEventListener("click", e => {
  if (tipEl && tipEl.contains(e.target)) { if (!e.target.closest("button")) return; closeTip(); return; }      // a button in the bubble still works
  const el = e.target.closest("[data-tip]");
  if (!el || el.closest(".bslots")) return closeTip();
  e.preventDefault(); e.stopImmediatePropagation(); openTip(el);
}, true);
addEventListener("scroll", closeTip, { passive:true }); addEventListener("resize", closeTip);

window.SOC_TRAY = { icon, tok, tray, slots, bonus };
})();
