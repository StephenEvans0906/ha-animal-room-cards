# Animal Room Cards

Custom Home Assistant dashboard cards: `reptile-room-card`, `fish-room-card`, `isopod-room-card`, `morning-brief-card`, `packages-card`, and `ask-box-card`.
They read `local_todo` lists and call Home Assistant scripts, so they only work with that setup.

- Edit `cards/*.js`. Run `npm run build` (writes `dist/ha-animal-room-cards.js`) and `npm test`.
- Home Assistant loads `https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@main/dist/ha-animal-room-cards.js`; CI refreshes that CDN copy on every push to main.
- Rules for coding agents: see [AGENTS.md](AGENTS.md).
