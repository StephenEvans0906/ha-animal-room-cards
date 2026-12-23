// First Five Minutes (test490): a brand-new app shows only the welcome (no empty Purchase / Sale / 🔍 / ➕ Tank / Money /
// Supplies / Export around it); once anything is saved (a tank, even archived; an entry; a supply) the usual page is back.
// Existing users never see the welcome or the setup again: a phone with tanks opens on its tanks.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
const J = JSON.stringify;
const tank = (id, name, extra = {}) => ({ uid: "u" + id, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], updated: 1, v: 1, ...extra }) });
(async () => {
  {
    const e = await boot({});
    const R = e.root();
    assert.ok(/Welcome To Siphon/.test(R.textContent) && e.R("guidestart") && e.R("sampletank") && e.R("firsttank") && e.R("restorebtn"), "the welcome and its choices");
    for (const id of ["buyopen", "saleopen", "searchbtn", "calcopen", "addtankbtn", "moneyopen", "supadd", "exportopen"]) assert.ok(!e.R(id), `no ${id} on a brand-new app`);
    assert.ok(R.querySelector(".head.onbfresh") && /Siphon/.test(R.querySelector(".head.onbfresh").textContent), "just the app name above it");
    assert.deepStrictEqual(titleCaseBad(R), [], "Title Case");
    // the first tank: the usual page comes back
    e.R("guidestart").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(); e.R("gdskip").click(); await tick(400);
    e.R("gdfinish").click(); await tick(300);
    e.card()._state.open = null; await e.render();
    for (const id of ["buyopen", "saleopen", "addtankbtn", "moneyopen", "exportopen"]) assert.ok(e.R(id), `${id} back once a tank exists`);
    assert.ok(!e.R("guidestart"), "no welcome once there is a tank");
  }
  {
    // an existing user (tanks on the phone): never the welcome, never the setup
    const e = await boot({ "fishroom/tanks.json": J([tank("a", "Reef 40")]) });
    assert.ok(!e.R("guidestart") && !/Welcome To Siphon/.test(e.root().textContent) && e.R("buyopen"), "opens on the tanks");
    assert.ok(!e.R("ov"), "no popup over them");
  }
  {
    // only an archived tank: not brand-new (the usual page, its Archived line)
    const e = await boot({ "fishroom/tanks.json": J([tank("a", "Old Tank", { archived: true })]) });
    assert.ok(e.R("buyopen") && !e.root().querySelector(".head.onbfresh"), "archived only: the usual page");
  }
  {
    // only a supply: not brand-new either
    const e = await boot({ "fishroom/supplies.json": J([{ uid: "s1", summary: "Flakes", status: "needs_action", description: J({ id: "s1", name: "Flakes", updated: 1, v: 1 }) }]) });
    assert.ok(e.R("supadd") && !e.root().querySelector(".head.onbfresh"), "a supply: the usual page");
  }
  console.log("test490 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test490", err); process.exit(1); });
