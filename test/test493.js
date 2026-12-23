// First Five Minutes (test493): the tour's first stop done for real (💧 30% Water Change tapped under it) logs the water change
// and moves the tour on; the very first entry logged by hand gets a short moment ("First Water Change Logged", the next
// one's date) that closes by itself or with a tap, once per phone (fishroom/pref.firstLog). Setup's Added entries don't
// count as that first entry; a phone that already had entries, and the sample tank, never get it.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
const J = JSON.stringify;
(async () => {
  {
    const e = await boot({}, { tipsSeen: false });
    e.R("guidestart").click(); await tick();
    e.R("gd_name").value = "Living Room"; e.R("gdnext").click(); await tick();
    e.root().querySelector('[data-gdpick="neon-tetra"]').click(); await tick();
    const c = e.root().querySelector('[data-gdcnt="neon-tetra"]'); c.value = "8"; c.dispatchEvent(new e.w.Event("input"));
    e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(600);
    assert.strictEqual(e.recs("log").length, 1, "the setup's Added entry");
    assert.ok(e.w.localStorage.getItem("fishroom/pref.firstLog") !== "1", "not the moment yet");
    e.R("gddone").click(); await tick(400);
    assert.ok(/1 Of 3/.test(e.R("coach").textContent) && /Tap 💧 30% Water Change now to log it/.test(e.R("coach").textContent), "the first stop asks for the real tap");
    e.root().querySelector('#ov [data-wc="30"]').click(); await tick(500);
    assert.ok(e.recs("log").some((l) => l.d.type === "wc" && l.d.pct === 30), "logged");
    assert.ok(/2 Of 3/.test(e.R("coach").textContent), "the tour moved on");
    // during the tour the moment is the top line of the tour's bubble (no second overlay over it)
    assert.ok(!e.R("celebrate"), "not a separate banner while touring");
    const cel = e.R("coach").querySelector(".coachceleb");
    assert.ok(cel, "the first-entry moment");
    assert.ok(/First Water Change Logged/.test(cel.textContent) && /Next One Due \w{3}, \w{3} \d+/.test(cel.getAttribute("aria-label")), cel.outerHTML);
    assert.strictEqual(cel.getAttribute("role"), "status", "read out");
    assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.firstLog"), "1");
    // Back closes the moment first, the tour stays
    assert.strictEqual(e.card()._onbBack(), true); await tick();
    assert.ok(!e.R("coach").querySelector(".coachceleb") && e.R("coach"), "closed, the tour stays");
    // never again: a second water change
    e.R("coachskip").click(); await tick(200);
    e.root().querySelector('#ov [data-wc="10"]').click(); await tick(500);
    assert.ok(!e.R("celebrate"), "once");
  }
  {
    // it closes by itself
    const e = await boot({});
    e.R("guidestart").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(400);
    e.R("gdfinish").click(); await tick(300);
    e.root().querySelector('#ov [data-feed]') ? e.root().querySelector('#ov [data-feed]').click() : e.root().querySelector('#ov [data-wc="30"]').click();
    await tick(500);
    assert.ok(e.R("celebrate") && /First (Entry|Water Change) Logged/.test(e.R("celebrate").textContent), "first entry of any kind: a banner (no tour)");
    assert.deepStrictEqual(titleCaseBad(e.root()).filter((x) => /First|Logged|Next|Due/.test(x)), [], "Title Case");
    assert.strictEqual(e.R("celebrate").getAttribute("role"), "status", "read out");
    await tick(4500);
    assert.ok(!e.R("celebrate"), "gone by itself");
  }
  {
    // a phone with entries already (an existing user): no moment, and it is marked so it never comes
    const tank = { uid: "u1", summary: "Reef 40", status: "needs_action", description: J({ id: "reef", name: "Reef 40", group: "Fish", wcDays: 7, livestock: [], updated: 1, v: 1 }) };
    const old = [1, 2, 3].map((i) => ({ uid: "l" + i, summary: `x${i}`, status: "needs_action", description: J({ id: "l" + i, type: "wc", pct: 20, tankId: "reef", date: `2026-11-0${i}`, ts: i, updated: 1, v: 1 }) }));
    const e = await boot({ "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(old) });
    e.root().querySelector("[data-open]").click(); await tick(300);
    e.root().querySelector('#ov [data-wc="30"]').click(); await tick(500);
    assert.strictEqual(e.recs("log").length, 4);
    assert.ok(!e.R("celebrate"), "no moment for an existing user");
    assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.firstLog"), "1", "and never later");
  }
  {
    // an existing user whose log is only Added purchases (priced, months ago): not new, no moment (review 2026-12-23)
    const tank = { uid: "u1", summary: "Reef 40", status: "needs_action", description: J({ id: "reef", name: "Reef 40", group: "Fish", wcDays: 7, livestock: [{ name: "Clownfish", count: 2 }], added: "2026-01-02", updated: 1, v: 1 }) };
    const old = [1, 2].map((i) => ({ uid: "l" + i, summary: `x${i}`, status: "needs_action", description: J({ id: "l" + i, type: "added", what: "Clownfish", count: 1, price: 30, tankId: "reef", date: `2026-01-0${i + 2}`, ts: i, updated: 1, v: 1 }) }));
    const e = await boot({ "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(old) });
    e.root().querySelector("[data-open]").click(); await tick(300);
    e.root().querySelector('#ov [data-wc="30"]').click(); await tick(500);
    assert.ok(!e.R("celebrate") && !e.card()._state.celebrate, "no moment for someone with Added entries already");
  }
  {
    // the sample tank: no moment, nothing marked (the first real entry still gets it)
    const e = await boot({});
    e.R("sampletank").click(); await tick(800);
    e.root().querySelector("[data-open]").click(); await tick(300);
    e.root().querySelector('#ov [data-wc="30"]').click(); await tick(500);
    assert.ok(!e.R("celebrate"), "not on the sample");
    assert.ok(e.w.localStorage.getItem("fishroom/pref.firstLog") !== "1", "not marked");
  }
  console.log("test493 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test493", err); process.exit(1); });
