# App icon set (Siphon, Leaflitter, Corkbark)

Stephen approved these on 24 Dec 2026: Leaflitter = gold isopod, Corkbark = chameleon (option B).
They follow Siphon's icon formula so the three read as one bundle:

- Dark radial background lit from the top-left, one color per app (Siphon teal, Leaflitter moss green #1d4227 → #07130a, Corkbark warm brown #4a2c18 → #130a06).
- One flat creature facing left, one main color plus one darker accent, the same black eye with a white highlight dot.
- A small outline accent top-left where Siphon has its bubbles: falling leaves (Leaflitter), a basking sun (Corkbark).
- Full-bleed square art: no baked-in rounded corners (stores and launchers apply their own mask).

Files: `leaflitter.svg`, `corkbark.svg` (512 viewBox, source of truth) and 1024 px PNG renders.
For Android adaptive icons, use the background gradient as the background layer and the creature + accent as the foreground, kept inside the 66/108 safe zone.
