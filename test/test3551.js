// The look audit (test3551): siphon's screens in docs/design/ecosystem/audit/screens.json, part 3 of 3
// (test/audit-check.js), opened again from their taps; each is reached and has only the kit's buttons, headings and sheets.
require("./audit-check")("siphon", 2, 3551).catch((e) => { console.error(e); process.exit(1); });
