// Leaflitter colony page (Dec 30 2026): one Log control. Its Log tab is History (the form and the entries); + Log isn't
// drawn over History (it covered the entries' Edit and Delete) and opens the Log sheet for this colony, over the page;
// the quick buttons: Misted + Fed and Protein / Calcium as pop-up menus (Misted Only, Fed Only; the last foods, Other
// Food), Top-Up and Looks Fine, six at most.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const s = a.card._state;
  await a.open("Zebra");
  const tabs = a.$$("[data-kdtab]").map((x) => x.textContent);
  check(tabs.includes("History") && !tabs.includes("Log"), `tabs: ${tabs.join(",")}`);
  check(a.$("#isodfab") && !a.$("#isodfab").hidden, "+ Log on Overview");
  await a.click('[data-kdtab="log"]', 50);
  check(a.$("#isodfab").hidden, "not on History");
  await a.click('[data-kdtab="overview"]', 50);
  check(!a.$("#isodfab").hidden, "back on Overview");
  await a.click("#isodfab", 100);
  check(a.$("#isosheetov") && s.open === "Zebra" && /Logging for Zebra/.test(a.$(".bpick").textContent), "+ Log: the Log sheet for Zebra, over its page");
  const dlg = a.$$('[role="dialog"][aria-modal="true"]'), last = dlg[dlg.length - 1];
  check(last && last.closest("#isosheetov"), "the sheet is the open dialog (last)");
  await a.click('[data-ltkind="fine"]', 300);
  check(/Zebra Looks Fine/.test(a.toast()) && s.open === "Zebra" && !a.$("#isosheetov"), "logged; the page stays");
  // the pills
  const pills = a.$$("#ov .k-pills > button:not([hidden])").map((x) => x.textContent.trim());
  check(pills.join("|") === "Misted + Fed|Protein (e.g. Fish Flakes)|Calcium (e.g. Cuttlebone)|Top Up Leaf Litter|Looks Fine|Sale", `six quick buttons (${pills.join("|")})`);
  const mm = a.$('[data-qmenu="mist"]');
  check(mm.getAttribute("aria-haspopup") === "menu", "Misted + Fed opens a menu");
  await a.click(mm, 50);
  const menu = a.$$(".k-qmenu").find((m) => !m.hidden);
  check(menu && [...menu.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.trim()).join("|") === "Misted + Fed|Misted Only|Fed Only", "Both, Misted Only, Fed Only");
  await a.click('.k-qmenu:not([hidden]) [data-qmf="mistonly"]', 300);
  check(/Zebra Misted/.test(a.toast()) && a.logOf("Zebra").slice(-1)[0].note === "Misted Only", "Misted Only from the menu");
  await a.click('[data-qmenu="Protein"]', 50);
  const pm = a.$$(".k-qmenu").find((m) => !m.hidden);
  check(pm && /Other Food…/.test(pm.textContent), "Protein's menu ends with Other Food…");
  await a.click('.k-qmenu:not([hidden]) [data-qfood]', 300);
  check(/Zebra · Protein/.test(a.toast()), "a food from the menu logs Protein");
  // a food logged, the menu names it next time
  a.card._state.ev = "Protein"; await a.click('[data-kdtab="log"]', 30);
  a.put(a.$("#ov #ev"), "Protein"); await tick(60);
  await a.open("Zebra");
  await a.click('[data-qmenu="Protein"]', 50); await a.click('.k-qmenu:not([hidden]) [data-qother]', 100);
  check(s.ev === "Protein" && s.isoDtab === "log", "Other Food… opens History at the Protein form");
  await a.open("Duck");
  await a.click('#ov [data-qtop]', 300);
  check(/Duck Topped Up/.test(a.toast()) && a.bin("Duck").d.topup === "2026-12-24", "Top-Up from the page");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
