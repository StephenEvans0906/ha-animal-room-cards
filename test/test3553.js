// The look audit (test3553): leaflitter's screens in docs/design/ecosystem/audit/screens.json, half 0 (test/audit-check.js),
// opened again from their taps; each is reached and has only the kit's buttons, headings and sheets.
require("./audit-check")("leaflitter", 0, 3553).catch((e) => { console.error(e); process.exit(1); });
