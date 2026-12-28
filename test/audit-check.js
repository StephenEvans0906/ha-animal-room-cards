// The look audit's screen check (test3549-test3554; docs/design/ecosystem/audit/): opens again, from its taps, every screen
// of one app listed in screens.json (a third of them per test, so each stays well under the runner's 3 minutes), and fails
// when a screen can't be reached or when what's on top has a button, heading or sheet without a kit class, or a UI emoji
// where the kit has a line icon (test/audit-rig.js SCAN). What's left different on purpose is in allow.json, by app and
// screen title, with the reason in mismatches.md. Not a test itself: run(app, part 0-2, test number).
const assert = require("assert"), fs = require("fs"), path = require("path");
module.exports = async function run(app, half, num, parts = 3) {
  const DIR = path.join(__dirname, "../docs/design/ecosystem/audit");
  const all = JSON.parse(fs.readFileSync(path.join(DIR, "screens.json"), "utf8")).filter((s) => s.app === app && !s.variantOf); // (a variant: the same screen for another entry)
  const allow = JSON.parse(fs.readFileSync(path.join(DIR, "allow.json"), "utf8"));
  const size = Math.ceil(all.length / parts), from = half * size, mine = all.slice(from, from + size);
  assert.ok(all.length >= 15, `${app}: screens.json lists the app's screens (${all.length})`);
  const { chromium } = require("playwright");
  const A = require("./audit-rig");
  const b = await chromium.launch();
  const bad = [];
  try {
    for (const s of mine) {
      const h = await A.R.open(b, app, { photos: false });
      try {
        if (!(await A.replay(h, app, s.steps))) { bad.push(`#${s.n} ${s.title}: not reached (${s.steps.join(" → ")})`); continue; }
        const sc = await A.scan(h);
        if (sc.title !== s.title && !sc.title.includes(s.title) && !s.title.includes(sc.title)) bad.push(`#${s.n} ${s.title}: a different screen (${sc.title})`);
        const ok = (allow[app] && allow[app][s.title]) || [];
        for (const [k, list] of Object.entries(sc.find)) for (const v of list) if (!ok.some((p) => v.includes(p))) bad.push(`#${s.n} ${s.title}: ${k} ${v}`);
        if (h.errors.length) bad.push(`#${s.n} ${s.title}: page errors ${h.errors.join("; ")}`);
      } finally { await h.close(); }
    }
  } finally { await b.close(); }
  assert.deepStrictEqual(bad, [], `${app}: every screen reached and the kit's`);
  console.log(`ok test${num}: ${app} screens ${from + 1}-${from + mine.length} of ${all.length} reached, all kit`);
};
