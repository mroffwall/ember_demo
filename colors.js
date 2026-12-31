// Project Ember: PAINT COLORS. Turns a car's written paint name ("Metalflake Teal", "Red & White") into a rough hex color and a range around it.
// Made from the name, never from a photo, so decals, wheels and lighting can't change it. Nothing here is shown on the cards.
//   EMBER_COLORS.of(car)  -> [{ hex, h, s, v, range }], main paint first. range = how many degrees of the color wheel the name can mean (180 = no real hue: white, gray, black, chrome).
//   EMBER_COLORS.fit(car, [h, s, v])  -> 1 (same color) to -1 (clearly another), 0 = can't tell. [h, s, v] = the paint seen in a photo.
(function () {
// word or phrase: "hex range". Longer phrases win, so "sky blue" is found before "blue".
const T = {
  red:"C8191E 14", "dark red":"8E1016 14", burgundy:"6B1026 20", maroon:"6A1420 20", oxblood:"5E1218 18", crimson:"B01030 14", cherry:"A8101E 14", ruby:"A01030 16", brick:"9C3A28 14", rosso:"CC1418 12", salmon:"F08A78 16", watermelon:"E8455A 18", "candy apple":"B00E18 12", cina:"D81E1E 12",
  orange:"F06A14 14", "burnt orange":"C2520F 14", "red orange":"E8431A 12", "orange red":"E8431A 12", papaya:"FF8A1E 12", arancio:"F47216 14", peach:"FFB48A 16", rust:"9A4A1E 16", copper:"B8693A 16", "root beer":"5C2E16 18", rootbeer:"5C2E16 18",
  yellow:"F7CC14 14", "dark yellow":"DDA410 14", "lemon yellow":"F8E32A 12", lemon:"F8E32A 12", giallo:"F8CC12 14", mustard:"C9992A 14", goldenrod:"DAA520 12", gold:"C49A3C 18", oro:"C49A3C 18", golden:"C49A3C 18", bronze:"8C6A3A 18", champagne:"CDB98C 24",
  "lime green":"86D01E 24", "green lime":"86D01E 24", lime:"9BDC1E 26", "yellow green":"B4D41E 24", "green yellow":"B4D41E 24", chartreuse:"B4DC1E 22", antifreeze:"A6C81A 26", "anti freeze":"A6C81A 26", anitfreeze:"A6C81A 26", mantis:"5CBF2A 24",
  green:"1E8C3C 38", "dark green":"0F4D2A 34", "olive green":"6B6B2A 24", "green olive":"6B6B2A 24", olive:"6B6B2A 24", "forest green":"1B5230 26", "racing green":"0F4430 26", "race green":"0F4430 26", evergreen:"14503A 24", emerald:"0E8A5A 20", verde:"3C9A34 40", mint:"8ED8B4 26", "sea green":"3FB08C 22", seafoam:"7FD0B0 26", sage:"93A584 30", "army green":"555B32 24", sublime:"86D01E 24",
  aqua:"2FB9B7 20", aquamarine:"3CC4AE 22", teal:"12807E 20", turquoise:"22B5B5 20", turquiose:"22B5B5 20", "blue green":"128088 24", "green blue":"128088 24", cyan:"14B4DC 18",
  blue:"1E50B4 28", "light blue":"5CA8E0 24", "dark blue":"14286E 24", "sky blue":"6CB8E8 18", "ice blue":"A8D0E4 24", "powder blue":"9CC4E0 24", "baby blue":"8CC4EC 20", "gulf blue":"8CC0DC 18", "petty blue":"2E90D0 18", "royal blue":"2040B0 18", "navy blue":"141F50 22", navy:"141F50 22", "midnight blue":"16204E 24", "electric blue":"1464E6 22", cerulean:"1E88C8 20", blu:"1C3C9C 26", "steel blue":"5078A0 22", "petrol blue":"0E4C66 24", "slate blue":"54688C 24", "blue gray":"6E8094 40", "blue grey":"6E8094 40", "gray blue":"6E8094 40", "grey blue":"6E8094 40",
  purple:"6A2C96 26", "dark purple":"401A60 26", "light purple":"9C74C8 24", "blue purple":"4A30A8 22", "purple blue":"4A30A8 22", violet:"6E38B0 24", viola:"5E2A8C 24", indigo:"382C8C 22", lavender:"A48CD0 26", lilac:"B69AD4 26", plum:"5E2248 28", "tyrian purple":"66023C 24",
  magenta:"C41E82 20", fuchsia:"D21E8C 20", fuscia:"D21E8C 20", pink:"EE6FA8 26", "hot pink":"EC2E8C 18", "light pink":"F4AEC8 26", "dark pink":"C83A78 20", rose:"D2466E 24",
  brown:"6E4426 18", "dark brown":"442818 18", "light brown":"9A6C44 18", tan:"C8A878 18", beige:"D8C6A0 24", khaki:"A89868 20", sand:"CDB488 22", caramel:"B4783C 16", cream:"F0E6C4 30", creamy:"F0E6C4 30", ivory:"F2ECD6 60",
  white:"F2F2F0 180", bianco:"F2F2F0 180", silver:"B4B8BC 180", argento:"B4B8BC 180", chrome:"C8CCD0 180", shadowchrome:"6E7276 180", zamac:"A8AAAC 180", unpainted:"A8AAAC 180", gray:"80848A 180", grey:"80848A 180", grigio:"7C8086 180", steel:"8C9298 180", gunmetal:"4A4E54 180", anthracite:"3C3F44 180", graphite:"44474C 180", charcoal:"3C3E42 180", slate:"5A626C 180", primer:"84807C 180", smoke:"5A5A5A 180",
  black:"17171A 180", nero:"17171A 180", ebony:"17171A 180", };
const FAMILY = { Red:"red", Orange:"orange", "Yellow/Gold":"yellow", Green:"green", Blue:"blue", "Purple/Pink":"purple", Brown:"brown", Black:"black", "White/Silver":"silver" };      // the name says nothing: the family's own color, with a wide range
const WEAK = new Set("chrome creamy cream steel smoke slate primer gunmetal sand shadowchrome unpainted".split(" "));      // only used when no other color is named: "Gold Chrome" is gold
const KEYS = Object.keys(T).sort((a, b) => WEAK.has(a) - WEAK.has(b) || b.split(" ").length - a.split(" ").length || b.length - a.length).map(k => [k, new RegExp(`\\b${k.replace(" ", "[ -]?")}(?:ish)?\\b`)]);
const FIX = [[/\bdk\b/g, "dark"], [/\blt\b/g, "light"], [/\bgrey\b/g, "gray"], [/\bdeep\b|\bdarker\b/g, "dark"], [/\bpale\b|\bpastel\b|\blighter\b/g, "light"]];
const hsv = hex => { const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return [!d ? 0 : ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360, hi ? d / hi : 0, hi / 255]; };
const toHex = (h, s, v) => "#" + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); }).join("").toUpperCase();
function one(text) {      // one paint: "dark metallic teal"
  const hit = KEYS.find(([, re]) => re.test(text)); if (!hit) return null; const [hex, range] = T[hit[0]].split(" "); let [h, s, v] = hsv(hex);
  const left = text.replace(hit[1], " "); if (!/dark|light/.test(hit[0])) { if (/\bdark\b|midnight/.test(left)) v *= .62; else if (/\blight\b/.test(left)) { s *= .62; v = Math.min(1, v * 1.25); } }
  return { hex:toHex(h, s, v), h, s, v, range:+range };
}
const memo = new Map();
function read(name, family) {
  const key = name + "|" + family; if (memo.has(key)) return memo.get(key); let t = String(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); FIX.forEach(([a, b]) => { t = t.replace(a, b); });
  const parts = t.split(/\s*(?:&|\/(?!\w*\/)|,|\band\b|\bover\b|\bto\b)\s*|\b(?:w\/|with\b)/), extra = t.search(/\bw\/|\bwith\b/), main = extra > 0 ? t.slice(0, extra).split(/\s*(?:&|\/|,|\band\b|\bover\b|\bto\b)\s*/) : parts;      // "with ..." is a roof, tank or fender, not the paint
  let out = main.map(one).filter(Boolean); if (!out.length && family && FAMILY[family]) { const f = one(FAMILY[family]); out = [{ ...f, range:Math.max(f.range, f.range === 180 ? 180 : 40) }]; } memo.set(key, out); return out;
}
const of = c => read(c.color || "", c.colorFamily);
const turn = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
// Hue counts most, because light changes it least: anything inside the range is a full match. Brightness only counts between clearly light and clearly dark
// paint. White, gray, silver and black are not told apart here, because the light in the room changes them too much (loose.js has its own rules for those).
function fit(c, [h, s, v]) {
  const L = of(c); if (!L.length) return 0; return Math.max(...L.slice(0, 2).map((p, i) => { let f; const dull = p.range === 180 || p.s < .2;
    if (s < .2 && dull) f = 0; else if (dull) f = -Math.min(1, (s - .2) * 3); else if (s < .3) f = 0;
    else { const d = turn(h, p.h), r = p.range; f = d <= r ? 1 : Math.max(-1, 1 - 2 * (d - r) / 25); if (f > 0 && Math.abs(p.v - v) > .45) f *= .5; } return i ? f * .7 : f; }));
}
window.EMBER_COLORS = { of, read, fit };
})();
