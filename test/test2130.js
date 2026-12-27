// Corkbark fecal tests: the Vet entry gets an optional Fecal Test row (No Fecal Test · Negative · Positive · Pending, No
// Fecal Test pressed so nothing changes for a plain visit). Positive opens "What Was Found" (only then). The toast, the log
// line and the animal page ("Last Fecal: Positive (Pinworms) · Today") say it. Quarantine shows "Fecal: Not Done Yet"
// until a test is logged during it, on the animal page and on Today's Quarantine Done row. The Vet Sheet prints the
// result on the visit's line and "Last Fecal Test" with the details.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const V = require("../apps/reptile/www/rvet.js");
(async () => {
  const T = await boot({}, Date.parse("2026-12-20T15:00:00"));
  const { $, $$, click, fill, toast, R, setNow } = T;
  const a = (n) => R.model.animals.find((x) => x.name === n);
  await T.addAnimal("Rex", { a_qsince: "2026-11-01", a_qdays: "60" });
  const page = async () => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a("Rex").id}"]`); };
  const qrow = () => $$("main .trow").find((r) => /Quarantine/.test(r.textContent));
  await page();
  assert.ok(/Fecal: Not Done Yet/.test(qrow().textContent), qrow().textContent);
  // a plain vet visit: nothing new to tap
  const openVet = async () => { await page(); await click('.qgrid [data-act="log"][data-kind="more"]'); await click('[data-act="pickk"][data-v="vet"]'); };
  await openVet();
  assert.deepStrictEqual($$('[data-act="pickfecal"]').map((b) => b.textContent), ["No Fecal Test", "Negative", "Positive", "Pending"]);
  assert.strictEqual($('[data-act="pickfecal"][aria-pressed="true"]').textContent, "No Fecal Test");
  assert.ok($("#f_para_w").classList.contains("hidden"), "What Was Found only for Positive");
  fill("f_note", "Checkup"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Rex Vet");
  assert.strictEqual(R.model.logs.pop().d.fecal, undefined);
  // Pending during quarantine
  await openVet(); await click('[data-act="pickfecal"][data-v="pending"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Rex Vet · Fecal: Pending");
  assert.ok(/Fecal: Pending \(Today\)/.test(qrow().textContent), qrow().textContent);
  // Positive with what was found
  await openVet(); await click('[data-act="pickfecal"][data-v="pos"]');
  assert.ok(!$("#f_para_w").classList.contains("hidden"));
  fill("f_para", "pinworms"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Rex Vet · Fecal: Positive");
  const l = R.model.logs.filter((x) => x.d.type === "vet").pop(); assert.strictEqual(l.d.fecal, "pos"); assert.strictEqual(l.d.parasite, "Pinworms");
  const kv = () => { const s = [...$("main .kv").children].flatMap((x) => (x.classList.contains("k-kv") ? [...x.children] : [x])).map((x) => x.textContent); /* (the kit's key / value rows: one .k-kv per pair) */ const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  assert.strictEqual(kv()["Last Fecal"], "Positive (Pinworms) · Today");
  await click('[data-act="atab"][data-t="history"]'); assert.ok(/Fecal: Positive \(Pinworms\)/.test($("main").textContent));
  // a Negative later, after the days are up: Today's Quarantine Done row says it
  setNow(Date.parse("2027-01-02T15:00:00")); R.refresh(); R.render();
  await openVet(); await click('[data-act="pickfecal"][data-v="neg"]'); await click('[data-act="save"]');
  await click('[data-act="tab"][data-t="today"]');
  const td = $$(".trow").find((r) => /Quarantine Done/.test(r.textContent)); assert.ok(td, $("main").textContent);
  assert.ok(/Quarantine Done · Fecal: Negative \(Today\)/.test(td.textContent), td.textContent);
  // the Vet Sheet
  const F = V.facts(a("Rex"), { today: "2027-01-02", months: 12, vet: { name: "Desert Exotics", phone: "602-555-0100" } });
  const id = Object.fromEntries(F.id);
  assert.strictEqual(id["Last Fecal Test"], "Negative, Jan 2, 2027");
  assert.strictEqual(id.Vet, "Desert Exotics · 602-555-0100");
  assert.deepStrictEqual([...F.vets.map((v) => v.note)], ["Fecal: Negative", "Fecal: Positive (Pinworms)", "Fecal: Pending", "Checkup"]);
  assert.ok(!("Vet" in Object.fromEntries(V.facts(a("Rex"), { today: "2027-01-02", months: 12 }).id)), "no vet set: no row");
  console.log("test2130 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
