# Animal Room Cards

Custom Home Assistant dashboard cards: `reptile-room-card`, `fish-room-card` and `isopod-room-card`.
They read `local_todo` lists and call Home Assistant scripts, so they only work with that setup.

- Edit `cards/*.js`. Run `npm run build` (writes `dist/ha-animal-room-cards.js`) and `npm test`.
- Installed through HACS as a custom Dashboard repository; HACS loads `dist/ha-animal-room-cards.js`.
- Rules for coding agents: see [AGENTS.md](AGENTS.md).
