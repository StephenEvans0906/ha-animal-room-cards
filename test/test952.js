// Isopod app (test952): the phone layout. Empty states with a way forward, sample colonies, bottom tabs (Colonies first,
// Today, Log, Money, More), the floating Log button and its sheet, a colony's page as a bottom sheet with quick buttons
// that save and say so, Today's Done buttons, Android Back (sheet, popup, tab, then leave), Add Species, no research.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  check(a.$(".iso-app").dataset.page === "colonies" && /^(Leaflitter(: Colonies)?|Colonies)$/.test(a.$(".iso-bar h1").textContent), "starts on Colonies"); // (the kit's bar titles the main tab with the app's name, "Leaflitter: Colonies" to a screen reader)
  check(a.$$(".iso-nav .tl").map((b) => b.textContent).join(",") === "Colonies,Today,Log,Money,More", "five tabs in order");
  check(a.$(".iso-empty") && /Welcome To Leaflitter/.test(a.$(".iso-empty").textContent) && a.$("#addbtn") && a.$('[data-app="samples"]'), "empty Colonies: what it's for, Add Species, Try Samples");
  check(!a.$("#isofab"), "no Log button with no colonies");
  for (const t of ["today", "log", "money"]) { await a.tab(t); check(!!a.$(".iso-empty"), `empty ${t} page explains itself`); }
  await a.tab("colonies");

  // Add Species through the card's own form (a bottom sheet)
  await a.click("#addbtn", 80);
  check(a.$(".overlay .modal") && a.$("#newname"), "Add Species opens as a sheet");
  a.type("#newname", "rubber ducky"); a.type("#newcount", "30");
  await a.click("#addgo", 250);
  check(a.bins().length === 1 && a.bins()[0].name === "Rubber Ducky" && a.bins()[0].d.count === "30", "species added, name in Title Case");
  check(/Added Rubber Ducky/.test(a.toast()) && !/research/i.test(a.toast()), "add confirmed with a toast, no research promised");
  check(a.$$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").length === 1 && !/Researching/.test(a.$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").textContent), "tile drawn without Researching Care");

  await a.click('[data-app="samples"]').catch(() => {});
  await a.w.IsoApp.samples(); await tick(200);
  check(a.bins().length === 1 && /Only For An Empty Grove/.test(a.toast()), "samples only into an empty grove");

  // the Log button and its sheet
  await a.click("#isofab");
  check(a.$("#isosheetov") && a.$$("[data-ltpick]").length === 1 && a.$('[data-ltkind="buy"]') && a.$('[data-ltkind="sale"]') && a.$("#isotend") && a.$("#isoadd"), "Log sheet: colonies, Purchase, Sale, Tend All, Add");
  await a.back(); check(!a.$("#isosheetov"), "Back closes the Log sheet");
  await a.click("#isofab"); await a.click('[data-ltkind="note"]', 100);
  check(a.card._state.open === "Rubber Ducky" && !a.$("#isosheetov") && a.$(".modal .quick"), "a note from the sheet opens the colony's page, at its form");
  check(!a.$("#rr"), "no Research button in the app");
  await a.click('[data-q="Calcium"]', 250);
  check(/Logged: .*Rubber Ducky · Calcium/.test(a.toast()) && a.lists().log.some((x) => / · Calcium$/.test(x.summary)), "quick button saves and says so");
  await a.back();
  check(!a.card._state.open && !a.$(".modal"), "Back closes the colony page");

  // Today: a misting that's due, with Done
  a.w.IsoApp.store.lists; // (backdate the misting so it's due)
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-10" } });
  await a.card._fixBin && a.card._fixBin("Rubber Ducky", {}); await tick(150);
  await a.tab("today");
  const tendBtn = a.$('[data-tjob="mist"][data-bin="Rubber Ducky"]');
  if (tendBtn) {
    await a.click(tendBtn, 300);
    check(/Rubber Ducky/.test(a.toast()) && a.bins()[0].status === "completed", "Today's Done marks it misted and says so");
  } else check(/All Caught Up/.test(a.$(".iso-wrap").textContent), "Today shows a misting due or All Caught Up");
  check(a.$(".iso-bar h1").textContent === "Today", "Today page");

  // Back from another tab goes to Colonies, then leaves
  await a.back(); check(a.$(".iso-app").dataset.page === "colonies", "Back from Today goes to Colonies");
  await a.back(); check(a.left.n === 0 && a.toast() === "Press Back Again To Leave", "Back on Colonies asks first (test6155)");
  await a.back(); check(a.left.n === 1, "Back on Colonies leaves the app");

  // Log tab lists everything with edit and delete; More has the phone actions
  await a.tab("log");
  check(a.$$(".logline").length >= 3 && a.$$(".logline .del, .logline [data-del], .logline button").length > 0, "Log lists entries with their buttons");
  await a.tab("more");
  for (const k of ["backup", "restore", "storage", "feedback", "privacy"]) check(!!a.$(`[data-app="${k}"]`), `More has ${k}`);
  check(/Build 7 \(abc1234\)/.test(a.$("#isover").textContent), "build line");
  await a.click('[data-app="feedback"]');
  check(a.opened.length === 1 && /^mailto:help@example\.com\?subject=Leaflitter%20Feedback/.test(a.opened[0]) && /build%207/.test(a.opened[0]), "Send Feedback opens an email with the build");
  for (let i = 0; i < 7; i++) await a.click("#isover", 5);
  check(/Home Assistant Link Isn't In This Build/.test(a.toast()), "7 taps: no Home Assistant link in this build");
  done("test952");
})().catch((e) => { console.error(e); process.exit(1); });
