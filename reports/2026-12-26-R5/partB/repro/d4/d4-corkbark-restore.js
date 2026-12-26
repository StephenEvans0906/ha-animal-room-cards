// D4: Corkbark Restore From A File with hostile backups: settings of the wrong type (feedDay, payday, remind, away,
// sitter), records whose JSON is broken or of the wrong type, script in names, built-in names as ids. After the restore,
// every tab is drawn and any error is caught.
const path = require("path"), fs = require("fs");
const { boot, sleep } = require("./corkbark-rig.js");
const { seed, animal } = require("./corkbark-seed.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const XSS = `<img src=x onerror="window.__pwned=(window.__pwned||0)+1">`;
const item = (summary, d) => ({ uid: `u-${Math.random().toString(36).slice(2)}`, summary, status: "needs_action", description: typeof d === "string" ? d : JSON.stringify(d) });
const cases = {
  "settings of the wrong type": { settings: { feedDay: { x: 1 }, payday: "soon", payEvery: -3, retryDays: "many", remind: "yes", away: [1, 2], sitter: 5, __proto__x: 1 }, lists: { animals: [item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7 })], log: [] } },
  "records of the wrong type and broken JSON": { settings: {}, lists: { animals: [item("Rex", "{broken"), item("Ghost", "[1,2]"), item("Num", "5"), item("Ok", { id: "ok", name: "Ok" }), { summary: 5, description: "{}" }, null, "x"], log: [item("x", { id: "l1", type: "feed", date: "not a date", animalId: "ok" }), item("y", { id: "l2", type: 7, date: "2026-12-01", animalId: "ok" }), item("z", { id: "l3", type: "weight", date: "2026-12-02", animalId: "ok", grams: "<b>" })], freezer: [item("Rats", { id: "f", qty: "lots" })] } },
  "script in names and built-in ids": { settings: {}, lists: { animals: [item(XSS, { id: "__proto__", name: XSS, species: XSS, morph: XSS }), item("constructor", { id: "constructor", name: "constructor" }), item("toString", { id: "toString", name: "toString", dam: "constructor", sire: "__proto__" })], log: [item("x", { id: "l1", type: "feed", date: "2026-12-01", animalId: "__proto__", prey: XSS }), item("y", { id: "l2", type: "feed", date: "2026-12-01", animalId: "constructor" })] } },
};
(async () => {
  for (const [label, body] of Object.entries(cases)) {
    const T = await boot(seed({ animals: [animal("Mine", { species: "Corn Snake", group: "snake" })], settings: {} }), undefined, (w) => { w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder; });
    const errs = []; T.w.addEventListener("error", (e) => errs.push(String(e.message))); T.w.console.error = (...a) => errs.push(a.map(String).join(" ").slice(0, 160));
    T.R.importText(JSON.stringify({ format: "reptile-room-backup", version: 1, ...body }).replace('"__proto__x"', '"__proto__"')); await sleep(40);
    const title = T.$("#shtitle") ? T.$("#shtitle").textContent : "(no sheet)";
    let res = `sheet "${title}" toast "${T.toast()}"`;
    if (T.$('[data-act="save"]')) { await T.click('[data-act="save"]'); await sleep(80); res += ` → "${T.toast()}"`; }
    const drawn = [];
    for (const t of ["today", "animals", "money", "more"]) { const b = T.$(`[data-act="tab"][data-t="${t}"]`); if (!b) continue; try { await T.click(b); drawn.push(`${t} ${T.$("main") ? T.$("main").textContent.length : 0}`); } catch (e) { drawn.push(`${t} THREW ${e.message}`); } }
    for (const a of T.R.model.animals.slice(0, 4)) { try { await T.click('[data-act="tab"][data-t="animals"]'); const el = T.$(`[data-act="animal"][data-id="${a.id}"]`); if (el) { await T.click(el); drawn.push(`page ${a.id}: "${T.$("main").textContent.replace(/\s+/g, " ").slice(0, 60)}"`); } } catch (e) { drawn.push(`page ${a.id} THREW ${e.message}`); } }
    for (const m of ["settings", "sitter"]) { try { await T.click('[data-act="tab"][data-t="more"]'); const el = T.$(`[data-act="more:${m}"]`); if (el) { await T.click(el); drawn.push(`${m}: "${T.$("main").textContent.replace(/\s+/g, " ").slice(0, 80)}"`); } } catch (e) { drawn.push(`${m} THREW ${e.message}`); } }
    say(`== ${label}: ${res}\n   ${drawn.join("\n   ")}\n   animals ${JSON.stringify(T.R.model.animals.map((a) => a.id))}; injected ${T.w.document.querySelectorAll("img[src='x'],[onerror]").length}; __pwned ${T.w.__pwned || 0}; errors ${JSON.stringify(errs.slice(0, 4))}; Object.prototype keys ${JSON.stringify(Object.keys(T.w.Object.prototype))}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-corkbark-restore.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
