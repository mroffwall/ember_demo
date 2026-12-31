Body-type icons
===============
One small icon per body type, shown in the bottom-left corner of every card (next to the mini-set logo).
Square PNG with a transparent background, about 128 x 128 px, a simple silhouette that reads well when small (it is drawn about 18 px wide on a card).

File names the app looks for:

  supercar.png   (Supercar)
  hypercar.png   (Hypercar)
  sports-car.png   (Sports car)
  muscle-car.png   (Muscle car)
  hot-hatch.png   (Hot hatch)
  commuter-car.png   (Commuter car)
  luxury-car.png   (Luxury car)
  wagon.png   (Wagon)
  van.png   (Van)
  truck.png   (Truck)
  suv.png   (SUV)
  hot-rod.png   (Hot rod)
  race-car.png   (Race car)
  utility.png   (Utility)
  motorcycle.png   (Motorcycle)
  fantasy.png   (Fantasy)
  other.png   (Other)

Until a file exists, the card shows a faint dashed square there. To hide the placeholder squares, set badgePlaceholders to false in ember-app/app.js (ASSETS).
Each car's body type comes from database/scripts/body_types.py; correct any wrong one in database/overrides/body_types.csv
(see the full list to check in database/output/body_types_guess.csv).
