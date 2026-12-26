// D2 Corkbark: a delete armed with ✕ ("Tap Again") is disarmed by a tap on another button (here 🧾 Purchase, which opens
// a sheet), but the row still says "Tap Again" after the sheet is closed. Tapping "Tap Again" then only arms it again:
// nothing changes on screen and nothing is deleted; a third tap deletes.
// REPO=<checkout> node repro-stale-tap-again.js
const L = require("./lib.js");
(async () => {
  const env = { ls: {}, now: Date.parse("2026-05-10T15:00:00") };
  const h = await L.boot(env); const { $, $$, w, R } = h;
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no " + s); env.now += 700; el.click(); await L.tick(60); };
  const fill = (id, v) => { const el = w.document.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  await click('[data-act="tab"][data-t="money"]'); await click('main [data-act="purchase"], .appbar [data-act="purchase"]');
  fill("m_what", "Heat Mat"); fill("m_price", "25"); await click('#sheethost [data-act="save"]');
  console.log("1. a purchase logged:", $("#toastmsg").textContent, "· entries:", R.db.lists.log.length);
  const del = () => $('main [data-act="dellog"]');
  await click(del()); console.log("2. ✕ tapped once, the row says:", JSON.stringify(del().textContent), "· armed in the app:", R.ui.open);
  await click('.appbar [data-act="purchase"]'); await click('#sheethost [data-act="close"]');
  console.log("3. 🧾 Purchase opened and closed; the row says:", JSON.stringify(del().textContent), "· armed in the app:", R.ui.open);
  const html0 = $("main").innerHTML; await click(del());
  console.log("4. tapped \"Tap Again\": entries", R.db.lists.log.length, "· screen changed:", $("main").innerHTML !== html0, "· toast:", JSON.stringify($("#toast").classList.contains("hidden") ? "" : $("#toastmsg").textContent));
  await click(del());
  console.log("5. a third tap: entries", R.db.lists.log.length, "· toast:", $("#toastmsg").textContent);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
