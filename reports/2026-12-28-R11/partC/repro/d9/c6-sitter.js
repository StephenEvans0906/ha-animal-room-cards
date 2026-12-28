// D9 part C: the Pet Sitter Sheet's boxes (More → Pet Sitter Sheet) with junk, and an older saved sitter record whose
// R7 part C: changed line 21 only: the save may now be refused (nothing saved), so print the refusal and "undefined" instead of crashing.
// dates are in another shape. Prints what is saved (settings.sitter) and what the preview, Today and the vet contact show.
// Run: REPO=<checkout> node c6-sitter.js   (output out/c6-sitter.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, sleep, act } = L;
const lines = []; const say = (s) => { lines.push(s); };
const loki = () => item("Loki", { id: "loki", name: "Loki", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-loki");
async function open(settings) {
  const T = await L.boot({ store: seedStore({ animals: [loki()], settings: { pro: true, ...settings } }) });
  T.R.openSitter(); await sleep(300); return T;
}
const set = (T, id, v, ev = "change") => { const e = T.w.document.getElementById(id); if (!e) return `(no #${id})`; e.value = v; e.dispatchEvent(new T.w.Event(ev, { bubbles: true })); return e.value; };
(async () => {
  // 1. junk in each box, then Save Details
  const T = await open({});
  const boxes = { st_on: "🐍🦎", st_op: "abc", st_bn: "   ", st_bp: "555\n0100", st_vn: "<b>Dr</b>", st_vp: "call me", st_notes: "line1\nline2\n\n\nline5", st_in_loki: "x".repeat(700), st_from: "12/28", st_to: "2026-02-30" };
  const shown = Object.fromEntries(Object.entries(boxes).map(([k, v]) => [k, set(T, k, v)]));
  say(`boxes after typing (what the box holds): ${JSON.stringify(shown).replace(/x{20,}/, (m) => `x×${m.length}`)}`);
  const b = T.w.document.getElementById("stsave"); if (b) { b.click(); await sleep(200); }
  say(`Save Details → toast ${T.toast()} · error line ${JSON.stringify(((T.w.document.querySelector("#sitterhost .err, .sterr, [role=alert]")||{}).textContent||"").slice(0,160))} · saved ${String(JSON.stringify(T.R.db.settings.sitter)).replace(/x{20,}/, (m) => `x×${m.length}`)}`);
  const c = T.w.document.getElementById("stclose"); if (c) { c.click(); await sleep(80); }
  await act(T, "vetinfo", { id: "loki" }); say(`vet contact sheet then shows: name ${JSON.stringify(T.$("#v_name") && T.$("#v_name").value)}, phone ${JSON.stringify(T.$("#v_phone") && T.$("#v_phone").value)}`);
  const sv = T.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(80); } say(`   saving the vet contact as shown → ${T.toast()} ${T.text("#sheethost").slice(0, 120)}`);
  // 2. a trip of 120 days, from after to
  const T2 = await open({});
  set(T2, "st_from", "2026-12-28"); set(T2, "st_to", "2027-05-01"); await sleep(200);
  say(`\n120-day trip: hint "${(T2.w.document.getElementById("stdays") || {}).textContent}" · preview "${(T2.w.document.getElementById("stprev") || {}).textContent.replace(/\s+/g, " ").slice(0, 200)}"`);
  const aw = T2.w.document.getElementById("st_away"); if (aw) { aw.checked = true; aw.dispatchEvent(new T2.w.Event("change", { bubbles: true })); await sleep(150); say(`   Away Dates ticked → toast ${T2.toast()} · saved ${JSON.stringify(T2.R.db.settings.sitter && { from: T2.R.db.settings.sitter.from, to: T2.R.db.settings.sitter.to })}`); }
  // 3. an older saved record: dates in another shape, notes not text
  const T3 = await open({ sitter: { from: "12/28/2026", to: "01/03/2027", notes: 1234, owner: { name: "Stephen", phone: 5550100 }, itemNotes: { Loki: "feed on sunday" }, vet: { name: "Dr Lee", phone: "555 0100" } } });
  say(`\nolder saved record: boxes show from ${JSON.stringify(T3.$("#st_from") && T3.$("#st_from").value)}, to ${JSON.stringify(T3.$("#st_to") && T3.$("#st_to").value)}, notes ${JSON.stringify(T3.$("#st_notes") && T3.$("#st_notes").value)}, your phone ${JSON.stringify(T3.$("#st_op") && T3.$("#st_op").value)}, Loki's note ${JSON.stringify(T3.$("#st_in_loki") && T3.$("#st_in_loki").value)}`);
  const b3 = T3.w.document.getElementById("stsave"); if (b3) { b3.click(); await sleep(200); }
  say(`   Save Details as shown → ${T3.toast()} · saved ${JSON.stringify(T3.R.db.settings.sitter)}`);
  say(`   the model's away: ${JSON.stringify(T3.R.model.away)}`);
  say(`\nerrors: ${JSON.stringify([T, T2, T3].flatMap((x) => x.errors)).slice(0, 400)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c6-sitter.txt"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
