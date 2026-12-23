// First Five Minutes (test492): the Ready screen of the first tank of your own has its moment (🎉 Your First Tank, a check
// that pops and a few rising bubbles, still with reduced motion); later tanks don't. The tour is offered once per phone
// (fishroom/pref.tourSeen, set when it is done or skipped): after it, Ready goes straight to "Open <Tank>" with no tour.
const assert = require("assert");
const { boot, tick, read } = require("./onb-boot");
async function quick(e, name) {
  e.R("guidestart").click(); await tick();
  e.R("gd_name").value = name; e.R("gdnext").click(); await tick();
  e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(500);
}
(async () => {
  const css = read("cards/animal-room-cards.js");
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{ \.onbcele \{ display: none; \}/.test(css), "no bubbles with reduced motion");
  const e = await boot({}, { tipsSeen: false, pro: true });
  await quick(e, "First One");
  let ov = e.R("ov");
  assert.ok(ov.querySelector(".onbdone.first") && ov.querySelectorAll(".onbcele i").length === 8, "the first-tank moment");
  assert.ok(/🎉 Your First Tank/.test(ov.textContent) && /First One Is Ready/.test(ov.textContent));
  assert.ok(e.R("gddone") && e.R("gddone").textContent === "Show Me Around", "the tour is offered");
  e.R("gddone").click(); await tick(400);
  assert.ok(e.R("coach"), "tour");
  assert.ok(e.w.localStorage.getItem("fishroom/pref.tourSeen") !== "1", "not seen until done or skipped");
  e.R("coachskip").click(); await tick(300);
  assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.tourSeen"), "1", "skipped: seen");
  assert.ok(e.card()._state.open, "the tank stays open");
  e.card()._state.open = null; await e.render();
  // the second tank: no moment, no tour
  e.R("addtankbtn").click(); await tick(); // (the full form: back out of it, then the guided setup from the header is not offered)
  e.card()._state.modal = null; await e.render();
  e.card()._onbGuideOpen(); await tick();
  e.R("gd_name").value = "Second One"; e.R("gdnext").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(500);
  ov = e.R("ov");
  assert.ok(!ov.querySelector(".onbdone.first") && !ov.querySelector(".onbcele") && !/Your First Tank/.test(ov.textContent), "no first-tank moment the second time");
  assert.ok(!e.R("gddone"), "no Show Me Around");
  assert.strictEqual(e.R("gdfinish").textContent, "Open Second One", "straight to the tank");
  assert.ok(/Open it to log your first water change or test/.test(ov.textContent));
  e.R("gdfinish").click(); await tick(300);
  const it = e.recs("tanks").find((x) => x.d.name === "Second One");
  assert.ok(e.card()._state.open === it.uid && !e.R("coach"), "the tank, no tour");
  {
    // the sample tank doesn't make a later real tank "not the first"
    const f = await boot({}, { pro: true });
    f.R("sampletank").click(); await tick(800);
    assert.strictEqual(f.recs("tanks").length, 1, "sample there");
    f.card()._onbGuideOpen(); await tick();
    f.R("gd_name").value = "Mine"; f.R("gdnext").click(); await tick(); f.R("gdskip").click(); await tick(); f.R("gdskip").click(); await tick(500);
    assert.ok(f.R("ov").querySelector(".onbdone.first"), "first of your own, after the sample");
  }
  console.log("test492 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test492", err); process.exit(1); });
