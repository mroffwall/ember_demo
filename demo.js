// Project Ember: DEMO BUILD ONLY. make_demo.py adds this file to the copy that friends get; your own app never loads it.
// Everything runs twice as fast, in a season that starts the first time they open the app, the made-up players, and Mr_Offwall (your cars).
// Demo v2 (2026-12-31): they start on a Mercedes team (Benz NA, Silver rank halfway to Gold) and in a German car community (Autobahn Club),
// both with Mr_Offwall, at Bronze with 175 Solo points, with last season's 150th place quest reward, 7 starter packs and news alerts set.
window.EMBER_DEMO = (function () {
  const DAY = 864e5;
  const NEW = [      // cars from hotwheel-pics/hw_pics-2 (photographed 2026-12-30), not in my-cars.js yet
    "r-6f47ef4d86", "r-1462850bf4", "r-ecdbdfa361",                                      // loose Hot Wheels: Reventón Roadster, '19 Mercedes A-Class, Skyline H/T 2000GT-X
    "mr-ff3b6921ca", "mr-bd1eeb2099", "mr-51d8959225", "mr-9363bdf884",                  // loose Matchbox: Lexus GS430, Ferrari F50, Audi RS6 Avant, London Bus
    "mr-354ba5cad2", "mr-56942f555e", "mr-8096b28f52", "mr-d42ab74bb9", "mr-03ef657e0c"  // carded Matchbox: 230 SL, Ranger Prerunner, BMW 318ti, LM002, 3000GT
  ];
  const MINE = [...new Set([...["r-6f8f52eba8", "r-018df35365", "r-e94fc50569", "r-ee0670316b", "r-608c19bc00", "r-8bc57312e3", "r-8317b2b612", "r-6251b79687", "r-451b0cfa0e", "r-e55cdebc88", "r-cc435fc243", "r-bd3bcca5ed", "r-3af53d57cf", "r-4dff12aa63", "r-8effb0458b", "r-8af12f979c", "r-60ffe0952f", "r-c92e0cf018", "r-ef3d99e868", "r-588f6ba55a", "r-f27fc2ab9e", "r-b1cc6a0991", "r-9d1252fdfc", "r-308d5cdcda", "r-3fd6058167", "r-d153481cf0", "r-56bb13c439", "r-264e8c1b42", "r-efa39dbe1e", "r-0b5848121b", "r-1767608583", "r-cf51482a1d", "r-64a92c0d4e", "r-6f1bbddb68", "r-2461af59c3", "r-780983b6b1", "r-5a36c21819", "r-787c7ab3d2", "r-2e628df84c", "r-0f9b9bba8c", "r-4539a3dfb1", "r-ae232b12fd", "r-497d7ce8f3", "r-de448476c3", "r-38ced5e39b", "r-a1607f3d19", "r-9860ab521f", "r-20f283c6c5", "r-7a38531246", "r-b9944709cc", "r-09e1a96306", "r-e61abbc40d", "r-c4ee19e91e", "r-5d50bea995", "r-0d1889d460", "r-a9f24ec8cf", "r-8b4118063d", "r-235c570821", "r-86a955d551", "r-2261cd3afc", "r-e0312416f5", "r-b4059182ae", "r-00d6fe8fc5", "r-97bf799f60", "r-f0f8cd0533", "r-b917f5ce63", "r-2114daa45d", "r-6b8b56aefa", "r-3ab7954999", "r-71cb908564", "r-75ebab6383", "r-39f19ec2fe", "r-78ccda5dce", "r-f6510face6", "r-4dfa066f4a", "r-c85173fec1", "r-b729681fb1", "r-3bb2742601", "r-9ff7e653ef", "r-c6fab630f9", "r-b5efc12583", "r-c6f89392a0", "r-5b6621819b", "r-909d9f12b8", "r-a854c8ff6a", "r-84d2096070", "r-be075e2988", "r-7a2c8fd06b", "r-8fbf028392", "r-1780e132fe", "r-9a1e18e4d8", "r-3860d0d7d3", "r-ee6b939f86", "r-b5612e546e", "r-83501c8af8", "r-d840899772", "r-4d2c3b0e3f", "r-27128527ca", "r-58b718a732", "r-584e2cbccf"], ...NEW])];
  let start = 0;
  try { start = +localStorage.getItem("ember.demo.start") || 0; if (!start) { start = Date.now(); localStorage.setItem("ember.demo.start", start); } } catch (e) { start = Date.now(); }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}      // ask the phone not to clear their cars

  const D = {
    start, ids: MINE,
    // Twice as fast as the real app (days). A real season is 2 months, so this one is 4 weeks, with 2 monthly and 8 weekly boards.
    weekDays: 3.5, monthDays: 14, seasonDays: 28, personalDays: 1.5, chalDays: 7, joinDays: 3.5, waitDays: 7, safeDays: 14,
    plan: {
      months: [
        { year:2026, cases:["J", "M", "N"], boosts:[ { name:"German cars", rule:{ origins:["DE"] } }, { name:"blue cars", rule:{ colors:["Blue"] } } ] },
        { year:2025, cases:["J", "K", "P"], boosts:[ { name:"American cars", rule:{ origins:["US"] } }, { name:"red cars", rule:{ colors:["Red"] } } ] }
      ],
      weeks: [
        { name:"German cars", rule:{ origins:["DE"] } },
        { name:"American cars", rule:{ origins:["US"] } },
        { name:"Sports cars and supercars", rule:{ bodies:["Sports car", "Supercar"] } },
        { name:"Diecasts released 2023 or newer", rule:{ relMin:2023 } },
        { name:"Japanese cars", rule:{ origins:["JP"] } },
        { name:"Red cars", rule:{ colors:["Red"] } },
        { name:"Muscle cars", rule:{ bodies:["Muscle car"] } },
        { name:"British and Italian cars", rule:{ origins:["GB", "IT"] } }
      ],
      quest: { name:"Demo Quest: Warm-Up Laps", parts:[ { name:"German cars", rule:{ origins:["DE"] } }, { name:"White, silver or black cars", rule:{ colors:["White/Silver", "Black"] } }, { name:"Diecast from 2023 or newer", rule:{ relMin:2023 } } ] }
    },
    // What the made-up players may own: ordinary cars, plus some TH, STH and Chases. No prototypes, no rare collector cars.
    ordinary: c => !c.special.includes("prototype") && (c.dia <= 2 || c.special.some(s => s === "th" || s === "sth" || s === "chase")),
    botCars: (cap, skill) => Math.max(1, Math.round(cap * (.25 + .95 * skill))),      // how many fitting cars a league opponent has (used only if Mr_Offwall has none that fit)
    // Made-up opponents score around Mr_Offwall: from 60% to 140% of his score on the same board (team boards: your team without you).
    base:"offwall", spread:.4,
    // Last season: 150th of 1,000 in the season quest. That's the 101-250 band in quests.js (CFG.rewards): 4 boosts of ×1.25 for 3 weeks, no lives.
    last:{ place:150, boosts:4, by:1.25, weeks:3, lives:0 },
    solo:{ pts:175 },      // Bronze (Silver starts at 250)
    vsolo:{ pts:175 },     // the virtual season too: Bronze
    team:{ pts:338 },      // Silver, halfway to Gold (team points: Silver 175, Gold 500)
    starterPacks:7,
    mainCar:"r-277bb4c36a",      // first car on Main: Mercedes-Benz 500 E, Car Culture Canyon Warriors chase HKC57 (black, 0/5)
    wishlist:["r-277bb4c36a", "r-c77692c90e", "r-2025e79438"],      // the 500 E chase, the CLK-GTR (Boulevard premium JDJ27, Metalflake Silver), the gold Skyline chase (Car Culture Aerostyles JKF36)
    myTeam:"benz",
    teams:{
      benz:{ name:"Benz NA", logo:10, join:"request", blurb:"Mercedes-Benz fans. In the rankings, anything goes.", rule:{ makes:["Mercedes-Benz"] }, leader:"offwall", people:["offwall", "dev", "maya", "kai", "rosa", "theo"] },
      pit:{ name:"Pit Crew", logo:7, join:"request", blurb:"Friends chasing rank together.", rule:{}, leader:"nia", people:["nia", "omar", "bea", "luca", "priya", "finn"] },
      rats:{ name:"Track Rats", logo:13, join:"open", blurb:"Our collection is track cars only. In the rankings, anything goes.", rule:{ bodies:["Race car"] }, leader:"sth_sam", people:["ivy", "redline_ron", "jdm_jun", "muscle_mo", "sth_sam", "euro_elle", "pegs_pat"] }
    },
    social:() => ({ groups:{ german:{ role:"member", joined:Date.now() - 20 * DAY } }, pins:["german"] }),
    alerts:[ { make:"Mercedes-Benz", from:1970, to:2010 }, { make:"Porsche", from:1970, to:2010 }, { make:"BMW", from:1980, to:2000 } ]
  };
  // A made-up friend's garage, built from yours: they share some of your cars, and swap the rest for cars from the same year and line.
  let sib = null, extra = null, cool = null;
  D.garage = p => {
    if (p.id === "offwall") return { g:MINE.map(id => byId[id]).filter(Boolean), w:[] };
    if (!sib) { sib = {}; extra = [];
      CATALOG.forEach(c => { if (c.special.includes("prototype")) return;
        if (c.special.some(s => s === "th" || s === "sth" || s === "chase")) { if (+c.year >= 2019) extra.push(c); }
        else if (c.dia <= 2) (sib[c.year + "|" + c.productLine] = sib[c.year + "|" + c.productLine] || []).push(c); }); }
    const size = .5 + .65 * h32(p.id, 7), got = new Map(), add = c => { if (c) got.set(c.id, c); };
    MINE.forEach((id, i) => { const c = byId[id]; if (!c) return; const r = h32(id + p.id, p.seed);
      if (r > size) return;
      if (h32(id + p.id, p.seed + 1) < .25) add(c);
      else { const l = sib[c.year + "|" + c.productLine]; add(l ? l[Math.floor(h32(p.id + ":" + i, p.seed + 2) * l.length)] : c); } });
    const n = Math.floor(h32(p.id, 13) * 4);       // 0 to 3 special cars
    for (let i = 0; i < n && extra.length; i++) add(extra[Math.floor(h32(p.id + "x" + i, p.seed) * extra.length)]);
    // Benz NA teammates (not Mr_Offwall): 8 to 15 Mercedes-Benz each, mostly premiums, TH, STH and chases, plus 2 to 4 standout cars from other makes.
    if (D.teams.benz.people.includes(p.id) && p.id !== "offwall") {
      if (!cool) { const ok = c => !c.special.includes("prototype") && !c.unconfirmed, merc = CATALOG.filter(c => ok(c) && c.make === "Mercedes-Benz"), top = c => c.dia >= 2 || c.special.length > 0;
        cool = { merc:merc.filter(top), plain:merc.filter(c => !top(c)), other:CATALOG.filter(c => ok(c) && c.make !== "Mercedes-Benz" && c.make !== "Fantasy" && c.dia >= 2.5 && c.dia <= 4.5) }; }
      const pick = (list, k, salt) => { for (let i = 0; i < k && list.length; i++) add(list[Math.floor(h32(p.id + salt + i, p.seed + 5) * list.length)]); };
      pick(cool.merc, 5 + Math.floor(h32(p.id, 21) * 6), "mc"); pick(cool.plain, 3 + Math.floor(h32(p.id, 22) * 3), "mp"); pick(cool.other, 2 + Math.floor(h32(p.id, 23) * 3), "ot");
    }
    return { g:[...got.values()], w:[] };
  };
  // Made-up players get handle names, not people's names.
  const names = { maya:["CardKeeper", "Grabs one from every case."], dev:["SealedShelf", "Keeps them carded."], kai:["OpenBox", "Opens everything."],
    rosa:["PegScout", "Checks the pegs daily."], theo:["VanFan", "Trucks and vans."], ivy:["RedShelf", "Likes the red ones."],
    redline_ron:["RedlineFan", ""], jdm_jun:["TunerShelf", ""], muscle_mo:["MusclePegs", ""], sth_sam:["GoldFlame", ""], euro_elle:["EuroShelf", ""], pegs_pat:["PegsDaily", ""],
    nia:["TrackTape", ""], omar:["CardKing", ""], bea:["VanVault", ""], luca:["ScaleNut", ""], priya:["TinyTuner", ""], finn:["ClassicCrate", ""] };
  const data = window.EMBER_SOCIAL_DATA;
  [...data.friends, ...data.crowd].forEach(p => { const n = names[p.id]; if (n) { p.name = n[0]; p.bio = n[1] || p.bio || ""; } });
  data.friends.unshift({ id:"offwall", name:"Mr_Offwall", bio:"Made this app. These are his real cars.", seed:5, theme:{}, pTheme:0, pBase:0, ver:1 });
  data.groups.filter(g => g.id === "crew").forEach(g => g.members.unshift({ id:"offwall", role:"member", pinned:true, days:30 }));
  data.groups.unshift({ id:"german", logo:14, name:"Autobahn Club", blurb:"German cars only.", rule:{ origins:["DE"] }, join:"open", extra:134,
    members:[ { id:"offwall", role:"leader", pinned:true, days:120 }, { id:"dev", role:"co", pinned:false, days:110 }, { id:"maya", role:"member", pinned:false, days:80 }, { id:"euro_elle", role:"member", pinned:false, days:45 } ] });
  data.ACHIEVEMENTS = data.ACHIEVEMENTS || [];
  document.documentElement.classList.add("demo");
  // Updates: when the site has a newer build (version.json, written by make_demo.py), load it. Saved cars and progress stay.
  // Right after opening: straight away, with no question (nothing can be lost yet). Coming back to the app later: ask with "Update ready".
  // Browsers may keep the old page for up to 10 minutes (GitHub Pages), so the new one is loaded as index.html?u=<build>, a new address.
  (function () {
    const mine = window.EMBER_BUILD; let asked = ""; if (!mine) return;
    async function check(opening) {
      try { const r = await fetch("./version.json?t=" + Date.now(), { cache:"no-store" }); if (!r.ok) return; const v = (await r.json()).v;
        if (!v || v === mine || v === asked) return;
        const go = () => location.replace("./index.html?u=" + v);
        if (opening && new URLSearchParams(location.search).get("u") !== v) return go();      // not twice in a row, if the site is still sending the old page
        if (typeof askConfirm !== "function") return; asked = v;
        askConfirm({ safe:true, ok:"Update", title:"Update ready", text:"A new version of the demo is ready. Your cars and progress stay.", run:go });
      } catch (e) {}
    }
    check(true);
    addEventListener("load", () => setTimeout(() => check(false), 4000));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { asked = ""; check(false); } });
  })();
  return D;
})();
