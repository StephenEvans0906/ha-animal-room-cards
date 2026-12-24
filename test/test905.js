// Reptile app: spreadsheets (CSV for Animals, Log, Money: headers, quoting, formulas made harmless, toast) and Search
// (every word must match, case and accents ignored; results open the animal or Edit Entry; typing keeps the box).
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const parseCsv = (t) => { const rows = []; let row = [], f = "", q = false; t = t.replace(/^\uFEFF/, ""); for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\r") {} else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else f += c; } return rows; };
(async () => {
  const t = await boot();
  await t.addAnimal("Noodle", { a_species: "Ball Python", a_morph: "Piebald", a_notes: "Loves the warm hide, \"shy\"" });
  await t.addAnimal("Ziggy", { a_species: "Veiled Chameleon" });
  await t.click('[data-act="animal"]'); await t.click('.qgrid [data-kind="weight"]'); t.fill("f_g", "412"); t.fill("f_note", "=HYPERLINK(\"x\")"); await t.click('[data-act="save"]'); await t.click('[data-act="back"]');
  await t.click('[data-act="tab"][data-t="money"]'); await t.click('[data-act="sale"]'); t.fill("m_what", "Crested Gecko, Baby"); t.fill("m_price", "60"); t.fill("m_buyer", "José"); t.fill("m_fee", "4.5"); await t.click('[data-act="save"]');
  // CSVs from Backup & Restore
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:backup"]');
  await t.click('[data-act="csv"][data-v="animals"]'); await t.sleep(20);
  assert.strictEqual(t.toast(), "✅ Animals Spreadsheet Saved"); assert.ok(/^reptile-room-animals-2026-12-24\.csv$/.test(t.w.__lastDownload.name));
  let rows = parseCsv(t.w.__lastDownload.text);
  assert.strictEqual(rows[0][0], "Name"); assert.ok(rows[0].includes("Weight (oz)"));
  const nd = rows.find((r) => r[0] === "Noodle"); assert.strictEqual(nd[1], "Ball Python"); assert.strictEqual(nd[rows[0].indexOf("Weight (g)")], "412"); assert.strictEqual(nd[rows[0].indexOf("Weight (oz)")], "14.5");
  assert.strictEqual(nd[rows[0].indexOf("Notes")], 'Loves the warm hide, "shy"');
  await t.click('[data-act="csv"][data-v="log"]'); await t.sleep(20); rows = parseCsv(t.w.__lastDownload.text);
  const w = rows.find((r) => r[2] === "Weighed"); assert.ok(w, "weight row"); assert.strictEqual(w[rows[0].indexOf("Note")], "'=HYPERLINK(\"x\")", "a formula is shown as text");
  await t.click('[data-act="csv"][data-v="money"]'); await t.sleep(20); rows = parseCsv(t.w.__lastDownload.text);
  assert.deepStrictEqual(rows[1].slice(1, 3), ["Sale", "Crested Gecko, Baby"]); assert.strictEqual(rows[1][6], "60.00"); assert.strictEqual(rows[1][7], "4.50"); assert.strictEqual(rows[1][8], "José");
  // Search
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('.appbar [data-act="search"]');
  const q = t.$("#q_text"); assert.ok(q);
  const type = async (v) => { q.value = v; q.dispatchEvent(new t.w.Event("input")); await t.sleep(10); };
  await type("PIEBALD python"); assert.ok(/Animals \(1\)/.test(t.$("#q_res").textContent) && /Noodle/.test(t.$("#q_res").textContent));
  assert.strictEqual(t.$("#q_text"), q, "the box isn't redrawn while typing");
  await type("jose"); assert.ok(/Log \(1\)/.test(t.$("#q_res").textContent), "accents ignored");
  await type("zzz nothing"); assert.ok(/Nothing Matches/.test(t.$("#q_res").textContent));
  await type("hyperlink"); await t.click('[data-act="srlog"]'); assert.ok(/Edit Noodle · Weighed/.test(t.$(".sheet h2").textContent), "a log result opens Edit Entry");
  await t.click('[data-act="close"]'); await t.click('.appbar [data-act="search"]'); const q2 = t.$("#q_text"); q2.value = "chameleon"; q2.dispatchEvent(new t.w.Event("input")); await t.sleep(10);
  await t.click('[data-act="srani"]'); assert.ok(!t.$(".sheet")); assert.strictEqual(t.$("h1").textContent, "Ziggy");
  // the Log tab has Search too
  await t.click('[data-act="tab"][data-t="log"]'); assert.ok(t.$('.appbar [data-act="search"]'));
  console.log("test905 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
