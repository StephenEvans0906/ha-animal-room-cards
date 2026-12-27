// test3367 (R7 29b): a feeder culture's Edit saved with nothing changed says "No Changes" and writes nothing (it used to
// title-case "fruit flies #1", set a "12/01/2026" Started to today and rewrite care "3" as 3). The Started box shows
// "12/01/2026" read; changing only the Restart box keeps the stored name and Started as they were. A tap on another
// culture's level writes this one back exactly as stored.
const assert = require("assert");
const { act, boot, sleep } = require("./corkbark-d9-rig.js");
const J = JSON.stringify;
const CULT = () => [{ id: "cf-1", name: "fruit flies #1", kind: "ff", started: "2026-12-10", restart: 14, care: null, level: "low", lastCare: "" }, { id: "cf-2", name: "Dubia Colony", kind: "dubia", started: "12/01/2026", restart: null, care: "3", level: "ok", lastCare: "" }];
const open = () => boot({ "reptileroom/settings.json": J({ pro: true, cultures: CULT() }) });
const save = async (T) => { T.$('#sheethost [data-act="save"]').click(); await sleep(150); };
(async () => {
  for (const id of ["cf-1", "cf-2"]) {
    const T = await open(), b0 = J(T.R.db.settings.cultures);
    await act(T, "cfedit", { id });
    if (id === "cf-2") assert.strictEqual(T.$("#cf_start").value, "2026-12-01", "Started shows the old date read");
    await save(T);
    assert.strictEqual(T.toast(), "No Changes"); assert.strictEqual(J(T.R.db.settings.cultures), b0, `${id}: nothing written`);
  }
  // one box changed: only that field moves
  let T = await open();
  await act(T, "cfedit", { id: "cf-2" }); T.$("#cf_restart").value = "21"; await save(T);
  const c2 = T.R.db.settings.cultures.find((c) => c.id === "cf-2");
  assert.ok(c2.restart === 21 && c2.started === "12/01/2026" && c2.care === "3" && c2.name === "Dubia Colony", J(c2));
  // a level tap on cf-1 leaves cf-2 as stored
  T = await open();
  const b = T.w.document.createElement("button"); b.dataset.act = "cflevel"; b.dataset.id = "cf-1"; b.dataset.v = "ok"; T.w.document.body.appendChild(b); b.click(); await sleep(150);
  assert.strictEqual(J(T.R.db.settings.cultures.find((c) => c.id === "cf-2")), J(CULT()[1]), "the other culture is written back as stored");
  assert.strictEqual(T.R.db.settings.cultures.find((c) => c.id === "cf-1").level, "ok");
  console.log("test3367 ok: feeder culture Edit saved as shown says No Changes; untouched cultures and boxes keep what was stored");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
