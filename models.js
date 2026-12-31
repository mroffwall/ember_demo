// Project Ember: MODEL of each casting, for the model filter and for alerts. "'92 BMW M3", "E36 M3 Race" and "M3 Wagon" are all BMW M3.
// It works from the casting's name: take off the year, the make and words like "Custom", then use the first word that at least two castings of
// that make share. A name nobody shares stays as it is. Wrong group? Add the word to ALIAS (rename) or PAIR (needs the next word too).
(function () {
const ALIAS = { "T-Bird":"Thunderbird", "C-10":"C10", RX7:"RX-7", "GT-40":"GT40", Cuda:"Barracuda", "GT-500":"GT500" };
const PAIR = new Set(["El", "Bel", "Monte", "Land", "Range", "GR", "Model", "Power", "Beach", "Super", "Silver", "3.0", "Road", "Grand"]);
const SKIP = /^(custom|classic|ford|chevy|race|racer|racing|drag|police|stocker|funny|super|concept|pickup|truck|gt|and|car|van|wagon|convertible|coupe|street|off-road|roadster|t1|type|rally|pro|turbo|new|vision|speed|stock|panel|bus|sport|heavy|sand|copo|hemi|hot|rod|dream|mega|cup|rs|s|z|d|ii|delivery|big|\d|['’]\d\d)$/i;
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (name, make) => name.replace(/\([^)]*\)/g, " ").replace(/roadrunner/i, "Road Runner").replace(make === "Shelby" ? /\b(ford|mustang)\b/ig : /^$/, " ").replace(/["“”]/g, " ").replace(/['’]\d\ds?(?=\s|$)/g, " ").replace(/\b(19|20)\d{2}(?=\s+[A-Z])/g, " ")
  .replace(make === "Mercedes-Benz" ? /\b(AMG-)?Mercedes(-Benz|-AMG)?\b/ig : new RegExp(`\\b${rx(make)}\\b`, "ig"), " ")
  .replace(/\b(custom(ized)?|classic|datsun|chevy|vw|olds|caddy|merc|tooned|the)\b/ig, " ").replace(/\s+/g, " ").trim();
let table = null;                       // castingId -> model
function build() {
  table = new Map(); const byMake = {};
  CATALOG.forEach(c => { if (!table.has(c.castingId)) { table.set(c.castingId, ""); if (c.make !== "Fantasy" && c.make !== "Unknown") (byMake[c.make] = byMake[c.make] || []).push(c); } });
  Object.entries(byMake).forEach(([make, list]) => {
    const names = list.map(c => (bare(c.casting, make) || c.casting).split(" ").map(w => ALIAS[w] || w)), n = {};
    names.forEach(w => { if (!SKIP.test(w[0])) n[w[0]] = (n[w[0]] || 0) + 1; });
    list.forEach((c, i) => { const w = names[i], at = w.findIndex(x => n[x] > 1); table.set(c.castingId, at < 0 ? w.join(" ") : PAIR.has(w[at]) && w[at + 1] ? `${w[at]} ${w[at + 1]}` : w[at]); });
  });
}
const modelOf = c => { if (!table) build(); return table.get(c.castingId) || ""; };
const modelsIn = make => [...new Set(CATALOG.filter(c => c.make === make).map(modelOf))].filter(Boolean).sort((a, b) => a.localeCompare(b, "en", { numeric:true }));
window.EMBER_MODELS = { of:modelOf, in:modelsIn };
})();
