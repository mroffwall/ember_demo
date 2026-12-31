// Project Ember: VERIFY CAM. First a reference photo (your object, no car), then each car is photographed beside it. Today's 4-digit code is
// optional and earns an extra mark. The object can change once every 30 days (plus one emergency override, ever); old reference photos are kept.
// Live camera only: there is deliberately no way to choose a file. Every photo is redrawn before it is kept, so it carries no location, time or
// camera data. Photos are stored on this device (IndexedDB) until there are accounts. Trust based: what Ember reads in a photo is only a hint.
(function () {
const KEY = "ember.verify.v1", DB = "ember-verify", SIDE = 1600, CAR = { x:.42, y:.52, w:.55, h:.44 };      // CAR = where the outline asks for the car, as shares of the picture
const UI = { id:"", step:"", shot:null, url:"", checks:null, err:"", run:0 }, photos = {};
const day = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const nice = d => new Date(d + "T12:00").toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" });
function code() {      // one code per day
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  if (s.day !== day()) { s = { day:day(), code:String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000) }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  return s.code;
}
// ---- storage ----
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath:"key" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(mode, run) { const db = await open(); return new Promise((ok, no) => { const t = db.transaction("photos", mode), out = run(t.objectStore("photos")); t.oncomplete = () => { db.close(); ok(out && out.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }); }
const keep = rec => { if (photos[rec.key]) URL.revokeObjectURL(photos[rec.key].url); photos[rec.key] = { ...rec, url:URL.createObjectURL(rec.blob) }; };
const loaded = tx("readonly", s => s.getAll()).then(all => { (all || []).forEach(keep); remember(); if (all && all.length && typeof render === "function") render(); }).catch(() => {});
// ---- reference photos. "ref" is the current one; "ref:<time>" are the old ones, kept with their dates. ----
// The timeline (when each object started, and whether the override was used) is also kept apart from the photos, in localStorage.
// Deleting the photos removes the pictures only: the 30-day lock, the override and the dates on the timeline stay (user decision 2026-12-29).
const LOCK = 30 * 864e5, TL_KEY = "ember.verify.timeline";
const isRef = k => k === "ref" || k.startsWith("ref:");
const since = p => p.at || new Date(p.day + "T12:00").getTime();
const refs = () => Object.values(photos).filter(p => isRef(p.key)).sort((a, b) => since(a) - since(b));      // oldest first
let timeline = [];
try { timeline = JSON.parse(localStorage.getItem(TL_KEY)) || []; } catch (e) {}
function remember() {      // adds any reference photo the timeline doesn't have yet (also brings in photos saved before the timeline existed)
  refs().forEach(p => { if (!timeline.some(t => t.at === since(p))) timeline.push({ at:since(p), day:p.day, override:!!p.override }); });
  timeline.sort((a, b) => a.at - b.at); try { localStorage.setItem(TL_KEY, JSON.stringify(timeline)); } catch (e) {}
}
const lastStart = () => Math.max(0, ...timeline.map(t => t.at), ...refs().map(since));
const unlocks = () => lastStart() ? lastStart() + LOCK : 0;
const locked = () => Date.now() < unlocks();
const overrideUsed = () => timeline.some(t => t.override) || refs().some(p => p.override);
const history = () => timeline.map((t, i, all) => { const p = refs().find(r => since(r) === t.at); return { url:p ? p.url : "", day:t.day, from:t.at, to:all[i + 1] ? all[i + 1].at : 0, override:!!t.override }; });
// The reference a car was photographed beside. Photos from before this was recorded used the first one. No car id: the current one.
const refFor = id => { if (!id) return photos.ref || null; const p = photos[id], all = refs(); return p && p.refAt ? all.find(r => since(r) === p.refAt) || photos.ref || null : all[0] || null; };
const on = t => nice(day(new Date(t)));
// ---- camera ----
let stream = null;
const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
const here = run => run === UI.run && ov && ov.type === "verify";
async function live() {
  stop(); const run = UI.run;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("none");
    const s = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment", width:{ ideal:1920 }, height:{ ideal:2560 } }, audio:false });
    if (!here(run)) return s.getTracks().forEach(t => t.stop());
    stream = s; const v = $("#vVideo"); v.srcObject = s; $("#vShoot").hidden = false; $("#vBox").classList.add("on");
    const watch = setInterval(() => { if (!here(run) || !document.body.contains(v)) { clearInterval(watch); s.getTracks().forEach(t => t.stop()); } }, 400);
  } catch (e) { if (here(run)) { const n = $("#vNoCam"); n.hidden = false; n.textContent = e.name === "NotAllowedError" ? "The camera is blocked for this page. Allow it in your browser." : "The live camera isn't available here. It needs a secure (https) page or the Ember app. Uploaded photos can't be used to verify."; } }
}
function shoot() {      // keeps only what the view shows, redrawn so nothing but the picture is left
  const v = $("#vVideo"), b = $("#vBox").getBoundingClientRect(); if (!v || !v.videoWidth) return;
  const want = b.width / b.height, has = v.videoWidth / v.videoHeight, w = has > want ? v.videoHeight * want : v.videoWidth, h = has > want ? v.videoHeight : v.videoWidth / want, k = Math.min(1, SIDE / Math.max(w, h));
  const cv = document.createElement("canvas"); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.getContext("2d").drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, cv.width, cv.height);
  cv.toBlob(blob => { if (!blob) return; stop(); Object.assign(UI, { shot:blob, url:URL.createObjectURL(blob), checks:null, err:"", step:UI.step === "ref" ? "refcheck" : "carcheck" }); draw(); if (UI.step === "carcheck") look(cv, byId[UI.id]); }, "image/jpeg", .9);
}
// ---- the hint: can the code, the car's name or its paint be seen in the photo? Never blocks saving. ----
async function look(cv, c) {
  const run = UI.run, want = code();
  try {
    const L = window.EMBER_LOOSE; await L.start(); const text = await L.readScene(cv); if (!here(run)) return;
    const digits = text.map(([t]) => t.replace(/[oOQD]/g, "0").replace(/[Il|]/g, "1").replace(/[^0-9]/g, "")), all = text.map(([t]) => t.toLowerCase().replace(/[^a-z0-9]/g, "")).join(" ");
    const names = c.casting.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4);
    const part = document.createElement("canvas"); part.width = Math.round(cv.width * CAR.w); part.height = Math.round(cv.height * CAR.h); part.getContext("2d").drawImage(cv, cv.width * CAR.x, cv.height * CAR.y, part.width, part.height, 0, 0, part.width, part.height);
    const paint = L.paint([part], window.EMBER_SCAN.familyOf).main;
    UI.checks = { code:digits.some(d => d.includes(want)), name:names.some(w => all.includes(w)), paint:paint === c.colorFamily };
  } catch (e) { console.warn("verify", e); if (!here(run)) return; UI.checks = { failed:true }; }
  const p = $("#vHint"); if (p) p.innerHTML = hint(UI.checks, want);
}
const hint = (k, want) => !k ? "Ember is looking at your photo. You don't have to wait." : k.failed ? "Ember couldn't check this photo. You can still save it." :
  `${k.code ? `✓ Ember read the code ${want}.` : `Ember couldn't read the code ${want}. Check that you can see it.`}<br>${k.name && k.paint ? "✓ The car's name and paint match." : k.name ? "✓ The car's name matches." : k.paint ? "✓ The paint looks right." : "Ember couldn't tell which car this is from here. That's fine."}`;
// ---- saving ----
async function saveShot() {
  const ref = UI.step === "refcheck", e = ref ? null : entry(byId[UI.id]);
  if (!ref && !(e && e.status === "garage")) return;
  if (ref && locked() && !(UI.override && !overrideUsed())) { UI.err = `Your object is locked until ${on(unlocks())}.`; return draw(); }
  const old = ref && photos.ref ? { key:`ref:${since(photos.ref)}`, blob:photos.ref.blob, day:photos.ref.day, at:since(photos.ref), override:!!photos.ref.override } : null;
  const rec = ref ? { key:"ref", blob:UI.shot, day:day(), at:Date.now(), override:!!(UI.override && locked()) } : { key:UI.id, blob:UI.shot, day:day(), code:code(), checks:UI.checks, refAt:photos.ref ? since(photos.ref) : 0, was:!!(photos[UI.id] ? photos[UI.id].was : e.verified) };
  try { await tx("readwrite", s => { if (old) s.put(old); return s.put(rec); }); } catch (err) { UI.err = "This browser couldn't save the photo."; return draw(); }
  if (old) keep(old); UI.override = false; keep(rec); if (ref) remember(); if (!ref) { e.verified = true; e.verifiedAt = Date.now(); save(); }
  URL.revokeObjectURL(UI.url); const changed = !!old && !byId[UI.id]; Object.assign(UI, { shot:null, url:"", step:ref ? changed ? "change" : "car" : "done" }); UI.run++; if (!ref) render(); draw(); if (UI.step === "car") live();
}
async function wipe() {
  const mine = Object.values(photos).filter(p => !isRef(p.key));
  try { await tx("readwrite", s => s.clear()); } catch (e) { return; }
  mine.forEach(p => { if (!p.was) coll.garages.forEach(g => { if (g.items[p.key]) g.items[p.key].verified = false; }); });
  Object.keys(photos).forEach(k => { URL.revokeObjectURL(photos[k].url); delete photos[k]; }); save(); render();
}
// ---- screens ----
const back = '<button class="linkbtn scanback" data-v="close">Back to the car</button>';
const camera = guide => `<div class="scancam vcam" id="vBox"><video id="vVideo" autoplay playsinline muted></video>${guide}</div><div class="shootrow"><button class="scanshoot" id="vShoot" data-v="shoot" aria-label="Take the photo" hidden></button></div><p class="muted" id="vNoCam" hidden></p>`;
const codeBox = () => `<p class="vcode">Today's code (optional) <b>${code()}</b></p>`;
const codeSeen = p => !!(p.checks && p.checks.code);      // the extra mark: Ember read that day's code in the photo
function html() {
  const c = byId[UI.id], s = UI.step;
  if (s === "intro" && locked()) return `<section class="scan">${back}<h2>Your reference photo</h2><p>You deleted your photos, but your object stays locked until ${on(unlocks())}. You can take a reference photo again on that date.</p>${overrideUsed() ? "<p class=\"warnt\">You've used your emergency override.</p>" : '<div class="dact"><button class="pill-btn" data-v="override">Use my one emergency override</button></div>'}</section>`;
  if (s === "intro") return `<section class="scan">${back}<h2>First, your reference photo</h2><p>Pick one object that stays put. Photograph it on its shelf or desk, with no car. Every car you verify goes beside it, with the same background.</p><p class="warnt">Use a simple object on a shelf or desk. Don't include anything that shows who you are or where you live.</p><p class="muted">You can change it once every 30 days. Old reference photos stay in your timeline.</p><div class="dact"><button class="pill-btn primary" data-v="ref">Open the camera</button></div></section>`;
  if (s === "ref") return `<section class="scan">${back}<h2>Your object, no car</h2>${camera("")}</section>`;
  if (s === "car") return `<section class="scan">${back}<h2>${nameOf(c)}</h2>${codeBox()}<div class="vref"><img src="${photos.ref.url}" alt="Your reference photo"><span class="muted">Same object, same background. Car in the dashed box.</span></div>${camera(`<svg class="guide" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="${CAR.x * 100}" y="${CAR.y * 100}" width="${CAR.w * 100}" height="${CAR.h * 100}" rx="3" class="car"/></svg>`)}<p class="muted">For an extra mark, write the code large on a slip of paper, keep it in the picture, and wait for Ember to read it before you save. Without it the car still verifies.</p></section>`;
  if (s === "refcheck" || s === "carcheck") return `<section class="scan">${back}<h2>${s === "refcheck" ? "Keep this as your reference?" : "Keep this photo?"}</h2><img class="scanshot" src="${UI.url}" alt="Your photo">${s === "carcheck" ? `<p class="muted" id="vHint" role="status">${hint(UI.checks, code())}</p>` : '<p class="muted">It stays for 30 days and is kept in your timeline. Check that nothing in it identifies you.</p>'}<p class="warnt">${UI.err}</p><div class="dact"><button class="pill-btn primary" data-v="save">Save</button><button class="pill-btn" data-v="retake">Retake</button></div></section>`;
  if (s === "change") return `<section class="scan">${back}<h2>Your reference object</h2><img class="scanshot" src="${photos.ref.url}" alt="Current reference photo"><p class="muted">In use since ${on(since(photos.ref))}.</p>${!locked() ? '<div class="dact"><button class="pill-btn primary" data-v="ref">Photograph a new object</button></div><p class="muted">The new one is locked for 30 days.</p>' : overrideUsed() ? `<p class="warnt">Locked until ${on(unlocks())}. You've used your emergency override.</p>` : `<p class="warnt">Locked until ${on(unlocks())}.</p><div class="dact"><button class="pill-btn" data-v="override">Use my one emergency override</button></div><p class="muted">For real accidents, like a broken object. You get one, ever.</p>`}</section>`;
  return `<section class="scan">${back}<h2>Verified</h2><p>${nameOf(c)} now has its verification photo.</p></section>`;
}
const draw = () => { if (ov && ov.type === "verify") { $("#overlay").classList.toggle("fit", ["intro", "done", "change"].includes(UI.step)); $("#ovbody").innerHTML = html(); } };
// The Verification box in a car's popup.
function box(c) {
  const p = photos[c.id], ref = refFor(c.id), e = entry(c), mine = e && e.status === "garage";
  const pics = p && ref ? `<div class="vpair"><figure><img src="${p.url}" alt="Verification photo"><figcaption>Verified ${nice(p.day)} ${codeSeen(p) ? " · ✓ Code seen" : ""}</figcaption></figure><figure><img src="${ref.url}" alt="Reference photo"><figcaption>Reference, ${nice(ref.day)}</figcaption></figure></div>` : "";
  const btn = mine ? `<p><button class="pill-btn sm" data-v="start" data-id="${c.id}">${p ? "Take a new verification photo" : "Verify with the camera"}</button></p>` : p ? "" : "<p>Add this car to your garage to verify it.</p>";
  const change = photos.ref ? '<p><button class="linkbtn" data-v="change">Change my reference object</button></p>' : "";
  if (window.EMBER_DEMO && !p) return `${pics}${demoRow(c, e)}${ref ? '<p><button class="linkbtn" data-v="wipe">Delete my verification photos</button></p>' : ""}`;
  return `${pics}${btn}${change}${ref ? '<p><button class="linkbtn" data-v="wipe">Delete my verification photos</button></p>' : ""}`;
}
// Demo build only: a second button that marks a car verified with no photos, so friends can try the boards and the online garage.
function demoRow(c, e) {
  const mine = e && e.status === "garage", on = mine && e.verified;
  return `<div class="dact demov">${mine ? `<button class="pill-btn sm" data-v="start" data-id="${c.id}">Verify with the camera</button>` : ""}<button class="pill-btn sm${on ? "" : " primary"}" data-v="demo" data-id="${c.id}">${on ? "Remove demo verify" : "Demo verify"}</button></div>
    <p class="muted demonote">${mine ? "" : "Add this car to your garage to use the camera. "}<b>Demo verify</b> is only in this demo: it marks the car verified with no photos${mine ? "" : " and adds it to your garage"}, so you can try the boards and your online garage.</p>`;
}
function demoVerify(id, button) {
  const flip = () => { const it = garage().items[id]; it.verified = !it.verified; if (it.verified) { it.verifiedAt = Date.now(); delete it.demoOff; } else it.demoOff = 1; if (it.verified && window.SOC_SEASON) window.SOC_SEASON.saw(id); save(); render(); };
  const it = garage().items[id]; if (it && it.status === "garage") return flip();
  askKind(button, kind => { toggle(id, "garage", kind); flip(); });
}
const VACTS = new Set(["demo", "shoot", "save", "wipe", "change", "override", "start", "close", "ref", "retake"]);
document.addEventListener("click", e => {
  const m = e.target.closest("[data-v]"); if (!m || !VACTS.has(m.dataset.v) || m.closest(".tsel")) return; e.stopImmediatePropagation(); e.preventDefault(); const a = m.dataset.v;      // only verify's own buttons: dropdown sheets (pick-tile.js) also use data-v
  if (a === "demo") return void (window.EMBER_DEMO && demoVerify(m.dataset.id, m));
  if (a === "shoot") return shoot();
  if (a === "save") return void saveShot();
  if (a === "wipe" && ov) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop });      // the question goes back to the car
  if (a === "wipe") return askConfirm({ title:"Delete verification photos?", text:"Your reference photo and every verification photo on this device are erased. Cars verified with them become unverified. Your timeline dates and the 30-day lock on your object stay. This can't be undone.", ok:"Delete", run:wipe });
  UI.run++; stop();
  if (a === "change") return void loaded.then(() => { if (!photos.ref) return; Object.assign(UI, { id:"", step:"change", shot:null, err:"", override:false }); ovStack.push(ov ? { type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop } : { type:"proftime", arg:"me" }); openOverlay("verify", ""); });
  if (a === "override") return askConfirm({ title:"Use your emergency override?", text:"You get one, ever. It is marked on your timeline once you save the new photo.", ok:"Use it", run:() => { UI.override = true; UI.step = "ref"; draw(); live(); } });
  if (a === "start") return void loaded.then(() => { Object.assign(UI, { override:false, id:m.dataset.id, step:photos.ref ? "car" : "intro", shot:null, err:"" }); ovStack.push({ type:"car", arg:ov && ov.type === "car" ? ov.arg : m.dataset.id, scroll:$("#ovbox").scrollTop }); openOverlay("verify", m.dataset.id); if (UI.step === "car") live(); });
  if (a === "close") return closeOverlay();
  UI.step = a === "ref" ? "ref" : UI.step === "refcheck" ? "ref" : "car"; UI.err = ""; if (a === "retake") URL.revokeObjectURL(UI.url); draw(); live();
}, true);
const E = window.EMBER_SOCIAL = window.EMBER_SOCIAL || { views:{}, overlays:{} };
E.overlays.verify = draw;
// For the rest of the app: a car's own photo, the reference photo, and forgetting a car's photo when it leaves the garage.
const drop = async id => { const p = photos[id]; if (!p || isRef(id)) return; delete photos[id]; URL.revokeObjectURL(p.url); try { await tx("readwrite", s => s.delete(id)); } catch (e) {} };
window.EMBER_VERIFY = { box, photo:id => !isRef(id) && photos[id] || null, ref:refFor, history, codeSeen:id => !!photos[id] && codeSeen(photos[id]), drop, day:nice };
})();
