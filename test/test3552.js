// The look audit (test3552): corkbark's screens in docs/design/ecosystem/audit/screens.json, half 1 (test/audit-check.js),
// opened again from their taps; each is reached and has only the kit's buttons, headings and sheets.
require("./audit-check")("corkbark", 1, 3552).catch((e) => { console.error(e); process.exit(1); });
