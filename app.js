// Adapter for exported catalog.js (window.EMBER_META + window.EMBER_CATALOG). Raw strings are kept for the detail view.
const CATALOG_VERSION = 3;
const META = window.EMBER_META || {};
const CATALOG_RARITIES = META.ranks || ["Common","Uncommon","Rare","Epic","Legendary","Mythic"];   // rarity ladder
const LINES = [...new Set([...(META.lines || ["Mainline"]), ...((window.EMBER_MB_META || {}).lines || [])])];
const COLOR_FAMILIES = META.colorFamilies || ["Red","Blue","Green","Yellow/Gold","Orange","Black","White/Silver","Purple/Pink","Brown","Other"];
const FINISH_TYPES = META.finishTypes || ["Spectraflame","ZAMAC","Metalflake","Chrome","Candy","Pearl","Matte","Enamel","Standard"];
const MINI_SETS = META.miniSets || [];
const CASTINGS = META.castings || {};      // v4: per-casting fields (name, make, model, designer) sent once
// Matchbox (catalog-matchbox.js, built by database/matchbox/build_catalog.py): its own file and castings, same field names.
// Its lines, diamond bases and family colors join the Hot Wheels ones; lines both brands share keep the Hot Wheels values.
const MB_META = window.EMBER_MB_META || {};
const BRANDS = ["Hot Wheels", ...(window.EMBER_MB_CATALOG ? ["Matchbox"] : [])];
META.lineFamily = { ...(MB_META.lineFamily || {}), ...(META.lineFamily || {}) };
META.diaBase = { ...(MB_META.diaBase || {}), ...(META.diaBase || {}) };
META.diaSpecial = { ...(MB_META.diaSpecial || {}), ...(META.diaSpecial || {}) };

// Older releases are rarer. Redline eras are fixed; everything newer moves up by itself as it ages (by RELEASE year).
// Returns null for cars with no bonus. `sheen` picks the upright age sheen on the card.
function ageTier(year, brand) {
  const y = +year, age = new Date().getFullYear() - y;
  if (brand === "Matchbox" && y) {           // Lesney years: Regular Wheels to 1969, then the first Superfast years (same years as Redline)
    if (y <= 1969) return { bonus:3, why:"Lesney Regular Wheels era", sheen:"early" };
    if (y <= 1977) return { bonus:2.5, why:"Early Superfast era", sheen:"late" };
  }
  if (!y || y < 1968) return null;
  if (y <= 1972) return { bonus:3, why:"Early Redline era", sheen:"early" };
  if (y <= 1977) return { bonus:2.5, why:"Late Redline era", sheen:"late" };
  if (age >= 40) return { bonus:1.5, why:"40+ years old", sheen:"vintage" };
  if (age >= 30) return { bonus:1, why:"30+ years old", sheen:"vintage" };
  if (age >= 20) return { bonus:0.5, why:"20+ years old" };
  if (age >= 10) return { bonus:0.25, why:"10+ years old" };
  return null;
}
// Adds the age bonus to the exported diamonds (max 5). Prototypes and hand-set values are left alone.
function rarityOf(r) {
  const dia = r.dia ?? 1, why = r.diaWhy || [], t = ageTier(r.releaseYear, r.brand || "Hot Wheels");
  const cage = variantOf(r);                  // say WHAT is rare about it instead of the generic "Noted as rare"
  const says = cage ? why.map(w => w.replace(/^Noted as rare/, `Rare ${cage.toLowerCase()} variation`)) : why;
  if (!t || r.diaSet || (r.special || []).includes("prototype")) return { dia, diaWhy: says };
  return { dia: Math.min(5, dia + t.bonus), diaWhy: [...says, `${t.why}: +${t.bonus}`] };
}

// Releases that only differ inside the car get a short label, so the right one can be picked.
const variantOf = r => { const m = /\b(half|full) roll ?cage variation/i.exec(r.notes || ""); return m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} cage` : ""; };
// The wiki writes "exist?" where it is not sure a version was ever made. That is kept off the card: the car's details say "Unconfirmed".
const DOUBT = /(^|\s*\/\s*)exists?\s*\?/i;
const UNCONFIRMED_TEXT = "The wiki lists this version but isn't sure it was ever made.";
const clean = v => String(v || "").replace(DOUBT, "").trim();
const NO_PIC = /^(75px-)?image[ _]not[ _]available|^INA\.(jpe?g|png|gif)$/i;      // the wiki's own "image not available" pictures count as no picture
// Set names come from the wiki with leftovers in them ("2&#8209;Pack"). Cleaned, "X-Raycers" is one set and not two.
const CLEAN_SEEN = new Map();      // the same set names come back thousands of times: each is cleaned once
function cleanSet(t) { if (!t) return ""; let v = CLEAN_SEEN.get(t); if (v === undefined) CLEAN_SEEN.set(t, v = cleanSet0(t)); return v; }
function cleanSet0(t) { return !t ? "" : /[&\u2010-\u2015\u200b]|\[\[|\]\]|  /.test(t) ? t.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[\u2010-\u2015]/g, "-").replace(/\u200b|\[\[|\]\]/g, "").replace(/\s+/g, " ").trim() : t; }
// The words a search looks in. Made the first time a car is searched (not at start-up), then kept on the car.
const keepOn = (o, k, v) => { Object.defineProperty(o, k, { value:v, writable:true, enumerable:true, configurable:true }); return v; };
const CAR_PROTO = {
  get search() { return keepOn(this, "search", this.searchRaw ? cleanSet(this.searchRaw) : [this.brand, this.searchCast, this.searchMake, this.searchColor, this.miniSet, this.series, this.year,
      this.toyNum, this.wheels, this.exclusive, this.colorFamily, this.finish, this.rarity].filter(Boolean).join(" ").toLowerCase()); },
  set search(v) { keepOn(this, "search", v); }
};
function normalizeCatalog(rows, castings) {
  return (Array.isArray(rows) ? rows : []).map((r) => ((c, vr, ry) => ({
    __proto__: CAR_PROTO,
    id: r.releaseId,
    brand: r.brand || "Hot Wheels",
    castingId: r.castingId,
    variantId: r.variantId,
    make: c.make === "Unbranded" ? "Unknown" : c.make || r.make || "Unknown",      // Matchbox's generic vehicles: no real maker, treated like a missing make
    model: c.model || r.model || "",
    casting: c.name || r.castingName || r.model || "Unknown",
    castingPage: c.name || r.castingName || "",
    designer: c.designer || "",
    year: r.releaseYear ?? "",
    variant: vr,
    line: [r.releaseYear, vr, r.colorRaw].filter(Boolean).join(" ") || r.brand || "Hot Wheels",  // label text: year + color tells releases apart
    productLine: r.line || "Mainline",        // what kind of product (Mainline, 5-Pack, Premium, RLC...) -> card color
    family: (META.lineFamily || {})[r.line || "Mainline"] || "Common",
    boxSet: Boolean(r.boxSet),               // collector series on its own artwork cards: starts at 2 diamonds
    rank: r.rank || "Common", rankNote: r.rankNote || "",
    dia: ry.dia, diaWhy: ry.diaWhy,                           // dia: diamonds 0-5 (quarter steps), how scarce; diaWhy = the nudges
    special: r.special || [],                 // th / sth / chase / prototype -> foil
    series: cleanSet(r.series),
    miniSet: cleanSet(r.miniSet),                 // normalized, used for filtering
    miniSetRaw: r.miniSetRaw || r.series || "",  // raw, shown in detail
    miniLc: cleanSet(r.miniSet || r.series).toLowerCase(),
    miniKey: cleanSet(r.miniSet || r.series),       // the mini-set this car belongs to (normalized name, else its series)
    color: r.colorRaw || "Unspecified",       // raw, shown in detail
    colorFamily: r.colorFamily || "Other",
    finish: r.finishType || "Standard",
    rarity: r.rarityTier || "Mainline",       // tier drives frames, HUD and the rarity filter
    rarityRaw: r.rarity || "",
    flags: r.flags || [],
    toyNum: r.toyNum || "",
    colNum: clean(r.colNum),
    unconfirmed: DOUBT.test(r.notes || "") || DOUBT.test(r.colNum || ""),
    colNumber: r.colNumber ?? null, colTotal: r.colTotal ?? null,
    seriesPosition: cleanSet0(r.seriesPosition),
    exclusive: r.exclusiveTag || "", tags: r.tags || [],
    tampo: cleanSet0(r.tampo), baseColor: cleanSet0(r.baseColor).replace(/<.*$/, ""), baseMaterial: cleanSet0(r.baseMaterial),
    windowColor: r.windowColor || "", interiorColor: r.interiorColor || "", wheels: r.wheelType || "",
    country: r.country || "", section: r.section || "", imageFile: NO_PIC.test(r.imageFile || "") || !r.imageFile ? "" : (r.brand === "Matchbox" ? "mb:" : "") + r.imageFile.replace(/&amp;/g, "&"),   // "mb:" = from the Matchbox wiki manualFix: Boolean(r.manualFix),
    caseCode: r.caseCode || "",
    caseLetter: r.caseLetter || "", alsoInCases: r.alsoInCases || [],   // modern mainline case (A-Q), from the group's case file
    notes: clean(r.notes),
    parts: r.parts || null,                  // colored parts and stickers, e.g. {"roof color":"Black"}
    isLicensed: Boolean(r.isLicensed),
    origin: c.origin || "",                   // maker's country (make_countries.json), e.g. BMW -> DE
    carYear: c.carYear || null,               // year of the REAL car ('89 BMW M3 -> 1989), not the release year. database/scripts/car_years.py
    body: r.body || c.body || "Other",               // Supercar, Van, Fantasy... (database/scripts/body_types.py + overrides/body_types.csv)
    silhouette: "coupe",
    searchRaw: r.searchText || "", searchCast: c.name || r.castingName || "", searchMake: c.make || r.make || "", searchColor: r.colorRaw || ""
  }))(castings[r.castingId] || {}, variantOf(r), rarityOf(r)));
}

const CATALOG = [...normalizeCatalog(window.EMBER_CATALOG, CASTINGS), ...normalizeCatalog(window.EMBER_MB_CATALOG, MB_META.castings || {})];
const HEAT_MOCK = {};

// ---- Asset map: swap these paths for your own art. Missing files fail quietly and the dashed slots show. ----
// ---- Wiki photo URLs. Special:FilePath redirects are refused inside <img>, so build the direct
// image-server path the way MediaWiki does: md5 of the file name (spaces -> _, first letter upper).
function md5(str){
  const b=new TextEncoder().encode(str), n=((b.length+8>>6)+1)*16, w=new Array(n).fill(0);
  for(let i=0;i<b.length;i++) w[i>>2]|=b[i]<<(i%4*8);
  w[b.length>>2]|=0x80<<(b.length%4*8); w[n-2]=b.length*8;
  const S=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21], K=[];
  for(let i=0;i<64;i++) K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)|0;
  let a0=0x67452301,b0=0xefcdab89|0,c0=0x98badcfe|0,d0=0x10325476;
  for(let o=0;o<n;o+=16){
    let a=a0,b1=b0,c=c0,d=d0;
    for(let i=0;i<64;i++){
      let f,g;
      if(i<16){f=(b1&c)|(~b1&d);g=i}else if(i<32){f=(d&b1)|(~d&c);g=(5*i+1)%16}
      else if(i<48){f=b1^c^d;g=(3*i+5)%16}else{f=c^(b1|~d);g=(7*i)%16}
      const t=d; d=c; c=b1;
      const x=(a+f+K[i]+w[o+g])|0, s=S[(i>>4)*4+i%4];
      b1=(b1+((x<<s)|(x>>>(32-s))))|0; a=t;
    }
    a0=(a0+a)|0;b0=(b0+b1)|0;c0=(c0+c)|0;d0=(d0+d)|0;
  }
  return [a0,b0,c0,d0].map(v=>{let h="";for(let j=0;j<4;j++)h+=((v>>>(j*8))&255).toString(16).padStart(2,"0");return h}).join("");
}
function wikiImageUrl(file, width){
  let k=String(file).trim(), wiki="hotwheels";
  if(k.startsWith("mb:")){ wiki="matchbox"; k=k.slice(3); }
  k=k.replace(/ /g,"_"); if(!k) return "";
  k=k.charAt(0).toUpperCase()+k.slice(1);
  const h=md5(k);
  return `https://static.wikia.nocookie.net/${wiki}/images/${h[0]}/${h.slice(0,2)}/${encodeURIComponent(k)}/revision/latest/scale-to-width-down/${width}`;
}

const ASSETS = {
  // One frame per line family (Common, Vintage, Premium, Special, Collector, Unreleased). Missing files fail quietly.
  frames: { Common:"assets/frames/common.png", Vintage:"assets/frames/vintage.png", Premium:"assets/frames/premium.png",
    Special:"assets/frames/special.png", Collector:"assets/frames/collector.png", Unreleased:"assets/frames/unreleased.png" },
  // ---- Sheens on TH / STH / Chase / Prototype cards. Two independent switches:
  //   css:   the sheens drawn in code (the .foil rules in the <style> above)       true = on, false = off
  //   drawn: your own image files in assets/foils/ (black background, bright = glow)  true = on, false = off
  // Both on = they stack. A missing image file simply shows nothing.
  // Per status: motion "slide" (moves across), "still", or "cycle" (colors rotate); speed in seconds;
  // blend "screen" (glow), "overlay" (richer contrast) or "color-dodge" (very bright, holo-like).
  foils: {
    css: true,
    drawn: true,
    replace: true,   // true = once your image file exists, it replaces the code sheen for that type (false = stack them)
    sth:       { file:"assets/foils/sth.png",       motion:"slide", speed:3.5, blend:"screen" },
    th:        { file:"assets/foils/th.png",        motion:"slide", speed:6,   blend:"screen" },
    chase:     { file:"assets/foils/chase.png",     motion:"slide", speed:7,   blend:"screen" },
    prototype: { file:"assets/foils/prototype.png", motion:"slide", speed:9,   blend:"screen" },
    // Age glints (one near-flat band passing top to bottom). early = 1968-72, late = 1973-77, vintage = 1978 up to 30 years old.
    early:     { file:"assets/foils/early-redline.png", motion:"fall", speed:5, blend:"screen" },
    late:      { file:"assets/foils/late-redline.png",  motion:"fall", speed:6, blend:"screen" },
    vintage:   { file:"assets/foils/vintage.png",       motion:"fall", speed:8, blend:"screen" }
  },
  // ---- TRIAL: prototypes also get the age sheen, gold glow and sparkles. false = back to the rainbow sheen only.
  prototypeExtras: true,
  // ---- Glows around a card. true = on, false = off. Priority if several apply: prototype > chase > surge.
  glows: { prototype: true, chase: true, surge: true },
  silhouettes: {
    coupe:"assets/silhouettes/coupe.svg", sedan:"assets/silhouettes/sedan.svg", hatch:"assets/silhouettes/hatch.svg",
    truck:"assets/silhouettes/truck.svg", wagon:"assets/silhouettes/wagon.svg", roadster:"assets/silhouettes/roadster.svg"
  },
  // Wiki photos as DEV placeholders only (hotlinked, nothing downloaded). Set enabled:false to turn them off.
  // Licensing of the wiki's fan photos is unverified per image: do NOT ship them in a public build without checking.
  // An imageFile can also be a full https:// address (used for the prototypes, which the wiki doesn't picture).
  // Small logo squares in a card corner: mini-set logo (assets/minisets/<slug>.png) and body-type icon (assets/bodies/<slug>.png).
  // While the art is missing, true shows a faint dashed square where each one will go; set false for a clean card.
  badgePlaceholders: true,
  wikiPhotos: { enabled: true, url: f => /^(https?:\/\/|my-photos\/)/i.test(f) ? f : wikiImageUrl(f, 320) },
  flags: { DE:"assets/flags/de.svg", JP:"assets/flags/jp.svg", US:"assets/flags/us.svg", IT:"assets/flags/it.svg", GB:"assets/flags/gb.svg",
    SE:"assets/flags/se.svg", FR:"assets/flags/fr.svg", KR:"assets/flags/kr.svg" }
};

// ---- State. View state and garages persist separately (garages keep the v2 key from the last slice). ----
const KEY = "ember.slice3", COL_KEY = "ember.collection.v2", VIEWS = ["price","catalog","collection","main","social","board","virtual","news"], TABS = ["catalog","collection","main","social","board"];   // TABS = the bottom bar (2026-12-26); Price Check and Virtual open from Garage, Main and the car page, with a Back button   // left to right: collection side, Main in the middle, social side
const state = { view:"main", ctab:"garage", tab:"garage", psrc:"collection", verifiedOnly:false,
  gmode:"offline", mainId:null, backdrop:"ember", q:"", brand:"", make:"", rarity:"", dias:"", pline:"", color:"", finish:"", mini:"", mgroup:"", year:"", carDec:"", caseF:"", sort:"", page:0, liked:[] };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
if (state.gmode !== "online") state.gmode = "offline";      // the garage opens on your real cars
const byId = Object.fromEntries(CATALOG.map(c => [c.id, c]));
if (!VIEWS.includes(state.view)) state.view = "main";   // also moves old saved "showcase" views to Main
if (!Array.isArray(state.liked)) state.liked = [];
// Old saved filters may hold raw colors or old rarities; drop anything the new vocabularies don't know.
document.documentElement.toggleAttribute("data-ph", !!ASSETS.badgePlaceholders);
const BODY_TYPES = META.bodyTypes || [];
if (!BODY_TYPES.includes(state.body)) state.body = "";
const SPECIALS = { sth:"STH", th:"TH", chase:"Chase", superChase:"Super Chase (Matchbox)", prototype:"Prototype", none:"Regular (no TH/STH/Chase)" };
if (!SPECIALS[state.rarity]) state.rarity = "";
if (!COLOR_FAMILIES.includes(state.color)) state.color = "";
if (!FINISH_TYPES.includes(state.finish)) state.finish = "";
state.page = Math.max(0, +state.page || 0);

// Garages (offline only for now): { v, active, garages:[{ id, name, items:{ catalogId:{status:"garage"|"wishlist", verified, copies:{ carded, loose }} } }] }
let coll = null;
try { coll = JSON.parse(localStorage.getItem(COL_KEY)); } catch (e) {}
if (!coll || !Array.isArray(coll.garages) || !coll.garages.length) coll = { v:2, active:"g1", ...(coll && !Array.isArray(coll) ? coll : {}), garages:[{ id:"g1", name:"My Garage", items:{} }] };
coll.garages.forEach((g, i) => { if (!g.items) g.items = {}; if (!g.id) g.id = "g" + (i + 1); });
// DEMO: the first time the app opens, demo.js's mainCar is the car on Main, and its wishlist cars (and the main car) are on the wishlist.
(function () { const D = window.EMBER_DEMO; let first = false; try { first = !localStorage.getItem(KEY); } catch (e) {}
  if (!D || !first) return; const g = coll.garages[0], t = Date.now();
  [...(D.wishlist || []), D.mainCar].forEach((id, i) => { if (id && byId[id] && !g.items[id]) g.items[id] = { status:"wishlist", verified:false, added:t - i }; });
  if (byId[D.mainCar]) state.mainId = D.mainCar; })();
CATALOG.forEach(c => { if (c.casting === "Good Humor Truck") c.search += " quick bite"; });      // the name printed on its newer cards
// Your own photographed cars (my-cars.js): their photo replaces the wiki's, and each batch joins your garage once, as verified.
const MY = window.EMBER_MY_CARS || { ids:[] }, myPhoto = {}, myLoose = new Set();
[MY, ...(MY.more || [])].forEach(b => {
  const ids = b.ids.filter(id => byId[id]); ids.forEach(id => { myPhoto[id] = `my-photos/full/${id}.jpg`; byId[id].imageFile = `my-photos/card/${id}.jpg`; if (b.loose) myLoose.add(id); });
  if (!b.batch || (coll.loaded || {})[b.batch]) return;
  const g = coll.garages.find(x => x.id === coll.active) || coll.garages[0];
  ids.forEach(id => { g.items[id] = { added:Date.now(), ...g.items[id], status:"garage", verified:true, ...(b.loose ? { loose:true } : {}) }; });
  coll.loaded = { ...coll.loaded, [b.batch]:1 }; try { localStorage.setItem(COL_KEY, JSON.stringify(coll)); } catch (e) {}
});
// Card pictures made with photo_tool (my-photos/pics.js, only on the developer's own computer): { carId:{ by, kind, on } }. by = "me", or the name of someone who gave permission.
// While that file is there, cars without a picture of their own are flagged. Later the developer account decides this instead.
const PICS = window.EMBER_PICS || {}, DEV = !!window.EMBER_PICS;
Object.entries(PICS).forEach(([id, p]) => { if (!byId[id]) return; byId[id].imageFile = `my-photos/card/${id}.jpg?v=${p.on}`; if (p.by === "me") { myPhoto[id] = `my-photos/full/${id}.jpg?v=${p.on}`; p.kind === "loose" ? myLoose.add(id) : myLoose.delete(id); } });
// No picture, or the picture won't load? The card shows another version of the same car and says so: the same color if there is one, then the nearest year.
const casts = new Map(); CATALOG.forEach(c => { if (!c.castingId) return; const l = casts.get(c.castingId); l ? l.push(c) : casts.set(c.castingId, [c]); });
const deadPics = new Set(), standIns = new Map();
function standIn(c) {
  let d = standIns.get(c.id); if (d !== undefined && !(d && deadPics.has(d.id))) return d;
  const far = x => (x.colorFamily === c.colorFamily ? 0 : 100) + Math.min(99, Math.abs((+x.year || 0) - (+c.year || 0)));
  d = (casts.get(c.castingId) || []).filter(x => x !== c && x.imageFile && !deadPics.has(x.id)).reduce((a, x) => !a || far(x) < far(a) ? x : a, null); standIns.set(c.id, d); return d;
}
const picOf = c => c.imageFile && !deadPics.has(c.id) ? c : standIn(c);
function photoHTML(c) {
  if (!ASSETS.wikiPhotos.enabled) return ""; const d = picOf(c); if (!d) return '<span class="nopic">No photo yet</span>';
  return `<img class="photo" src="${esc(ASSETS.wikiPhotos.url(d.imageFile))}" alt="" loading="lazy" referrerpolicy="no-referrer" data-pic="${c.id}" data-from="${d.id}" onerror="picGone(this)">${d === c ? "" : `<span class="standin" title="No photo of this one yet. Shown: ${esc([d.year, d.color].filter(Boolean).join(", "))}">Other version shown</span>`}`;
}
function picGone(img) {      // tries a few others, never forever; offline, nothing loads and the card says so
  const c = byId[img.dataset.pic], tries = +(img.dataset.tries || 0) + 1, box = img.parentElement; if (!c || !box) return;
  if (navigator.onLine === false && !/^my-photos\//.test(img.getAttribute("src"))) return hide(img);
  deadPics.add(img.dataset.from); box.querySelectorAll(".standin").forEach(e => e.remove());
  img.insertAdjacentHTML("afterend", tries < 4 ? photoHTML(c) : '<span class="nopic">No photo yet</span>'); const n = img.nextElementSibling; img.remove(); if (n && n.matches("img")) n.dataset.tries = tries;
}
const ownPic = c => !!(PICS[c.id] || myPhoto[c.id]), needsPic = c => DEV && !ownPic(c);
Object.entries(MY.swap || {}).forEach(([from, to]) => { const k = "swap:" + from; if ((coll.loaded || {})[k]) return;
  coll.garages.forEach(g => { if (g.items[from] && g.items[from].verified) { g.items[to] = { ...g.items[from] }; delete g.items[from]; } });
  coll.loaded = { ...coll.loaded, [k]:1 }; try { localStorage.setItem(COL_KEY, JSON.stringify(coll)); } catch (e) {} });
// More than one of the same car. Without "copies", a garage car is one: loose if it was marked so, otherwise carded.
const copiesOf = it => !it || it.status !== "garage" ? { carded:0, loose:0 } : it.copies || (it.loose ? { carded:0, loose:1 } : { carded:1, loose:0 });
const copyCount = it => copiesOf(it).carded + copiesOf(it).loose;
// Cars you own both carded and loose (my-cars.js "both") count as one of each (set once).
if (!(coll.loaded || {}).copies1 && (MY.both || []).length) {
  coll.garages.forEach(g => MY.both.forEach(id => { const it = g.items[id]; if (it && it.status === "garage" && !it.copies) it.copies = { carded:1, loose:1 }; }));
  coll.loaded = { ...coll.loaded, copies1:1 }; try { localStorage.setItem(COL_KEY, JSON.stringify(coll)); } catch (e) {}
}
// DEMO only: every car in every garage is verified by itself (no photos), so the boards can be tried at once.
// A car whose "Remove demo verify" was tapped keeps it.demoOff and stays unverified until Demo verify is tapped again.
function demoAutoVerify() {
  const t = Date.now(); let n = 0;
  coll.garages.forEach(g => Object.entries(g.items).forEach(([id, it]) => { if (it.status !== "garage" || it.verified || it.demoOff) return; it.verified = true; it.verifiedAt = t; n++; if (window.SOC_SEASON) window.SOC_SEASON.saw(id); }));
  return n;
}
const save = () => { if (window.EMBER_DEMO) demoAutoVerify(); let ok = true; try { localStorage.setItem(COL_KEY, JSON.stringify(coll)); localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { ok = false; } const w = document.querySelector("#saveErr"); if (w) w.hidden = ok; };      // the garage goes first: it matters most when storage is nearly full

const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const hide = el => { el.style.display = "none"; };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
// "Nissan Skyline GT-R" not "Nissan Nissan Skyline GT-R"; original Hot Wheels designs show just their name.
const NICK = { Oldsmobile:/\bolds\b/i, Cadillac:/\bcaddy\b/i, Mercury:/\bmerc\b/i, Shelby:/\bcobra\b/i };      // names that already say the make
const nameOf = c => esc(c.make === "Fantasy" || c.make === "Unknown" || c.make === "Unbranded" || (NICK[c.make] && NICK[c.make].test(c.casting)) || c.casting.toLowerCase().includes(c.make.toLowerCase().split(/[- ]/)[0])
  ? c.casting : `${c.make} ${c.casting}`);
const ADJ = { US:"American", JP:"Japanese (JDM)", DE:"German", IT:"Italian", GB:"British", SE:"Swedish", FR:"French", KR:"Korean" };
const COUNTRY = { US:"USA", JP:"Japan", DE:"Germany", IT:"Italy", GB:"United Kingdom", SE:"Sweden", FR:"France", KR:"South Korea" };
const THIS_YEAR = new Date().getFullYear();
const RANK_N = r => Math.max(0, CATALOG_RARITIES.indexOf(r));
const DIA_COLORS = (window.EMBER_LOOK && window.EMBER_LOOK.diamonds) || ["#8d857d", "#8d857d", "#6fbf8f", "#5aa9e6", "#b57fee", "#f0bb3e"];      // theme.js (dev editor) can change these   // by whole diamonds: 1 grey .. 5 gold
// The classification line(s) under the rarity diamonds: {name, bonus}. A Chase RLC reads "RLC" and then its "Chase: +0.75" adjustment line.
const diaBase = c => { const sp = META.diaSpecial || {}, names = { th:"Treasure Hunt", sth:"Super Treasure Hunt", chase:"Chase", superChase:"Super Chase" }, base = (META.diaBase || {})[c.productLine] ?? 1;
  if (c.special.includes("prototype")) return { name:"Unreleased prototype" };
  const k = ["sth", "superChase", "chase", "th"].find(x => c.special.includes(x) && sp[x] > (base || 1));
  if (k === "chase" && c.productLine === "RLC") return { name:"RLC", bonus:(c.diaWhy || []).find(w => /^Chase/.test(w)) };   // the bonus line itself comes from the data (diaWhy)
  return { name: k ? names[k] : c.boxSet ? "Collector series" : c.productLine }; };   // the classification only; the number is the diamonds above
const diaBaseWhy = c => { const b = diaBase(c); return [b.name, b.bonus].filter(Boolean).join(" · "); };
// Hunt bar color follows how FULL the bar is: green -> yellow -> orange -> red -> gold at the very top.
const HUNT_STOPS = [[0, [92,196,107]], [.3, [205,206,69]], [.5, [240,163,60]], [.72, [224,87,60]], [.92, [232,195,106]]];
function huntColor(fill) {
  let i = HUNT_STOPS.findIndex(s => s[0] > fill); if (i < 0) return `rgb(${HUNT_STOPS.at(-1)[1]})`; if (i === 0) i = 1;
  const [a0, c0] = HUNT_STOPS[i - 1], [a1, c1] = HUNT_STOPS[i], t = (fill - a0) / (a1 - a0);
  return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * t))})`;
}
const ageOf = c => c.year ? THIS_YEAR - c.year : null;

// ---- Heat (flame) and Surge (chevrons). Signals: wishlist adds x3, likes x1, dislikes -1, each fading by half every 30 days.
// Real numbers need accounts and a server. Until then HEAT_DEMO fills in made-up community numbers (clearly labeled)
// on top of your own wishlist and votes on this device, so the meters can be seen working.
const HEAT_DEMO = true, HALF_LIFE_DAYS = 30, SURGE_DAYS = 3, SURGE_MIN_PEOPLE = 8;
const HYPE_KEY = "ember.hype.v1";
let hype = { votes:{}, log:[] };        // votes: {carId: 1|-1}; log: [carId, time, weight] for Surge
try { Object.assign(hype, JSON.parse(localStorage.getItem(HYPE_KEY)) || {}); } catch (e) {}
if (!hype.votes) hype.votes = {}; if (!Array.isArray(hype.log)) hype.log = [];
const saveHype = () => { try { localStorage.setItem(HYPE_KEY, JSON.stringify(hype)); } catch (e) {} };
const h32 = (s, seed) => { let h = 2166136261 ^ seed; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
function demoSignals(c) {
  if (!HEAT_DEMO) return { wish:0, likes:0, dislikes:0, recent:0, normal:0 };
  const r = h32(c.id, 1), mult = 1 + Math.max(0, c.dia - 1) * 0.2 * (c.year >= THIS_YEAR - 1 ? 1.4 : 1);
  const wish = Math.round(Math.pow(r, 5) * 40 * mult), likes = Math.round(Math.pow(h32(c.id, 2), 3) * 60 * mult);
  const normal = (wish + likes) / 60 * SURGE_DAYS;                  // this car's usual pace over 3 days
  const burst = h32(c.id, 3) > 0.985 ? 3 + h32(c.id, 4) * 12 : 1;   // a few cars are "going viral" in the demo
  return { wish, likes, dislikes: Math.round(h32(c.id, 5) * 4), recent: normal * burst, normal };
}
// Flame size comes from ranking: roughly 45% ember, 30% small, 15% medium, 7% big, 2.5% bigger, top 0.5% roaring.
let HEAT_CUTS = null;
function heatCuts() {
  if (!HEAT_CUTS) {
    const sc = CATALOG.map(c => { const d = demoSignals(c); return 3 * d.wish + d.likes - d.dislikes; }).sort((a, b) => a - b);
    const at = q => sc[Math.min(sc.length - 1, Math.floor(q * sc.length))] + 0.5;
    HEAT_CUTS = sc.length ? [0.45, 0.75, 0.90, 0.97, 0.995].map(at) : [1, 2, 3, 4, 5];
  }
  return HEAT_CUTS;
}
function heatOf(c) {
  const d = demoSignals(c), e = entry(c), v = hype.votes[c.id] || 0;
  const wish = d.wish + (e && e.status === "wishlist" ? 1 : 0), likes = d.likes + (v > 0 ? 1 : 0), dislikes = d.dislikes + (v < 0 ? 1 : 0);
  const score = 3 * wish + likes - dislikes;
  const level = heatCuts().filter(t => score >= t).length;      // ranked against every car: 0 (ember) .. 5 (roaring)
  const now = Date.now(), mine = hype.log.filter(([id, t]) => id === c.id && now - t < SURGE_DAYS * 864e5).reduce((n, x) => n + x[2], 0);
  const recent = d.recent + mine, people = Math.round(recent);
  const ratio = recent / Math.max(d.normal, 1.5);
  const surge = people < SURGE_MIN_PEOPLE ? 0 : ratio >= 8 ? 3 : ratio >= 4 ? 2 : ratio >= 2 ? 1 : 0;
  return { level, surge, score, wish, likes, dislikes, recent: people, surgeRatio: ratio };
}
// Flame art, colors, glow and the surge image live in heat-art.js (and assets/heat/) so they are easy to swap.
const HA = window.EMBER_HEAT_ART || {};
const FRAMES = HA.frames || [], FR_ORDER = HA.order || FRAMES.map((_, i) => i);
const FLAME_COLORS = HA.colors || ["#6b625a","#ffb627","#ff9d1f","#f9801c","#ee5f1a","#d63a14"];
document.documentElement.toggleAttribute("data-noanim", HA.animate === false);
// The drawings are defined once here and every flame just points at them; the keyframes show one drawing per step of the cycle.
if (FRAMES.length) {
  document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${FRAMES.map((f, i) => `<g id="hf${i}"><path d="${f.flame}" style="fill:var(--fo)"/><path d="${f.core}" style="fill:var(--fc)"/></g>`).join("")}</defs></svg>`);
  const p = 100 / FR_ORDER.length, st = document.createElement("style");
  st.textContent = `@keyframes frShow{0%,${(p - .01).toFixed(3)}%{opacity:1}${p.toFixed(3)}%,100%{opacity:0}}`;
  document.head.appendChild(st);
}
const [, , VW, VH] = (HA.viewBox || "0 0 300 300").split(/\s+/).map(Number);
const flameSVG = (lvl, big) => { const h = big ? [22,26,32,38,46,56][lvl] : [5,6,7.4,8.8,10.4,12][lvl], u = big ? "px" : "cqw", w = +(h * VW / VH).toFixed(2);
  const core = (HA.coreColors || [])[lvl] || "#ffd24d", glow = (HA.glow || [])[lvl], secs = (HA.seconds || [])[lvl] || 0;
  const uses = (secs ? FR_ORDER : FR_ORDER.slice(0, 1)).map((f, k, arr) => `<use class="fr" href="#hf${f}" style="--dl:${(k / arr.length).toFixed(4)}"/>`).join("");
  return `<svg class="flame f${lvl}" viewBox="${HA.viewBox || "0 0 300 300"}" style="width:${w}${u};height:${h}${u};--fo:${FLAME_COLORS[lvl]};--fc:${core}${secs ? `;--d:${secs}s` : ""}${glow ? `;--fg:${glow}` : ""}" aria-hidden="true">${uses}</svg>`; };
const surgeSVG = n => n ? `<span class="surge" title="Surging">${Array.from({length:n}, (_, i) => `<img src="${HA.surgeImg || "assets/heat/surge.svg"}" alt="" style="--i:${i}" onerror="this.remove()">`).join("")}</span>` : "";
const heatWords = h => `Heat ${h.level} of 5${h.surge ? ", surging" : ""}`;

// ---- Hunt: how hard it is to find today (1-5). Age + where it was sold + special status, with the reasons kept.
function huntOf(c) {
  if (c.special.includes("prototype")) return { level:5, why:["Never released: only a few known to exist"], score: 1e4, fill: 1 };
  const why = [], age = c.year ? Math.max(0, THIS_YEAR - c.year) : null;
  // Age: 0 points in stores, climbing steadily to 70 at 55 years (quicker in the first years, when shelves clear).
  let pts = age ? 70 * Math.pow(Math.min(age, 55) / 55, 0.6) : 0;
  if (age === null) why.push("Release year unknown");
  else if (age === 0) why.push("In stores now");
  else if (age <= 2) why.push(`Retired recently (${c.year})`);
  else if (age <= 9) why.push(`Off store shelves since about ${c.year}`);
  else if (age <= 29) why.push(`${age} years old: mostly loose or secondhand now`);
  else why.push(`Vintage: ${age} years old`);
  if (c.exclusive) { pts += 8; why.push(`Only sold at one store (${esc(c.exclusive)})`); }
  if (["RLC","Convention","Elite 64"].includes(c.productLine)) { pts += 10; why.push(c.productLine === "Convention" ? "Convention-only release" : "Club / limited release"); }
  if (c.special.includes("sth")) { pts += 20; why.push("Super Treasure Hunt: hidden in store cases"); }
  if (c.special.includes("superChase")) { pts += 20; why.push("Super Chase: hidden in store cases"); }
  else if (c.productLine === "Virtual Garage") { pts += 20; why.push("Virtual Garage: small online redemption run"); }
  else if (c.productLine === "Limited") { pts += 10; why.push("Event, employee or other small-run release"); }
  else if (c.special.includes("th")) { pts += 10; why.push("Treasure Hunt: hidden in store cases"); }
  if (c.special.includes("chase")) { pts += 12; why.push("Chase car: very small share of production"); }
  const score = Math.min(100, pts);
  return { level: Math.min(5, 1 + Math.floor(score / 20)), why, score, fill: score / 100 };
}

// Short status tag shown on cards: STH / TH / Chase / Prototype, otherwise the line.
const tagOf = c => c.special.includes("sth") ? "STH" : c.special.includes("superChase") ? "Super Chase" : c.special.includes("th") ? "TH" : c.special.includes("chase") ? (c.productLine === "RLC" ? "RLC" : "Chase")
  : c.special.includes("prototype") ? "Prototype" : c.productLine;
// Diamonds: 5 slots, each filled by quarters (4.25 = four full + a quarter). Color by whole diamonds; prototypes shimmer.
const pips = c => `<span class="pips" title="${c.dia} of 5 diamonds">${Array.from({length:5}, (_, i) => {
  const f = Math.max(0, Math.min(1, c.dia - i)) * 100;
  return `<i style="background:linear-gradient(to bottom right, var(--dc) ${f}%, #3b3631 ${f}%)"></i>`; }).join("")}</span>`;
const ageBar = c => { const h = huntOf(c), a = ageOf(c);
  return `<span class="agebar" title="Hunt ${h.level} of 5${a != null ? ` · ${a} years old` : ""}"><i style="width:${Math.max(8, Math.round(h.fill * 100))}%;background:${huntColor(h.fill)}"></i></span>`; };
const rarityBlock = c => `<span class="dia" style="--dc:${DIA_COLORS[Math.floor(c.dia)]}">${pips(c)}${ageBar(c)}</span>`;
const dl = rows => rows.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
const garage = () => coll.garages.find(g => g.id === coll.active) || coll.garages[0];
const entry = c => garage().items[c.id];
// ---- Your ONE online garage: what friends, teams, communities and rankings see. (More than one is a paid-tier idea for later.)
// It is not a copy: it is every verified car from ALL your offline garages, minus the ones you keep offline. A car counts once.
// Auto-sync on = verified cars and wishlist go online by themselves. Off = you add them one by one. on / off = your own choices, by car id.
const net = () => { if (!coll.online) coll.online = { sync:true, on:{}, off:{} }; return coll.online; };
function mineAll() {      // { carId: "garage" | "wishlist" } over all garages: verified cars you own, else wishlist. Unverified cars never go online.
  const out = {}, owned = {};
  coll.garages.forEach(g => Object.entries(g.items).forEach(([id, it]) => { if (!byId[id]) return; if (it.status === "garage") { owned[id] = 1; if (it.verified) out[id] = "garage"; } else if (!out[id]) out[id] = "wishlist"; }));
  Object.keys(out).forEach(id => { if (out[id] === "wishlist" && owned[id]) delete out[id]; });
  return out;
}
const onlineNow = id => { const o = net(); return o.sync ? !o.off[id] : !!o.on[id]; };
const onlineIds = st => { const all = mineAll(); return Object.keys(all).filter(id => all[id] === st && onlineNow(id)); };
function setOnline(id, yes) { const o = net(); if (yes) { o.on[id] = 1; delete o.off[id]; } else { delete o.on[id]; o.off[id] = 1; } }
function setSync(yes) { const o = net(); if (o.sync && !yes) { o.on = {}; Object.keys(mineAll()).filter(id => !o.off[id]).forEach(id => { o.on[id] = 1; }); } o.sync = yes; }      // switching off keeps what is online now
const addedOn = id => coll.garages.reduce((t, g) => { const it = g.items[id]; return it && it.added && (!t || it.added < t) ? it.added : t; }, 0);
const realItems = g => Object.keys(g.items).filter(id => byId[id]).map(id => g.items[id]);      // only cars that exist in the catalog
const press = (c, st) => `aria-pressed="${!!(entry(c) && entry(c).status === st)}"`;
// "How many you have", with - and + for carded and loose. The last copy is removed with the Garage button.
function copiesRow(c) {
  const e = entry(c); if (!e || e.status !== "garage") return ""; const n = copiesOf(e), total = n.carded + n.loose;
  return `<div class="copies"><span class="muted">How many you have</span>${[["carded", "Carded"], ["loose", "Loose"]].map(([k, t]) => `<span class="copy">${t}<button class="pill-btn" data-copy="${k}" data-by="-1" data-id="${c.id}" aria-label="One less ${t.toLowerCase()}" ${n[k] && total > 1 ? "" : "disabled"}>−</button><b>${n[k]}</b><button class="pill-btn" data-copy="${k}" data-by="1" data-id="${c.id}" aria-label="One more ${t.toLowerCase()}">+</button></span>`).join("")}</div>`;
}
function addCopy(id, kind, by) {
  const it = garage().items[id]; if (!it || it.status !== "garage") return; const n = { ...copiesOf(it) };
  n[kind] = Math.max(0, n[kind] + by); if (!(n.carded + n.loose)) return;
  it.copies = n; save(); render();
}

// Sheen layers for a card: the CSS foil and/or your drawn image, each behind its own switch in ASSETS.foils.
// A card can have two: its status sheen (STH/TH/...) and an age sheen.
function foilLayers(c) {
  const special = ["prototype", "sth", "chase", "th"].find(x => c.special.includes(x)) || (c.special.includes("superChase") || c.productLine === "Virtual Garage" ? "sth" : undefined);   // Super Chase uses the STH sheen   // Virtual Garage counts like an STH
  const age = plainProto(c) ? null : (ageTier(c.year, c.brand) || {}).sheen;
  // Each bonus has its own effect, so they stack: age = glint from the top, status = slanted sweep, limited = sparkles.
  return [age, special].filter(Boolean).map(k => oneFoil(c, k, !!(age && special))).join("") + sparkles(c);
}
function oneFoil(c, k, duo) {        // duo = the card has two sheens: same 8 s loop and start, so they alternate
  const F = ASSETS.foils || {}, f = F[k] || {}, sp = duo ? 8 : f.speed || 4, two = duo ? " duo" : "";
  const d = `--d:-${(h32(c.id, 11) * sp).toFixed(2)}s`;              // each card starts at its own point in the loop
  const isAge = k === "early" || k === "late" || k === "vintage";
  let out = F.css !== false ? `<div class="foil${isAge ? " glint" : ""}${two}" data-k="${k}" style="${d}"><i style="${d}"></i></div>` : "";
  if (F.drawn && f.file && artOk(f.file)) {
    const url = `url('${esc(f.file)}')`, blend = `mix-blend-mode:${f.blend || "screen"}`;
    out += f.motion === "fall" ? `<div class="foil-art fall${two}" style="${blend}"><i style="background-image:${url};--sp:${sp}s;${d}"></i></div>`
         : f.motion === "slide" ? `<div class="foil-art${two}" style="${blend}"><i style="background-image:${url};--sp:${sp}s;${d}"></i></div>`
         : f.motion === "cycle" ? `<div class="foil-art cycle" style="background-image:${url};${blend};--sp:${sp}s;animation-delay:-${(h32(c.id, 12) * sp).toFixed(2)}s"></div>`
         : `<div class="foil-art" style="background-image:${url};${blend}"></div>`;
  }
  return out;
}
// Which age look a card gets: a sheen tier, or a still trim for 20+ ("y20") and 10+ ("y10") year old releases.
const plainProto = c => c.special.includes("prototype") && !ASSETS.prototypeExtras;
const ageMark = c => { const t = ageTier(c.year, c.brand); return !t || plainProto(c) ? "" : t.sheen || (t.bonus >= 0.5 ? "y20" : "y10"); };
// How limited was this release? 0 = not, 1 = limited, 2 = very limited (a small known run, or a convention car).
function limitedLevel(c) {
  if (c.special.includes("prototype")) return ASSETS.prototypeExtras ? 2 : 0;   // unreleased = as limited as it gets
  const why = c.diaWhy || [], run = why.map(w => /^Only ([\d,]+) made/.exec(w)).find(Boolean);
  if (c.productLine === "Convention" || (run && +run[1].replace(/,/g, "") <= 5000)) return 2;
  return run || ["RLC", "Elite 64"].includes(c.productLine) || why.some(w => /^(Noted as rare|Rare |Short-run)/.test(w)) ? 1 : 0;
}
function sparkles(c) {
  const n = [0, 4, 7][limitedLevel(c)];
  if (!n) return "";
  return `<div class="foil spark" data-k="limited">${Array.from({length:n}, (_, i) => {      // spread down the two sides, clear of the car
    const x = (i % 2 ? 78 : 8) + h32(c.id, 20 + i) * 14, y = 6 + (i + h32(c.id, 40 + i)) * (56 / n);   // stay above the text
    return `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--d:-${(h32(c.id, 60 + i) * 3).toFixed(2)}s"></i>`; }).join("")}</div>`;
}
// Which of your sheen images exist? Each one found hides the matching code sheen.
if (ASSETS.foils && ASSETS.foils.drawn && ASSETS.foils.replace && typeof Image === "function")
  Object.entries(ASSETS.foils).forEach(([k, f]) => { if (!f || !f.file || !artOk(f.file)) return;
    const img = new Image(); img.onload = () => document.documentElement.classList.add("art-" + k); img.src = f.file; });
// Only cards on screen animate their sheen; the big card in the popup always does.
const foilWatch = "IntersectionObserver" in window
  ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("live", e.isIntersecting)), { rootMargin: "100px" }) : null;
function watchFoils(root = document) {
  root.querySelectorAll(".card:not([data-fw])").forEach(card => {
    card.dataset.fw = "1";
    if (!card.querySelector(".foil, .foil-art")) return;
    if (!foilWatch || card.closest("#stage")) card.classList.add("live"); else foilWatch.observe(card);
  });
}
new MutationObserver(() => watchFoils()).observe(document.body, { childList: true, subtree: true });

const glowOf = (c, h) => { const G = ASSETS.glows || {};
  return G.prototype && c.special.includes("prototype") ? "prototype" : G.chase && c.special.includes("chase") ? "chase" : G.surge && h.surge ? "surge" : ""; };

// Finish only when the color name doesn't already say it ("Spectraflame Dark Blue" needs no extra "Spectraflame").
const colorFinish = c => [c.color !== "Unspecified" ? c.color : "", c.finish !== "Standard" && !c.color.toLowerCase().includes(c.finish.toLowerCase()) ? c.finish : ""].filter(Boolean).join(" · ");
const bodySlug = b => String(b).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const badge = (src, title) => !artOk(src) ? `<span class="bdg none" title="${esc(title)}"></span>` : `<span class="bdg" title="${esc(title)}"><img src="${src}" alt="" onerror="this.parentNode.classList.add('none');this.remove()"></span>`;
// Store badge (assets/stores/<file>.png). Goes by the release's exclusive tag, else a store named in its series
// (store-only multipacks and playsets). Wiki notes are NOT used: they often mention a store for some other version.
const STORES = [
  ["walmart", "Walmart", /wal[- ]?mart/i], ["target", "Target", /\btarget\b/i], ["dollar-tree", "Dollar Tree / Family Dollar", /dollar tree|family dollar/i],
  ["dollar-general", "Dollar General", /dollar general/i], ["7-eleven", "7-Eleven", /7[- ]?eleven/i], ["kroger", "Kroger", /kroger/i],
  ["kmart", "Kmart", /k[- ]?mart/i], ["toys-r-us", "Toys R Us", /toys ?\W?r\W? ?us/i], ["walgreens", "Walgreens", /walgreens/i],
  ["other-store", "Store exclusive", /(amazon|costco|meijer|fred meyer) exclusive/i]
];
// One-off badges by toy # (not a store exclusive, but worth marking).
const SPECIAL_BADGES = { JMF50:["arizona-tea", "Arizona Iced Tea"] };
const storeOf = c => SPECIAL_BADGES[c.toyNum] || STORES.find(s => s[2].test(c.exclusive)) || STORES.find(s => s[2].test(c.series));
const storeHTML = c => { const s = storeOf(c); return s ? `<div class="bdgs stores">${badge(`assets/stores/${s[0]}.png`, s[1])}</div>` : ""; };
// Mini-set series (miniset-groups.js): the same series across years, packs and spellings is ONE group with one symbol. The letters show until the picture is there.
const MINI = { strip:window.EMBER_MINI_STRIP || [], same:window.EMBER_MINI_SAME || [], move:window.EMBER_MINI_MOVE || {}, pic:window.EMBER_MINI_PICTURE || {}, also:window.EMBER_MINI_ALSO || [], rule:window.EMBER_MINI_RULE || { big:50, small:15, since:2020 } };
const FIRST = MINI.same[0], GROUPS = [], groupBy = {}, setGroup = new Map(), noArt = new Set();
const miniSlug = k => k.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function seriesOf(k) {      // "HW Showroom: Muscle Mania" -> "Muscle Mania"
  const m = MINI.move[k], x = m ? MINI.same.find(y => y.name === m) || { name:m } : MINI.same.find(y => y.rx.test(k)); if (x) return x;
  let n = k; MINI.strip.forEach(rx => { const t = n.replace(rx, "").trim(); if (t.length > 2) n = t; }); return { name:n };
}
(function groupSets() {
  const sets = new Map(), fams = new Map(), key = n => miniSlug(n).replace(/^(hw|hot-wheels)-/, "").replace(/-/g, "").replace(/s$/, "");
  CATALOG.forEach(c => { if (!c.miniKey) return; const s = sets.get(c.miniKey) || { n:0, to:0 }; s.n++; s.to = Math.max(s.to, +c.year || 0); sets.set(c.miniKey, s); });
  sets.forEach((s, k) => { const x = seriesOf(k), id = key(x.name), f = fams.get(id) || { names:{}, n:0, to:0, sets:[], plain:false, short:"" }; f.names[x.name] = (f.names[x.name] || 0) + s.n; f.n += s.n; f.to = Math.max(f.to, s.to); f.sets.push(k); if (x.plain) f.plain = true; if (x.short) f.short = x.short; fams.set(id, f); });
  const other = { file:"other-sets", name:"Small and one-time sets", short:"", plain:true };
  fams.forEach(f => {
    const name = Object.entries(f.names).sort((a, b) => b[1] - a[1])[0][0], draw = !f.plain && (f.n >= MINI.rule.big || (f.n >= MINI.rule.small && f.to >= MINI.rule.since) || MINI.also.includes(name));
    const words = name.replace(/^(HW|Hot Wheels) /, "").replace(/['\u2019]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean);
    const g = !draw && f.n < 10 ? other : { file:miniSlug(name), pic:MINI.pic[name] || miniSlug(name), name, short:f.short || (words.length > 1 ? words.slice(0, 4).map(w => w[0]).join("") : (words[0] || "?").slice(0, 3)).toUpperCase(), plain:!draw };
    if (!groupBy[g.file]) { groupBy[g.file] = g; GROUPS.push(g); } f.sets.forEach(k => setGroup.set(k, g));
  });
})();
const groupOfSet = k => setGroup.get(k), groupOf = c => !c.miniKey ? null : FIRST && FIRST.rx.test(c.series) ? groupBy[miniSlug(FIRST.name)] : groupOfSet(c.miniKey);
const groupArt = g => `<b${g.short.length > 3 ? ' class="s4"' : ""}>${esc(g.short)}</b>${noArt.has(g.pic) || !artOk(`assets/minisets/${g.pic}.png`) ? "" : `<img src="assets/minisets/${g.pic}.png" alt="" onload="this.previousElementSibling.remove()" onerror="noArt.add('${g.pic}');this.remove()">`}`;
const miniBadge = c => { const g = groupOf(c); return g && !g.plain ? `<span class="bdg fr" title="${esc(`${g.name}: ${c.miniKey}`)}">${groupArt(g)}</span>` : ""; };
const badgesHTML = c => `<div class="bdgs">${miniBadge(c)}${badge(`assets/bodies/${bodySlug(c.body)}.png`, c.body)}</div>`;
// Look-alikes: releases whose card would otherwise read the same. They also show their series / event (and store exclusive).
const faceOf0 = c => [nameOf(c), c.variant, c.year, c.color, c.caseLetter, tagOf(c)].join("|");
const FACE_OF = new Map(), faceOf = c => { let f = FACE_OF.get(c); if (f === undefined) FACE_OF.set(c, f = faceOf0(c)); return f; };
let FACES = null;
function twinLine(c) {
  if (!FACES) { FACES = new Map(); CATALOG.forEach(x => { const k = faceOf(x); FACES.set(k, (FACES.get(k) || 0) + 1); }); }
  if (FACES.get(faceOf(c)) < 2) return "";
  const pos = /^(\d+)\/(\d+)$/.exec(c.seriesPosition || ""), series = c.series ? c.series + (pos ? `, car ${pos[1]} of ${pos[2]}` : c.seriesPosition ? ` ${c.seriesPosition}` : "") : "";
  return [series, c.exclusive].filter(Boolean).join(" · ");
}
// One short note under the name helps tell look-alikes apart (like "Half cage"). A named remark such as "Backside Blue" wins,
// then a colored part (roof...), then the first detail that differs. Everything else is in the car's details.
const partList = c => Object.entries(c.parts || {}).map(([k, v]) => [k.charAt(0).toUpperCase() + k.slice(1), v]);
const STOP = new Set(["on", "and", "with", "the", "of", "a", "an", "in", "&", "side", "sides"]);
const words = v => String(v || "").replace(/[,;:'"()]/g, " ").split(/\s+/).filter(Boolean);
const brief = v => words(v).slice(0, 3).join(" ");
// Paint details are long descriptions: keep the first words that the other look-alikes don't all have.
function stampNotes(list, take) {
  const sets = list.map(c => new Set(words(c.tampo).map(w => w.toLowerCase())));
  const common = new Set([...sets[0]].filter(w => sets.every(s => s.has(w))));
  return list.map(c => {
    if (!c.tampo) return "No stamp";
    const all = words(c.tampo), own = [];
    all.forEach((w, i) => { if (!common.has(w.toLowerCase()) && !STOP.has(w.toLowerCase())) own.push(i); });
    if (!own.length) return "Simpler stamp";
    const pick = own.slice(0, take);
    if (pick.length === 1) { const next = all[pick[0] + 1]; if (next && !STOP.has(next.toLowerCase())) pick.push(pick[0] + 1); }
    const out = pick.map(i => all[i]).join(" ");
    return /stamp$/i.test(out) ? out : `${out} stamp`;
  });
}
const NOTE_FIELDS = [      // tried in this order when two split the group equally well
  list => list.map(c => c.wheels ? `${brief(c.wheels)} wheels` : ""),
  list => stampNotes(list, 2),
  list => stampNotes(list, 3),
  list => list.map(c => c.windowColor ? `${brief(c.windowColor).replace(/ tint$/i, "")} windows` : ""),
  list => list.map(c => c.interiorColor ? `${brief(c.interiorColor)} interior` : ""),
  list => list.map(c => c.baseColor || c.baseMaterial ? `${brief([c.baseColor, c.baseMaterial].filter(Boolean).join(" "))} base` : ""),
  list => list.map(c => c.country ? `Made in ${brief(c.country)}` : ""),
  list => list.map(c => /version|variation/i.test(c.section) ? brief(c.section.replace(/\b(versions?|variations?)\b/ig, "")) : ""),
  list => list.map(c => c.notes && words(c.notes).length <= 3 ? words(c.notes).join(" ") : ""),      // a short catalog remark, like "Backside Blue"
  list => list.map(c => c.toyNum ? `#${c.toyNum}` : "")
];
// "roof color: Black" -> "Black roof"; "stickers: White ..." -> "White ... stickers". One column for each part any of them has.
function partNotes(list) {
  return [...new Set(list.flatMap(c => Object.keys(c.parts || {})))].map(k => {
    const part = k.replace(/\b(colors?|types?)\b/g, "").replace(/\s+/g, " ").trim();
    return list.map(c => { const v = c.parts && c.parts[k]; return v ? `${brief(v)} ${part}`.trim() : ""; });
  });
}
let TWIN_GROUPS = null; const TWIN_NOTES = new Map();
// Look-alike groups are found once; a group's notes are only worked out when one of its cars is drawn (start-up stays fast).
function twinGroupOf(c) {
  twinLine(c); if (FACES.get(faceOf(c)) < 2) return [c];      // no look-alike: nothing to tell apart
  if (!TWIN_GROUPS) { TWIN_GROUPS = new Map(); CATALOG.forEach(x => { if (FACES.get(faceOf(x)) < 2) return; const k = faceOf(x) + "|" + twinLine(x); const g = TWIN_GROUPS.get(k); if (g) g.push(x); else TWIN_GROUPS.set(k, [x]); }); }
  return TWIN_GROUPS.get(faceOf(c) + "|" + twinLine(c)) || [c];
}
function buildTwinNotes(list) {
  if (list.length < 2) { list.forEach(c => TWIN_NOTES.set(c.id, [])); return; }
  const remark = c => c.notes && words(c.notes).length <= 3 ? words(c.notes).join(" ") : "";
  const cols = [...partNotes(list), ...NOTE_FIELDS.map(f => f(list))].filter(col => new Set(col).size > 1);      // only what differs, parts first
  list.forEach((c, j) => {
    const name = remark(c), own = name && list.filter(x => remark(x) === name).length === 1;
    const note = own ? name : (cols.find(col => col[j]) || [])[j];
    TWIN_NOTES.set(c.id, note ? [note] : []);
  });
}
const twinNotes = c => { if (!TWIN_NOTES.has(c.id)) buildTwinNotes(twinGroupOf(c)); return TWIN_NOTES.get(c.id) || []; };
// Worn on weekly boards this season (social/season.js): a tire on the card, −1 or ½.
const wornMark = c => { const l = window.SOC_SEASON && SOC_SEASON.wornLevel && window.SOC_PICK ? SOC_SEASON.wornLevel(c.id) : 0; return l ? SOC_PICK.tire(l) : ""; };
function cardHTML(c, pinned) {
  const e = entry(c), h = heatOf(c), flag = ASSETS.flags[c.origin];
  const status = e ? (e.status === "garage" ? `<span class="stat g">${e.verified ? "✓ Verified" : "In garage"}${copyCount(e) > 1 ? ` ×${copyCount(e)}` : ""}</span>` : '<span class="stat w">Wishlist</span>') : "";
  const lineTag = tagOf(c), twin = twinLine(c);
  return `<article class="card" data-id="${c.id}" data-family="${c.family}" data-line="${esc(c.productLine)}" data-rank="${c.rank}" data-special="${c.special.join(" ")}" data-age="${ageMark(c)}" data-glow="${glowOf(c, h)}" data-status="${e ? e.status : "none"}" ${pinned ? "" : 'tabindex="0" role="button"'} aria-pressed="${c.id === state.mainId}" aria-label="${nameOf(c)}, ${esc(c.line)}, ${lineTag}, ${c.dia} of 5 diamonds, ${heatWords(h)}">
    <div class="in">
      <div class="art">${artOk(ASSETS.silhouettes[c.silhouette]) ? `<img class="sil" src="${ASSETS.silhouettes[c.silhouette]}" alt="" onerror="hide(this)">` : ""}${photoHTML(c)}<div class="sheen"></div>
        ${flag ? `<img class="flag" src="${flag}" alt="${COUNTRY[c.origin] || c.origin}" title="${COUNTRY[c.origin] || c.origin}" onerror="hide(this)">` : ""}${status}${wornMark(c)}${badgesHTML(c)}${storeHTML(c)}</div>
      <div class="info">
        <div class="nm">${nameOf(c)}${c.variant ? `<span class="var">${c.variant}</span>` : ""}${twinNotes(c).length ? `<span class="var tnote">${esc(twinNotes(c).join(" · "))}</span>` : ""}</div>
        <div class="sub">${esc([c.year, c.color !== "Unspecified" ? c.color : ""].filter(Boolean).join(" · "))}${c.caseLetter ? ` · <span style="white-space:nowrap">Case ${c.caseLetter}</span>` : ""}</div>${twin ? `<div class="evt">${esc(twin)}</div>` : ""}
        <div class="meta"><span class="lt"><span class="ltag">${esc(lineTag)}</span>${rarityBlock(c)}</span><span class="hype" title="${heatWords(h)}">${flameSVG(h.level)}${surgeSVG(h.surge)}</span></div>
      </div>
    </div>
    ${artOk(ASSETS.frames[c.family]) ? `<img class="frame" src="${ASSETS.frames[c.family]}" alt="" onerror="hide(this)">` : ""}${foilLayers(c)}
  </article>`;
}
const tileInner = c => `${cardHTML(c)}${state.view === "collection" && needsPic(c) ? '<span class="needpic">Needs a picture</span>' : ""}<div class="tact">
  <button data-set="garage" data-id="${c.id}" ${press(c, "garage")}>Garage</button>
  <button data-set="wishlist" data-id="${c.id}" ${press(c, "wishlist")}>Wishlist</button></div>`;
const tile = c => `<div class="tile">${tileInner(c)}</div>`;
const grid = (cars, msg) => cars.length ? cars.map(tile).join("") : `<div class="empty">${msg}</div>`;
// ---- Catalog cards drawn only near the screen ----
// The page keeps all its places, in order (the random mix is fixed when the page is made), so a place always shows the same car.
// A place gets its card and pictures when it comes within about one screen, and is emptied (keeping its size) when it goes further away.
let lazyIO = null;
const LAZY_NEAR = "120% 0px";      // how far off screen a card is still drawn
// The size of a drawn place, from its own content (a row stretches every place to its tallest one, so the place's own height can't be trusted).
const ownHeight = t => { const k = t.lastElementChild; return k ? Math.round(k.getBoundingClientRect().bottom - t.getBoundingClientRect().top) : 0; };
function sizeFrom(t, v, box = t.parentElement) { if (!box || box.style.getPropertyValue(v)) return; const h = ownHeight(t); if (h) box.style.setProperty(v, h + "px"); }
function fillT(t) { if (t.dataset.on) return; const c = byId[t.dataset.lazy]; if (!c) return; t.innerHTML = tileInner(c); t.dataset.on = "1"; t.style.height = ""; sizeFrom(t, "--lazyh"); }
function emptyT(t) { if (!t.dataset.on) return; t.innerHTML = ""; delete t.dataset.on; }
function lazyGrid(el, cars, msg) {
  if (lazyIO) { lazyIO.disconnect(); lazyIO = null; }
  if (!cars.length || !("IntersectionObserver" in window)) { el.innerHTML = grid(cars, msg); return; }
  el.innerHTML = cars.map(c => `<div class="tile lazyt" data-lazy="${c.id}"></div>`).join("");
  const slots = [...el.children];
  slots.slice(0, 8).forEach(fillT);                                   // the first rows right away, and their size for the rest
  el.style.removeProperty("--lazyh"); sizeFrom(slots[0], "--lazyh");
  lazyIO = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? fillT(e.target) : emptyT(e.target)), { rootMargin:LAZY_NEAR });
  slots.forEach(t => lazyIO.observe(t));
}
const inGarage = st => { const items = garage().items; return Object.keys(items).filter(id => items[id].status === st).map(id => byId[id]).filter(Boolean); };

const PAGE = 60;
// What the top number of the catalog count means. Switch to "verified" once verification photos exist.
const TALLY = "garage";
const TALLY_TEST = TALLY === "verified" ? c => { const e = entry(c); return !!(e && e.status === "garage" && e.verified); }
                                        : c => { const e = entry(c); return !!(e && e.status === "garage"); };
const TALLY_LABEL = TALLY === "verified" ? "verified in your garage" : "in your garage";
const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// Rarity filter: "from-to" diamonds. The top end is NOT included (4-5 means 4 <= x < 5), so each car is in exactly one range. "5-5" = only 5.
const DIA_RANGES = ["5-5", "4-5", "3-4", "2-3", "1-2", "0-1"];
const diaLabel = r => r === "5-5" ? "Only 5 diamonds" : `${r[0]} to ${r[0]}.75 diamonds`;
let picF = "";      // developer only: "none" = needs its own picture, "own" = has one
function filterCatalog() {
  const dias = state.dias ? state.dias.split("-").map(Number) : null;
  return EMBER_SEARCH.find(state.q, CATALOG.filter(c =>
    (!state.brand || c.brand === state.brand) && (!state.make || c.make === state.make) && (!state.model || !state.make || EMBER_MODELS.of(c) === state.model) && (!state.rarity || (state.rarity === "none" ? !c.special.length : c.special.includes(state.rarity))) && (!state.pline || c.productLine === state.pline) && (!state.body || c.body === state.body) &&
    (!state.color || c.colorFamily === state.color) && (!state.finish || c.finish === state.finish) &&
    (!state.year || String(c.year) === state.year) && (!dias || (c.dia >= dias[0] && (c.dia < dias[1] || dias[0] === dias[1]))) &&
    (!state.carDec || (state.carDec === "none" ? !c.carYear : c.carYear && Math.floor(c.carYear / 10) * 10 === +state.carDec)) &&
    (!state.caseF || (state.caseF === "none" ? !c.caseLetter && c.brand === "Hot Wheels" && c.productLine === "Mainline" && c.colNumber && c.year >= 2010 : c.caseLetter === state.caseF || c.alsoInCases.includes(state.caseF))) &&
    (!state.mini || c.miniKey === state.mini) && (!state.mgroup || (groupOf(c) || {}).file === state.mgroup) && (!DEV || !picF || (picF === "none") === needsPic(c))));
}

// Sorting. "" keeps the catalog's own order (year, series, name). Collector # breaks ties; cars without one go last.
const CASE_ORDER = (window.EMBER_META && EMBER_META.caseLetters) || [..."ABCDEFGHJKLMNPQ"];
const colKey = c => c.colNumber ?? 1e6;
const caseKey = c => c.caseLetter ? CASE_ORDER.indexOf(c.caseLetter) : 99;          // "No case yet" last in each year
const yearKey = c => +c.year || 0;
const SORTS = {
  yearNew: (a, b) => yearKey(b) - yearKey(a) || colKey(a) - colKey(b),
  yearOld: (a, b) => (yearKey(a) || 1e4) - (yearKey(b) || 1e4) || colKey(a) - colKey(b),   // no year goes last
  case: (a, b) => yearKey(b) - yearKey(a) || caseKey(a) - caseKey(b) || colKey(a) - colKey(b),
  name: (a, b) => nameKey(a).localeCompare(nameKey(b)) || yearKey(a) - yearKey(b),
};
// Gradient sorts: by the full score, highest first, not just hot / not hot.
const SCORE_SORTS = {
  heat: c => heatOf(c).score,
  surge: c => { const h = heatOf(c); return h.surgeRatio * Math.min(1, h.recent / SURGE_MIN_PEOPLE); },
  hunt: c => huntOf(c).score,
  value: c => EMBER_PRICE.worth(c) ?? -1,         // price (estimate), highest first; cars with no price go last
  // Prototypes, then diamonds; age only breaks ties, so it must stay smaller than one quarter-diamond step (250 here).
  rare: c => rareRank(c) * 1000 + Math.min(ageOf(c) || 0, 200),
  rareLow: c => -(rareRank(c) * 1000 + Math.min(ageOf(c) || 0, 200)),
};
const nameKey = c => (c.casting || "").replace(/^['’]/, "").toLowerCase();
// Default sort = a random mix. The order comes from a per-visit seed, so paging and filtering stay consistent while you browse,
// and a fresh seed is drawn on load, when you come back to the Catalog tab, and on Shuffle / Reset. Typed searches show the best match first (search.js).
let shuffleSeed = Math.floor(Math.random() * 2147483647);
const reshuffle = () => { shuffleSeed = Math.floor(Math.random() * 2147483647); state.page = 0; };
if (!state.sort && !state.q) state.page = 0;
// A seeded shuffle: the same list and seed always give the same order, so paging stays put. Much quicker than sorting 38,000 cars.
function shuffled(list, seed) {
  const out = list.slice(); let x = (seed >>> 0) || 1;
  for (let i = out.length - 1; i > 0; i--) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; const j = x % (i + 1), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
const sortCars = cars => {
  if (!state.sort) {
    if (state.q) return cars;
    return shuffled(cars, shuffleSeed);
  }
  if (SCORE_SORTS[state.sort]) { const f = SCORE_SORTS[state.sort], k = new Map(cars.map(c => [c, f(c)])); return cars.slice().sort((a, b) => k.get(b) - k.get(a)); }
  return SORTS[state.sort] ? cars.slice().sort(SORTS[state.sort]) : cars;
};   // sort is stable, so ties keep catalog order

// ---- Mini catalogs. Built from your garage + wishlist; Trending / Most wanted use Heat and Surge.
// Friends and groups need accounts, so that shelf is a labeled demo for now.
const EXOTIC = new Set(["Ferrari","Lamborghini","McLaren","Pagani","Koenigsegg","Bugatti","Aston Martin","Maserati","Lotus"]);
const SHELF_MAX = 18;
let shelfKey = "";
// Shelves change with time: your taste shelves every day, the hype and heat shelves every HOT_HOURS.
const HOT_HOURS = 4;
const daySlot = () => { const d = new Date(); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5); };
const hotSlot = () => Math.floor(Date.now() / (HOT_HOURS * 36e5));
const mix = (cars, seed, n = SHELF_MAX) => cars.map(c => [c, h32(c.id, seed)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]);
function shelvesFor() {
  const mine = Object.keys(garage().items).map(id => byId[id]).filter(Boolean);
  const wished = mine.filter(c => garage().items[c.id].status === "wishlist");
  const own = new Set(Object.keys(garage().items));
  const pool = c => !own.has(c.id);
  const day = daySlot(), slot = hotSlot();
  const hottest = (cars, n) => cars.map(c => [c, heatOf(c).score]).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, n);
  const daily = cars => mix(hottest(cars, SHELF_MAX * 4), 1000 + day % 9000);        // a different handful of the good ones each day
  const often = cars => mix(cars, 20000 + slot % 9000);
  const top = key => { const n = {}; mine.forEach(c => { const k = key(c); if (k) n[k] = (n[k] || 0) + 1; }); return Object.entries(n).sort((a, b) => b[1] - a[1]); };
  const uniq = cars => [...new Map(cars.filter(c => c && pool(c)).map(c => [c.id, c])).values()];
  const out = [], NEW = "New picks every day", HOT = `Changes every ${HOT_HOURS} hours`;
  const add = (title, why, cars, demo) => { if (cars.length) out.push({ title, why, cars, demo }); };
  if (mine.length) {
    const [cc, ccN] = top(c => c.origin)[0] || [];
    if (cc) add(`${ADJ[cc] || cc} cars`, `You have ${ccN} ${(ADJ[cc] || cc).replace(/ \(.*\)/, "")} ${ccN === 1 ? "car" : "cars"} in your garage and wishlist · ${NEW}`, daily(CATALOG.filter(c => pool(c) && c.origin === cc && c.year >= THIS_YEAR - 3)));
    const [mk, mkN] = top(c => c.make !== "Fantasy" && c.make !== "Unknown" ? c.make : "")[0] || [];
    if (mk) add(`More ${mk}`, `${mkN} ${mk} ${mkN === 1 ? "car" : "cars"} in your garage and wishlist · ${NEW}`, daily(CATALOG.filter(c => pool(c) && c.make === mk)));
    if (wished.length) { const casts = new Set(wished.map(c => c.castingId)), pairs = new Set(wished.filter(c => c.make !== "Fantasy").map(c => c.make + "|" + c.body));
      add("Like your wishlist", `Other versions and close matches of cars you want · ${NEW}`, mix(uniq(CATALOG.filter(c => casts.has(c.castingId) || pairs.has(c.make + "|" + c.body))), 3000 + day % 9000)); }
    const ex = mine.filter(c => EXOTIC.has(c.make)).length;
    if (ex) add("Exotics", `You have ${ex} exotic ${ex === 1 ? "car" : "cars"} · ${NEW}`, daily(CATALOG.filter(c => pool(c) && EXOTIC.has(c.make))));
    const sets = top(c => c.series && c.seriesPosition && /\/\s*\d+/.test(c.seriesPosition) ? `${c.year}|${c.series}` : "");
    for (const [k, n] of sets) {
      const [y, se] = k.split("|"), all = CATALOG.filter(c => String(c.year) === y && c.series === se && c.seriesPosition && !c.special.length);
      const missing = all.filter(pool).sort((a, b) => parseInt(a.seriesPosition) - parseInt(b.seriesPosition));
      if (missing.length && missing.length < all.length) { add(`Finish the set: ${se} (${y})`, `You have ${n}, ${missing.length} to go`, missing.slice(0, SHELF_MAX)); break; }
    }
  } else {
    add(`New for ${THIS_YEAR}`, "Add cars to your garage or wishlist and these shelves start following your taste", daily(CATALOG.filter(c => c.year >= THIS_YEAR && c.productLine === "Mainline")));
    add("Exotics", `A starter shelf · ${NEW}`, daily(CATALOG.filter(c => EXOTIC.has(c.make) && c.year >= THIS_YEAR - 2)));
  }
  const X = window.SOC, T = window.SOC_SEASON && window.SOC_SEASON.T;
  if (X) {
    const team = T && T.mine();
    if (team) add(`In ${T.get(team).name}`, `Cars your teammates own that you don't · ${NEW}`, mix(uniq(T.people(team).filter(p => p !== "me").flatMap(p => X.carsOf(p))), 4000 + day % 9000), true);
    const groups = X.myIds();
    if (groups.length) { const gid = groups[day % groups.length]; add(`In ${X.grp(gid).name}`, `From your community's collection · ${NEW}`, mix(uniq(X.groupCars(gid).map(e => e.c)), 6000 + day % 9000), true); }
    add("Your friends' picks", `From friends' garages · ${NEW}`, mix(uniq(X.st().friends.flatMap(p => X.carsOf(p))), 7000 + day % 9000), true);
  }
  add("Trending now", `Getting a burst of hype · ${HOT}`, often(CATALOG.filter(c => pool(c) && heatOf(c).surge).map(c => [c, heatOf(c).surgeRatio]).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, SHELF_MAX * 4)), true);
  add("Most wanted", `Biggest flames: most wishlists and likes · ${HOT}`, often(hottest(CATALOG.filter(c => pool(c) && c.year >= THIS_YEAR - 2), SHELF_MAX * 4)), true);
  out.forEach(s => { s.next = s.why.includes(NEW) ? "day" : s.why.includes(HOT) ? "hot" : ""; });      // which countdown the shelf shows (Finish the set changes only with your cars)
  return out;
}
// The countdown next to a shelf's title: daily shelves change at midnight, the hype and heat ones every HOT_HOURS.
const nextAt = k => { if (k === "hot") return (hotSlot() + 1) * HOT_HOURS * 36e5; const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };
const nextText = k => { const m = Math.max(1, Math.ceil((nextAt(k) - Date.now()) / 6e4)), h = Math.floor(m / 60); return `New in ${h ? `${h}h ${m % 60}m` : `${m}m`}`; };
let shelfSlots = "";
setInterval(() => { const now = daySlot() + ":" + hotSlot(); if (shelfSlots && now !== shelfSlots && state.view === "catalog") rShelves(); shelfSlots = now;
  document.querySelectorAll("#shelves [data-next]").forEach(e => { e.textContent = nextText(e.dataset.next); }); }, 30000);
function rShelves() {
  $("#shelfToggle").textContent = state.shelvesOn === false ? "Show" : "Hide";
  if (state.shelvesOn === false) { $("#shelves").innerHTML = ""; shelfKey = ""; return; }
  const X = window.SOC, T = window.SOC_SEASON && window.SOC_SEASON.T;
  const key = JSON.stringify([coll.active, garage().items, hype.votes, daySlot(), hotSlot(), T && T.mine(), X && X.myIds(), X && X.st().friends]);
  if (key === shelfKey) return;                                  // rebuild when your cars, team or groups change, or time moves on
  shelfKey = key;
  $("#shelves").innerHTML = shelvesFor().map(s => `<section class="shelf"><h3>${esc(s.title)}${s.demo ? '<span class="demo-tag">demo</span>' : ""}${s.next ? `<span class="shelfnext" data-next="${s.next}">${nextText(s.next)}</span>` : ""}</h3>
    <div class="srow">${s.cars.map(c => `<div class="slz" data-lazy="${c.id}"></div>`).join("")}</div></section>`).join("");
  lazyShelves();
}
// Shelves: the same as the catalog grid, sideways. A row draws only while it's near the screen; inside it, only the cards
// within about one row-width either side of what you see. Each place keeps its car, so scrolling back shows the same one.
let shelfIO = null;
function fillS(t) { if (t.dataset.on) return; const c = byId[t.dataset.lazy]; if (!c) return; t.innerHTML = cardHTML(c); t.dataset.on = "1"; sizeFrom(t, "--slzh", $("#shelves")); }
function emptyS(t) { if (!t.dataset.on) return; t.innerHTML = ""; delete t.dataset.on; }
function lazyShelves() {
  if (shelfIO) { shelfIO.disconnect(); shelfIO = null; }
  const box = $("#shelves"), rows = [...box.querySelectorAll(".srow")]; if (!rows.length) return;
  if (!("IntersectionObserver" in window)) { box.querySelectorAll(".slz").forEach(fillS); return; }
  box.style.removeProperty("--slzh"); fillS(rows[0].querySelector(".slz"));
  shelfIO = new IntersectionObserver(es => es.forEach(e => {
    const row = e.target;
    if (e.isIntersecting) { if (!row._io) { row._io = new IntersectionObserver(cs => cs.forEach(x => x.isIntersecting ? fillS(x.target) : emptyS(x.target)), { root:row, rootMargin:"0px 100%" }); row.querySelectorAll(".slz").forEach(t => row._io.observe(t)); } }
    else { if (row._io) { row._io.disconnect(); row._io = null; } row.querySelectorAll(".slz[data-on]").forEach(emptyS); }
  }), { rootMargin:LAZY_NEAR });
  rows.forEach(r => shelfIO.observe(r));
}

// The model list follows the make, and the case list follows the diecast release year.
let modelsFor = null, casesFor = null;
function fillModels() {
  const sel = $("#fModel"), mk = state.make && !["Fantasy", "Unknown"].includes(state.make) ? state.make : "";
  if (modelsFor !== mk) { modelsFor = mk; sel.length = 1; if (mk) EMBER_MODELS.in(mk).forEach(m => sel.add(new Option(m, m))); }
  sel.hidden = !mk;
  if (state.model && ![...sel.options].some(o => o.value === state.model)) state.model = "";
  sel.value = state.model || "";
}
function fillCases() {
  if (casesFor === state.year) return;
  casesFor = state.year; const n = {};
  CATALOG.forEach(c => { if (!state.year || String(c.year) === state.year) [c.caseLetter, ...c.alsoInCases].filter(Boolean).forEach(l => { n[l] = (n[l] || 0) + 1; }); });
  [...$("#fCase").options].forEach(o => { if (!o.value || o.value === "none") return; o.disabled = !n[o.value]; o.textContent = `Case ${o.value}${state.year ? (n[o.value] ? ` (${n[o.value]})` : " (none filled in yet)") : n[o.value] ? "" : " (none filled in yet)"}`; });
}
const clearFilters = () => Object.assign(state, { q:"", brand:"", body:"", make:"", model:"", rarity:"", dias:"", pline:"", color:"", finish:"", mini:"", mgroup:"", year:"", carDec:"", caseF:"", sort:"", page:0 });

let catPages = 1;
const PAGER_HTML = `<button class="pill-btn" data-pg="first" aria-label="First page">«<span class="w"> First</span></button>
  <button class="pill-btn" data-pg="-5" aria-label="Back 5 pages">−5</button>
  <button class="pill-btn" data-pg="-1" aria-label="Previous page">‹<span class="w"> Prev</span></button>
  <span class="pnum"><span class="pw">Page</span> <input type="number" class="pjump" min="1" step="1" inputmode="numeric" aria-label="Go to page"> <span class="pof"></span></span>
  <button class="pill-btn" data-pg="1" aria-label="Next page"><span class="w">Next </span>›</button>
  <button class="pill-btn" data-pg="5" aria-label="Forward 5 pages">+5</button>
  <button class="pill-btn" data-pg="last" aria-label="Last page"><span class="w">Last </span>»</button>`;
$$(".pager").forEach(p => { p.innerHTML = PAGER_HTML; });
function rCatalog() {
  rShelves();
  fillModels(); fillCases();
  $("#q").value = state.q; $("#fBrand").value = state.brand; $("#fMake").value = state.make; $("#fRarity").value = state.rarity; $("#fDia").value = state.dias; $("#fLine").value = state.pline;
  $("#fBody").value = state.body; $("#fColor").value = state.color; $("#fFinish").value = state.finish; fillSets();
  $("#fYear").value = state.year; $("#fCarDec").value = state.carDec || ""; $("#fCase").value = state.caseF; $("#fSort").value = state.sort;
  const cars = sortCars(filterCatalog()), pages = Math.max(1, Math.ceil(cars.length / PAGE));
  state.page = Math.min(Math.max(0, state.page), pages - 1);
  const start = state.page * PAGE;
  // Running count for the current filters: cars of these you have / cars matching. TALLY picks what "have" means.
  const have = cars.filter(TALLY_TEST).length;
  const picked = [state.brand, state.year && "Diecast released " + state.year, state.carDec && (state.carDec === "none" ? "Model year unknown" : `Model year ${state.carDec}s`), state.pline, state.body, SPECIALS[state.rarity], state.dias && diaLabel(state.dias), state.caseF === "none" ? "Mainline, no case yet" : state.caseF && "Case " + state.caseF,
    state.color, state.finish, state.make, state.make && state.model, state.mini || state.mgroup && groupBy[state.mgroup] && groupBy[state.mgroup].name, state.q && `"${state.q}"`].filter(Boolean);
  $("#catCount").innerHTML = `<span class="num"><b>${have.toLocaleString()}</b> / ${cars.length.toLocaleString()}</span>
    <span class="what">${TALLY_LABEL} · ${picked.length ? esc(picked.join(" · ")) : "all cars"}</span>`;
  lazyGrid($("#catGrid"), cars.slice(start, start + PAGE), "No catalog entries match.");
  $$(".pager").forEach(p => {
    p.hidden = pages < 2;
    p.querySelector(".pjump").value = state.page + 1; p.querySelector(".pjump").max = pages; p.querySelector(".pof").textContent = `of ${pages.toLocaleString()}`;
    p.querySelectorAll("[data-pg]").forEach(b => { const d = b.dataset.pg;
      b.disabled = (["first", "-5", "-1"].includes(d) && state.page === 0) || (["1", "5", "last"].includes(d) && state.page >= pages - 1); });
  });
  $("#fShuffle").disabled = !!(state.sort || state.q); $("#fSort").options[0].text = state.q ? "Sort: best match" : "Sort: random mix";
  const extra = ["rarity", "dias", "pline", "finish", "carDec", "caseF", "mgroup", "mini"].filter(k => state[k]).length + (DEV && picF ? 1 : 0); $("#fPic").hidden = !DEV; $("#fPic").value = picF; $("#fMore").textContent = extra ? `More (${extra})` : "More filters";
  catPages = pages;
}

// Garage search: every word must be in the car's name, make, color, series, year or number. Not saved between visits.
let colBrand = "", colQ = "", colSort = "", colSpecial = "", colType = "", colMake = "", colKind = "", colColor = "", colYear = "";
// The garage entries behind a car: the active garage, or every garage for the online one.
const colItems = c => state.gmode === "online" ? coll.garages.map(g => g.items[c.id]).filter(Boolean) : [entry(c)].filter(Boolean);
const hasKind = (c, k) => colItems(c).some(it => copiesOf(it)[k] > 0);
const verifiedAt = c => Math.max(0, ...colItems(c).filter(it => it.verified).map(it => it.verifiedAt || it.added || 1));   // cars verified before this was recorded go by the day they were added
const kindFilter = () => state.tab === "garage" && state.gmode !== "virtual" ? colKind : "";      // a wishlist car is neither
const colMoreCount = () => [colBrand, colMake, kindFilter(), colColor, colYear].filter(Boolean).length;
const SPECIAL_ORDER = [["sth", "Super Treasure Hunt"], ["superChase", "Super Chase"], ["th", "Treasure Hunt"], ["chase", "Chase"], ["RLC", "RLC"], ["Premium", "Premium"], ["Silver Series", "Silver Series"], ["box", "Collector series"]];
const specialKey = c => ["sth", "superChase", "th", "chase"].find(k => c.special.includes(k)) || (c.boxSet ? "box" : c.productLine);
const specialRank = c => { const i = SPECIAL_ORDER.findIndex(([k]) => k === specialKey(c)); return i < 0 ? 99 : i; };
const colFind = list => EMBER_SEARCH.find(colQ, list.filter(c => (!colSpecial || specialKey(c) === colSpecial) && (!colType || c.body === colType)
  && (!colBrand || c.brand === colBrand) && (!colMake || c.make === colMake) && (!colColor || c.colorFamily === colColor) && (!colYear || String(c.year) === colYear) && (!kindFilter() || hasKind(c, kindFilter()))));
const colBusy = () => !!(colQ.trim() || colSpecial || colType || colMoreCount());
const byName = (a, b) => a.casting.localeCompare(b.casting);
const COL_SORTS = { value:(a, b) => (EMBER_PRICE.worth(b) ?? -1) - (EMBER_PRICE.worth(a) ?? -1) || byName(a, b), new:(a, b) => (+b.year || 0) - (+a.year || 0) || byName(a, b), verified:(a, b) => verifiedAt(b) - verifiedAt(a) || byName(a, b), rare:(a, b) => b.dia - a.dia || specialRank(a) - specialRank(b) || byName(a, b), special:(a, b) => specialRank(a) - specialRank(b) || b.dia - a.dia || byName(a, b), type:(a, b) => a.body.localeCompare(b.body) || b.dia - a.dia || byName(a, b), name:byName };
const colOrder = list => COL_SORTS[colSort] ? list.slice().sort(COL_SORTS[colSort]) : list;
function colMenus(list) {      // only what this garage has, with counts
  const n = (f, k) => list.filter(c => f(c) === k).length, opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(t)}</option>`;
  const types = [...new Set(list.map(c => c.body))].sort(); if (colType && !types.includes(colType)) types.push(colType);
  $("#colSpecial").innerHTML = opt("", "All cars", colSpecial) + SPECIAL_ORDER.filter(([k]) => k === colSpecial || n(specialKey, k)).map(([k, t]) => opt(k, `${t} (${n(specialKey, k)})`, colSpecial)).join("");
  $("#colType").innerHTML = opt("", "All types", colType) + types.map(t => opt(t, `${t} (${n(c => c.body, t)})`, colType)).join("");
  const menu = (id, all, get, cur, sort) => { const v = [...new Set(list.map(get).filter(Boolean).map(String))]; if (cur && !v.includes(cur)) v.push(cur);
    $(id).innerHTML = opt("", all, cur) + v.sort(sort).map(x => opt(x, `${x} (${list.filter(c => String(get(c)) === x).length})`, cur)).join(""); };
  menu("#colBrand", "All brands", c => c.brand, colBrand); menu("#colMake", "All makes", c => c.make, colMake); menu("#colColor", "All colors", c => c.colorFamily, colColor); menu("#colYear", "All release years", c => c.year, colYear, (a, b) => b - a);
  $("#colKind").hidden = state.tab !== "garage";
  $("#colKind").innerHTML = opt("", "Loose and carded", colKind) + [["loose", "Loose"], ["carded", "Carded"]].map(([k, t]) => opt(k, `${t} (${list.filter(c => hasKind(c, k)).length})`, colKind)).join("");
  $("#colMoreBtn").textContent = colMoreCount() ? `More (${colMoreCount()})` : "More filters";
}
let needOnly = false;
function rCollection() {
  $("#garageSel").innerHTML = coll.garages.map(g => `<option value="${g.id}" ${g.id === coll.active ? "selected" : ""}>${esc(g.name)}</option>`).join("");
  $$("[data-gt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.gt === state.tab));
  $("#verifiedOnly").checked = state.verifiedOnly;
  $("#delGarage").disabled = coll.garages.length < 2; $("#delGarage").title = coll.garages.length < 2 ? "You need at least one garage" : "Delete this garage";
  const online = state.gmode === "online", virtual = state.gmode === "virtual", badges = state.gmode === "badges" || state.gmode === "sets";      // these two have their own page
  $$("[data-gmode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.gmode === state.gmode));
  // Virtual cards have no wishlist, copies or online side; badges have no search.
  [$("#colQ").parentElement, $("#colMoreBtn").parentElement, $("#colCount"), $("#colGrid")].forEach(x => { x.hidden = badges; });
  $("#colMore").hidden = $("#colMoreBtn").getAttribute("aria-pressed") !== "true" || badges;
  $("[data-gt]").parentElement.hidden = virtual || badges; $("#autoSync").closest(".checks").hidden = virtual || badges;
  $('#colSort option[value="verified"]').hidden = virtual;
  $("#autoSync").checked = net().sync;
  const va = $("#demoVerifyAll"); if (va) { const left = Object.values(garage().items).filter(it => it.status === "garage" && !it.verified).length; va.disabled = !left; va.textContent = left ? `Verify all (${left})` : "All verified"; va.parentElement.hidden = online; }
  ["#garageSel", "#newGarage", "#delGarage", "#verifiedBox", "#needBox"].forEach(s => { $(s).hidden = online || virtual || badges; }); if (online || virtual || badges) $("#newForm").hidden = true;
  $("#garageSel").parentElement.hidden = online || virtual || badges;
  $("#colNote").hidden = !online; $("#colOff").innerHTML = "";
  $("#colJump").innerHTML = virtual ? '<button class="linkbtn" data-goview="virtual">Packs, shop and review &rsaquo;</button>' : "";
  colValue(!online && !virtual && !badges);
  if (online) return rOnline();
  if (virtual) return rVirtualGarage();
  if (badges) { $("#colGrid").innerHTML = ""; $("#colOff").innerHTML = state.gmode === "sets" ? window.EMBER_SETS.page() : window.EMBER_VIRTUAL.badgePage(); return; }
  $("#needBox").hidden = !DEV; $("#needOnly").checked = needOnly; const missing = inGarage(state.tab).filter(needsPic).length; $("#needN").textContent = `Needs a picture (${missing})`;
  const all = inGarage(state.tab).filter(c => (!state.verifiedOnly || entry(c).verified) && (!DEV || !needOnly || needsPic(c))), cars = colOrder(colFind(all)); colMenus(all);
  const extra = state.tab === "garage" ? cars.reduce((t, c) => t + copyCount(entry(c)) - 1, 0) : 0;
  $("#colCount").textContent = `${cars.length}${colBusy() ? ` of ${all.length}` : ""} ${all.length === 1 ? "car" : "cars"}${extra ? ` (${cars.length + extra} with extra copies)` : ""}`;
  $("#colGrid").innerHTML = grid(cars, colBusy() && all.length ? "None of your cars match." : `Nothing in ${state.tab === "garage" ? "this garage" : "your wishlist"} yet. Add cars from the Catalog.`);

}
// The value box above the garage: what this garage (or wishlist) is worth, all copies counted. Tap it for the full price list.
function colValue(show) {
  const b = $("#colValue"); b.hidden = !show; if (!show) return;
  const wl = state.tab === "wishlist", t = EMBER_PRICE.total(inGarage(state.tab), wl ? null : c => copyCount(entry(c)));
  b.dataset.pricesrc = wl ? "wishlist" : "collection";
  b.innerHTML = `<span class="gvl"><small>${wl ? "Wishlist value" : "Collection value"} (estimate)</small><b>${t.priced ? EMBER_PRICE.usd(t.sum) : "No prices yet"}</b>
    <small>${t.n ? `${t.priced.toLocaleString()} of ${t.n.toLocaleString()} ${t.n === 1 ? "car has" : "cars have"} a price${t.extra ? ` · ${t.extra} extra ${t.extra === 1 ? "copy" : "copies"} counted` : ""}` : "No cars here yet"}</small></span><span class="pgo">All prices &rsaquo;</span>`;
}
// Your virtual cards, with the same search, sorts and filters as the real garage.
function rVirtualGarage() {
  const V = window.EMBER_VIRTUAL, all = V.owned().map(id => byId[id]), cars = colOrder(colFind(all)); colMenus(all);
  $("#colKind").hidden = true;
  $("#colCount").textContent = `${cars.length}${colBusy() ? ` of ${all.length}` : ""} virtual ${all.length === 1 ? "card" : "cards"}`;
  $("#colGrid").innerHTML = cars.length ? cars.slice(0, V.shown()).map(c => V.tile(c.id)).join("") : `<div class="empty">${colBusy() && all.length ? "None of your virtual cards match." : "No virtual cards yet. Open a pack in the Virtual tab."}</div>`;
  $("#colOff").innerHTML = cars.length > V.shown() ? '<button class="pill-btn" data-virt="more">Show more</button>' : "";
}
function rOnline() {
  const all = mineAll(), here = Object.keys(all).filter(id => all[id] === state.tab).map(id => byId[id]), ids = colOrder(colFind(here)).map(c => c.id), on = ids.filter(onlineNow), off = ids.filter(id => !onlineNow(id)), wl = state.tab === "wishlist"; colMenus(here);
  const card = (id, yes) => `<div class="tile">${cardHTML(byId[id])}<div class="tact one"><button data-net="${yes ? "on" : "off"}" data-id="${id}">${yes ? "Put online" : "Take offline"}</button></div></div>`;
  const note = (wl ? "Your wishlist cars that friends can see, from all your garages." : "Verified cars from all your garages. This is what other people see, and what counts for rankings, teams and communities.")
    + (net().sync ? " Auto-sync adds new ones for you." : " Auto-sync is off, so you choose what goes online.") + " Demo: saved on this device until accounts exist.";
  $("#colCount").innerHTML = `${on.length} ${on.length === 1 ? "car" : "cars"} online${window.SOC_INFO ? SOC_INFO.btn(note) : ""}`; $("#colNote").textContent = "";
  $("#colGrid").innerHTML = on.length ? on.map(id => card(id, false)).join("") : `<div class="empty">${colBusy() ? "None of your online cars match." : wl ? "No wishlist cars online." : "No cars online yet. Only verified cars can go online."}</div>`;
  $("#colOff").innerHTML = off.length ? `<h3 class="cathead">Kept offline (${off.length})</h3><p class="muted">Only you can see these. They don't count anywhere.</p><div class="grid">${off.map(id => card(id, true)).join("")}</div>` : "";
}
// Car showcase content, drawn into the overlay body (see openOverlay below).
// view = look only (virtual cards): the same facts, without garage, wishlist, pin, compare, verifying or voting.
function rCar(p, view) {
  if (!p) { $("#ovbody").innerHTML = '<div class="empty">That car is not in the catalog.</div>'; return; }
  const e = entry(p), items = realItems(garage()), h = heatOf(p), hu = huntOf(p), v = hype.votes[p.id] || 0;
  const lineTag = tagOf(p), longTag = { STH:"Super Treasure Hunt", TH:"Treasure Hunt" }[lineTag] || lineTag;
  const dd = rows => `<dl>${rows.filter(([, x]) => x).map(([k, x]) => `<dt>${k}</dt><dd>${x.html || esc(x)}</dd>`).join("")}</dl>`;
  const meter = n => `<div class="meter">${Array.from({length:5}, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>`;
  const others = CATALOG.filter(x => x.castingId === p.castingId && x.id !== p.id).sort((a, b) => (+a.year || 1e4) - (+b.year || 1e4));
  const mine = !view && e && e.status === "garage";
  const verifyBox = `<div class="box verify"><b>Verification</b>
      ${window.EMBER_VERIFY ? window.EMBER_VERIFY.box(p) : ""}
      ${myPhoto[p.id] ? `<p>${myLoose.has(p.id) ? "Your photos of this loose car: front, side and base" : "Your photo of this car:"}</p><a href="${myPhoto[p.id]}" target="_blank" rel="noopener"><img class="myfull" src="${myPhoto[p.id]}" alt="Your photo of ${nameOf(p)}${myLoose.has(p.id) ? ", loose" : " in its package"}" loading="lazy" onerror="hide(this)"></a>` : ""}
    </div>`;
  const detailHTML = `<div class="dhead"><h1>${nameOf(p)}</h1>
      <div class="sub2">${esc([p.year, p.variant, colorFinish(p)].filter(Boolean).join(" · "))}</div>
      <div class="chips"><span class="chip rk">${esc(longTag)}</span>${p.special.length ? (longTag === p.productLine ? (p.special.includes("chase") ? `<span class="chip">Chase</span>` : "") : `<span class="chip">${esc(p.productLine)}</span>`) : ""}<span class="chip">${esc(p.body)}</span>
        ${p.origin ? `<span class="chip">${COUNTRY[p.origin] || p.origin}</span>` : ""}${p.caseLetter ? `<span class="chip">Case ${p.caseLetter}</span>` : ""}
        ${p.exclusive ? `<span class="chip">${esc(p.exclusive)}</span>` : ""}${p.unconfirmed ? '<span class="chip">Unconfirmed</span>' : ""}</div>${p.unconfirmed ? `<p class="muted" style="margin:8px 0 0">${UNCONFIRMED_TEXT}</p>` : ""}
      ${EMBER_PRICE.strip(p)}
      ${view ? view.top : `<div class="dact"><button class="pill-btn" data-set="garage" data-id="${p.id}" ${press(p, "garage")}>Garage</button>
        <button class="pill-btn" data-set="wishlist" data-id="${p.id}" ${press(p, "wishlist")}>Wishlist</button>
        <button class="pill-btn" data-setmain="${p.id}" aria-pressed="${p.id === state.mainId}">${p.id === state.mainId ? "Pinned to Main" : "Pin to Main"}</button></div>
      <div class="dact cmpact"><span class="muted">Compare</span>
        <button class="pill-btn" data-cmp="L" data-id="${p.id}" aria-pressed="${cmp.L === p.id}">${cmp.L === p.id ? "In L" : "Add to L"}</button>
        <button class="pill-btn" data-cmp="R" data-id="${p.id}" aria-pressed="${cmp.R === p.id}">${cmp.R === p.id ? "In R" : "Add to R"}</button></div>${mine ? copiesRow(p) + verifyBox : ""}`}</div>
    <div class="dsecs">
      <section class="dsec"><h3>Heat</h3>
        <div class="bigflame">${flameSVG(h.level, true)}${surgeSVG(h.surge)}<span class="lvl">${h.level} / 5${h.surge ? " · surging" : ""}</span></div>
        ${dd([["Wishlists", String(h.wish)], ["Likes", String(h.likes)], ["Dislikes", String(h.dislikes)], ["Last 3 days", `${h.recent} people`]])}
        ${view ? "" : `<div class="vote"><button data-hype="1" aria-pressed="${v > 0}">👍 Like</button><button data-hype="-1" aria-pressed="${v < 0}">👎 Dislike</button></div>`}
        ${HEAT_DEMO ? '<p class="demo">Demo numbers until accounts exist. Your own wishlist and votes are added on top.</p>' : ""}</section>
      <section class="dsec" style="--dc:${DIA_COLORS[Math.floor(p.dia)]}" ${p.special.includes("prototype") ? "data-proto" : ""}><h3>Rarity</h3>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><b>${p.dia} / 5</b>${pips(p)}</div>
        <ul class="reasons"><li>${esc(diaBase(p).name)}</li>${p.diaWhy.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        <p class="muted" style="margin:8px 0 0">How scarce it was made. Fixed for this release; your group can set any car by hand.</p></section>
      <section class="dsec"><h3>Hunt</h3>${ageBar(p)}<ul class="reasons">${hu.why.map(w => `<li>${w}</li>`).join("")}</ul>
        <p class="muted" style="margin:8px 0 0">How hard it is to find today. Longer bar = harder: green is easy, red is tough, gold is the very top.</p></section>
      <section class="dsec"><h3>Release</h3>${dd([["Diecast released", p.year], ["Model year", p.carYear || ""], ["Series", [p.series, p.seriesPosition].filter(Boolean).join(" · ")], ["Line", p.productLine],
        ["Case", p.caseLetter ? p.caseLetter + (p.alsoInCases.length ? ` (also in ${p.alsoInCases.join(", ")})` : "") : ""],
        ["Diecast #", p.toyNum], ["Collector #", p.colNum], ["Exclusive", p.exclusive], ["Tags", p.tags.join(", ")], ["Mini-set", p.miniKey && view ? miniName(p.miniKey) : p.miniKey ? { html:`<button class="linkbtn" data-miniset="${esc(p.miniKey)}">${esc(miniName(p.miniKey))}</button> <span class="muted">${(MINI_INDEX.get(p.miniKey) || []).length} cars${groupOf(p) && !groupOf(p).plain && groupOf(p).name !== p.miniKey ? `, part of ${esc(groupOf(p).name)}` : ""}</span>` } : ""]])}</section>
      <section class="dsec"><h3>Specs</h3>${dd([["Tampo", p.tampo], ["Base", [p.baseColor, p.baseMaterial].filter(Boolean).join(" / ")],
        ["Windows", p.windowColor], ["Interior", p.interiorColor], ["Wheels", p.wheels], ["Made in", p.country],
        ["Version", /^versions?$/i.test(p.section) ? "" : p.section], ["Designer", p.designer], ...partList(p), ["Notes", p.notes]])}
        ${p.castingPage ? `<p class="muted" style="margin:10px 0 0"><a href="https://${p.brand === "Matchbox" ? "matchbox" : "hotwheels"}.fandom.com/wiki/${encodeURIComponent(p.castingPage.replace(/ /g, "_"))}" target="_blank" rel="noopener">Wiki page</a>${p.manualFix ? " · corrected by hand" : ""}</p>` : ""}</section>
    </div>
    ${others.length ? `<div class="dsec" style="margin-top:14px"><h3>Other versions of this car (${others.length})</h3><div class="vgrid">${others.slice(0, 48).map(x => view ? view.other(x) : cardHTML(x)).join("")}</div>${others.length > 48 ? `<p class="muted">Showing 48 of ${others.length}.</p>` : ""}</div>` : ""}`;
  const stats = `${garage().name}: ${items.filter(i => i.status === "garage").length} in garage, ${items.filter(i => i.status === "wishlist").length} on wishlist, ${items.filter(i => i.verified).length} verified`;
  $("#ovbody").innerHTML = `<div class="dwrap"><div class="stage" id="stage">${view ? view.card : cardHTML(p, true)}</div><div class="detail-v2" id="detail">${detailHTML}</div></div>
    ${view ? "" : `<p class="muted" id="stats">${esc(stats)}</p>${DEV ? `<p class="muted">${needsPic(p) ? '<span class="needpic">Needs a picture</span> The one shown is only a stand-in.' : `Card picture: ${PICS[p.id] && PICS[p.id].by !== "me" ? `from ${esc(PICS[p.id].by)}, with permission` : "yours"}.`}</p>` : ""}
    ${view || mine ? "" : verifyBox}
    ${!view && window.SOC_SEASON && window.SOC_SEASON.carBox(p.id) ? `<div class="box verify"><b>Season and online (demo)</b>${window.SOC_SEASON.carBox(p.id)}</div>` : ""}`}`;
}

// ---- Main page (home): the pinned car on a backdrop, its numbers around it, and your garage at a glance.
const BACKDROPS = [["ember","Ember"], ["night","Night"], ["garage","Garage"], ["neon","Neon"]];
const mainCar = () => byId[state.mainId] || inGarage("garage")[0] || CATALOG[0];
const CAMERA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 10.5h5l2.4-4h9.2l2.4 4h5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 25V12A1.5 1.5 0 0 1 4 10.5Z"/><circle cx="16" cy="18" r="5"/></svg>';
// The Main page: your profile, the pinned car with two buttons on each side, and Scan. Everything about the car is one tap away on its card.
const NEWS_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h13v14H5.5A1.5 1.5 0 0 1 4 17.5zM17 9h3v8.5a1.5 1.5 0 0 1-3 0M7 9h7M7 12.5h7M7 16h4"/></svg>';
const CHAT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>';
const GUIDE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2-1.6-5-2-8-1.4V18c3-.6 6-.2 8 1.4 2-1.6 5-2 8-1.4V4.6c-3-.6-6-.2-8 1.4zM12 6v13"/></svg>';
// This week's Solo board in brief, under Scan. Tapping it opens the Solo screen.
// At start-up the box is drawn without the standings, which are filled in just after the first page shows (faster start).
let weekBoxLater = true;
function weekBox() {
  const Z = window.SOC_SEASON; if (!Z) return "";
  Z.catchUp();      // close any board that ended since the app was last open
  if (weekBoxLater) { weekBoxLater = false; requestAnimationFrame(() => setTimeout(() => { const b = document.querySelector("[data-weekbox]"); if (b) b.outerHTML = weekBox(); }, 30));
    const t = Z.now();
    return `<button class="box mbox weekbox" data-weekbox><span class="wtop"><b>This week: ${esc(Z.themeOf(t).name)}</b><small>${Z.help.left(Z.endOf("week", t))} left</small></span><span class="qstat"></span></button>`; }
  const t = Z.now(), H = Z.help, rows = Z.board("solo", "week"), me = rows.find(r => r.me), rival = rows.find(r => r.id === "offwall"), joined = Z.counts(Z.st().solo, "week");
  const place = !joined ? "<b>Not joined yet</b><span>Join the season to count this board.</span>"
    : me.total ? `<b>You're ${H.nth(me.place)} of ${rows.length}</b><span>${me.total} ◆ from ${me.list.length} ${me.list.length === 1 ? "car" : "cars"}</span>`
    : "<b>No score yet</b><span>Verify a car that fits the theme.</span>";
  return `<button class="box mbox weekbox" data-weekbox><span class="wtop"><b>This week: ${esc(Z.themeOf(t).name)}</b><small>${H.left(Z.endOf("week", t))} left</small></span>
      <span class="qstat">${place}</span>${rival ? `<small>Mr_Offwall is ${H.nth(rival.place)} with ${rival.total} ◆</small>` : ""}</button>`;
}
// Upper left of the pinned car: the way into Virtual (it left the bottom bar 2026-12-26). The number = packs ready + cars waiting for your review.
function reviewButton() {
  const V = window.EMBER_VIRTUAL, n = V ? V.waiting() + ((V.state().queue || []).length) : 0;
  return `<button class="mside" data-goview="virtual"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="11" height="15" rx="2"/><path d="M9 3h9a2 2 0 0 1 2 2v12"/></svg><span>Virtual</span>${n ? `<i class="navn">${n}</i>` : ""}</button>`;
}
function rMain() {
  const el = $("#mainBody"), p = mainCar();
  if (!p) { el.innerHTML = '<div class="empty">The catalog is empty, so there is nothing to pin yet.</div>'; return; }
  const owned = inGarage("garage"), nG = owned.length, nW = inGarage("wishlist").length, nV = owned.filter(c => entry(c).verified).length;   // only cars that exist in the catalog
  const hot = inGarage("wishlist").map(c => [c, heatOf(c)]).sort((x, y) => y[1].score - x[1].score).slice(0, 4);
  el.innerHTML = `
  ${window.SOC_PROFILE ? window.SOC_PROFILE.banner() : ""}
  <section class="hero" data-bk="${esc(state.backdrop)}" aria-label="Pinned car">
    <div class="hero-top"><span class="hero-tag">Pinned car</span>
      <span class="hero-tools"><span class="bkdots" role="group" aria-label="Backdrop">${BACKDROPS.map(([k, n]) => `<button class="bkdot" data-bk="${k}" aria-pressed="${k === state.backdrop}" aria-label="${n} backdrop" title="${n}"></button>`).join("")}</span>
        <button class="pill-btn" data-pick>Change car</button></span></div>
    <div class="mainrow">
      <div class="mcol">${reviewButton()}${window.EMBER_TRADE ? window.EMBER_TRADE.tile() : ""}<button class="mside" data-newsbtn>${NEWS_ICON}<span>News</span></button></div>
      <div class="mstage" data-open="${p.id}" tabindex="0" role="button" aria-label="Open ${nameOf(p)}">${cardHTML(p, true)}</div>
      <div class="mcol"><button class="mside" data-mainchat>${CHAT_ICON}<span>Chat</span></button><button class="mside" data-guide>${GUIDE_ICON}<span>Guide</span></button></div>
    </div>
    <button class="scanbig" data-scan>${CAMERA}<span>Scan</span></button>
  </section>
  ${weekBox()}
  <div class="mgrid">
    <section class="box mbox"><b>${esc(garage().name)}</b>
      <div class="mnums"><div><em>${nG}</em><span>In garage</span></div><div><em>${nW}</em><span>Wishlist</span></div><div><em>${nV}</em><span>Verified</span></div></div>
      <div class="mprog" title="${nV} of ${nG} garage cars verified"><i style="width:${nG ? Math.round(nV / nG * 100) : 0}%"></i></div>
      <p class="muted">${nG ? `${nV} of ${nG} cars have a verification photo.` : "Add cars from the Catalog to start your garage."}</p></section>
    <section class="box mbox"><b>Wishlist heating up</b>
      ${hot.length ? `<div class="mrows">${hot.map(([c, x]) => `<button class="mrow" data-open="${c.id}"><span>${nameOf(c)}<small>${esc([c.year, c.color !== "Unspecified" ? c.color : ""].filter(Boolean).join(" · "))}</small></span>${flameSVG(x.level, true)}${surgeSVG(x.surge)}</button>`).join("")}</div>`
        : '<p class="muted">Cars you wishlist show up here, hottest first.</p>'}</section>
  </div>`;
}
// ---- The guide: what each part of the app does, in plain words. ----
const GUIDE_PAGES = [
  ["Main", ["Your pinned car. Tap the card to see everything about it.", "News is the button beside the car. A number on it means new cars match your alerts.", "Virtual (upper left) opens your packs, shop, review and virtual cards. Its number is packs ready plus cars to review.", "This week shows your place on the weekly board. Tap it to see the standings.", "Change car picks another one. A car you scan and add to your garage becomes the pinned car by itself.", "Chat opens the chat of your featured community."]],
  ["Scan", ["Photograph a carded or loose car to find it, or type its name or number.", "Tap the right car, then tap Garage to add it. \"More help\" on the scan screen has photo tips."]],
  ["Garage", ["The cars you own and the ones you wish for.", "Prices (beside the car count) opens Price Check. Garage > Virtual holds your virtual cards."]],
  ["Verify", ["Open a car in your garage and tap \"Verify with the camera\". The first time, you also photograph one object that stays put.", "Only verified cars count on the boards."]],
  ["Board", ["Weekly and monthly boards, the season quest, personal challenges and a challenge board.", "Choose your cars on a weekly or monthly board. If you don't, random cars that fit count.", "Higher places earn rank points."]],
  ["Social", ["Your team, communities, friends and chat. The people here are made up for now."]],
  ["Catalog, Price and News", ["Catalog: browse and filter every car.", "Price: estimated prices and how they changed over time. Open it from Garage or from the price box on any car.", "News: set alerts for the cars you care about."]]
];
function rGuide() {
  const D = window.EMBER_DEMO;
  $("#ovbody").innerHTML = `<div class="socpop"><h2>Guide</h2>${D ? '<p class="muted">This is a demo, so everything runs twice as fast: the season is 4 weeks.</p>' : ""}
    ${GUIDE_PAGES.map(([h, l]) => `<section class="socbox"><h3>${h}</h3><ul class="guidel">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${h === "Scan" && window.EMBER_SCAN_EXAMPLES ? window.EMBER_SCAN_EXAMPLES() : ""}</section>`).join("")}</div>`;
}
window.EMBER_SOCIAL.overlays.guide = rGuide;
// Chat button on Main: the featured community's chat, or the Social page if none is featured.
function mainChat() { const gid = window.SOC.st().pins[0]; if (gid) window.SOC_UI.openTab(gid, "chat"); else go("social"); }
let pickShown = 60;
function rPick() {
  const all = [...inGarage("garage"), ...inGarage("wishlist")], cars = all.slice(0, pickShown);
  $("#ovbody").innerHTML = `<div class="pickhead"><h2>Pin a car to Main</h2><p class="muted">From ${esc(garage().name)}. To pin any other car, open it from the Catalog and press Pin to Main.</p></div>
    <div class="vgrid pickgrid">${cars.length ? cars.map(c => `<div class="pickit" data-setmain="${c.id}" tabindex="0" role="button" aria-label="Pin ${nameOf(c)}">${cardHTML(c, true)}</div>`).join("")
      : '<div class="empty">Your garage and wishlist are empty. Add cars from the Catalog first.</div>'}</div>
    ${all.length > cars.length ? `<div class="dact" style="justify-content:center"><button class="pill-btn" data-pickmore>Show ${Math.min(60, all.length - cars.length)} more (${all.length - cars.length} left)</button></div>` : ""}`;
}

// ---- Mini-sets: a popup for each mini-set / series (Cool Classics, Muscle Mania...). Its symbol is the one of its group (miniset-groups.js). Optional descriptions: miniset-info.js.
const decodeEnt = s => String(s).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const miniName = k => decodeEnt(k);
const MINI_INFO = window.EMBER_MINI_INFO || {};
const MINI_INDEX = new Map();
CATALOG.forEach(c => { if (c.miniKey) { if (!MINI_INDEX.has(c.miniKey)) MINI_INDEX.set(c.miniKey, []); MINI_INDEX.get(c.miniKey).push(c); } });
let miniShown = 48, miniSort = "yearOld", miniYear = 0;     // popup view: sort order and year chip (0 = all, -1 = no year)
const topN = (cars, f, n) => { const t = {}; cars.forEach(c => { const k = f(c); if (k) t[k] = (t[k] || 0) + 1; }); return Object.entries(t).sort((x, y) => y[1] - x[1]).slice(0, n); };
function rMini(key) {
  const cars = MINI_INDEX.get(key) || [];
  if (!cars.length) { $("#ovbody").innerHTML = '<div class="empty">No cars found for that mini-set.</div>'; return; }
  const name = miniName(key), group = groupOf(cars[0]) || groupBy["other-sets"], info = MINI_INFO[key] || {};
  const yrs = cars.map(c => +c.year).filter(Boolean), y0 = Math.min(...yrs), y1 = Math.max(...yrs);
  const castings = new Set(cars.map(c => c.castingId)).size;
  const makes = topN(cars, c => c.make !== "Fantasy" && c.make !== "Unknown" ? c.make : "", 3), lines = topN(cars, c => c.productLine, 3);
  const hunts = [["STH", c => c.special.includes("sth")], ["Super Chase", c => c.special.includes("superChase")], ["TH", c => c.special.includes("th")], ["Chase", c => c.special.includes("chase")]]
    .map(([l, f]) => [l, cars.filter(f).length]).filter(x => x[1]);
  const inG = cars.filter(c => { const e = entry(c); return e && e.status === "garage"; }).length, inW = cars.filter(c => { const e = entry(c); return e && e.status === "wishlist"; }).length;
  const raws = [...new Set(cars.map(c => c.series).filter(s => s && s !== key))];
  const stat = (k, v) => v ? `<div class="mst"><span>${k}</span><b>${v}</b></div>` : "";
  // sort + year filter for the list (the stats above always describe the whole mini-set)
  const yk = c => +c.year || -1, yc = {};
  cars.forEach(c => { yc[yk(c)] = (yc[yk(c)] || 0) + 1; });
  const years = Object.keys(yc).map(Number).sort((x, y) => (x < 0) - (y < 0) || x - y);      // no-year group last
  if (miniYear && !yc[miniYear]) miniYear = 0;
  const MS = { yearOld:["Year, oldest first", (x, y) => (yk(x) < 0 ? 1e4 : yk(x)) - (yk(y) < 0 ? 1e4 : yk(y))],
    yearNew:["Year, newest first", (x, y) => (yk(y) < 0 ? -1 : yk(y)) - (yk(x) < 0 ? -1 : yk(x))],
    name:["Name A-Z", (x, y) => x.casting.localeCompare(y.casting)], rare:["Rarity, rarest first", (x, y) => rareRank(y) - rareRank(x)] };
  if (!MS[miniSort]) miniSort = "yearOld";
  const view = cars.filter(c => !miniYear || yk(c) === miniYear)
    .sort((x, y) => MS[miniSort][1](x, y) || (x.colNumber ?? 1e6) - (y.colNumber ?? 1e6) || x.casting.localeCompare(y.casting));
  const shown = view.slice(0, miniShown), grouped = miniSort === "yearOld" || miniSort === "yearNew";
  const chip = (v, label, n) => `<button class="pill-btn" data-miniyear="${v}" aria-pressed="${(v === "all" ? 0 : +v) === miniYear}">${label} <small>${n}</small></button>`;
  let listHTML;
  if (grouped) {
    const groups = []; shown.forEach(c => { const g = groups[groups.length - 1]; if (g && g[0] === yk(c)) g[1].push(c); else groups.push([yk(c), [c]]); });
    listHTML = groups.map(([y, cs]) => `<h3 class="yrhead">${y < 0 ? "Year unknown" : y} <span>${yc[y]} ${yc[y] === 1 ? "car" : "cars"}</span></h3><div class="vgrid minigrid">${cs.map(c => cardHTML(c)).join("")}</div>`).join("");
  } else listHTML = `<div class="vgrid minigrid">${shown.map(c => cardHTML(c)).join("")}</div>`;
  $("#ovbody").innerHTML = `<div class="mini">
    <div class="mhead${group.plain ? " has" : ""}">${group.plain ? "" : `<div class="mlogo"><span class="mph">${esc(group.short)}</span>${noArt.has(group.pic) || !artOk(`assets/minisets/${group.pic}.png`) ? "" : `<img src="assets/minisets/${group.pic}.png" alt="" onerror="noArt.add('${group.pic}');hide(this)" onload="this.closest('.mhead').classList.add('has')">`}</div>`}
      <div class="mtitle"><span class="hero-tag">Mini-set</span><h2>${esc(name)}</h2>
        <p class="muted">${cars.length.toLocaleString()} ${cars.length === 1 ? "car" : "cars"}${yrs.length ? ` · ${y0 === y1 ? y0 : y0 + "–" + y1}` : ""}</p>
        ${setsIn(group.file).length > 1 ? `<p class="mgrp"><label class="muted">${group.file === "other-sets" ? "" : `Part of <b>${esc(group.name)}</b>, all years `}<select class="minijump" aria-label="Other sets in ${esc(group.name)}">${setMenu(group.file, "Other sets in this series")}</select></label></p>` : ""}</div></div>
    ${info.blurb ? `<p class="mblurb">${esc(info.blurb)}</p>` : (DEV ? '<p class="muted mblurb">No description yet. You can add one in miniset-info.js.</p>' : "")}
    <div class="mstats">${stat("Cars", cars.length.toLocaleString())}${stat("Different castings", castings.toLocaleString())}${stat("Years", yrs.length ? (y0 === y1 ? y0 : `${y0} to ${y1}`) : "")}
      ${stat("Top makes", makes.map(([k, n]) => `${esc(k)} ${n}`).join(", "))}${stat("Product lines", lines.map(([k, n]) => `${esc(k)} ${n}`).join(", "))}
      ${stat("Body types", topN(cars, c => c.body, 3).map(([k, n]) => `${esc(k)} ${n}`).join(", "))}${stat("Hunts", hunts.map(([l, n]) => `${n} ${l}`).join(" · "))}${stat("Yours", `${inG} in garage · ${inW} on wishlist`)}</div>
    ${raws.length ? `<p class="muted mraw">Listed on the wiki as: ${raws.slice(0, 4).map(esc).join(", ")}${raws.length > 4 ? ` and ${raws.length - 4} more` : ""}</p>` : ""}
    <div class="dact"><button class="pill-btn" data-minicat="${esc(key)}">Open in Catalog</button></div>
    <div class="minibar"><label class="msort">Sort <select class="minisort" aria-label="Sort cars in this mini-set">${Object.entries(MS).map(([k, [l]]) => `<option value="${k}" ${k === miniSort ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      ${years.length > 1 ? `<div class="myears">${chip("all", "All years", cars.length)}${years.map(y => chip(y, y < 0 ? "No year" : y, yc[y])).join("")}</div>` : ""}</div>
    ${listHTML || '<div class="empty">No cars for that year.</div>'}
    ${view.length > miniShown ? `<div class="dact" style="justify-content:center"><button class="pill-btn" data-minimore>Show ${Math.min(48, view.length - miniShown)} more (${(view.length - miniShown).toLocaleString()} left)</button></div>` : ""}</div>`;
}
function openMini(key) {
  const top = ovStack[ovStack.length - 1];
  if (top && top.type === "miniset" && top.arg === key) ovStack.pop();                       // came from this mini-set: just go back to it
  else if (ov && ov.type === "car") ovStack.push({ type:"car", arg:ov.arg, scroll:$("#ovbox").scrollTop });
  miniShown = 48; miniSort = "yearOld"; miniYear = 0; openOverlay("miniset", key);
}

// ---- "Are you sure?" popup: askConfirm({ title, text (html), ok, run }). Cancel, X, Esc and a click outside all cancel.
let confirmData = null;
function rConfirm() {
  const d = confirmData; if (!d) return;
  $("#ovbody").innerHTML = `<div class="confirm"><h2>${esc(d.title)}</h2><p>${d.text}</p>
    <div class="dact">${d.notice ? "" : '<button class="pill-btn" id="cfNo" data-confirm="no">Cancel</button>'}<button class="pill-btn ${d.safe ? "primary" : "danger"}" data-confirm="yes">${esc(d.ok)}</button></div></div>`;
}
function askConfirm(d) { confirmData = d; openOverlay("confirm"); const no = $("#cfNo"); if (no) no.focus(); }

// ---- Compare: two slots, L and R, kept in memory only (they vanish on refresh or when the app closes).
// Add a car from its popup ("Add to L / R"), or search inside the compare popup. A floating chip reopens it while you browse.
const cmp = { L:null, R:null, side:"L", q:"" };
const cmpCar = s => byId[cmp[s]] || null, otherSide = s => s === "L" ? "R" : "L";
function updateChip() {
  const chip = $("#cmpChip"), n = (cmp.L ? 1 : 0) + (cmp.R ? 1 : 0);
  chip.hidden = n === 0;
  chip.innerHTML = `Compare <i class="${cmp.L ? "on" : ""}">L</i><i class="${cmp.R ? "on" : ""}">R</i>`;
}
const cmpSub = c => esc([c.year, c.variant, c.color !== "Unspecified" ? c.color : "", tagOf(c)].filter(Boolean).join(" · "));
// [label, text, optional number: the higher one is highlighted]
const CMP_ROWS = [
  ["Diecast released", c => c.year], ["Model year", c => c.carYear || "?"], ["Color", c => colorFinish(c)], ["Body", c => c.body],
  ["Series", c => [c.series, c.seriesPosition].filter(Boolean).join(" · ")], ["Line", c => tagOf(c) === c.productLine ? c.productLine + (c.special.includes("chase") ? " · Chase" : "") : `${c.productLine} · ${tagOf(c)}`],   // tagOf falls back to the line, so don't print it twice
  ["Rarity", c => `${c.dia} / 5`, c => c.dia], ["Heat", c => `${heatOf(c).level} / 5`, c => heatOf(c).level], ["Hunt (hard to find)", c => `${huntOf(c).level} / 5`, c => huntOf(c).level],
  ["Status", c => c.unconfirmed ? "Unconfirmed" : ""],
  ["Yours", c => { const e = entry(c); return e ? (e.status === "garage" ? (e.verified ? "Verified, in garage" : "In garage") : "On wishlist") : ""; }],
  ["Maker from", c => COUNTRY[c.origin] || c.origin], ["Made in", c => c.country], ["Case", c => c.caseLetter],
  ["Diecast #", c => c.toyNum], ["Collector #", c => c.colNum], ["Mini-set", c => c.miniKey ? miniName(c.miniKey) : ""], ["Exclusive", c => c.exclusive],
  ["Wheels", c => c.wheels], ["Parts", c => partList(c).map(([k, v]) => `${k}: ${v}`).join(", ")], ["Notes", c => c.notes], ["Tampo", c => c.tampo], ["Base", c => [c.baseColor, c.baseMaterial].filter(Boolean).join(" / ")],
  ["Windows", c => c.windowColor], ["Interior", c => c.interiorColor],
];
function rCompare() {
  const a = cmpCar("L"), b = cmpCar("R");
  const slot = (s, c) => `<div class="cmpslot" ${cmp.side === s ? "data-active" : ""}>
    <div class="cmphead"><span class="cmpbadge">${s}</span>${c ? `<span class="cmpbtns"><button class="pill-btn" data-cmpside="${s}">Replace</button><button class="pill-btn" data-cmpclear="${s}" aria-label="Clear ${s}">Clear</button></span>` : ""}</div>
    ${c ? `<div class="cmpcard" data-open="${c.id}" title="Open details">${cardHTML(c, true)}</div><div class="cmpname">${nameOf(c)}</div><div class="muted">${cmpSub(c)}</div>`
        : `<button class="cmpempty" data-cmpside="${s}">Pick a car for ${s}</button>`}</div>`;
  const rows = a && b ? CMP_ROWS.map(([label, text, num]) => {
    const va = String(text(a) ?? ""), vb = String(text(b) ?? ""); if (!va && !vb) return "";
    const na = num ? num(a) : 0, nb = num ? num(b) : 0;
    return `<div class="cmprow ${va !== vb ? "diff" : ""}"><span class="cl">${label}</span><span class="${na > nb ? "win" : ""}">${esc(va) || "—"}</span><span class="${nb > na ? "win" : ""}">${esc(vb) || "—"}</span></div>`;
  }).join("") : "";
  $("#ovbody").innerHTML = `<div class="cmp">
    <div class="cmptitle"><h2>Compare</h2>${a && b ? '<button class="pill-btn" data-cmpswap>⇄ Swap sides</button>' : ""}</div>
    <div class="cmpcols">${slot("L", a)}${slot("R", b)}</div>
    ${rows ? `<div class="cmptable">${rows}<p class="muted" style="grid-column:1/-1;margin:6px 0 0;text-align:center">Brighter rows differ. The higher rarity, heat or hunt is in orange.</p></div>`
      : `<p class="muted cmpnote">${a || b ? `Add a second car to see the two side by side.` : "Pick a car for each side."}</p>`}
    <div class="cmppick"><div class="cmppickhead"><span>Replace</span>
      <span class="cmpsides"><button class="pill-btn" data-cmpside="L" aria-pressed="${cmp.side === "L"}">L</button><button class="pill-btn" data-cmpside="R" aria-pressed="${cmp.side === "R"}">R</button></span>
      <input type="search" class="cmpq" placeholder="Search the whole catalog" aria-label="Search cars to compare" value="${esc(cmp.q)}"></div>
      <div class="cmpres" id="cmpRes"></div></div></div>`;
  cmpResults();
}
function cmpResults() {
  const el = $("#cmpRes"); if (!el) return;
  const terms = cmp.q.trim();
  const pool = terms.length ? EMBER_SEARCH.find(terms, CATALOG).slice(0, 12) : [...inGarage("garage"), ...inGarage("wishlist")].slice(0, 12);
  el.innerHTML = (terms.length ? "" : `<p class="muted">${pool.length ? "From your garage and wishlist. Type to search the whole catalog." : "Type to search the whole catalog."}</p>`)
    + pool.map(c => `<button class="cmpr" data-cmpset="${c.id}"><span>${nameOf(c)}<small>${cmpSub(c)}</small></span><em>to ${cmp.side}</em></button>`).join("")
    + (terms.length && !pool.length ? '<p class="muted">No cars match.</p>' : "");
}
const cmpResultsSoon = debounce(cmpResults, 150);

// ---- Overlay: one reusable fade-in popup on top of the current view (scroll position and filters stay as they were).
// To add another popup (Leaderboard, Social groups...): add a renderer to OVERLAYS that fills #ovbody, then call openOverlay("type", arg).
const OVERLAYS = { car: id => rCar(byId[id]), pick: () => rPick(), compare: () => rCompare(), miniset: key => rMini(key), confirm: () => rConfirm(),
  ...((window.EMBER_SOCIAL || {}).overlays || {}) };   // friend, group, keep, report: see social/social.js
let ov = null, ovReturn = null, ovDown = null;
const ovStack = [];     // popups to come back to: opening a car from the compare popup lets you return to it when you close the car
function renderOverlay() {
  if (!ov) return;
  const box = $("#ovbox"), top = box.scrollTop;
  OVERLAYS[ov.type](ov.arg);
  box.scrollTop = top;
}
function openOverlay(type, arg) {
  const fresh = !ov, o = $("#overlay");
  if (fresh) ovReturn = document.activeElement; armBack();
  if (type === "compare") ovStack.length = 0;      // compare is the home popup: nothing to come back to from it
  ov = { type, arg };
  const mini = ["ssnpoints", "ssnladder", "ssnresults", "ssnboosts", "ssntimeline", "vtime", "vpoints", "qlife", "ssnintro", "vintro"].includes(type);      // season popups that only take part of the screen
  o.classList.toggle("light", type === "compare" || type === "confirm" || mini);
  o.classList.toggle("p80", ["profile", "badgepick", "profpick", "proftime", "settings", "guide", "rsset", "vreview", "vpack", "vproblems", "vset", "trades", "trade"].includes(type));      // profile popups: most of the screen, in the middle
  o.classList.toggle("mini", mini);
  o.classList.toggle("sheet", type === "scan" || type === "verify");      // camera popups: nearly the whole screen
  o.classList.toggle("ask", ["confirm", "ssnintro", "vintro"].includes(type));      // yes / no questions and first-visit notes sit in the middle, also on a phone
  o.classList.toggle("small", type === "confirm" || mini);      // compare is a smaller popup with a see-through backdrop
  renderOverlay();
  o.hidden = false;
  if (fresh) { void o.offsetWidth; o.classList.add("show"); document.body.classList.add("ov-open"); $("#ovx").focus({ preventScroll:true }); }
  else $("#ovbox").scrollTop = 0;     // switched to another car inside the popup
}
// The phone's Back button or gesture closes a popup (or steps back to the one before it) and only then leaves the page.
let backArmed = !!(history.state && history.state.emberPop);
const armBack = () => { if (backArmed) return; try { history.pushState({ emberPop:true }, ""); backArmed = true; } catch (e) {} };
addEventListener("popstate", () => {
  if (!backArmed) return; backArmed = false;
  if (kindPop) { closeKind(true); if (ov) armBack(); } else if (ov) { closeOverlay(); if (ov) armBack(); } else history.back();      // nothing open: the page really goes back
});
function closeOverlay() {
  if (!ov) return;
  if (ovStack.length) { const p = ovStack.pop(); openOverlay(p.type, p.arg); $("#ovbox").scrollTop = p.scroll; return; }   // back to the popup we came from
  ov = null;
  const o = $("#overlay");
  o.classList.remove("show"); document.body.classList.remove("ov-open");
  setTimeout(() => { if (!ov) { o.hidden = true; $("#ovbody").innerHTML = ""; } }, 200);
  if (ovReturn && document.contains(ovReturn)) ovReturn.focus({ preventScroll:true });
  ovReturn = null;
}

function render() {
  $("#loadErr").hidden = CATALOG.length > 0;
  $$("#nav button").forEach(b => b.setAttribute("aria-current", b.dataset.view === ({ news:"main", price:"collection", virtual:"collection" }[state.view] || state.view) ? "page" : "false"));
  $$(".view").forEach(v => { v.hidden = v.dataset.view !== state.view; });
  const foot = $(".foot"); if (foot) foot.hidden = state.view !== "main";      // the disclaimer: bottom of Main only (and Settings > Disclaimer)
  ({ main:rMain, catalog:rCatalog, collection:rCollection, ...((window.EMBER_SOCIAL || {}).views || {}) }[state.view] || (() => {}))();   // social: social/social.js, news: news.js, price: price.js
  renderOverlay();
  updateChip();
  EMBER_NEWS.badge();
}

// ---- "Loose or carded?" next to the button that was tapped, when a car goes into the garage. The scanner already knows, so it skips this.
let kindPop = null;
function closeKind(back) { if (!kindPop) return; const { box, from } = kindPop; kindPop = null; box.remove(); if (back && document.contains(from)) from.focus({ preventScroll:true }); }
function askKind(from, then) {
  closeKind(); const box = document.createElement("div"); box.className = "kindpop"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Loose or carded?");
  box.innerHTML = '<b>Loose or carded?</b><div class="seg"><button data-k="loose">Loose</button><button data-k="carded">Carded</button></div>';
  document.body.append(box); kindPop = { box, from }; armBack(); const r = from.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, below = r.bottom + 8 + h < innerHeight - 80;      // 80 = the menu at the bottom on phones
  box.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; box.style.top = `${Math.max(8, below ? r.bottom + 8 : r.top - h - 8)}px`;
  box.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) { closeKind(true); then(b.dataset.k); } }); box.querySelector("button").focus({ preventScroll:true });
}
document.addEventListener("click", e => { if (kindPop && !kindPop.box.contains(e.target)) { closeKind(); e.stopPropagation(); e.preventDefault(); } }, true);      // a tap anywhere else only closes it
document.addEventListener("scroll", () => closeKind(), true); addEventListener("resize", () => closeKind());
addEventListener("keydown", e => { if (!kindPop) return; if (e.key === "Escape") { e.stopImmediatePropagation(); closeKind(true); } else if (e.key === "Tab") { e.stopImmediatePropagation(); e.preventDefault(); const b = [...kindPop.box.querySelectorAll("button")]; b[b[0] === document.activeElement ? 1 : 0].focus(); } }, true);
// Taking a car out of the garage always asks first: its copies, verified mark and verification photo go with it.
function askRemove(id, st) {
  const c = byId[id], it = garage().items[id], n = copyCount(it), pic = window.EMBER_VERIFY.photo(id) && !coll.garages.some(g => g !== garage() && g.items[id] && g.items[id].status === "garage");
  const lost = [n > 1 ? `all ${n} copies` : "", it.verified ? "its verified mark" : "", pic ? "its verification photo" : ""].filter(Boolean);
  if (ov && ov.type !== "confirm") ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop });      // the question goes back to the popup it came from
  askConfirm({ title:st === "wishlist" ? "Move this car to your wishlist?" : "Remove this car?", text:`<b>${nameOf(c)}</b> leaves ${esc(garage().name)}.${lost.length ? ` You also lose ${lost.length > 1 ? lost.slice(0, -1).join(", ") + " and " + lost[lost.length - 1] : lost[0]}.` : ""}`, ok:st === "wishlist" ? "Move" : "Remove", run:() => { if (pic) window.EMBER_VERIFY.drop(id); toggle(id, st); } });
}
function toggle(id, st, kind) {
  const items = garage().items;
  if (items[id] && items[id].status === st) delete items[id]; else items[id] = { status:st, verified:false, added:Date.now(), ...(st === "garage" && kind === "loose" ? { loose:true } : {}) };
  save(); render();
}
// Pages sit in a row (VIEWS order); Main is in the middle. go() slides to a page, swipe moves one step left or right.
function go(view) {
  const from = VIEWS.indexOf(state.view), to = VIEWS.indexOf(view);
  if (to < 0 || to === from) return;
  closeKind(); if (view === "catalog") reshuffle();                   // fresh random mix each time you come back to the Catalog
  if (TABS.includes(state.view)) state.back = state.view;          // where Back goes from Price Check, Virtual and News
  state.view = view; save(); render(); scrollTo(0, 0);
  const el = $(`.view[data-view="${view}"]`);
  el.classList.remove("slide-l", "slide-r"); void el.offsetWidth; el.classList.add(to > from ? "slide-r" : "slide-l");
}
let swipe = null;
// Keep a phone upright. Installed apps can lock it (manifest.webmanifest); a browser can't, so cover the screen until it's turned back.
// Turning the phone sideways: the app wrapper (Capacitor) locks the screen upright, so the app itself does nothing here.
// No zooming. iPhone Safari ignores user-scalable=no in the viewport tag, so pinches and Ctrl + wheel / + / - are stopped here too. Double taps: touch-action in style.css.
["gesturestart", "gesturechange", "gestureend"].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive:false }));
document.addEventListener("touchmove", e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive:false });
addEventListener("wheel", e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive:false });
addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && ["+", "=", "-", "_", "0"].includes(e.key)) e.preventDefault(); });

document.addEventListener("touchstart", e => {
  const t = e.touches[0];
  swipe = ov || e.touches.length > 1 || e.target.closest("input, select, textarea, .srow, .tw") ? null : { x:t.clientX, y:t.clientY };
}, { passive:true });
document.addEventListener("touchend", e => {
  if (!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y; swipe = null;
  if (Math.abs(dx) < 70 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
  if (!TABS.includes(state.view)) return;                          // Price Check, Virtual and News have a Back button instead
  go(TABS[TABS.indexOf(state.view) + (dx < 0 ? 1 : -1)]);     // finger moves left -> next page on the right
}, { passive:true });
function pin(id) {
  if (ov && (ov.type === "compare" || ov.type === "miniset")) ovStack.push({ type:ov.type, arg:ov.arg, scroll:$("#ovbox").scrollTop });
  openOverlay("car", id);
}
function createGarage() {
  const name = $("#gName").value.trim() || `Garage ${coll.garages.length + 1}`;
  const g = { id:"g" + Date.now(), name, items:{} };
  coll.garages.push(g); coll.active = g.id; $("#gName").value = ""; $("#newForm").hidden = true; save(); render();
}

BRANDS.forEach(b => $("#fBrand").add(new Option(b, b)));
if (!BRANDS.includes(state.brand)) state.brand = "";
$("#fBrand").hidden = BRANDS.length < 2;
const MAKES = [...new Set(CATALOG.map(c => c.make))].sort();
MAKES.forEach(m => $("#fMake").add(new Option(m, m)));
DIA_RANGES.forEach(r => $("#fDia").add(new Option(diaLabel(r), r)));
if (!DIA_RANGES.includes(state.dias)) state.dias = "";
const tally = key => CATALOG.reduce((m, c) => (m[c[key]] = (m[c[key]] || 0) + 1, m), {});
function fillSelect(sel, values, key) {
  const n = tally(key);
  values.filter(v => n[v]).forEach(v => $(sel).add(new Option(v, v)));   // counts live in the catalog count, not here
}
Object.entries(SPECIALS).forEach(([k, v]) => $("#fRarity").add(new Option(v, k)));
fillSelect("#fLine", LINES, "productLine");
fillSelect("#fBody", BODY_TYPES, "body");
if (!LINES.includes(state.pline)) state.pline = "";
fillSelect("#fColor", COLOR_FAMILIES, "colorFamily");
fillSelect("#fFinish", FINISH_TYPES, "finish");
// Years newest first, with counts. Case list: every modern letter plus "No case yet".
const yTally = tally("year");
Object.keys(yTally).filter(Boolean).sort((a, b) => b - a).forEach(y => $("#fYear").add(new Option(y, y)));
const cTally = CATALOG.reduce((m, c) => { [c.caseLetter, ...c.alsoInCases].filter(Boolean).forEach(l => m[l] = (m[l] || 0) + 1); return m; }, {});
// Cases with no cars yet are greyed out, so nobody clicks into an empty list.
CASE_ORDER.forEach(l => { const o = new Option(cTally[l] ? `Case ${l}` : `Case ${l} (none filled in yet)`, l); o.disabled = !cTally[l]; $("#fCase").add(o); });
$("#fCase").add(new Option("Mainline, no case yet", "none"));   // only 2010+ mainline cars (x/250, x/365) use cases
if (!yTally[state.year]) state.year = "";
const decades = [...new Set(CATALOG.filter(c => c.carYear).map(c => Math.floor(c.carYear / 10) * 10))].sort((x, y) => x - y);
decades.forEach(d => $("#fCarDec").add(new Option(`Model year: ${d}s`, d)));
$("#fCarDec").add(new Option("Model year: unknown", "none"));
if (state.carDec && state.carDec !== "none" && !decades.includes(+state.carDec)) state.carDec = "";
if (state.caseF && state.caseF !== "none" && !cTally[state.caseF]) state.caseF = "";
if (!SORTS[state.sort] && !SCORE_SORTS[state.sort]) state.sort = "";
// Two menus for the mini-sets: the series first (Cool Classics), then its years, packs and versions when there is more than one (the big ones on top, then all the others A to Z).
const setsIn = file => [...MINI_INDEX].filter(([k, l]) => (groupOf(l[0]) || {}).file === file).map(([k, l]) => [k, l.length]);
const groupN = new Map(); CATALOG.forEach(c => { const g = groupOf(c); if (g) groupN.set(g, (groupN.get(g) || 0) + 1); });
{ const opt = l => l.filter(g => groupN.get(g)).sort((a, b) => a.name.replace(/^(HW|Hot Wheels) /, "").localeCompare(b.name.replace(/^(HW|Hot Wheels) /, ""), "en", { numeric:true })).map(g => `<option value="${g.file}">${esc(g.name)}</option>`).join(""), general = GROUPS.filter(g => g.plain && (g.file === "other-sets" || MINI.same.some(x => x.plain && !x.hide && x.name === g.name)));
$("#fGroup").innerHTML = `<option value="">All mini-sets</option><optgroup label="Series, A to Z">${opt(GROUPS.filter(g => !general.includes(g) && !MINI.same.some(x => x.hide && x.name === g.name)))}</optgroup><optgroup label="General">${opt(general)}</optgroup>`; }
if (state.mini && !MINI_INDEX.has(state.mini)) state.mini = ""; if (state.mgroup && !groupBy[state.mgroup]) state.mgroup = "";
let setsFor = null;
function fillSets() {
  $("#fGroup").value = state.mgroup || ""; const sel = $("#fMini"); sel.hidden = !state.mgroup || !groupBy[state.mgroup]; if (sel.hidden) { setsFor = null; return; }
  if (setsFor !== state.mgroup) { setsFor = state.mgroup; sel.innerHTML = setMenu(state.mgroup, `All of ${groupBy[state.mgroup].name}`); } sel.value = state.mini; sel.hidden = sel.options.length < 3;
}
function setMenu(file, all) {
  const list = setsIn(file), big = list.length > 14 ? list.filter(x => x[1] >= 10).sort((a, b) => b[1] - a[1]).slice(0, 25) : [], rest = list.filter(x => !big.includes(x)).sort((a, b) => a[0].localeCompare(b[0], "en", { numeric:true })), row = ([k]) => `<option value="${esc(k)}">${esc(k)}</option>`;
  return `<option value="">${esc(all)}</option>` + (big.length ? `<optgroup label="Biggest sets">${big.map(row).join("")}</optgroup>${rest.length ? `<optgroup label="${big.length ? "More sets, A to Z" : "Sets"}">${rest.map(row).join("")}</optgroup>` : ""}` : rest.map(row).join(""));
}

document.addEventListener("click", e => {
  const t = e.target, on = (sel, fn) => { const m = t.closest(sel); if (m) { fn(m); return true; } };
  if (t.closest("#ovx") || (t.id === "overlay" && ovDown === t)) { closeOverlay(); return; }   // X, or a click that both started and ended on the backdrop
  if (on("[data-set]", m => {
    const id = m.dataset.id, st = m.dataset.set, it = garage().items[id], kind = m.dataset.kind || (ovStack.some(o => o.type === "scan") ? window.EMBER_SCAN.kind() : "");
    if (it && it.status === "garage") return askRemove(id, st);
    const scanned = st === "garage" && ov && (ov.type === "scan" || ovStack.some(o => o.type === "scan"));
    const add = k => { toggle(id, st, k); const now = garage().items[id]; if (scanned && now && now.status === "garage") { state.mainId = id; save(); render(); } };      // the car you just scanned becomes the pinned one
    if (st === "garage" && !kind) askKind(m, add); else add(kind);
  })) return;
  if (on("[data-copy]", m => addCopy(m.dataset.id, m.dataset.copy, +m.dataset.by))) return;
  if (on("[data-hype]", m => { const id = ov && ov.type === "car" ? ov.arg : null, n = +m.dataset.hype, was = hype.votes[id] || 0;
    if (!id) return;
    if (was === n) delete hype.votes[id]; else hype.votes[id] = n;
    if (was > 0) hype.log = hype.log.filter(x => x[0] !== id);        // unlike (or switching to dislike) takes the like out of the "last 3 days" tally too
    if (n > 0 && was !== n) hype.log.push([id, Date.now(), 1]);
    hype.log = hype.log.filter(x => Date.now() - x[1] < 60 * 864e5).slice(-2000); saveHype(); render(); })) return;
  if (on("[data-confirm]", m => { const d = confirmData; closeOverlay(); if (m.dataset.confirm === "yes" && d) { confirmData = null; d.run(); } })) return;
  if (on("#delGarage", () => {
    const g = garage(), items = realItems(g), nG = items.filter(i => i.status === "garage").length, nW = items.filter(i => i.status === "wishlist").length;
    if (coll.garages.length < 2) return;
    askConfirm({ title:"Delete this garage?", ok:"Delete garage",
      text:`<b>${esc(g.name)}</b> ${items.length ? `has ${nG} ${nG === 1 ? "car" : "cars"} in the garage and ${nW} on the wishlist. They will all be removed from this garage.` : "is empty."} ${items.some(i => i.verified) ? "Its verified cars also leave your online garage, unless another garage has them verified too. " : ""}This can't be undone.`,
      run:() => { coll.garages = coll.garages.filter(x => x.id !== g.id); coll.active = coll.garages[0].id; save(); render(); } });
  })) return;
  if (on("[data-miniset]", m => openMini(m.dataset.miniset))) return;
  if (on("[data-miniyear]", m => { miniYear = m.dataset.miniyear === "all" ? 0 : +m.dataset.miniyear; miniShown = 48; renderOverlay(); })) return;
  if (on("[data-minimore]", () => { miniShown += 48; renderOverlay(); })) return;
  if (on("[data-minicat]", m => {
    clearFilters(); state.mini = m.dataset.minicat; state.mgroup = (groupOfSet(state.mini) || {}).file || ""; $("#moreFilters").hidden = false; $("#fMore").setAttribute("aria-pressed", true);
    ovStack.length = 0; closeOverlay(); reshuffle();
    if (state.view === "catalog") { save(); render(); } else go("catalog"); })) return;
  if (on("[data-cmp]", m => { const s = m.dataset.cmp; cmp[s] = m.dataset.id; cmp.side = otherSide(s); cmp.q = ""; updateChip(); openOverlay("compare"); })) return;
  if (on("[data-cmpset]", m => { cmp[cmp.side] = m.dataset.cmpset; cmp.side = otherSide(cmp.side); renderOverlay(); updateChip(); })) return;
  if (on("[data-cmpside]", m => { cmp.side = m.dataset.cmpside; renderOverlay(); const q = $(".cmpq"); if (q) q.focus(); })) return;
  if (on("[data-cmpclear]", m => { cmp[m.dataset.cmpclear] = null; cmp.side = m.dataset.cmpclear; renderOverlay(); updateChip(); })) return;
  if (on("[data-cmpswap]", () => { [cmp.L, cmp.R] = [cmp.R, cmp.L]; renderOverlay(); updateChip(); })) return;
  if (on("#cmpChip", () => openOverlay("compare"))) return;
  if (on("[data-setmain]", m => { state.mainId = m.dataset.setmain; save(); if (ov && ov.type === "pick") closeOverlay(); render(); })) return;
  if (on("[data-open]", m => pin(m.dataset.open))) return;
  if (on("[data-mainchat]", mainChat)) return;
  if (on("[data-newsclose]", () => go("main"))) return;
  if (on("[data-back]", () => go(TABS.includes(state.back) ? state.back : "main"))) return;
  if (on("[data-pricesrc]", m => { state.psrc = m.dataset.pricesrc; go("price"); })) return;
  if (on("[data-goview]", m => go(m.dataset.goview))) return;
  if (on("[data-newsbtn]", () => go("news"))) return;
  if (on("[data-weekbox]", () => { window.SOC_SEASON.UI.page = "solo"; go("board"); })) return;
  if (on("[data-guide]", () => openOverlay("guide"))) return;
  if (on("[data-pick]", () => { pickShown = 60; openOverlay("pick"); })) return;
  if (on("[data-pickmore]", () => { pickShown += 60; renderOverlay(); })) return;
  if (on("[data-bk]", m => { state.backdrop = m.dataset.bk; save(); render(); })) return;
  if (on(".card", m => { if (!m.closest("#stage")) pin(m.dataset.id); })) return;
  if (on("#nav [data-view]", m => go(m.dataset.view))) return;
  if (on("[data-gmode]", m => { state.gmode = m.dataset.gmode; save(); render(); })) return;
  if (on("[data-net]", m => { setOnline(m.dataset.id, m.dataset.net === "on"); save(); render(); })) return;
  if (on("[data-gt]", m => { state.tab = m.dataset.gt; save(); render(); })) return;
  if (on("[data-ps]", m => { state.psrc = m.dataset.ps; save(); render(); })) return;
  if (on("#newGarage", () => { $("#newForm").hidden = !$("#newForm").hidden; if (!$("#newForm").hidden) $("#gName").focus(); })) return;
  on("#createGarage", createGarage);
});
document.addEventListener("input", e => { if (e.target.classList && e.target.classList.contains("cmpq")) { cmp.q = e.target.value; cmpResultsSoon(); } });
document.addEventListener("change", e => { if (e.target.classList && e.target.classList.contains("minijump") && e.target.value) return openMini(e.target.value); if (e.target.classList && e.target.classList.contains("minisort")) { miniSort = e.target.value; miniShown = 48; renderOverlay(); } });
document.addEventListener("mousedown", e => { ovDown = e.target; });
document.addEventListener("keydown", e => {
  if (ov && e.key === "Escape") { closeOverlay(); return; }
  if (ov && e.key === "Tab") {      // keep Tab inside the popup
    const f = [...$("#ovwrap").querySelectorAll("button:not([disabled]), a[href], input:not([type=file]), select, textarea, [tabindex='0']")].filter(x => x.offsetWidth);
    if (f.length) { const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  }
  const card = e.target.closest(".card");
  if (card && !card.closest("#stage") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pin(card.dataset.id); }
  const k = e.target.closest("[data-open][role=button], [data-setmain][role=button]");
  if (k && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); k.click(); }
  if (e.key === "Enter" && e.target.id === "gName") createGarage();
});
$("#garageSel").addEventListener("change", e => { coll.active = e.target.value; save(); render(); });
$("#needOnly").addEventListener("change", e => { needOnly = e.target.checked; rCollection(); });
$("#autoSync").addEventListener("change", e => { setSync(e.target.checked); save(); render(); });
// DEMO only: "Verify all" next to Auto-sync marks every car in this garage verified, with no photos (like Demo verify on one car).
// (2026-12-31) Replaced by demoAutoVerify(): the demo verifies garage cars by itself, so the button is gone. Undo: _backups/locked-btn-2026-12-31.
if (window.EMBER_DEMO && demoAutoVerify()) save();
if (false) {
  $("#autoSync").closest(".toggle").insertAdjacentHTML("afterend", `<span class="demoall"><button type="button" class="pill-btn sm" id="demoVerifyAll">Verify all</button>${window.SOC_INFO ? SOC_INFO.btn("Demo only. Marks every car in this garage verified, with no photos, so you can try the boards. The real app needs a photo of each car.") : ""}</span>`);
  $("#demoVerifyAll").addEventListener("click", () => { const t = Date.now(); Object.entries(garage().items).forEach(([id, it]) => { if (it.status !== "garage" || it.verified) return; it.verified = true; it.verifiedAt = t; if (window.SOC_SEASON) window.SOC_SEASON.saw(id); }); save(); render(); });
}
$("#colQ").addEventListener("input", debounce(e => { colQ = $("#colQ").value; rCollection(); }, 120));
["Sort", "Special", "Type"].forEach(k => $(`#col${k}`).addEventListener("change", e => { if (k === "Sort") colSort = e.target.value; else if (k === "Special") colSpecial = e.target.value; else colType = e.target.value; rCollection(); }));
["Make", "Kind", "Color", "Year"].forEach(k => $(`#col${k}`).addEventListener("change", e => { const v = e.target.value; if (k === "Make") colMake = v; else if (k === "Kind") colKind = v; else if (k === "Color") colColor = v; else colYear = v; rCollection(); }));
$("#colMoreBtn").addEventListener("click", () => { const m = $("#colMore"); m.hidden = !m.hidden; $("#colMoreBtn").setAttribute("aria-pressed", !m.hidden); });
$("#colBrand").addEventListener("change", e => { colBrand = e.target.value; rCollection(); });
$("#colReset").addEventListener("click", () => { colBrand = ""; colQ = colSort = colSpecial = colType = colMake = colKind = colColor = colYear = ""; $("#colQ").value = $("#colSort").value = ""; rCollection(); });
$("#verifiedOnly").addEventListener("change", e => { state.verifiedOnly = e.target.checked; save(); render(); });
// Typing updates state at once but filters/renders after a 200 ms pause; selects apply immediately. Any filter change returns to page 1.
const applyFilters = debounce(() => { state.page = 0; save(); rCatalog(); });
$("#q").addEventListener("input", e => { state.q = e.target.value; applyFilters(); });
$("#fGroup").addEventListener("change", e => { state.mgroup = e.target.value; state.mini = ""; state.page = 0; save(); rCatalog(); });
$("#fMini").addEventListener("change", e => { state.mini = e.target.value; state.page = 0; save(); rCatalog(); });
[["#fBrand","brand"],["#fMake","make"],["#fModel","model"],["#fRarity","rarity"],["#fDia","dias"],["#fLine","pline"],["#fBody","body"],["#fColor","color"],["#fFinish","finish"],["#fYear","year"],["#fCarDec","carDec"],["#fCase","caseF"],["#fSort","sort"]].forEach(([s, k]) => $(s).addEventListener("change", e => { state[k] = e.target.value; state.page = 0; save(); rCatalog(); }));
$("#fPic").addEventListener("change", e => { picF = e.target.value; state.page = 0; rCatalog(); });
$("#fReset").addEventListener("click", () => { clearFilters(); picF = ""; reshuffle(); save(); rCatalog(); });
const goPage = p => { state.page = Math.min(Math.max(0, p), catPages - 1); save(); rCatalog(); $("#catCount").scrollIntoView(); };
$$(".pager").forEach(p => {
  p.addEventListener("click", e => { const b = e.target.closest("[data-pg]"); if (!b || b.disabled) return; const d = b.dataset.pg;
    goPage(d === "first" ? 0 : d === "last" ? catPages - 1 : state.page + +d); });
  p.querySelector(".pjump").addEventListener("change", e => { const n = parseInt(e.target.value, 10); if (n) goPage(n - 1); else e.target.value = state.page + 1; });
  p.querySelector(".pjump").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
});
$("#fMore").addEventListener("click", () => { const m = $("#moreFilters"); m.hidden = !m.hidden; $("#fMore").setAttribute("aria-pressed", !m.hidden); });
$("#fShuffle").addEventListener("click", () => { reshuffle(); save(); rCatalog(); });
$("#shelfToggle").addEventListener("click", () => { state.shelvesOn = state.shelvesOn === false; save(); rCatalog(); });

render();
// The loading screen (index.html) goes once the first page is drawn.
requestAnimationFrame(() => { const b = document.getElementById("boot"); window.__emberReady = performance.now(); if (b) { b.classList.add("gone"); setTimeout(() => { b.hidden = true; }, 400); } });      // kept hidden, so the dev editor can show it again


// iPhone ignores the no-zoom settings above, so pinches are stopped here too. Double taps: touch-action in style.css.
["gesturestart", "gesturechange"].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive:false }));
