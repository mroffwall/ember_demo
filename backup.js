// Project Ember: ONE backup file of everything this device keeps: garages, wishlist, prices, virtual cards, season and team progress,
// profile, communities, and your verification photos. Found in Settings (the gear on Main). Loading a backup replaces what is on this device.
// Why: until accounts exist, all of it lives only in this browser, and Safari can clear a website's data after about a week without a visit.
(function () {
const PRE = "ember.", LAST = "ember.lastBackup", VDB = "ember-verify", FORMAT = "ember-backup-1";
const idb = () => new Promise((ok, no) => { const r = indexedDB.open(VDB, 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath:"key" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = (mode, fn) => idb().then(db => new Promise((ok, no) => { const t = db.transaction("photos", mode), out = fn(t.objectStore("photos")); t.oncomplete = () => { db.close(); ok(out && out.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }));
const toData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const toBlob = d => fetch(d).then(r => r.blob());
const keys = () => Object.keys(localStorage).filter(k => k.startsWith(PRE) && k !== LAST);
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

async function make() {
  const data = {}; keys().forEach(k => { data[k] = localStorage.getItem(k); });
  let photos = [];
  try { photos = await Promise.all((await run("readonly", s => s.getAll()) || []).map(async p => { const o = { ...p }; if (p.blob instanceof Blob) o.blob = await toData(p.blob); return o; })); } catch (e) {}
  return { format:FORMAT, made:new Date().toISOString(), data, photos };
}
async function save() {
  const st = document.querySelector("#bkMsg"); if (st) st.textContent = "Making the backup...";
  try {
    const file = new File([JSON.stringify(await make())], `ember-backup-${day()}.json`, { type:"application/json" });
    if (navigator.canShare && navigator.canShare({ files:[file] }) && matchMedia("(pointer:coarse)").matches) {
      try { await navigator.share({ files:[file], title:"Ember backup" }); } catch (e) { if (e.name === "AbortError") { if (st) st.textContent = "Backup not saved."; return; } throw e; }
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    try { localStorage.setItem(LAST, new Date().toISOString()); } catch (e) {}
    paint(); const m = document.querySelector("#bkMsg");
    if (m) m.textContent = `Saved ${file.name} (${file.size < 1e5 ? Math.max(1, Math.round(file.size / 1e3)) + " KB" : (file.size / 1e6).toFixed(1) + " MB"}). Keep it somewhere safe, like Files or iCloud Drive.`;
  } catch (e) { if (st) st.textContent = "Couldn't make the backup: " + (e.message || e); }
}
async function load(file) {
  const st = document.querySelector("#bkMsg");
  let b; try { b = JSON.parse(await file.text()); } catch (e) { if (st) st.textContent = "That file isn't an Ember backup."; return; }
  if (!b || b.format !== FORMAT || typeof b.data !== "object") { if (st) st.textContent = "That file isn't an Ember backup."; return; }
  const when = b.made ? new Date(b.made).toLocaleString() : "an unknown date";
  askConfirm({ title:"Load this backup?", text:`From ${when}: ${Object.keys(b.data).length} saved parts and ${(b.photos || []).length} verification photos. Everything Ember keeps on this device is replaced by it. This can't be undone, so save a backup of this device first if you might want it.`,
    ok:"Load backup", run:async () => {
      try {
        const photos = await Promise.all((b.photos || []).map(async p => ({ ...p, blob:typeof p.blob === "string" ? await toBlob(p.blob) : p.blob })));
        keys().forEach(k => localStorage.removeItem(k));
        Object.entries(b.data).forEach(([k, v]) => { if (k.startsWith(PRE) && typeof v === "string") localStorage.setItem(k, v); });
        await run("readwrite", s => { s.clear(); photos.forEach(p => s.put(p)); });
        location.reload();
      } catch (e) { alert("Loading the backup failed: " + (e.message || e) + ". Nothing may have been changed; try again."); }
    } });
}
// The box in Settings. profile.js puts <div id="bkBox"></div> there; this fills it.
function paint() {
  const box = document.querySelector("#bkBox"); if (!box) return;
  let last = null; try { last = localStorage.getItem(LAST); } catch (e) {}
  const ago = last ? Math.floor((Date.now() - new Date(last)) / 864e5) : null;
  box.innerHTML = `<h3>Backup${window.SOC_INFO ? SOC_INFO.btn("Your garages, wishlist, prices, virtual cards, season progress and verification photos are kept only in this browser until accounts exist. Save a backup now and then.") : ""}</h3>
    <p class="${ago === null || ago > 14 ? "bkwarn" : "muted"}">${last ? `Last backup: ${ago === 0 ? "today" : ago === 1 ? "yesterday" : ago + " days ago"}.` : "No backup saved yet."}</p>
    <div class="dact"><button class="pill-btn" data-bk="save">Save a backup</button><label class="pill-btn">Load a backup<input type="file" accept=".json,application/json" data-bk="load" hidden></label></div>
    <p class="muted" id="bkMsg" aria-live="polite"></p>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-bk=save]"); if (b) { e.stopImmediatePropagation(); save(); } }, true);
document.addEventListener("change", e => { if (e.target.matches("[data-bk=load]") && e.target.files[0]) { load(e.target.files[0]); e.target.value = ""; } });
new MutationObserver(() => { const box = document.querySelector("#bkBox"); if (box && !box.childElementCount) paint(); }).observe(document.body, { childList:true, subtree:true });
window.EMBER_BACKUP = { make, save };
})();
