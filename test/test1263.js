// QA night (test1263), Leaflitter guide features after they met tonight's springtail fix:
// 1. Use These Settings: the rest of a double tap on a colony row (it lands on the confirm button drawn under the finger)
//    doesn't confirm; a real tap after does
// 2. its Undo toast says what came back ("Back To Dairy Cow"), not "Unlinked" from the entry just undone
// 3. a springtail culture linked to its entry shows under the guide's Your Colonies
const { boot, tick, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot({ freeColonies: 500 });
  const bin = (n) => a.bins().find((x) => x.name === n);
  await a.click("#addbtn", 60); a.type("#newname", "Dairy Cow"); a.type("#newcount", "20"); await a.click("#addgo", 300);
  check(bin("Dairy Cow").d.guide === "laevis-dairy-cow", "Dairy Cow is linked");
  a.card._state.modal = null;
  // a springtail culture from the guide
  await a.tab("more"); await a.click("#guideopen", 80); await a.click('[data-gf="springtail"]', 60);
  await a.click('#glist [data-gid="springtail-orange"]', 80); await a.click("#gaddsp", 80); await a.click("#addgo", 300);
  check(bin("Orange Springtails").d.guide === "springtail-orange", "the culture is linked to its entry");
  // 3. Your Colonies
  a.card._state.modal = null; await a.tab("more"); await a.click("#guideopen", 80);
  const mine = (a.$("#gmine") || {}).textContent || "";
  check(/Orange Springtails/.test(mine) && /Dairy Cow/.test(mine), `Your Colonies lists the culture too (${mine.trim().replace(/\s+/g, " ")})`);
  // 1. a double tap on a colony row
  a.type("#gq", "Rubber Ducky"); await a.click('#glist [data-gid="cubaris-rubber-ducky"]', 80);
  await a.click("#guseset", 80);
  // (a phone's taps are trusted events; jsdom's clicks aren't, so the card is told these are real taps)
  Object.defineProperty(a.card, "_tapTrusted", { get: () => true, set() {}, configurable: true });
  await a.click('[data-gusepick="Dairy Cow"]', 0); await a.click("#gusego", 120);
  check(bin("Dairy Cow").d.guide === "laevis-dairy-cow" && a.$("#gusego"), "the rest of a double tap doesn't confirm; the confirm stays");
  await tick(500);
  await a.click("#gusego", 300);
  check(bin("Dairy Cow").d.guide === "cubaris-rubber-ducky", "a tap after confirms");
  // 2. Undo's toast
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(bin("Dairy Cow").d.guide === "laevis-dairy-cow" && /↩️ Undone: Dairy Cow Back To Dairy Cow/.test(a.toast()) && !/Unlinked/.test(a.toast()), `Undo says what came back (${a.toast()})`);
  done("test1263");
})().catch((e) => { console.error(e); process.exit(1); });
