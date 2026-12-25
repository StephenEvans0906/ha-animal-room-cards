# Corkbark: Share Animal and Growth

**Share Animal** (free): 📸 on the animal page's top bar opens a sheet with a live preview.
- Formats: Square (1080×1080) and Story (1080×1920). Colors: Forest (dark) and Sand (light).
- Switches: Photo, Age, Weight, Sex, Enclosure, Fun Stats. The choices are kept on the phone (`corkbark_share_v1`).
- The card shows the photo whole (contain) over a blurred fill, never cropped. It also shows the name, common and
  scientific name (from the care guide), morph, Age (from the new optional **Hatched** date) or Owned Since, sex,
  the latest weight in g (oz), the enclosure, and fun stats (Fed N Times, N Sheds, N Days Together). It's branded
  with the Corkbark icon and "Made With Corkbark". It gives no care verdicts.
- 📤 Share Picture: on a phone a PNG goes to the share sheet ("✅ Picture Ready: Pick Where To Post It"); on the web it's
  downloaded ("✅ Picture Saved"). Cancel: "Picture Not Shared"; failure: "⚠️ Couldn't Make The Picture".

**Growth** tab on the animal page (Overview · Growth · History · Details), free:
- Weight line (g with oz, dashed blue lines mark sheds), Length line (the new optional **Length (in)** on Weigh and
  Edit Entry), shed timeline (count, last shed, average days between, retained sheds in amber), feedings a month (last 12).
- Tap anywhere on a chart for the nearest point's date and value; ‹ › (48px) step through the points.
- "Longer Than Usual Since Last Meal" shows only with 4+ feedings, when the time since the last meal is at least twice
  the animal's own usual gap (the median of its last 10) and at least a week longer. It's hidden when feeding isn't
  tracked and for archived animals.
- Chart colors come from the theme's CSS variables. With 5 years of data, a chart set takes about 1 ms.

Code: `apps/reptile/www/rshare.js` (pure: age, facts, layout, SVG/canvas, growth data, chart SVG), wired into
`rapp.js`; styles in `styles.css`. Tests: test1340 (pure), test1341 (app flow), test1342 (store build).
Screenshots: the exported PNGs (`share-*.png`), the sheet (`share-sheet-*.png`), the Growth tab (`growth-tab*.png`).
