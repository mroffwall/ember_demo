// Project Ember: Social side CONFIG + DEMO DATA. Edit limits, demo people, demo groups and weekly boards here.
// Everything below is made up until accounts and a server exist.
window.EMBER_SOCIAL_DATA = {
  DEMO: true,
  // Everyone can be in ONE team (teams.js). These limits are for communities (called groups in the code):
  // Plan limits. groups = communities you can be in (created ones count); create = teams + communities you can start, together;
  // pins = groups shown on your profile. Leader / co-leader roles only work in PINNED groups, so pins = how many you can lead.
  TIER_LIMITS: {
    free: { label:"Free", groups:1, create:1, pins:1 },
    plus: { label:"Plus (demo)", groups:5, create:2, pins:2 }
  },
  COMMUNITY_MAX: 500,   // most members in a community. Teams have their own limit: teamMax in season.js
  GRACE_DAYS: 3,        // days to choose which groups to keep after dropping to a lower plan
  ARCHIVE_DAYS: 7,      // a group nobody can lead stays read-only this long, then is deleted
  SHOWCASE_MIN: 3, SHOWCASE_MAX: 6,   // cars a leader puts in a group's showcase (3 to 6 lays out in even rows)
  SHOWCASE_AUTO: 4,                   // until a leader picks: this many of the rarest cars
  HIGHLIGHT_MAX: 3,                   // small info boxes a leader can show under the group on the Social page
  // ---- Group logos. The pictures live in assets/grouplogos/ (see the README.txt there). One line per logo: the NUMBER is its place in
  // this list, and groups remember the number. To use your own drawing, save it in that folder and fix the file name on its line.
  LOGO_DIR: "assets/grouplogos/",
  GROUP_LOGOS: [
    "logo-01.svg", "logo-02.svg", "logo-03.svg", "logo-04.svg", "logo-05.svg",
    "logo-06.svg", "logo-07.svg", "logo-08.svg", "logo-09.svg", "logo-10.svg",
    "logo-11.svg", "logo-12.svg", "logo-13.svg", "logo-14.svg", "logo-15.svg",
    "logo-16.svg", "logo-17.svg", "logo-18.svg", "logo-19.svg", "logo-20.svg"
  ],
  NAME_MAX: 30, BLURB_MAX: 120,

  HIGHLIGHT_DEFAULT: ["rarest", "latest", "newmember"],
  // The choices for those boxes. Add an idea here, then add its case in highlight() in social-core.js.
  HIGHLIGHTS: {
    rarest:    { name:"Rarest car", desc:"The car with the most diamonds in the community collection." },
    latest:    { name:"Latest car added", desc:"The newest car a member added, and who added it." },
    boards:    { name:"Community leaderboards", desc:"The leader of each of the community's boards (up to 3)." },
    liked:     { name:"Most liked car", desc:"The car with the most likes." },
    common:    { name:"Owned by the most members", desc:"The car the most members have in common." },
    oldcar:    { name:"Oldest model year", desc:"The car with the earliest model year, whenever the diecast came out." },
    oldrel:    { name:"Oldest diecast", desc:"The earliest Hot Wheels release in the community." },
    biggest:   { name:"Biggest collection", desc:"The member with the most cars that count here." },
    newmember: { name:"Newest member", desc:"The latest person to join." },
    stats:     { name:"Community numbers", desc:"Cars, members and collectors at a glance." }
  },

  // Rule fields (all optional; a car must match every field that is set):
  //   makes[], bodies[], origins[] (maker country: DE, JP, US...), colors[] (color families), lines[] (Mainline, Premium, RLC...), minis[]
  //   minDia / maxDia   rarity diamonds
  //   relMin / relMax   year Hot Wheels RELEASED the diecast  (e.g. relMax:1999 = only diecasts made in 1999 or earlier)
  //   carMin / carMax   year of the REAL car                  (e.g. carMax:2009 = an '89 BMW M3 counts even if released in 2019)
  //                     Cars with no known real year (fantasy castings, unknown) never match a real-car-year rule.

  // Demo people. Garages are generated from the real catalog: cars matching "theme" (a rule) are far more likely.
  // pTheme / pBase = chance a themed / other car is in their garage; ver = share of those that are verified (only verified cars go online).
  friends: [
    { id:"maya", name:"Maya",  bio:"Porsche and anything with a race number.", seed:11, theme:{ makes:["Porsche"], bodies:["Race car"] }, pTheme:.45, pBase:.0010, ver:.9 },
    { id:"dev",  name:"Dev",   bio:"Old BMWs and German classics.",            seed:23, theme:{ makes:["BMW","Mercedes-Benz","Audi"], carMax:1999 }, pTheme:.30, pBase:.0008, ver:.8 },
    { id:"kai",  name:"Kai",   bio:"JDM, tuners, hot hatches.",                seed:37, theme:{ origins:["JP"] }, pTheme:.03, pBase:.0006, ver:.85 },
    { id:"rosa", name:"Rosa",  bio:"Only the rare stuff. 3 diamonds and up.",  seed:41, theme:{ minDia:3 }, pTheme:.012, pBase:.0002, ver:.95 },
    { id:"theo", name:"Theo",  bio:"Trucks, vans and SUVs.",                   seed:53, theme:{ bodies:["Truck","Van","SUV"] }, pTheme:.06, pBase:.0006, ver:.7 },
    { id:"ivy",  name:"Ivy",   bio:"Collects whatever is red.",                seed:67, theme:{ colors:["Red"] }, pTheme:.012, pBase:.0004, ver:.75 }
  ],
  // NEW_CASES = chance each demo person has a given car from the 2026 cases (so the monthly boards have something to score).
  NEW_CASES: .12,
  // Other demo collectors: not your friends, only seen on app-wide leaderboards.
  crowd: [
    { id:"redline_ron", name:"RedlineRon", seed:71, theme:{ relMax:1977 }, pTheme:.05, pBase:.0003, ver:.9 },
    { id:"jdm_jun",     name:"JDMJun",     seed:73, theme:{ origins:["JP"], relMin:2015 }, pTheme:.09, pBase:.0004, ver:.85 },
    { id:"muscle_mo",   name:"MuscleMo",   seed:79, theme:{ bodies:["Muscle car"] }, pTheme:.07, pBase:.0004, ver:.8 },
    { id:"sth_sam",     name:"STH_Sam",    seed:83, theme:{ minDia:4 }, pTheme:.06, pBase:.0003, ver:.95 },
    { id:"euro_elle",   name:"EuroElle",   seed:89, theme:{ origins:["DE","IT","GB","FR","SE"] }, pTheme:.025, pBase:.0004, ver:.8 },
    { id:"pegs_pat",    name:"PegsPat",    seed:97, theme:{ relMin:2022 }, pTheme:.04, pBase:.0004, ver:.6 },
    // Not in a team, so you can invite them to one you create.
    { id:"nia",   name:"Nia",   seed:101, theme:{ bodies:["Supercar"] }, pTheme:.05, pBase:.0005, ver:.85 },
    { id:"omar",  name:"Omar",  seed:103, theme:{ makes:["Ford"] }, pTheme:.04, pBase:.0005, ver:.8 },
    { id:"bea",   name:"Bea",   seed:107, theme:{ bodies:["Van","Truck"] }, pTheme:.05, pBase:.0005, ver:.85 },
    { id:"luca",  name:"Luca",  seed:109, theme:{ origins:["IT"] }, pTheme:.06, pBase:.0004, ver:.9 },
    { id:"priya", name:"Priya", seed:113, theme:{ origins:["JP"], colors:["Red","Blue"] }, pTheme:.05, pBase:.0004, ver:.85 },
    { id:"finn",  name:"Finn",  seed:127, theme:{ carMax:1969 }, pTheme:.02, pBase:.0004, ver:.8 }
  ],

  // Demo groups. A friend can pin only ONE group and holds a role (leader/co) only there.
  // allow / block = car ids the leader added or removed by hand. extra = made-up number of other members. archived: starts in the 7 day archive.
  groups: [
    { id:"crew", logo:1, name:"Garage Crew", blurb:"Our friends. Everything counts.", rule:{}, join:"request", extra:0,
      members:[ { id:"maya", role:"member", pinned:false, days:200 }, { id:"dev", role:"member", pinned:false, days:150 }, { id:"kai", role:"co", pinned:true, days:90 } ] },
    { id:"porsche-race", logo:2, name:"Porsche Race Cars", blurb:"Porsches built for the track. Nothing else.", rule:{ makes:["Porsche"], bodies:["Race car"] }, join:"open", extra:41,
      members:[ { id:"maya", role:"leader", pinned:true, days:400 } ] },
    { id:"rare", logo:8, name:"Rare Car Club", blurb:"Three diamonds or better.", rule:{ minDia:3 }, join:"request", extra:212,
      members:[ { id:"rosa", role:"leader", pinned:true, days:365 }, { id:"kai", role:"member", pinned:false, days:30 } ] },
    { id:"bmw", logo:4, name:"Classic BMW", blurb:"BMWs with a model year of 1999 or earlier, whenever the diecast came out.", rule:{ makes:["BMW"], carMax:1999 }, join:"open", extra:96,
      members:[ { id:"dev", role:"leader", pinned:true, days:300 } ] },
    { id:"euro", logo:5, name:"Vintage Euro", blurb:"European cars, diecasts released in 1989 or earlier.", rule:{ origins:["DE","IT","GB","SE","FR"], relMax:1989 }, join:"open", extra:158,
      members:[ { id:"dev", role:"member", pinned:false, days:120 } ] },
    { id:"race", logo:12, name:"Race Cars", blurb:"All makes, all track cars.", rule:{ bodies:["Race car"] }, join:"open", extra:77,
      members:[ { id:"maya", role:"member", pinned:false, days:80 } ] },
    { id:"dusty", logo:14, name:"Dusty Diecast", blurb:"Diecasts released before 1980. (Demo: its leader left and nobody claimed it.)", rule:{ relMax:1979 }, join:"open", extra:5, archived:true,
      members:[ { id:"theo", role:"member", pinned:false, days:60 } ] }
  ],

  // App-wide achievements: PLACEHOLDERS only (names to show the idea). A global ranking will be built on these later.
  ACHIEVEMENTS: ["First verified car", "10 verified cars", "First Treasure Hunt", "Community leader", "Weekly top 3", "Vintage hunter"],

  // What the "Report" button records, until a server and moderation dashboard exist.
  REPORT_REASONS: ["Fake or stolen photo", "Offensive name or description", "Personal info or an unsafe photo", "Bullying or harassment", "Spam", "Other"],

  TEAM_LINES: ["Weekly theme looks good for us.", "I can cover three spots this week.", "Who still has old stock to verify?", "Two more cars and we pass them.", "Saving my best one for next week."],
  // Demo chat lines; {car} means the person shares one of their cars that fits the group.
  CHAT_LINES: ["Found this one on the pegs today {car}", "Anyone else hunting this? {car}", "Finally verified mine.", "New case drops next week, who's going?",
    "Look what I traded for {car}", "Showcase looks great.", "Is this one a TH or just a nice mainline? {car}", "Swapping wheels on a beater, pics later."]
};
