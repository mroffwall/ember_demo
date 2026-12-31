Your own sheen images go here. Names: sth.png, th.png, chase.png, prototype.png (WebP also works if you
change the file name in index.html > ASSETS.foils).

How to draw one:
- Paint on a PURE BLACK background. The sheen is blended with "screen": black disappears, bright parts glow.
- About 1500 x 700 px for sliding sheens (it slides across the card, so it's ~3x wider than a card).
  For "still" or "cycle" sheens, a card-shaped 500 x 700 px is enough.
- Keep it soft: mid-greys and gentle colors look like foil; pure white washes out the photo.

Switches (index.html > ASSETS.foils):
- css: true/false   the sheens drawn in code
- drawn: true/false these image files
Both on = stacked. A missing file shows nothing, so you can add them one at a time.

Replace or stack: with replace: true (app.js > ASSETS.foils), adding your file for one type hides the code sheen
for that type only. Set replace: false to stack your art on top of the code sheen.

Age sheens (one near-flat band passing top to bottom):
- early-redline.png  released 1968-1972 (boldest, plus a gold glow)
- late-redline.png   released 1973-1977 (red)
- vintage.png        released 1978 up to 30 years ago (faint silver)
Draw these TALL, about 500 x 2100 px on black, with your band in the middle third.

Limited releases get sparkles (code only, style.css ".foil.spark").
