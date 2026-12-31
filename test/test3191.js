// test3191 (D9 #4, Stephen 26 Dec 2026: the same decimal rule in every app): Corkbark's number boxes read a comma
// followed by exactly three digits as a thousands separator ("1,250" = 1250, "1,250.50" = 1250.5) and refuse any other
// comma with "Use A Period For Decimals (3.5)": "3,5" g used to save as 35 g and "0,05" mL of Baytril as 5 mL. Hex
// ("0x10"), exponents ("1e3") and "1 5" are refused too; a $ in front of money is fine. Nothing is saved on a refusal.
const assert = require("assert");
const { item, J, boot, act, sherr, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  const gecko = item("Pip", { id: "pip", name: "Pip", species: "Leopard Gecko", group: "lizard", feedDays: 2, acquired: "2026-12-01", added: "2026-12-01", updated: 1, v: 1 }, "u-pip");
  const T = await boot({ "reptileroom/animals.json": J([gecko]), "reptileroom/settings.json": J({ pro: true }) });
  const n0 = () => T.R.db.lists.log.length;
  const logIt = async (kind, fill) => { await act(T, "close"); await act(T, "log", { kind, id: "pip" }); for (const [k, v] of Object.entries(fill)) T.fill(k, v); T.$('#sheethost [data-act="save"]').click(); await sleep(100); return sherr(T); };
  const last = () => JSON.parse(T.R.db.lists.log[T.R.db.lists.log.length - 1].description);
  for (const [kind, box, label, extra] of [["weight", "f_g", "Weight", {}], ["med", "f_dose", "Dose", { f_what: "Baytril" }], ["reading", "f_tf", "Temp", {}]]) {
    for (const junk of ["3,5", "0,05", "1,2345", "12,5"]) {
      const n = n0(); assert.strictEqual(await logIt(kind, { ...extra, [box]: junk }), `⚠️ ${label}: Use A Period For Decimals (3.5)`, `${label} ${junk}`); assert.strictEqual(n0(), n, "nothing saved");
    }
    for (const junk of ["0x10", "1e3", "1 5", "abc", "75 g g"]) {
      const n = n0(); assert.ok(/^⚠️ .+: Enter A Number/.test(await logIt(kind, { ...extra, [box]: junk })), `${label} ${junk}: ${sherr(T)}`); assert.strictEqual(n0(), n);
    }
  }
  assert.strictEqual(await logIt("weight", { f_g: "3.5" }), ""); assert.strictEqual(last().grams, 3.5);
  // (1250 g after 3.5 g is asked about once, Duet E4 #11: Save again keeps it)
  assert.strictEqual(await logIt("weight", { f_g: "1,250" }), "⚠️ 1250 g Is 357× Pip's Last Weight (3.5 g): Tap Save Again To Keep It");
  T.$('#sheethost [data-act="save"]').click(); await sleep(100); assert.strictEqual(last().grams, 1250, "a thousands comma");
  assert.strictEqual(await logIt("weight", { f_g: "1,250.5" }), ""); assert.strictEqual(last().grams, 1250.5);
  assert.strictEqual(await logIt("med", { f_what: "Baytril", f_dose: "0.05" }), ""); assert.strictEqual(last().doseMl, 0.05);
  // money: Purchase with "$1,250.50"
  await act(T, "close"); await act(T, "purchase"); T.fill("m_what", "Rack"); T.fill("m_price", "$1,250.50"); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(sherr(T), ""); assert.strictEqual(last().price, 1250.5);
  await act(T, "close"); await act(T, "purchase"); T.fill("m_what", "Rack"); T.fill("m_price", "12,5"); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(sherr(T), "⚠️ Cost: Use A Period For Decimals (3.5)");
  console.log("test3191 ok: decimal commas, hex and exponents are refused in Corkbark's number boxes; thousands commas read");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
