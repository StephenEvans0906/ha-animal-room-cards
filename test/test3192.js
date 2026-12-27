// test3192 (D9 #19): Corkbark's number refusals name the box and the fix: the range ("Temp: Enter A Number From -40 To
// 150" for 99999999, not "Enter A Number"), "Can't Be Negative" for money, and the smallest allowed value itself
// ("Dose: Enter A Number From 0.001 To 1,000", where it used to say "Above 0.001" though 0.001 is allowed).
const assert = require("assert");
const { item, J, boot, act, sherr, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  const gecko = item("Pip", { id: "pip", name: "Pip", species: "Leopard Gecko", group: "lizard", feedDays: 2, acquired: "2026-12-01", added: "2026-12-01", updated: 1, v: 1 }, "u-pip");
  const T = await boot({ "reptileroom/animals.json": J([gecko]), "reptileroom/settings.json": J({ pro: true }) });
  const logIt = async (kind, fill) => { await act(T, "close"); await act(T, "log", { kind, id: "pip" }); for (const [k, v] of Object.entries(fill)) T.fill(k, v); T.$('#sheethost [data-act="save"]').click(); await sleep(100); return sherr(T); };
  assert.strictEqual(await logIt("reading", { f_tf: "99999999" }), "⚠️ Temp: Enter A Number From -40 To 150");
  assert.strictEqual(await logIt("reading", { f_rh: "101" }), "⚠️ Humidity: Enter A Number From 0 To 100");
  assert.strictEqual(await logIt("med", { f_what: "Baytril", f_dose: "0" }), "⚠️ Dose: Enter A Number From 0.001 To 1,000");
  assert.strictEqual(await logIt("med", { f_what: "Baytril", f_dose: "0.001" }), "", "the smallest allowed dose saves");
  assert.ok(/^⚠️ Weight: Enter A Number From 0\.01 To [\d,]+$/.test(await logIt("weight", { f_g: "99999999" })), sherr(T));
  await act(T, "close"); await act(T, "purchase"); T.fill("m_what", "Rack"); T.fill("m_price", "-3"); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(sherr(T), "⚠️ Cost: Can't Be Negative");
  // Edit Animal: Feeds Every and Quarantine Days name their range
  await act(T, "close"); await act(T, "editanimal", { id: "pip" }); T.fill("a_feed", "99999"); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(sherr(T), "⚠️ Feeds Every: Enter A Whole Number From 0 To 3,650");
  T.fill("a_feed", "2"); T.fill("a_qdays", "-5"); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(sherr(T), "⚠️ Quarantine Days: Enter A Whole Number From 1 To 3,650");
  console.log("test3192 ok: number refusals name the box and the range (or Can't Be Negative)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
