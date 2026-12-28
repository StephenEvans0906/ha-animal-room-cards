// R8 part C: records with more list rows than the forms show (gear over GEAR_MAX 3, own care over OWN_MAX 8, duplicate own
// care keys), as the script copy (reptile_update), Hand Over Records or the card can store them. What the animal page
// shows, then Edit Animal saved with nothing changed and with only Notes changed: every stored field compared.
// Corkbark (apps/reptile) and the Reptiles card. Run: REPO=<checkout> node r8-rows.js   (output OUT/out/r8-rows.txt)
const fs = require("fs"), path = require("path");
const CR = require("../card-rig.js");
const L = require("../lib.js");
const { act, item, seedStore, sleep, snap, diff } = L;
const RL = require(path.join(L.REPO, "app/www/reptilelogic.js"));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const IGN = new Set(["updated", "v"]);
const fdiff = (b, a) => { const o = []; if (!a) return ["(gone)"]; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (IGN.has(k)) continue; if (!(k in a)) o.push(`${k}: ${J(b[k])} → (gone)`); else if (!(k in b)) o.push(`${k}: (new) ${J(a[k])}`); else if (J(a[k]) !== J(b[k])) o.push(`${k}: ${J(b[k])} → ${J(a[k])}`); } return o; };
const gear = [1, 2, 3, 4, 5].map((i) => ({ name: `Gear ${i}`, kind: "other", every: 30 * i, last: "2026-12-01" }));
const own = Array.from({ length: 10 }, (_, i) => ({ k: `own_${i}`, name: `Own Job ${i}`, every: 7 }));
const rex = () => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", gear: gear.map((g) => ({ ...g })), careOwn: own.map((o) => ({ ...o })), care: Object.fromEntries(own.map((o) => [o.k, 7])), notes: "calm", updated: 1, v: 1 });
(async () => {
  say("== 0. The script copy (reptile_update) stores these rows");
  {
    const lists = { "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J({ id: "rex", name: "Rex", species: "Ball Python", feedDays: 7 }) }], "todo.reptile_freezer": [] };
    const p1 = RL.update(lists, { animal: "Rex", changes: { gear } }, Date.parse("2026-12-21T19:00:00Z"));
    const p2 = RL.update(lists, { animal: "Rex", changes: { careOwn: own } }, Date.parse("2026-12-21T19:00:00Z"));
    const p3 = RL.update(lists, { animal: "Rex", changes: { careOwn: [{ k: "own_a", name: "Perch Check", every: 7 }, { k: "own_a", name: "Light Check", every: 3 }] } }, Date.parse("2026-12-21T19:00:00Z"));
    const p4 = RL.update(lists, { animal: "Rex", changes: { gear: [{ name: "Thermostat", every: 30 }, { name: "thermostat", every: 90 }] } }, Date.parse("2026-12-21T19:00:00Z"));
    say(`   5 gear pieces → ${p1.result.ok ? "ok" : p1.result.error} · 10 own care items → ${p2.result.ok ? "ok" : p2.result.error} · two own care items with one key → ${p3.result.ok ? "ok" : p3.result.error} · gear "Thermostat" and "thermostat" → ${p4.result.ok ? "ok" : p4.result.error}`);
  }
  say("\n== 1. Corkbark: Rex with 5 gear pieces and 10 own care items");
  for (const step of ["page", "nothing", "notes"]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex(), "u-rex")], settings: { pro: true } }) });
    const a = T.R.model.animals[0];
    if (step === "page") { say(`   page: gear rows ${a.gearList.length} (${a.gearList.map((g) => g.name).join(", ")}) · care rows ${a.careDue.length} (${a.careDue.map((c) => c.name).join(", ")})`); continue; }
    await act(T, "editanimal", { id: "rex" }, 100);
    const gboxes = T.$$('#sheethost [id^="a_gname"]').map((e) => e.value), oboxes = T.$$('#sheethost [id^="a_own"]').filter((e) => /name/.test(e.id) || e.id.match(/^a_own\d+$/)).map((e) => e.value);
    if (step === "notes") T.fill("a_notes", "calm, eats well");
    const s0 = snap(T); const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(150); }
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    say(`   ${step === "nothing" ? "nothing changed" : "only Notes changed"}: form gear boxes ${J(gboxes)} · toast ${J(T.toast())} · ${ch.length ? "WROTE " + fdiff(ch[0].before, ch[0].after).join(" · ") : "nothing written"}`);
  }
  say("\n== 2. The card: the same Rex");
  for (const step of ["popup", "nothing", "notes"]) {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex() }] }); await h.ready();
    await h.click("[data-open='a1']");
    if (step === "popup") { say(`   popup Care: ${h.modal().replace(/.*?Care/, "Care").slice(0, 600)}`); continue; }
    await h.click("#editbtn");
    if (step === "notes") h.set("ed_notes", "calm, eats well");
    const n0 = h.toasts.length; await h.click("#edsave", 80);
    say(`   ${step === "nothing" ? "nothing changed" : "only Notes changed"}: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · ${(() => { const d = fdiff(rex(), (() => { const x = h.animal("Rex"); delete x._uid; return x; })()); return d.length ? "WROTE " + d.join(" · ") : "nothing written"; })()}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-rows.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
