// Project Ember: SEASON PLAN. This is the file to edit to schedule future boards. Nothing else needs to change.
//
// HOW IT WORKS
//   Give a date and what runs then. Any date you leave out uses the "rotation" lists at the bottom, so there is always a board.
//   Only plan ahead. Changing a week or month that has already started changes everyone's score.
//   Check your work in the app: Board > Season demo tools > Season planner. It lists what is coming and flags mistakes.
//
// DATES
//   months      "2027-01"      year-month
//   weeks       "2027-01-04"   always the Monday the week starts
//   quests      "2027-01"      the first month of a season (Jan, Mar, May, Jul, Sep, Nov)
//   challenges  "2027-01-11"   the Monday it starts; challenges run 2 weeks (the planner shows the valid start dates)
//
// RULES (leave out what you don't need; a car must match everything you list)
//   makes:["BMW"]   bodies:["Van"]   origins:["JP"]   colors:["Red"]   lines:["Premium"]
//   minDia / maxDia   diamonds          relMin / relMax   year the diecast was released          carMin / carMax   model year (when the vehicle came out)
window.EMBER_SEASON_PLAN = {

  // MONTHLY BOARDS: the month's own cases (a board also counts the cases of the 3 months before it), two x1.5 boosts (the second one unlocks halfway
  // through the month), and optionally:  bonus:[4 categories, one per week, like { name:"Red cars", rule:{ colors:["Red"] } }]  (else rotation.bonus)
  // and  virtual:{ name, rule }  for the virtual monthly board's theme (else rotation.vmonths). A month can hold only bonus or virtual: its cases then come from the rotation.
  months: {
    "2026-12": { year:2026, cases:["N", "P", "Q"], virtual:{ name:"Any card", rule:{} }, boosts:[ { name:"German cars", rule:{ origins:["DE"] } }, { name:"blue cars", rule:{ colors:["Blue"] } } ] }
  },

  // WEEKLY BOARDS: a name and a rule. thisYear:true adds the current year to the name and only counts cars released that year.
  weeks: {
    // example:  "2027-02-08": { name:"Red and green cars", rule:{ colors:["Red", "Green"] } }
  },

  // SEASON THEMES: every 2-month season has an overall theme (Solo, Team and the season quest follow it). 3 of its 8 or 9 weekly boards are about the
  // theme, 2 or 3 cover the regions the theme leaves out, and the rest are open to everything. The themes are in rotation.seasons below.
  // Without an entry here they take turns. To choose one, write the season's first month and the theme's name, like "2027-01": "Euro Tour".
  seasonsFrom: "2027-01",
  seasons: {
  },

  // SEASON QUESTS: one per 2-month season, with exactly 3 mini themes. A car earns a bigger bonus for each one it fits.
  quests: {
  },

  // CHALLENGE BOARDS: "one" is what counts once: "year", "make", "paint" (color + body type) or "versions" (releases of one casting).
  // goal = what earns the Finisher badge at any placement.
  challenges: {
  },

  // USED WHEN A DATE HAS NO PLAN. Each list runs in order, then starts again.
  rotation: {
    // focus = the 3 themed weekly boards. region = the region it already covers (JP, EU, US or empty). quest = which season quest goes with it.
    seasons: [
      { name:"JDM Legends", region:"JP", quest:"Tokyo After Dark", global:{ origins:["JP"] }, globalText:"Japanese cars", focus:[ { name:"Japanese cars", rule:{ origins:["JP"] } }, { name:"Japanese classics, 1989 and older models", rule:{ origins:["JP"], carMax:1989 } }, { name:"Japanese sports cars", rule:{ origins:["JP"], bodies:["Sports car"] } } ] },
      { name:"American Muscle", region:"US", quest:"Big Block Summer", global:{ bodies:["Muscle car"] }, globalText:"Muscle cars", focus:[ { name:"Muscle cars", rule:{ bodies:["Muscle car"] } }, { name:"American classics, 1972 and older models", rule:{ origins:["US"], carMax:1972 } }, { name:"American trucks", rule:{ origins:["US"], bodies:["Truck"] } } ] },
      { name:"Euro Tour", region:"EU", quest:"Autobahn", global:{ origins:["DE", "IT", "GB", "FR", "SE"] }, globalText:"European cars", focus:[ { name:"German cars", rule:{ origins:["DE"] } }, { name:"Italian cars", rule:{ origins:["IT"] } }, { name:"British, French and Swedish cars", rule:{ origins:["GB", "FR", "SE"] } } ] },
      { name:"Race Season", region:"", quest:"Track Weekend", global:{ bodies:["Race car", "Supercar", "Hypercar"] }, globalText:"Race cars, supercars and hypercars", focus:[ { name:"Race cars", rule:{ bodies:["Race car"] } }, { name:"Supercars and hypercars", rule:{ bodies:["Supercar", "Hypercar"] } }, { name:"Sports cars, 2000 and newer models", rule:{ bodies:["Sports car"], carMin:2000 } } ] },
      { name:"Work and Play", region:"", quest:"Workhorses", global:{ bodies:["Truck", "SUV", "Van", "Wagon"] }, globalText:"Trucks, SUVs, vans and wagons", focus:[ { name:"Trucks", rule:{ bodies:["Truck"] } }, { name:"SUVs", rule:{ bodies:["SUV"] } }, { name:"Vans and wagons", rule:{ bodies:["Van", "Wagon"] } } ] },
      { name:"True Colors", region:"", quest:"Red Continent", global:{ colors:["Red", "Blue", "Black"] }, globalText:"Red, blue and black cars", focus:[ { name:"Red cars", rule:{ colors:["Red"] } }, { name:"Blue cars", rule:{ colors:["Blue"] } }, { name:"Black cars", rule:{ colors:["Black"] } } ] }
    ],
    regions: [
      { id:"EU", name:"European cars", rule:{ origins:["DE", "IT", "GB", "FR", "SE"] } }, { id:"US", name:"American cars", rule:{ origins:["US"] } }, { id:"JP", name:"Japanese cars", rule:{ origins:["JP"] } }
    ],
    // open = weekly boards that fit any season
    open: [
      { name:"Anything from", thisYear:true }, { name:"Diecasts released before 2000", rule:{ relMax:1999 } }, { name:"Trucks, vans and SUVs", rule:{ bodies:["Truck", "Van", "SUV"] } },
      { name:"1969 and older models", rule:{ carMax:1969 } }, { name:"Green, orange and yellow cars", rule:{ colors:["Green", "Orange", "Yellow/Gold"] } }, { name:"Original Hot Wheels designs", rule:{ makes:["Fantasy"] } }, { name:"1980 to 1999 models", rule:{ carMin:1980, carMax:1999 } }
    ],
    quests: [
      { name:"Red Continent", parts:[ { name:"Red cars", rule:{ colors:["Red"] } }, { name:"European cars", rule:{ origins:["DE", "IT", "GB", "FR", "SE"] } }, { name:"Diecast from 2010 or later", rule:{ relMin:2010 } } ] },
      { name:"Tokyo After Dark", parts:[ { name:"Japanese cars", rule:{ origins:["JP"] } }, { name:"Black or blue cars", rule:{ colors:["Black", "Blue"] } }, { name:"Model year 1980 to 1999", rule:{ carMin:1980, carMax:1999 } } ] },
      { name:"Big Block Summer", parts:[ { name:"Muscle cars", rule:{ bodies:["Muscle car"] } }, { name:"Orange, green or yellow cars", rule:{ colors:["Orange", "Green", "Yellow/Gold"] } }, { name:"Model year 1971 or older", rule:{ carMax:1971 } } ] },
      { name:"Workhorses", parts:[ { name:"Trucks, vans and SUVs", rule:{ bodies:["Truck", "Van", "SUV"] } }, { name:"American cars", rule:{ origins:["US"] } }, { name:"Diecast from 2000 or later", rule:{ relMin:2000 } } ] },
      { name:"Autobahn", parts:[ { name:"German cars", rule:{ origins:["DE"] } }, { name:"White, silver or black cars", rule:{ colors:["White/Silver", "Black"] } }, { name:"Model year 1990 or newer", rule:{ carMin:1990 } } ] },
      { name:"Track Weekend", parts:[ { name:"Race cars", rule:{ bodies:["Race car"] } }, { name:"Blue or white cars", rule:{ colors:["Blue", "White/Silver"] } }, { name:"Diecast from 2015 or later", rule:{ relMin:2015 } } ] }
    ],
    // months = one line per calendar month, January first: the cases that month adds, of that month's year
    months: [
      { cases:["A", "B"] }, { cases:["C"] }, { cases:["D"] }, { cases:["E", "F"] }, { cases:["G"] }, { cases:["H"] },
      { cases:["J", "K"] }, { cases:["L"] }, { cases:["M"] }, { cases:["N"] }, { cases:["P"] }, { cases:["Q"] }
    ],
    // bonus = the weekly bonus categories on monthly boards, taken in turn (4 a month). Up to 2 cars that fit count on top. Any car, any year.
    bonus: [
      { name:"Red cars", rule:{ colors:["Red"] } }, { name:"Trucks and SUVs", rule:{ bodies:["Truck", "SUV"] } }, { name:"Japanese cars", rule:{ origins:["JP"] } }, { name:"Models from 1970 or older", rule:{ carMax:1970 } },
      { name:"Blue cars", rule:{ colors:["Blue"] } }, { name:"Muscle cars", rule:{ bodies:["Muscle car"] } }, { name:"German cars", rule:{ origins:["DE"] } }, { name:"Premium cars", rule:{ lines:["Premium"] } },
      { name:"Black cars", rule:{ colors:["Black"] } }, { name:"Race cars", rule:{ bodies:["Race car"] } }, { name:"American cars", rule:{ origins:["US"] } }, { name:"Models from 1980 to 1999", rule:{ carMin:1980, carMax:1999 } },
      { name:"Green cars", rule:{ colors:["Green"] } }, { name:"Hot rods", rule:{ bodies:["Hot rod"] } }, { name:"Italian cars", rule:{ origins:["IT"] } }, { name:"Original Hot Wheels designs", rule:{ makes:["Fantasy"] } },
      { name:"Yellow or gold cars", rule:{ colors:["Yellow/Gold"] } }, { name:"Vans", rule:{ bodies:["Van"] } }, { name:"British cars", rule:{ origins:["GB"] } }, { name:"Sports cars", rule:{ bodies:["Sports car"] } },
      { name:"White or silver cars", rule:{ colors:["White/Silver"] } }, { name:"Supercars and hypercars", rule:{ bodies:["Supercar", "Hypercar"] } }, { name:"Purple or pink cars", rule:{ colors:["Purple/Pink"] } }, { name:"Orange cars", rule:{ colors:["Orange"] } }
    ],
    // vmonths = the virtual monthly board's theme, one line per calendar month (packs are random, so virtual counts a theme instead of recent cases)
    vmonths: [
      { name:"European cars", rule:{ origins:["DE", "IT", "GB", "FR", "SE"] } }, { name:"Japanese cars", rule:{ origins:["JP"] } }, { name:"American cars", rule:{ origins:["US"] } },
      { name:"Sports cars, supercars and hypercars", rule:{ bodies:["Sports car", "Supercar", "Hypercar"] } }, { name:"Trucks, vans and SUVs", rule:{ bodies:["Truck", "Van", "SUV"] } }, { name:"Red, orange or yellow cars", rule:{ colors:["Red", "Orange", "Yellow/Gold"] } },
      { name:"Models from 1979 or older", rule:{ carMax:1979 } }, { name:"Blue, green or purple cars", rule:{ colors:["Blue", "Green", "Purple/Pink"] } }, { name:"Diecasts released 2015 or later", rule:{ relMin:2015 } },
      { name:"Race cars and muscle cars", rule:{ bodies:["Race car", "Muscle car"] } }, { name:"Black, white or silver cars", rule:{ colors:["Black", "White/Silver"] } }, { name:"Original Hot Wheels designs", rule:{ makes:["Fantasy"] } }
    ],
    boosts: [
      [ { name:"Japanese cars", rule:{ origins:["JP"] } }, { name:"green cars", rule:{ colors:["Green"] } } ],
      [ { name:"American cars", rule:{ origins:["US"] } }, { name:"red cars", rule:{ colors:["Red"] } } ],
      [ { name:"German cars", rule:{ origins:["DE"] } }, { name:"blue cars", rule:{ colors:["Blue"] } } ]
    ],
    weeks: [
      { name:"European cars", rule:{ origins:["DE", "IT", "GB", "FR", "SE"] } },
      { name:"Anything from", thisYear:true },
      { name:"Red Japanese cars, 2020 and newer", rule:{ origins:["JP"], colors:["Red"], relMin:2020 } },
      { name:"Muscle cars", rule:{ bodies:["Muscle car"] } },
      { name:"Diecasts released before 2000", rule:{ relMax:1999 } },
      { name:"Trucks, vans and SUVs", rule:{ bodies:["Truck", "Van", "SUV"] } },
      { name:"Race cars", rule:{ bodies:["Race car"] } },
      { name:"1969 and older models", rule:{ carMax:1969 } }
    ],
    challenges: [
      { name:"Time Traveler", desc:"Own diecasts from as many different release years as you can.", one:"year", unit:"years", goal:20 },
      { name:"One Car, Many Ways", desc:"Own as many different versions of a single casting as you can.", one:"versions", unit:"versions", goal:6 },
      { name:"Make Collector", desc:"Own cars from as many different makes as you can.", one:"make", unit:"makes", goal:15 },
      { name:"Paint Shop", desc:"Own as many color and body type combinations as you can, like a green van or a red race car.", one:"paint", unit:"combos", goal:25 }
    ]
  }
};
