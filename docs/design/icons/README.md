# App icon set (Siphon, Leaflitter, Corkbark)

Stephen approved these on 24 Dec 2026 (revised the same evening): Leaflitter = slate-gray isopod in a long, low side view (overlapping plates, legs, antennae, tail points) (#a3afb8, dark #6b7780) on brown with light-green leaves (#b9eaa0); Corkbark = orange chameleon (#f0a344, dark #b8701f, sun #ffd27a) on forest green, stripes clipped to the body.
They follow Siphon's icon formula so the three read as one bundle:

- Dark radial background lit from the top-left, one color per app (Siphon teal, Leaflitter leaf-litter brown #4a3020 → #140b06, Corkbark forest green #1f4a2a → #06140a).
- One flat creature facing left, one main color plus one darker accent, the same black eye with a white highlight dot.
- A small outline accent top-left where Siphon has its bubbles: falling leaves (Leaflitter), a basking sun (Corkbark).
- Full-bleed square art: no baked-in rounded corners (stores and launchers apply their own mask).

Files: `leaflitter.svg`, `corkbark.svg` (512 viewBox, source of truth) and 1024 px PNG renders.
For Android adaptive icons, use the background gradient as the background layer and the creature + accent as the foreground, kept inside the 66/108 safe zone.
