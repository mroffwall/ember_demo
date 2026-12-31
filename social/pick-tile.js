// Project Ember: PICK TILES. In every "choose my cars / cards" picker the whole card is the button:
//   tap   = choose it or take it out (it lights up, with a check)
//   hold  = its details (the same pop-up a tap opens everywhere else); close that and you're back in the picker
// A tile is any element with class "pickt". It keeps its own action (data-ssn / data-q / data-vb), so each picker's rules stay where they are.
// data-info = the card's id for the hold; data-infokind="virtual" opens the virtual card. aria-disabled="true" = full, a tap does nothing (a hold still shows details).
(function () {
const HOLD = 450, MOVE = 10;      // ms to count as a hold; px a finger can move before it counts as a scroll
let timer = null, start = null, held = false;
function details(t) {
  const id = t.dataset.info; if (!id) return;
  if (ov) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop });      // closing the details goes back to the picker
  openOverlay(t.dataset.infokind === "virtual" ? "vcard" : "car", id);
}
const stop = () => { clearTimeout(timer); timer = null; start = null; };
addEventListener("pointerdown", e => {
  held = false; const t = e.target.closest && e.target.closest(".pickt"); if (!t || e.button > 0) return;
  start = { x:e.clientX, y:e.clientY }; t.classList.add("pressing");
  timer = setTimeout(() => { held = true; timer = null; t.classList.remove("pressing"); if (navigator.vibrate) navigator.vibrate(12); details(t); }, HOLD);
}, true);
addEventListener("pointermove", e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE) { stop(); document.querySelectorAll(".pickt.pressing").forEach(x => x.classList.remove("pressing")); } }, true);
["pointerup", "pointercancel"].forEach(n => addEventListener(n, () => { stop(); document.querySelectorAll(".pickt.pressing").forEach(x => x.classList.remove("pressing")); }, true));
// After a hold, the tap that ends it must not also choose the card. A full picker ignores taps on cards that aren't chosen.
addEventListener("click", e => {
  if (held) { held = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
  const t = e.target.closest && e.target.closest(".pickt"); if (!t) return;
  if (t.getAttribute("aria-disabled") === "true") { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest(".pickt")) e.preventDefault(); }, true);      // no long-press menu on phones
// Keyboard: Enter or Space chooses (buttons already do this themselves).
addEventListener("keydown", e => {
  const t = e.target.closest && e.target.closest(".pickt"); if (!t || t.tagName === "BUTTON" || !(e.key === "Enter" || e.key === " ")) return;
  e.preventDefault(); e.stopImmediatePropagation(); t.click();
}, true);
})();

// ---- shared pieces for pickers and board boxes ----
// SOC_PICK.slots: the places to fill, on top of a picker. A chosen car shows in its place; tapping it takes it out (it carries the same action as its card).
// SOC_PICK.go: the wide button under the places, lit once every place is filled.
// SOC_BTN.main: a board's main action, the full width. SOC_BTN.icons: the other actions as a row of small icon buttons (an icon over a short word).
(function () {
const ICONS = {
  board:'<path d="M5 20V10M12 20V4M19 20v-7"/>',                                   // standings
  points:'<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M4 10h16M10 5v14"/>',
  rewards:'<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.2C7 9 12 9 12 9zm0 0c1.5-3 5-3.5 5-1.2C17 9 12 9 12 9z"/>',
  timeline:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  clear:'<path d="M6 6l12 12M18 6L6 18"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  info:'<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.info}</svg>`;
const thumbOf = c => window.SOC_SEASON ? SOC_SEASON.thumb(c) : "";
window.SOC_PICK = {
  // a worn car (weekly boards): a tire. level 1 = one diamond less, 2 = half its diamonds, until the season ends
  tire(level) { return `<span class="wornb w${level}" title="${level === 1 ? "Worn: 1 diamond less on weekly boards" : "Worn: half its diamonds on weekly boards"} until the season ends"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/></svg><b>${level === 1 ? "−1" : "½"}</b></span>`; },
  slots(cars, n, act, face = thumbOf) {
    return `<div class="pslots" style="--n:${Math.min(n, 6)}">${Array.from({ length:n }, (_, i) => { const c = cars[i];
      return c ? `<button class="pslot on" ${act(c)} aria-label="Take it out">${face(c)}<i aria-hidden="true">×</i></button>` : '<span class="pslot" aria-hidden="true"><b>+</b></span>'; }).join("")}</div>`;
  },
  go(label, attr, ready) { return `<button class="pill-btn bmain${ready ? " primary" : ""}" ${attr} ${ready ? "" : "disabled"}><span class="bl">${label}</span></button>`; }
};
window.SOC_BTN = {
  main(label, attr, primary, off) { return `<button class="pill-btn bmain${primary ? " primary" : ""}" ${attr}${off ? " disabled" : ""}><span class="bl">${label}</span></button>`; },
  // Greyed out because nothing you own can go in: the (i) and a tap both say why (SOC_WHY below). title = the pop-up's heading.
  locked(label, why, title = "No cars to choose") { return `<div class="blocked"><button type="button" class="pill-btn bmain locked" aria-disabled="true" data-lockt="${esc(title)}" data-lockw="${esc(why)}"><span class="bl">${label}</span></button>${window.SOC_INFO ? SOC_INFO.btn(why) : ""}</div>`; },
  // list: [icon, word, attributes]; extra = anything that goes at the end of the row (the boost slots)
  icons(list, extra = "") { const l = list.filter(Boolean); return l.length || extra ? `<div class="bicons">${l.map(([k, w, attr]) => `<button class="bico" ${attr}>${svg(k)}<span class="bl">${w}</span></button>`).join("")}${extra ? `<span class="bextra">${extra}</span>` : ""}</div>` : ""; }
};
})();

// ---- (i) buttons: explanations stay out of the way until you tap. SOC_INFO.btn(text) goes at the end of a heading or a line.
// The bubble opens under the button and closes on the next tap anywhere.
(function () {
let open = null;
const close = () => { if (open) { open.remove(); open = null; } };
window.SOC_INFO = {
  btn(text, label = "What this means") { return `<button type="button" class="infob" data-infot="${esc(text)}" aria-label="${esc(label)}">i</button>`; }
};
addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".infob");
  if (!b) { if (open && !e.target.closest(".infobub")) close(); return; }
  e.preventDefault(); e.stopImmediatePropagation();
  const same = open && open._from === b; close(); if (same) return;
  const bub = document.createElement("div"); bub.className = "infobub"; bub.setAttribute("role", "status"); bub.textContent = b.dataset.infot; bub._from = b;
  document.body.appendChild(bub);
  const r = b.getBoundingClientRect(), w = Math.min(300, innerWidth - 24), x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  Object.assign(bub.style, { width:w + "px", left:x + "px", top:Math.min(innerHeight - bub.offsetHeight - 12, r.bottom + 8) + "px" });
  bub.style.setProperty("--ax", (r.left + r.width / 2 - x) + "px");
  open = bub; openY = sy();
}, true);
// Close when the page really moves, not on the small shifts Safari makes while cards load (those used to close it at once).
let openY = 0;
const sy = () => document.documentElement.classList.contains("innerscroll") ? document.body.scrollTop : scrollY;      // phones: the body is what scrolls
addEventListener("scroll", e => { if (!open) return; const t = e.target, b = open._from;
  if (t === document || t === document.documentElement || t === document.scrollingElement || t === document.body) { if (Math.abs(sy() - openY) > 40) close(); }
  else if (t.contains && t.contains(b) && t.id === "ovbox") close(); }, true);
})();

// ---- picker tools for big collections: search, order, "fill for me". One state per picker (by id), kept while the app is open.
// SOC_PICK.tools(id, opts) draws them; SOC_PICK.apply(id, items, carOf, valOf) filters and orders a list the same way everywhere.
(function () {
const ST = {};
const SORTS = { most:"Most diamonds", fewest:"Fewest diamonds", newest:"Newest first", name:"A to Z" };
const state = (id, def) => ST[id] || (ST[id] = { q:"", sort:def || "most" });
Object.assign(window.SOC_PICK, {
  state,
  tools(id, { sort = "most", fill = "", clear = "", count = 0 } = {}) {
    const s = state(id, sort);
    return `<div class="ptools"><input type="search" class="pq" data-pq="${id}" value="${esc(s.q)}" placeholder="Search ${count > 0 ? count.toLocaleString() + " " : ""}cars" aria-label="Search">
      <select class="ps" data-ps="${id}" aria-label="Order">${Object.entries(SORTS).map(([k, l]) => `<option value="${k}"${s.sort === k ? " selected" : ""}>${l}</option>`).join("")}</select>
      ${fill || clear ? `<span class="pfill">${fill}${clear}</span>` : ""}</div>`;
  },
  apply(id, items, carOf = x => x, valOf = x => carOf(x).dia, def) {
    const s = state(id, def), q = s.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let out = q.length ? items.filter(x => { const c = carOf(x), t = `${c.casting} ${c.make} ${c.search}`.toLowerCase(); return q.every(w => t.includes(w)); }) : items.slice();
    const by = { most:(a, b) => valOf(b) - valOf(a), fewest:(a, b) => valOf(a) - valOf(b), newest:(a, b) => (+carOf(b).year || 0) - (+carOf(a).year || 0) || valOf(b) - valOf(a), name:(a, b) => carOf(a).casting.localeCompare(carOf(b).casting) }[s.sort];
    return out.sort(by);
  }
});
let tmr = 0;
addEventListener("input", e => {
  const id = e.target.dataset && e.target.dataset.pq; if (!id) return;
  state(id).q = e.target.value; clearTimeout(tmr);
  tmr = setTimeout(() => { const y = $("#ovbox").scrollTop, pos = e.target.selectionStart; renderOverlay(); $("#ovbox").scrollTop = y; const n = document.querySelector(`[data-pq="${id}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }, 220);
}, true);
addEventListener("change", e => { const id = e.target.dataset && e.target.dataset.ps; if (!id) return; state(id).sort = e.target.value; const y = $("#ovbox").scrollTop; renderOverlay(); $("#ovbox").scrollTop = y; }, true);
})();

// ---- long dropdowns you can type in. Any one-choice <select> with TYPE_MIN or more options opens a small sheet with a search box
// instead of the phone's long wheel: type a few letters, tap the one you want. The <select> stays the real control (its change
// event fires as before), so nothing else in the app has to know. data-notype on a select keeps the normal menu.
(function () {
const TYPE_MIN = 2, SEARCH_MIN = 12;      // every dropdown opens the same sheet; the type box shows from SEARCH_MIN options
let sheet = null, src = null, touch = null, at = 0, lastTouch = 0;
const coarse = () => matchMedia("(hover:none) and (pointer:coarse)").matches;
// Phones and tablets: the phone's own dropdown must never open under the sheet, so a touch never reaches the <select> itself (pointer-events:none).
// The touch lands on what's behind it, and selAt() finds the dropdown under the finger. data-notype dropdowns keep the phone's menu.
const touchCSS = document.createElement("style"); touchCSS.textContent = "@media (hover:none) and (pointer:coarse){select:not([multiple]):not([data-notype]){pointer-events:none}}"; document.head.appendChild(touchCSS);
const selAt = (x, y, under) => [...document.querySelectorAll("select")].reverse().find(s => { if (!long(s) || !under.contains(s)) return false; const r = s.getBoundingClientRect(); return r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
const long = el => el && el.tagName === "SELECT" && !el.multiple && !el.disabled && el.dataset.notype == null && el.options.length >= TYPE_MIN;
// Closing gives the focus back to the dropdown for keyboards, but never right after a touch: on iPhones that opens the phone's own menu.
const close = () => { if (sheet) { sheet.remove(); sheet = null; } if (src) { const s = src; src = null; if (Date.now() - lastTouch > 1500 && !coarse()) try { s.focus({ preventScroll:true }); } catch (e) {} } };
function nameOf(sel) {
  if (sel.getAttribute("aria-label")) return sel.getAttribute("aria-label");
  const l = sel.closest("label") || (sel.id && document.querySelector(`label[for="${sel.id}"]`)); if (l) return (l.firstChild && l.firstChild.textContent || l.textContent).trim();
  return "Choose";
}
function open(sel) {
  close(); src = sel; at = Date.now();
  const items = [...sel.querySelectorAll("option, optgroup")].map(o => o.tagName === "OPTGROUP" ? { head:o.label } : { v:o.value, t:o.textContent.trim(), off:o.disabled, on:o.selected });
  sheet = document.createElement("div"); sheet.className = "tsel"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", nameOf(sel));
  sheet.innerHTML = `<div class="tselbox"><div class="tseltop"><b>${esc(nameOf(sel))}</b><button type="button" class="tselx" aria-label="Close">×</button></div>
    ${items.filter(x => x.head == null).length >= SEARCH_MIN ? '<input type="search" class="tselq" placeholder="Type to find" autocomplete="off" aria-label="Type to find">' : ""}<ul class="tsell" role="listbox"></ul></div>`;
  document.body.appendChild(sheet);
  const q = sheet.querySelector(".tselq") || { value:"", addEventListener() {}, focus() {} }, ul = sheet.querySelector(".tsell");
  const draw = () => { const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let head = null, out = "";
    items.forEach(x => { if (x.head != null) { head = x.head; return; } if (w.length && !w.every(k => x.t.toLowerCase().includes(k))) return;
      if (head != null) { out += `<li class="tselh">${esc(head)}</li>`; head = null; }
      out += `<li role="option" class="tselo${x.on ? " on" : ""}" aria-selected="${x.on}" ${x.off ? 'aria-disabled="true"' : `data-v="${esc(x.v)}"`}>${esc(x.t)}</li>`; });
    ul.innerHTML = out || '<li class="tseln">Nothing matches.</li>'; };
  draw(); q.addEventListener("input", draw);
  q.addEventListener("keydown", e => { if (e.key === "Enter") { const f = ul.querySelector("[data-v]"); if (f) pick(f.dataset.v); } if (e.key === "Escape") close(); });
  const cur = ul.querySelector(".on"); if (cur) cur.scrollIntoView({ block:"center" });
  if (matchMedia("(hover:hover)").matches) q.focus();      // on phones the keyboard only opens when you tap the box, so the list stays visible
}
function pick(v) { const s = src; if (!s) return; if (s.value !== v) { s.value = v; s.dispatchEvent(new Event("input", { bubbles:true })); s.dispatchEvent(new Event("change", { bubbles:true })); } close(); }
addEventListener("click", e => {
  if (sheet && sheet.contains(e.target)) { e.stopImmediatePropagation(); const o = e.target.closest("[data-v]"); if (o) pick(o.dataset.v); else if (e.target.closest(".tselx") || e.target === sheet) close(); return; }      // the sheet handles its own taps; nothing else should see them
  if (sheet && !sheet.contains(e.target) && Date.now() - at > 400) { close(); return; }
  if (sheet && Date.now() - at <= 400 && !sheet.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
addEventListener("mousedown", e => { const s = e.target.closest && e.target.closest("select"); if (!long(s) || e.button) return; e.preventDefault(); open(s); }, true);
// If the phone still puts the focus on a dropdown after a touch, take it away at once (that closes its own menu) and show the sheet instead.
addEventListener("focusin", e => { const s = e.target; if (!long(s) || !coarse() || Date.now() - lastTouch > 1500) return; s.blur(); if (!sheet) open(s); }, true);
addEventListener("touchstart", e => { lastTouch = Date.now(); const p = e.touches[0], s = (e.target.closest && e.target.closest("select")) || (e.target.nodeType === 1 && selAt(p.clientX, p.clientY, e.target)); touch = long(s) ? { s, x:p.clientX, y:p.clientY } : null; }, { capture:true, passive:true });
addEventListener("touchend", e => { if (!touch) return; const t = e.changedTouches[0], s = touch.s; const moved = Math.hypot(t.clientX - touch.x, t.clientY - touch.y) > 10; touch = null; if (moved) return; e.preventDefault(); open(s); }, { capture:true, passive:false });
addEventListener("keydown", e => { if (sheet && e.key === "Escape") close(); });
})();

// The bottom bar's real height (it grows with the phone's home bar), so the page can end above it (ui.css .foot).
(function () { const set = () => { const n = document.getElementById("nav"); if (n && getComputedStyle(n).position === "fixed") document.documentElement.style.setProperty("--navh", n.offsetHeight + "px"); };
  addEventListener("load", set); addEventListener("resize", set); addEventListener("orientationchange", set); })();

// ---- Why a board button is greyed out. real(): your garage, verified and online cars. virtual(): your cards.
// o.what = "board" / "bonus" / "hand-in"; o.n and o.have = places to fill and how many fit (hand-ins).
(function () {
const need = o => o.n ? ` You have ${o.have || 0} of the ${o.n} needed.` : "";
window.SOC_WHY = {
  real(o = {}) {
    if (o.join) return "Join this season first, at the top of this page.";
    const seen = {}; let owned = 0;
    coll.garages.forEach(g => Object.entries(g.items).forEach(([id, it]) => { if (byId[id] && it.status === "garage" && !seen[id]) { seen[id] = 1; owned++; } }));
    const all = mineAll(), ver = Object.keys(all).filter(id => all[id] === "garage");
    if (!owned) return "Your garage is empty. Add cars to it and verify them: only verified cars can be used on boards.";
    if (!ver.length) return "None of your cars are verified yet. Only verified cars can be used on boards. Open a car in your garage and tap \"Verify with the camera\".";
    if (!ver.some(onlineNow)) return "Your verified cars are all offline. Only cars in your online garage count. Put them online in your garage.";
    return `${o.have ? "Not enough of your verified cars fit" : "None of your verified cars fit"} this ${o.what || "board"}, so they're not eligible.${need(o)} Cars that aren't verified don't count, so verify any that fit.`;
  },
  virtual(o = {}) {
    if (o.join) return "Join this season first, at the top of this page.";
    if (!o.owned) return "You don't have any virtual cards yet. Open a pack to get some.";
    return `${o.have ? "Not enough of your virtual cards fit" : "None of your virtual cards fit"} this ${o.what || "board"}, so they're not eligible.${need(o)}`;
  }
};
// A tap on a greyed-out button opens a small pop-up with the same words. Closing it goes back to where you were.
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".locked[data-lockw]"); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (ov && ov.type !== "confirm") ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop });
  askConfirm({ title:b.dataset.lockt, text:esc(b.dataset.lockw), ok:"OK", notice:true, safe:true, run() {} });
}, true);
})();
