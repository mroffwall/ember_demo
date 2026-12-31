// Project Ember: which mini-sets share ONE symbol. Every year, pack and spelling of the same series belongs together:
// "Muscle Mania", "HW Showroom: Muscle Mania", "Muscle Mania - Mopar" and "Muscle Mania 5-Pack" are all Muscle Mania.
// "Monster Trucks" is a type of car, not a series: the body badge already says it. So those sets go by their own names (Demolition Doubles, Crash Legends).
// How a set finds its series:  1. MOVE (by exact name)  2. SAME (the first line whose words fit)  3. what is left of its name after STRIP.
// The picture is assets/minisets/<file>.png, where <file> is the name in lowercase with dashes ("HW Race Day" -> hw-race-day.png).
// database/scripts/make_miniset_list.py reads this file too: keep one entry per line, written the same way.

// Parts of a name that don't make it another series: packs, series numbers, years, and the 2013 to 2015 umbrella names in front.
window.EMBER_MINI_STRIP = [
  /^(?:(?:hw|hot wheels) )?monster truck\w*\s*:?\s*(?:hwmt )?/i,
  /\s+\d+\/\d+$/,
  /\s*\((?:series|set|wave|mix|case|part|vol\.?|international)\b[^)]*\)/i,
  /^(?:hw|hot wheels) (?:city|race|racing|off-road|workshop|showroom|imagination|stunt)\s*:\s*/i,
  /[\s,:-]*\b(?:themed )?(?:multi-?packs?|\d+-(?:car )?packs?|\d+-car (?:set|collection)|gift ?packs?)\b.*$/i,
  /[\s,:-]*\b(?:series|set|mix|wave|collection) (?:\d+|[ivx]+|one|two|three|four)$/i,
  /^(?:19|20)\d\d\s+|[\s,:(-]+(?:19|20)\d\d\)?$/i,
  /\s*(?::| - | \/ ).*$/,
  /\s+(?:set|series|exclusives?|[ivx]{2,4}|\d)$/i,
];

// Series that go by several names. The first line that fits wins.   name = the series   plain = too general for a symbol   hide = also not in the menu   short = the letters shown until it is drawn (else the first letters of its words)
// Fast & Furious stays on the first line: the app also checks a car's series name with it.
window.EMBER_MINI_SAME = [
  { name:"Fast & Furious", short:"F&F", rx:/fast (&|and) furious|fast x\b|spy racers/i },
  { name:"Treasure Hunt", short:"TH", rx:/trea[s$]ure hunt|\bt-hunts?\b/i },
  { name:"Themed Multipacks", rx:/themed (multi|2-)packs?/i },
  { name:"Mainline", plain:true, rx:/^mainlines?$|^hot wheels( \d+)?( \d+-pack.*)?$|^(unknown|unnamed|n\/?a)$|^model series$|^blue (box|grid|card)|\bmainline\b/i },
  { name:"Multipacks", plain:true, rx:/^(hot wheels )?(\d+-|multi-?|gift )packs?( (exclusives?|bonus.*))?$|^various /i },
  { name:"Country releases", plain:true, rx:/^(france|mexico|india|malaysia|japan|brazil|uk|canada|european?) release|^venezuelan|^international$|^leo hot wheels|^clover cars/i },
  { name:"Car brands", plain:true, rx:/^(hot wheels )?(ferrari|porsche|bmw|ford|gm|mopar|volkswagen|nissan|honda|toyota|mazda|subaru|lamborghini|chevrolet|chevy|corvette|camaro|mustang|mercedes(-benz)?|audi|dodge|datsun|aston martin|mclaren|lotus|pontiac|jaguar|cadillac|jeep|land rover|bugatti|chevy bel air)( (\d+-pack|set))?$/i },
  { name:"Stores and promos", plain:true, rx:/\b(promo(s|tional?)?|wal-?mart|k-?mart|target|kroger|toys r us|jiffy lube|little debbie|jc whitney|lexmark|getty|shell|mcdonald'?s|gift card)\b/i },
  { name:"Monster Jam", rx:/monster jam/i },
  { name:"Demolition Doubles", rx:/demol\w*tion dou?bles/i },
  { name:"Monster Trucks Live", rx:/monster trucks live/i },
  { name:"Glow in the Dark Monster Trucks", rx:/monster trucks?:? glow in the dark/i },
  { name:"Hot Wheels Monster Trucks", plain:true, hide:true, rx:/^((hw|hot wheels) )?monster trucks?( (maker|racing))?( \d+-pack)?$|crushed (car|die-cast)|original car/i },
  { name:"HW Race Team", rx:/^(?!hot wheels id).*race team\b/i },
  { name:"HW Mega Hauler", rx:/mega hauler/i },
  { name:"Conventions", short:"CON", rx:/convention|collectors nationals|custom car show|comic-?con|\bsdcc\b|dinner dance|\bnationals\b/i },
  { name:"Employee cars", rx:/\bemployee/i },
  { name:"Anniversary", short:"YRS", rx:/anniversary|\b\d+ years of hot wheels|\b(mustang 50th|corvette 60th|camaro fifty|mustang 60|50th)\b/i },
  { name:"Team Transport", rx:/team transport\b(?!er)/i },
  { name:"Car Culture", rx:/^car culture|car culture \d-pack/i },
  { name:"RLC", short:"RLC", rx:/\brlc\b|red ?line club|^hwc(\.com)?\b|^hcw\.com/i },
  { name:"Since '68", short:"S68", rx:/^since '68/i },
  { name:"Batman", rx:/batman|batmobile|batcave|dark knight/i },
  { name:"Marvel", short:"MVL", rx:/marvel|avengers|spider-?man|x-men|guardians of the galaxy|iron man|captain america/i },
  { name:"Star Wars", rx:/star wars/i },
  { name:"Halloween", short:"BOO", rx:/halloween/i },
  { name:"Easter", rx:/easter\b|egg-?s?clusives?|eggs-treme/i },
  { name:"Valentine's", rx:/valentine/i },
  { name:"Holiday Hot Rods", short:"XMAS", rx:/^(?:hw |hot wheels )?holiday|christmas|advent calendar/i },
  { name:"Happy Birthday", rx:/^happy birthday/i },
  { name:"First Editions", short:"1ST", rx:/first editions?/i },
  { name:"Mystery Models", rx:/^mystery (model|car)s?\b/i },
  { name:"Muscle Mania", rx:/muscle mania/i },
  { name:"Color Shifters", rx:/colou?r shifters?/i },
  { name:"Classics", short:"CLS", rx:/^(hot wheels )?classics\b/i },
  { name:"Pro Racing", rx:/^pro racing/i },
  { name:"Hot Wheels Garage", rx:/^(?:the )?(?:hot wheels|hw) garage\b|(larry|phil|wayne)'s garage|^hw (workshop|showroom): hw garage/i },
  { name:"HW Decades", rx:/^hw: |^(hw )?(the )?'?[5-9]0'?s\b(?!.*(favorites|cruisin|muscle))/i },
  { name:"Street Beasts", rx:/street beasts?/i },
  { name:"Sweet Sixteen", rx:/^sweet (16|sixteen)$/i },
  { name:"World Race", rx:/world race\b|highway 35/i },
  { name:"FAO Schwarz", rx:/fao schwarz/i },
  { name:"HW Drag Racers", rx:/^(hw )?drag (racers|strip)\b|^hw race: drag/i },
  { name:"Entertainment", rx:/^(retro|replica|hot wheels) entertainment|^pop culture|^nostalgi(a|c brands)/i },
  { name:"Collector Edition", plain:true, rx:/^collector edition|^virtual collection|^premium$|^action( \d+-pack)?$|^editor.s choice$|^bonus car$|^hw showroom$|^team: /i },
  { name:"Tooned", rx:/^(hw city: )?tooned/i },
  { name:"HW Racing", rx:/^hot wheels racing\b/i },
  { name:"Flying Colors", rx:/flying colors/i },
  { name:"Final Run", rx:/^final run/i },
  { name:"Grand Prix", rx:/^grand prix/i },
  { name:"AcceleRacers", rx:/acceleracers/i },
  { name:"Sweet Rides", rx:/sweet rides/i },
  { name:"Auto Affinity", rx:/^auto affinity/i },
  { name:"Hall of Fame", rx:/hall of fame/i },
  { name:"Color Reveal", rx:/^color reveal/i },
  { name:"Color Racers", rx:/^(automagic . )?color racers/i },
  { name:"HW City Works", rx:/city works/i },
  { name:"Slick Rides", rx:/slick rides/i },
  { name:"HW Hot Rods", rx:/^(hw |hot wheels )?hot rods\b/i },
  { name:"Team Hot Wheels", rx:/^team hot wheels/i },
  { name:"Forza", rx:/\bforza\b/i },
];
window.EMBER_MINI_MOVE = {      // "Exact set name":"Name of the series it belongs to"
};

// Two or more series that should use the SAME picture, without copying or renaming files:   "Name of the series":"file"   (assets/minisets/<file>.png)
window.EMBER_MINI_PICTURE = {
  "HW Race Team":"checkered-flag",
  "HW Racing":"checkered-flag",
  "Racing Circuit":"checkered-flag",
  "World Racers":"checkered-flag",
  "Race Aces":"checkered-flag",
  "HW Track Champs":"checkered-flag",
};
// A series gets a symbol when it has 50 or more cars, or 15 or more and still came out in 2020 or later. Add a smaller or older one here by name to give it one too.
window.EMBER_MINI_RULE = { big:50, small:15, since:2020 };
window.EMBER_MINI_ALSO = [
];
