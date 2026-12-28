Due First colors (R7 confirm). jsdom's getComputedStyle does not apply selector specificity here (spec.js shows it painting the line red, which a browser would not), so this was checked by reading the CSS:
- `.kv span:first-child` (specificity 0,2,1) matches the `.duebig` span, because that span is the first child of the row's value span and a descendant of `.kv`.
- The urgency classes are single classes (0,1,0): isopod-room-card.js:2298 `.bad`, :2300 `.neg`; animal-room-cards.js:7635 `.neg`, `.warnc`; reptile-room-card.js:1982 `.late`, :2007 `.warnc`.
- The muted rule wins in all three cards: isopod-room-card.js:2265, animal-room-cards.js:7593, reptile-room-card.js:1923. No `.duebig` rule exists in any card.
Not rendered: Playwright/Chromium aren't installed.
