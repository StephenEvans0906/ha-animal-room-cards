// R11 blocker 6 (part L 2): with the kit, the colony page keeps focus over a redraw. The kit's tiles and tabs move the card's
// nodes after the card has put focus back; kitDetail now puts it back again once they're done: on a New Arrival Checklist
// step that was toggled, and on the Misted + Fed pill.
const { app, tick, check, done } = require("./iso-kit.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const sr = a.sr();
  await a.tab("colonies");
  await a.click("#addbtn", 80); a.type("#newname", "Mystery Isopods"); await a.click("#addgo", 300);
  await a.open("Mystery Isopods");
  check(a.$(".k-tabs") && a.$(".k-tiles"), "the colony page has the kit's tiles and tabs");
  await a.click('[data-nac="start"]', 150);
  const rows = () => a.$$("#nac .nacrow");
  rows()[0].focus();
  await a.click(rows()[0], 250);
  const ae = sr.activeElement;
  check(rows()[0].getAttribute("aria-checked") === "true" && ae && ae.getAttribute("data-nacstep") === "0", `focus stays on the toggled step (${ae ? ae.outerHTML.slice(0, 60) : "nothing"})`);
  const pill = a.$$(".k-pills button").find((b) => /Misted/.test(b.textContent + (b.getAttribute("aria-label") || "")));
  check(!!pill, "the Misted + Fed pill is there");
  // (Misted + Fed is a pop-up menu, Dec 30 2026: Misted + Fed, Misted Only, Fed Only; focus comes back to it)
  pill.focus(); await a.click(pill, 50); await a.click('.k-qmenu:not([hidden]) [data-qmf="both"]', 300);
  const ae2 = sr.activeElement;
  check(/Logged/.test(a.toast()) && ae2 && /Misted/.test(ae2.textContent + (ae2.getAttribute("aria-label") || "")), `focus stays on Misted + Fed (${a.toast()} · ${ae2 ? ae2.textContent.trim().slice(0, 30) : "nothing"})`);
  done("test3623");
})();
