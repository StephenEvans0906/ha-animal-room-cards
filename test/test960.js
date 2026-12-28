// Isopod app (test960): fixes from test round 2. Today's On Order rows show what, where and when with Open; leaving an entry
// edited in the Log tab (Back or a tab) says "Discarded Changes" when something typed is dropped; a typed Arrived Alive
// number counts as typed (closing warns first); Purchase → New Bin in the app doesn't promise care research.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(250);
  // an online order into Dairy Cow
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Dairy Cow", event: "Bought", what: "Dairy Cow Starter", quantity: "10", price: "25", cat: "Isopods", order: "open" } });
  await tick(150);
  await a.tab("today");
  // (with the shared kit Today's sections are a kit heading over one card of kit rows)
  const card = [...a.$$(".iso-card")].find((c) => /On Order/.test(c.textContent)) || (a.$$("h2.k-sect").find((h) => /On Order/.test(h.textContent)) || {}).nextElementSibling;
  check(card && /Dairy Cow Starter/.test(card.textContent) && /Dairy Cow · Dec 24/.test(card.textContent) && card.querySelector('[data-open="Dairy Cow"]'), "Today's On Order row: what, colony, date and Open");
  // Arrived Alive typed, then Back: warned, not dropped silently
  await a.click(card.querySelector('[data-open="Dairy Cow"]'), 80);
  const arr = a.$("[data-arrive]");
  if (arr) {
    await a.click(arr, 60);
    a.type("#oalive", "2");
    check(a.card._edSig() !== "" && /2/.test(a.card._edSig()), "a typed Arrived Alive number counts as typed");
  } else check(false, "an Arrived button on the colony page");
  Object.assign(a.card._state, { open: null, modal: null, arriving: null }); a.card._render(); await tick(30);
  // Log tab: edit an entry, type, Back → closed with "Discarded Changes"
  await a.tab("log");
  const ed = a.$(".logline [data-edit], .logline .edit, .logline button[aria-label^='Edit']");
  await a.click(ed, 80);
  const inp = a.$(".logedit input:not([type=date]), .logedit textarea");
  a.type(inp, "typed and dropped");
  await a.back();
  check(!a.card._state.editLog && /Discarded Changes/.test(a.toast()) && a.$(".iso-app").dataset.page === "log", "Back on a Log-tab edit: closed, says Discarded Changes");
  await a.click(a.$(".logline [data-edit], .logline .edit, .logline button[aria-label^='Edit']"), 80);
  a.type(a.$(".logedit input:not([type=date]), .logedit textarea"), "again");
  await a.tab("money");
  check(/Discarded Changes/.test(a.toast()), "a tab change from a Log-tab edit says so too");
  await a.tab("log"); a.w.document.getElementById("toastmsg").click(); await tick(20);
  await a.click(a.$(".logline [data-edit], .logline .edit, .logline button[aria-label^='Edit']"), 80);
  await a.back();
  check(a.toast() === "", "nothing typed: closes quietly");
  // Purchase → New Bin: no research promised
  const ok = await a.card._buyNewBin({ what: "Zebra Isopods", price: 30, qty: 12, note: "", date: "2026-12-24", seller: "", platform: "" });
  check(ok !== false && a.bins().some((x) => x.name === "Zebra Isopods") && !/Research/i.test(a.toast()) && /Added Zebra Isopods/.test(a.toast()), "New Bin from a purchase: added, no care research promised");
  done("test960");
})().catch((e) => { console.error(e); process.exit(1); });
