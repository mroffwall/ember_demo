// Project Ember: MSRP = what a car cost new in US stores. Edit the numbers here.
// Each table is a list of [from this year on, price, known]. known = 1 when we found a source for that year, 0 when it is an estimate.
// A 4th number makes it a range: [from this year on, lowest, known, highest]. Every estimate has one, so an unknown price never shows as one exact number.
// A year with no row of its own uses the row before it. Anything that isn't known gets a * in the app.
// For a pack the price is for the WHOLE pack, and n says how many cars share it.
// Sources, checked 2026-12: Mattel Creations and shop.mattel.com (Car Culture $7.01, 2-packs $13 then $16, display sets $33 then $36, bundles $49.99), Hall's Guide (2025 prices),
// Wikipedia (basic cars about $1 until the early 2020s), NPR (69 to 89 cents in 1968), tinytrackcars.com (Team Transport 2024).
(function () {
const T = {
  basic:       [[1968, .69, 0, .98], [1973, .75, 0, .99], [1978, .89, 0, 1.09], [2000, 1, 1], [2022, 1, 0, 1.25], [2025, 1.25, 1]],
  fivePack:    [[1979, 3.49, 0, 4.49], [1994, 3.99, 0, 5.49], [2024, 5.29, 1], [2025, 5.69, 1]],
  premium:     [[1982, 1.99, 0, 2.99], [2005, 2.99, 0, 3.99], [2012, 3.49, 0, 4.49], [2015, 4.49, 0, 5.99], [2020, 5.49, 0, 6.49], [2023, 6.47, 1], [2025, 7, 1]],
  premium2:    [[2005, 6.99, 0, 8.99], [2018, 9.99, 0, 12.99], [2023, 13, 1], [2026, 16, 1]],
  premiumSet:  [[2005, 19.99, 0, 29.99], [2020, 29.99, 0, 34.99], [2022, 29.99, 1, 34.99], [2026, 36, 1]],          // display sets: 3 cars and a truck. Stores asked $29.95 to $33 for the 2022 to 2024 sets
  premium5:    [[2016, 19.99, 0, 29.99], [2023, 49.99, 1]],                                         // Fast & Furious bundles and other 5-car boxes
  transport:   [[1998, 3.99, 0, 5.99], [2018, 11.99, 0, 14.99], [2022, 14.99, 0, 16.99], [2024, 16.99, 1], [2025, 16.99, 0, 18.99]],
  silver:      [[1996, .99, 0, 1.99], [2018, 1.97, 0, 2.19], [2022, 2.17, 0, 2.79], [2025, 2.47, 0, 3.29]],
  specialty:   [[1989, .99, 0, 1.99], [2005, 1.49, 0, 2.49], [2015, 1.99, 0, 2.99], [2025, 2.49, 0, 3.49]],
  rig:         [[1999, 3.49, 0, 4.99], [2014, 4.49, 0, 5.99], [2023, 5.49, 0, 7.49]],
  colorChange: [[2008, 3.49, 0, 4.49], [2020, 4.49, 0, 5.49], [2024, 4.99, 0, 5.99]],
  monster:     [[2000, 3.99, 0, 5.99], [2018, 4.49, 0, 5.99], [2023, 4.99, 0, 6.99]],                  // single 1:64 monster trucks: a guess, no source found yet
  hotOnes:     [[1981, .89, 0, 1.19], [2011, 2.49, 0, 3.49], [2025, 2.49, 0, 3.49]],
  limited:     [[1978, 7.99, 0, 14.99], [2007, 9.99, 0, 19.99], [2018, 15, 0, 25], [2022, 20, 0, 30]],
  convention:  [[1998, 10, 0, 20], [2005, 15, 0, 25], [2013, 20, 0, 30], [2021, 25, 0, 40]],
  rlc:         [[2001, 7.99, 0, 12.99], [2006, 12.99, 0, 17.99], [2013, 15.99, 0, 21.99], [2019, 18, 0, 25], [2021, 20, 0, 28], [2025, 28, 0, 38]],      // 2025 and 2026 cars seen at $28 to $38 on Mattel Creations
  elite:       [[2022, 18, 0, 25], [2025, 22, 0, 30]],
  // ---- Matchbox. Sources, checked 2026-12: Walmart and Target's own "styles may vary" listings (basic $1.24, themed single $1.97 to $2.14, 5-pack $5.99 to $6.14,
  // Moving Parts $2.99 to $3.16, Collectors $6.88 to $9.99, Working Rigs $5.94), Mattel Creations (Collectors exclusives $25), worldclassantiques.com (39 to 47 cents in the early 1960s).
  // Lines with no source yet (Sky Busters, Convoys, King Size, Yesteryear) show "Not added yet" instead of a guess.
  mbBasic:     [[1953, .39, 0, .49], [1960, .39, 1, .47], [1968, .49, 0, .69], [1973, .59, 0, .89], [1978, .89, 0, 1.09], [2000, .99, 0, 1.09], [2022, 1, 0, 1.25], [2025, 1.24, 1]],
  mbThemed:    [[2018, .99, 0, 1.99], [2025, 1.97, 1, 2.14]],
  mbFivePack:  [[1980, 3.49, 0, 4.49], [1994, 3.99, 0, 5.49], [2020, 4.99, 0, 5.99], [2025, 5.99, 1, 6.14]],
  mbMoving:    [[2020, 1.99, 0, 2.99], [2025, 2.99, 1, 3.16]],
  mbCollector: [[2004, 2.99, 0, 3.99], [2016, 4.99, 0, 6.99], [2025, 6.88, 1, 9.99]],
  mbRigs:      [[2016, 3.99, 0, 5.49], [2025, 5.94, 1]],
  mbCreations: [[2020, 20, 0, 30], [2024, 25, 1]]
};
// One exact product, by diecast number: [price, cars in it, what it is].
const EXACT = { JBX17:[50, 6, "6-car set"] };
// Display sets the catalog lists as more than 4 pieces, by diecast number (Group B: the van and its trailer count as two).
const PIECES = { HKC18:5 };
const FREE = /employee|dinner|dance|toy fair|\bpromo|model shop|sweepstakes|club kit|trophy|winner|giveaway/i;       // given away, so there never was a store price
const at = (t, y) => { const l = T[t]; return l.filter(r => r[0] <= y).pop() || l[0]; };
function msrp(c) {
  const x = EXACT[c.toyNum]; if (x) return { v:x[0], n:x[1], what:x[2], star:false };
  const s = c.series || "", L = c.productLine, y = +c.year || 2010, noYear = !+c.year;
  if (L === "Prototype" || L === "Virtual Garage" || FREE.test(s)) return { none:L === "Prototype" ? "Never sold" : "Not sold in stores" };
  const m = /(\d+)[- ]?(?:car )?(?:pack|car (?:premium |display )?(?:set|collection))/i.exec(s), n = m && +m[1] > 1 ? +m[1] : 0;
  const one = (t, n1 = 1, what = "") => { const r = at(t, y); const star = !r[2] || noYear || y < r[0]; return { v:r[1], hi:r[3] || (star ? Math.round(r[1] * 125) / 100 : r[1]), n:n1, what, star }; };      // not known = always a range
  const many = (t, k, what) => { const r = at(t, y), sum = v => Math.round(v * k * 100) / 100; return { v:sum(r[1]), hi:sum(r[3] || r[1] * 1.25), n:k, what, star:true }; };         // no price for this pack: so many single cars
  if (c.brand === "Matchbox") {
    if (L === "Prototype" || FREE.test(s) || L === "Convention") return { none:L === "Prototype" ? "Never sold" : "Not sold in stores" };
    if (L === "5-Pack") return one("mbFivePack", 5, "5-pack");
    if (L === "Multi-Pack") return many("mbBasic", n || 9, n ? `${n}-pack` : "multi-pack");       // 8-, 9- and 10-packs; the size is often not said
    if (L === "Mattel Creations") return one("mbCreations");
    if (L === "Limited") return one("limited");
    const t = { Mainline:"mbBasic", "Regular Wheels":"mbBasic", Superfast:"mbBasic", Themed:y >= 2018 ? "mbThemed" : "mbBasic", "Moving Parts":"mbMoving", Collectors:"mbCollector", "Working Rigs":"mbRigs" }[L];
    if (!t || y < T[t][0][0]) return { none:"Not added yet" };
    return n ? many(t, n, `${n}-pack`) : one(t);
  }
  if (L === "Premium") {
    if (/team transport|transporter/i.test(s)) return one("transport", 2, "car and truck set");
    if (/collector set/i.test(s)) { const k = PIECES[c.toyNum] || 4; return one("premiumSet", k, `${k}-piece set`); }
    if (/bundle/i.test(s) || n === 5) return one("premium5", 5, "5-car box");
    if (n === 2) return one("premium2", 2, "2-pack");
    if (/multipack/i.test(s)) return many("basic", 10, "10-pack");
    return n ? many("premium", n, `${n}-car set`) : one("premium");
  }
  if (L === "5-Pack") return one("fivePack", 5, "5-pack");
  if (L === "Multi-Pack") return many("basic", n || 10, n ? `${n}-pack` : "10-pack");       // "Multipack Exclusive" doesn't say the size; most are 9, 10 or 20 cars
  const t = { Mainline:"basic", Redline:"basic", "Silver Series":"silver", "Hot Ones":"hotOnes", "Monster Trucks":"monster", Limited:"limited", Convention:"convention", RLC:"rlc", "Elite 64":"elite" }[L]
    || (/super rigs|transporter|hauler|pavement pounders|truckin/i.test(s) ? "rig" : /color (shifters|reveal)/i.test(s) ? "colorChange" : "specialty");
  return n ? many(t, n, `${n}-pack`) : one(t);
}
window.EMBER_MSRP = { of:msrp };
})();
