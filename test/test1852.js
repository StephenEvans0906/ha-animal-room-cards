// Device checks (test1852): screen reader fixes from scripts/device/a11y.js. Leaflitter: closing a More sheet puts focus
// back on the button inside the card that opened it (document.activeElement is only the card host), and the Add A Species
// / Edit Colony popups are named dialogs; Corkbark: on an animal page the bottom tab it belongs to stays aria-current.
const fs = require("fs"), path = require("path");
const { boot, check, done, tick } = require("./iso-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  // 1. Leaflitter: More › Daily Reminder, closed with ✕: focus back on the row
  const a = await boot();
  await a.tab("more"); await tick(60);
  const row = a.$('[data-app="reminders"]');
  check(!!row, "More has Daily Reminder");
  await a.click(row, 120); // (a tap without focus, as TalkBack's double-tap can be: the tapped row is remembered)
  check(!a.w.document.getElementById("appsheet").classList.contains("hidden"), "the sheet opened");
  a.w.document.getElementById("sheetx").click(); await tick(60);
  let act = a.w.document.activeElement; while (act && act.shadowRoot && act.shadowRoot.activeElement) act = act.shadowRoot.activeElement;
  check(act && act.dataset && act.dataset.app === "reminders", "focus is back on Daily Reminder, not the page: " + (act && act.outerHTML || "").slice(0, 80));
  // 2. Leaflitter's popups are named dialogs
  const card = read("cards/isopod-room-card.js");
  check(/<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Edit \$\{esc\(b\.summary\)\}/.test(card), "Edit Colony is a named dialog");
  check(/role="dialog" aria-modal="true" aria-labelledby="mtitle">\s*<div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Add A Colony/.test(card), "Add A Species is a named dialog");
  check(!/<div class="overlay" id="ov"><div class="modal( small)?">/.test(card), "no unnamed popup left in the isopod card");
  // 3. Corkbark's bottom tab on an animal page
  check(/data-t="\$\{k\}" \$\{ui\.tab === k \? \(ui\.animal \? 'aria-current="true"' : 'aria-current="page"'\) : ""\}>/.test(read("apps/reptile/www/rapp.js")), "Corkbark: the tab stays current on an animal page");
  done("test1852");
})().catch((e) => { console.error(e); process.exit(1); });
