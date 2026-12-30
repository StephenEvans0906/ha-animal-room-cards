// test5990 (leaftend2, Dec 30 2026): Today's header is Log All Due (N): every due job on the round (Misted + Fed, Protein,
// Top-Up, …) and each such bin's Looks Fine in one save, never grey while something is due; a rack's and a bin's button
// says Mark All Done and does Looks Fine too. Springtail cultures don't count toward Free's 5; the Pro sheet at the limit
// lists the colonies that count, each with Archive (tap twice, right there), and closes once one is archived. A colony's
// page keeps its scroll when it is drawn again (Archive's first tap used to jump to the top).
const { app, check, done, tick } = require("./leaftend-rig.js");
const B = require("./iso-boot.js");
(async () => {
  const a = await app();
  await a.tab("today");
  const btn = a.$("#tendall");
  check(btn && !btn.disabled && /^Log All Due \(6\)$/.test(btn.textContent.trim()), `the header says Log All Due (6): ${btn && btn.textContent}`);
  check(a.$$(".iso-talldone, .iso-tbdone").every((b) => /Mark All Done/.test(b.textContent)) && a.$$(".iso-talldone").length > 0, "rack and bin buttons say Mark All Done");
  check(!a.$$(".iso-talldone, .iso-tbdone").some((b) => /^\s*All Done\s*$/.test(b.textContent)), "no bare All Done");
  const n0 = a.lists().log.length;
  await a.click("#tendall", 900);
  const ev = a.logs().slice(n0).map((x) => `${x.d.species}:${x.d.event}${x.d.note ? `:${x.d.note}` : ""}`);
  check(ev.filter((x) => !/Looks Fine/.test(x)).length === 6, `every due job logged (${ev.join(", ")})`);
  check(ev.includes("Zebra:Protein") && ev.includes("Zebra:Litter / Substrate Top-Up") && ev.includes("Duck:Calcium"), "not only misting");
  check(ev.includes("Zebra:Note:Looks Fine") && ev.includes("Duck:Note:Looks Fine") && !ev.includes("Orange:Note:Looks Fine") && !ev.includes("Cow:Note:Looks Fine"), "Looks Fine for each bin tended, not the one with a problem or the one with nothing due");
  check(/^✅ Tended 3 Bins: 6 Jobs Done \+ Looks Fine/.test(a.toast()), `one toast: ${a.toast()}`);
  check(a.$("#tendall").disabled && /^Log All Due$/.test(a.$("#tendall").textContent.trim()), "nothing left: off, no count");
  check(/^6 Of 6 Done/.test(a.$(".iso-tprog").textContent), "the round is done");

  // springtails don't count; the Pro sheet's Archive picker
  const b = await B.boot({ previewFree: true });
  const sheet = () => b.w.document.getElementById("sheetbody"), open = () => !b.w.document.getElementById("appsheet").classList.contains("hidden");
  for (const n of ["A One", "B Two", "C Three", "D Four", "E Five"]) { await b.click("#addbtn", 60); b.type("#newname", n); await b.click("#addgo", 250); }
  await b.click("#addbtn", 60); b.type("#newname", "White Springs"); const k = b.$("#newkind"); k.value = "springtail"; k.dispatchEvent(new b.w.Event("change", { bubbles: true })); await b.click("#addgo", 300);
  check(b.bins().length === 6 && b.bins().some((x) => x.name === "White Springs" && x.d.kind === "springtail") && !open(), `a springtail culture fits past 5 (${b.bins().length})`);
  check(b.w.IsoPro.activeCount() === 5, `5 count (${b.w.IsoPro.activeCount()})`);
  b.card._state.modal = null; b.card._render(); await tick(40);
  await b.click("#addbtn", 60); b.type("#newname", "F Six"); await b.click("#addgo", 250);
  check(open() && /springtail cultures and sample colonies don't count/i.test(sheet().textContent), "the 6th isopod colony opens the Pro sheet, saying springtails don't count");
  const picks = [...sheet().querySelectorAll("[data-parch]")].map((x) => x.dataset.parch);
  check(picks.join(",") === "A One,B Two,C Three,D Four,E Five", `the sheet lists the colonies that count, with Archive (${picks.join(",")})`);
  const arch = () => sheet().querySelector('[data-parch="C Three"]');
  arch().click(); await tick(60);
  check(/Tap Again To Archive/.test(arch().textContent) && !b.bins().find((x) => x.name === "C Three").d.archived, "first tap asks again, right there");
  await tick(500); arch().click(); await tick(400);
  check(b.bins().find((x) => x.name === "C Three").d.archived === true && !open(), "second tap archives it and the sheet closes");
  check(/✅ Archived C Three/.test(b.toast()), `a toast says so: ${b.toast()}`);
  check(b.w.IsoPro.canAdd(), "room for one more");

  // a colony's page keeps its place when drawn again
  const c = await app();
  await c.open("Zebra");
  const ov = c.$("#ov"); ov.scrollTop = 400;
  check(ov.scrollTop === 400, "scrolled down");
  c.card._render(); await tick(60);
  check(c.$("#ov").scrollTop === 400, `drawn again, it stays (${c.$("#ov").scrollTop})`);
  done("test5990");
})().catch((e) => { console.error(e); process.exit(1); });
