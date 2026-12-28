// The look audit (test3550): siphon's screens in docs/design/ecosystem/audit/screens.json, part 2 of 3
// (test/audit-check.js), opened again from their taps; each is reached and has only the kit's buttons, headings and sheets.
require("./audit-check")("siphon", 1, 3550).catch((e) => { console.error(e); process.exit(1); });
