// A huge Plants note: a long journal-style note (what a "huge note" usually is) and growing lists, timed.
const L = require("./lib.js");
const { rec, boot, tick } = L;
const fs = require("fs");
const sentences = ["The rotala is growing fast and I trimmed it last week", "Ludwigia is melting a bit after the move", "Added more Monte Carlo on the left side (from Dave)", "Need to dose iron more often", "Java fern on the trunk is doing great", "Crypts melted again. Waiting for them to come back", "Water was cloudy on Monday", "Removed the hornwort because it was shedding everywhere"];
const prose = Array.from({ length: 80 }, (_, i) => sentences[i % sentences.length] + (i % 5 === 0 ? `. Week ${i}` : "")).join(". ") + ".";
(async () => {
  const out = [];
  {
    const h = await boot({ tanks: [rec("J", { id: "j", name: "J", group: "Fish", plants: prose })] });
    await h.open("J");
    out.push(`journal note (${prose.length} chars): offer = ${h.$("plreview") ? h.$("plreview").textContent : "none"}`);
    await h.click(h.$("plreview"));
    const names = [...h.q(".plreview").querySelectorAll(".kv > span:first-child")].map((x) => x.textContent).slice(0, 8);
    out.push(`  first rows of the review: ${JSON.stringify(names)}`);
  }
  for (const n of [100, 500, 2000]) {
    const note = Array.from({ length: n }, (_, i) => `Plant ${i}`).join(", ");
    const h = await boot({ tanks: [rec("T", { id: "t", name: "T", group: "Fish", plants: note })] });
    let t0 = Date.now(); await h.open("T"); const a = Date.now() - t0;
    t0 = Date.now(); await h.click(h.$("plreview")); const b = Date.now() - t0;
    t0 = Date.now(); await h.click(h.$("pl_use")); const c = Date.now() - t0;
    t0 = Date.now(); await h.click(h.q('[data-plopen]')); const d = Date.now() - t0;
    t0 = Date.now(); await h.click(h.$("pl_done")); const e = Date.now() - t0;
    t0 = Date.now(); await h.save(); const f = Date.now() - t0;
    t0 = Date.now(); await h.open("T"); const g = Date.now() - t0;
    out.push(`${n} plants (${note.length} chars): popup ${a} ms, review ${b}, Use ${c}, open row ${d}, Done ${e}, Save ${f} (${h.last()}), popup after ${g} ms`);
  }
  fs.writeFileSync(__dirname + "/out/perf.txt", out.join("\n") + "\n");
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
