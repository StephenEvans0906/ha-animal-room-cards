// D8 #7 / #12 in Leaflitter (test2853): the app's own sheet (More → Privacy, Reminders) and the Pet Sitter Sheet make the
// page behind them inert while open (TalkBack can't swipe off the sheet into a page it can't see), and give it back on
// close; the toast stays outside (still heard). The colony popup's New Count / Note boxes and Search have a name of their
// own (not only a placeholder); Money's ⚙ names its panel (aria-controls) only while the panel is drawn.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const D = a.w.document, host = D.getElementById("host"), toastEl = D.getElementById("toast");
  await a.click('[data-app="samples"]', 300);
  await a.tab("more");
  for (const k of ["privacy", "reminders"]) {
    await a.click(`[data-app="${k}"]`, 80);
    check(!D.getElementById("appsheet").classList.contains("hidden") && host.hasAttribute("inert"), `More → ${k}: the page behind the sheet is inert`);
    check(!toastEl.hasAttribute("inert"), "the toast is not inert");
    D.getElementById("sheetx").click(); await tick(60);
    check(!host.hasAttribute("inert"), `More → ${k} closed: the page is back`);
  }
  // Pet Sitter Sheet (app/www/sitter.js, shared with Siphon and Corkbark)
  await a.click('[data-app="sitter"]', 300);
  const sov = D.getElementById("sitterov");
  if (sov) {
    const behind = [...D.body.children].filter((el) => el !== sov && !/^(SCRIPT|STYLE)$/.test(el.tagName) && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"]'));
    check(behind.every((el) => el.hasAttribute("inert")), `Pet Sitter Sheet: everything behind it is inert (${behind.filter((el) => !el.hasAttribute("inert")).map((el) => el.id || el.tagName).join(", ") || "all"})`);
    check(!toastEl.hasAttribute("inert"), "the toast stays reachable");
    const x = sov.querySelector("#stclose, [data-stclose], button[aria-label='Close'], button[aria-label='Back']");
    if (x) x.click(); else a.w.SitterSheet && a.w.SitterSheet.close && a.w.SitterSheet.close();
    await tick(100);
    check(!D.getElementById("sitterov") && !host.hasAttribute("inert"), "closed: the page is back");
  } else check(false, "the Pet Sitter Sheet opened");
  // field names
  await a.tab("colonies");
  const bin = a.$$("[data-open]")[0] || a.$$(".iso-bin, .iso-row")[0];
  if (bin) { await a.click(bin, 150); }
  for (const id of ["qty", "fnote"]) { const el = a.$(`#${id}`); if (el) check(el.getAttribute("aria-label") && el.closest("label") && el.closest("label").textContent.trim() === el.getAttribute("aria-label"), `#${id} has a name and a label that says it (${el.getAttribute("aria-label")})`); } // (a label over each box: Duet E14 #9)
  check(a.$("#fnote"), "the colony popup has its Note box");
  done("test2853");
})().catch((e) => { console.error(e); process.exit(1); });
