// D4: a Hand Over Records file with wrong types in the animal and its entries, then every tab of the new animal's page,
// Today and the Animals list, with any error the app throws or logs.
const path = require("path"), fs = require("fs");
const { boot, sleep } = require("./corkbark-rig.js");
const { seed, animal } = require("./corkbark-seed.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const enc = (s) => new TextEncoder().encode(s);
const files = {
  "wrong types": { animal: { name: "Luna", species: 5, morph: ["a"], sex: { m: 1 }, hatched: 20251201, feedDays: "seven", feedMode: 9, care: "daily", tgt: [1, 2, 3], prey: { x: 1 }, preyPct: "lots", trackWeight: "yes", group: { g: 1 }, stage: 7, lengthIn: "long", guide: 42, notes: ["x"] }, log: [{ id: "a", type: "weight", date: "2026-12-01", grams: "heavy" }, { id: "b", type: "feed", date: "2026-12-02", prey: { a: 1 }, count: "many", sortKey: "soon" }, { id: "c", type: "shed", date: "2026-12-03", quality: 5 }] },
  "unknown entry types": { animal: { name: "Luna", species: "Ball Python" }, log: [{ id: "a", type: "constructor", date: "2026-12-01" }, { id: "b", type: "toString", date: "2026-12-02" }, { id: "c", type: "<b>bold</b>", date: "2026-12-03", note: "x" }] },
};
(async () => {
  for (const [label, body] of Object.entries(files)) {
    const T = await boot(seed({ animals: [animal("Rex", { species: "Ball Python", group: "snake" })], settings: { pro: true } }), undefined, (w) => { w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder; });
    const errs = []; T.w.addEventListener("error", (e) => errs.push(String(e.message))); T.w.console.error = (...a) => errs.push(a.map(String).join(" ").slice(0, 160));
    await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:backup"]');
    await T.R.addFileBytes("r.json", enc(JSON.stringify({ format: "corkbark-handover", version: 1, made: "2026-12-20T10:00:00Z", id: "luna", ...body })));
    await sleep(40); await T.click('[data-act="save"]'); await sleep(60);
    say(`== ${label}: toast "${T.toast()}"`);
    const lu = T.R.model.animals.find((a) => a.name === "Luna");
    if (!lu) { say("   no Luna"); continue; }
    await T.click('[data-act="tab"][data-t="animals"]');
    say(`   Animals list: "${(T.$(`[data-act="animal"][data-id="${lu.id}"]`) || { textContent: "(no row)" }).textContent.replace(/\s+/g, " ").slice(0, 120)}"`);
    await T.click(`[data-act="animal"][data-id="${lu.id}"]`);
    for (const t of ["overview", "growth", "history", "details"]) {
      const b = T.$(`[data-act="atab"][data-t="${t}"]`); if (!b) continue;
      await T.click(b);
      say(`   ${t}: "${T.$("main").textContent.replace(/\s+/g, " ").slice(0, 220)}"`);
    }
    await T.click('[data-act="tab"][data-t="today"]');
    say(`   Today drew ${T.$("main").textContent.length} chars; errors ${JSON.stringify(errs.slice(0, 4))}`);
    say(`   stored: ${JSON.stringify(JSON.parse(T.R.db.lists.animals.find((x) => x.summary === "Luna").description)).slice(0, 300)}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-corkbark-types.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
