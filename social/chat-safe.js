// Project Ember: CHAT SAFETY and LIVE PHOTOS in community and team chats.
//  - Personal info (phone numbers, emails, links, street addresses, "add me on Snap" lines) is hidden BEFORE a message is sent. Always on, for everyone.
//  - Rude words are hidden when the message is shown. Each person chooses: on by default, "Hide rude words" in the chat.
//  - Live photo: a car you see in a store, taken with the camera inside Ember (never picked from the camera roll), redrawn so no
//    location or other hidden data is kept. Your own messages can be deleted; anyone else's can be reported.
// Demo: photos are kept on this device (IndexedDB). A real chat sends them through the server (later), where reports are reviewed.
(function () {
const MASK = "•••";
const PLAT = "snap(?:chat)?|insta(?:gram)?|ig|tik ?tok|discord|whats ?app|telegram|kik|facebook|fb|twitter|threads|venmo|cash ?app|paypal|zelle|roblox|psn|xbox|steam";
const RULES = [
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "an email"],
  [/(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|io|gg|me|co|app|ly|tv|us|xyz|link)\b(?:\/\S*)?/gi, "a link"],
  [/(?<![\w/])\+?\d(?:[\s().-]*\d){6,}(?![\w/])/g, "a phone number"],
  [/\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){0,3}(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|way|pl|place|ter|terrace|pkwy|parkway|hwy|highway|cir|circle)\b\.?/gi, "an address"],
  [new RegExp(`\\b(?:add|follow|dm|message|msg|text|hit|find|call)\\s+me\\s+(?:on|at|@)\\s+(?:${PLAT})\\b(?:[\\s:@-]+@?[\\w.]{2,})?`, "gi"), "a contact"],
  [new RegExp(`\\b(?:${PLAT})\\b\\s*(?:[:@]|\\bis\\b|\\bname\\b|\\bhandle\\b|\\bid\\b|\\buser(?:name)?\\b)\\s*@?[\\w.]{2,}`, "gi"), "a contact"]
];      // a plain "@name" stays: people mention each other in the chat
// What a message looks like after its personal info is hidden: { text, hid:["a phone number", ...] }
function clean(text) {
  const hid = new Set(); let t = String(text || "");
  RULES.forEach(([rx, kind]) => { t = t.replace(rx, () => { hid.add(kind); return MASK; }); });
  return { text:t, hid:[...hid] };
}
const said = list => list.length < 2 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;

// ---- rude words: hidden at display time, per viewer ----
const RUDE = /\b(?:f+u+c+k\w*|motherf\w+|sh[i1]t\w*|bullshit|b[i1]tch\w*|a+ss+hole\w*|bastard\w*|d[i1]ck(?:head)?s?|pussy|cunt\w*|slut\w*|whore\w*|fag\w*|retard\w*|n[i1]gg\w*|wank\w*|twat\w*|douche\w*)\b/gi;
const PREF = "ember.chat.hideRude";
let hideRude = true; try { hideRude = localStorage.getItem(PREF) !== "0"; } catch (e) {}
const show = text => hideRude ? String(text || "").replace(RUDE, w => w[0] + "*".repeat(w.length - 1)) : String(text || "");

// ---- photos, kept on this device ----
const DB = "ember-chat";
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("photos"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(mode, run) { const db = await openDb(); return new Promise((ok, no) => { const t = db.transaction("photos", mode), q = run(t.objectStore("photos")); t.oncomplete = () => { db.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }); }
const urls = {};
async function hydrate() {      // fills in the photos of the messages on screen
  for (const img of document.querySelectorAll("img[data-chatphoto]:not([src])")) {
    const id = img.dataset.chatphoto;
    if (!urls[id]) { try { const b = await tx("readonly", s => s.get(id)); if (b) urls[id] = URL.createObjectURL(b); } catch (e) {} }
    if (urls[id]) img.src = urls[id]; else img.replaceWith(Object.assign(document.createElement("span"), { className:"muted", textContent:"Photo deleted" }));
  }
}
new MutationObserver(() => { if (document.querySelector("img[data-chatphoto]:not([src])")) hydrate(); }).observe(document.body, { childList:true, subtree:true });

// ---- the camera ----
const SIDE = 1280;
const CAM = { gid:"", shot:null, url:"", err:"", run:0 };
let stream = null;
const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
const camHTML = gid => CAM.gid !== gid ? "" : CAM.shot
  ? `<div class="chatcam"><img class="scanshot" src="${CAM.url}" alt="Your photo">
     <div class="dact"><button class="pill-btn primary" data-chat="send" data-id="${gid}">Send photo</button><button class="pill-btn" data-chat="retake">Retake</button><button class="pill-btn" data-chat="cancel">Cancel</button></div></div>`
  : `<div class="chatcam"><div class="scancam on" id="ccBox"><video id="ccVideo" autoplay playsinline muted></video></div>
     <p class="muted" id="ccNote" hidden></p>
     <div class="dact"><button class="pill-btn primary" data-chat="shoot" id="ccShoot" hidden>Take photo</button><button class="pill-btn" data-chat="cancel">Cancel</button></div></div>`;
async function live() {
  stop(); const run = ++CAM.run;
  await new Promise(ok => setTimeout(ok, 30));      // the popup has just been redrawn
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("none");
    const s = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment", width:{ ideal:1920 }, height:{ ideal:1440 } }, audio:false });
    const v = document.getElementById("ccVideo");
    if (run !== CAM.run || !v) return s.getTracks().forEach(t => t.stop());
    stream = s; v.srcObject = s; document.getElementById("ccShoot").hidden = false;
    const watch = setInterval(() => { if (run !== CAM.run || !document.body.contains(v)) { clearInterval(watch); s.getTracks().forEach(t => t.stop()); if (stream === s) stream = null; } }, 400);
  } catch (e) {
    const n = document.getElementById("ccNote");
    if (n && run === CAM.run) n.hidden = false, n.textContent = e.name === "NotAllowedError" ? "The camera is blocked for this page. Allow it in your browser." : "The live camera isn't available here. It needs a secure (https) page or the Ember app. Photos from your camera roll can't be sent.";
  }
}
function shoot() {      // redrawn, so nothing but the picture is kept (no location)
  const v = document.getElementById("ccVideo"); if (!v || !v.videoWidth) return;
  const k = Math.min(1, SIDE / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement("canvas");
  cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k); cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height);
  cv.toBlob(b => { if (!b) return; stop(); CAM.run++; Object.assign(CAM, { shot:b, url:URL.createObjectURL(b) }); renderOverlay(); }, "image/jpeg", .82);
}
const reset = () => { stop(); CAM.run++; if (CAM.url) URL.revokeObjectURL(CAM.url); Object.assign(CAM, { gid:"", shot:null, url:"", err:"" }); };

// ---- one message in the chat log ----
const photoHTML = m => m.photo ? `<img class="chatphoto" data-chatphoto="${m.photo}" alt="Photo from the chat">` : "";
const actions = (gid, m) => m.from !== "me"
  ? `<button class="linkbtn tiny" data-soc="report" data-id="msg:${m.from}">Report</button>`
  : `<button class="linkbtn tiny" data-chat="del" data-id="${gid}|${m.t}">Delete</button>`;
// Pieces of the chat's message bar (social.js puts them together): the camera panel, the camera button and the line under the box.
const ICON = { cam:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  car:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 15.5v-3l2.2-4.5h12.6l2.2 4.5v3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="16.5" r="1.8" fill="currentColor"/><circle cx="16.5" cy="16.5" r="1.8" fill="currentColor"/></svg>' };
const tools = gid => camHTML(gid);
const camBtn = gid => `<button type="button" class="cbtn" data-chat="cam" data-id="${gid}" aria-pressed="${CAM.gid === gid}" aria-label="Live photo" title="Live photo">${ICON.cam}</button>`;
const carIcon = ICON.car;
const note = () => `Contact info is hidden before a message is sent. Rude words are ${hideRude ? "hidden" : "shown"} (Settings).`;
// The option in Settings (profile.js)
const settingHTML = () => `<section class="socbox"><h3>Chat</h3><label class="toggle"><input type="checkbox" data-chat="rude"${hideRude ? " checked" : ""}><span>Hide rude words</span></label></section>`;

// ---- actions ----
function post(gid, msg) {
  const X = window.SOC, s = X.st(); (s.chat[gid] = s.chat[gid] || []).push({ from:"me", t:Date.now(), ...msg }); X.store();
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-chat]"); if (!b || b.tagName === "INPUT") return; const a = b.dataset.chat, id = b.dataset.id || "";
  e.preventDefault();
  if (a === "cam") { if (CAM.gid === id) { reset(); return renderOverlay(); } reset(); CAM.gid = id; renderOverlay(); return live(); }      // pressed again: closes the camera
  if (a === "shoot") return shoot();
  if (a === "retake") { const g = CAM.gid; reset(); CAM.gid = g; renderOverlay(); return live(); }
  if (a === "cancel") { reset(); return renderOverlay(); }
  if (a === "send") {
    const key = "p" + Date.now() + Math.random().toString(36).slice(2, 6);
    try { await tx("readwrite", s => s.put(CAM.shot, key)); } catch (err) { window.SOC.note("This browser couldn't save the photo."); return renderOverlay(); }
    urls[key] = CAM.url; CAM.url = ""; post(id, { text:"", car:null, photo:key }); reset(); renderOverlay();
    const l = document.getElementById("chatLog"); if (l) l.scrollTop = l.scrollHeight; return;
  }
  if (a === "del") {
    const [gid, t] = id.split("|"), X = window.SOC, s = X.st(), list = s.chat[gid] || [], m = list.find(x => String(x.t) === t && x.from === "me"); if (!m) return;
    askConfirm({ title:"Delete this message?", text:m.photo ? "The photo is removed from the chat and from this device." : "It is removed from the chat.", ok:"Delete", run:async () => {
      s.chat[gid] = list.filter(x => x !== m); X.store();
      if (m.photo) { try { await tx("readwrite", st => st.delete(m.photo)); } catch (err) {} if (urls[m.photo]) { URL.revokeObjectURL(urls[m.photo]); delete urls[m.photo]; } }
      renderOverlay(); } });
  }
}, true);
document.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.chat === "rude") { hideRude = e.target.checked; try { localStorage.setItem(PREF, hideRude ? "1" : "0"); } catch (err) {} renderOverlay(); } });

window.CHAT_SAFE = { clean, said, show, photoHTML, actions, tools, camBtn, carIcon, note, settingHTML, reset };
})();
