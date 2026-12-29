// Corkbark vet contact, yearly checkup and refusal streak facts. Details → "Add Your Vet's Number" opens Vet (clinic,
// phone; one vet for every animal, kept as the Pet Sitter Sheet's Emergency Vet so the sitter gets it too) with
// "Yearly Checkup Reminder For <Name>" (off by default). Today shows "Yearly Checkup Due (No Vet Visit Logged)" with Log
// Visit once 12 months have passed since the last Vet entry (else Acquired); logging the visit clears it and the
// animal page shows Next Checkup. Saving nothing new says so; a phone with no digits is refused. Refusals: "2 In A Row
// Since Dec 9 · Weight −3% Since Last Meal" (facts only).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({}, Date.parse("2026-12-20T15:00:00"));
  const { w, $, $$, click, fill, toast, R, setNow } = T;
  const a = (n) => R.model.animals.find((x) => x.name === n);
  const page = async (n, tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a(n).id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const kv = () => { if (!$("main .kv")) return {}; /* (declutter: no facts card when the tiles say it all) */ const s = [...$("main .kv").children].flatMap((x) => (x.classList.contains("k-kv") ? [...x.children] : [x])).map((x) => x.textContent); /* (the kit's key / value rows: one .k-kv per pair) */ const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  await T.addAnimal("Biscuit", { a_acq: "2025-10-01" });
  await T.addAnimal("Mango");
  await page("Biscuit", "details");
  const vb = () => $('main [data-act="vetinfo"]');
  assert.strictEqual(vb().textContent, "🏥 Add Your Vet's Number");
  await click(vb());
  assert.strictEqual($("#shtitle").textContent, "Vet");
  assert.strictEqual($("#v_chk").checked, false, "the checkup reminder is off until asked for");
  assert.strictEqual($("#v_phone").getAttribute("type"), "tel");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "No Changes");
  await click(vb()); fill("v_phone", "call me"); await click('[data-act="save"]'); assert.ok(/Phone: Enter A Number/.test($("#sherr").textContent));
  fill("v_name", "Desert  Exotics"); fill("v_phone", "602-555-0100"); $("#v_chk").checked = true; await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Vet Saved · Yearly Checkup Reminder On For Biscuit");
  assert.deepStrictEqual({ ...R.db.settings.sitter.vet }, { name: "Desert Exotics", phone: "602-555-0100" });
  assert.strictEqual(w.SitterSheet.norm(R.db.settings.sitter).vet.phone, "602-555-0100", "the Pet Sitter Sheet reads the same number");
  assert.strictEqual(vb().textContent, "🏥 Vet: Desert Exotics · 602-555-0100");
  // Undo puts it back as it was
  await click("#toastact"); await sleep(30); assert.strictEqual(toast(), "↩️ Undone"); assert.ok(!R.db.settings.sitter || !R.db.settings.sitter.vet);
  await click(vb()); fill("v_name", "Desert Exotics"); fill("v_phone", "602-555-0100"); $("#v_chk").checked = true; await click('[data-act="save"]');
  // shared: Mango shows the same vet, with its own reminder off
  await page("Mango", "details"); assert.strictEqual(vb().textContent, "🏥 Vet: Desert Exotics · 602-555-0100");
  await click(vb()); assert.strictEqual($("#v_chk").checked, false); await click('[data-act="close"]');
  // Today: Biscuit's checkup is due (acquired over a year ago, no vet visit yet); Mango has none
  await click('[data-act="tab"][data-t="today"]');
  const row = () => $$(".trow").find((r) => /Checkup Due/.test(r.textContent));
  assert.ok(row(), $("main").textContent);
  assert.ok(/Biscuit/.test(row().textContent) && /Yearly Checkup Due \(No Vet Visit Logged\)/.test(row().textContent));
  assert.strictEqual($$(".trow").filter((r) => /Checkup Due/.test(r.textContent)).length, 1);
  await click(row().querySelector('[data-act="log"][data-kind="vet"]'));
  assert.strictEqual($('[data-act="pickk"][aria-pressed="true"]').dataset.v, "vet");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Logged: Biscuit Vet");
  assert.ok(!row(), "logged: no longer due");
  await page("Biscuit"); assert.strictEqual(kv()["Next Checkup"], "Dec 20, 2027");
  await page("Mango"); assert.ok(!("Next Checkup" in kv()));
  // turning it off
  await page("Biscuit", "details"); await click(vb()); $("#v_chk").checked = false; await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Yearly Checkup Reminder Off For Biscuit");
  // refusal streak facts
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Noodle"); await click('[data-act="pickt"][data-v="snake"]'); await click('[data-act="save"]');
  const at = async (d) => { setNow(Date.parse(`2026-12-${d}T15:00:00`)); R.refresh(); R.render(); await page("Noodle"); };
  const weigh = async (g) => { await click('.qgrid [data-act="log"][data-kind="weight"]'); fill("f_g", String(g)); await click('[data-act="save"]'); };
  const refuse = async () => { await click('.qgrid [data-act="log"][data-kind="refuse"], .k-qmenu [data-act="log"][data-kind="refuse"]'); await click('[data-act="save"]'); };
  await at(21); await weigh(1000);
  await at(22); await click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]');
  await at(29); await refuse();
  assert.ok(!("Refusals" in kv()), "one refusal: no streak line");
  await at(30); await weigh(970); await refuse();
  assert.strictEqual(kv().Refusals, "2 In A Row Since Yesterday · Weight −3% Since Last Meal");
  await at(31); await click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); assert.ok(!("Refusals" in kv()), "a feed ends the streak");
  console.log("test2132 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
