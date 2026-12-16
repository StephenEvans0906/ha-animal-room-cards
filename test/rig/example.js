// Example: open a tank, log 4 "Chery Shrimp" added, accept the spelling suggestion. Run from a scratch folder
// that has a shots/ folder: node <repo>/test/rig/example.js
const { start } = require("./lib.js"); const { seed } = require("./seed.js");
(async () => {
  const h = await start({ width: 360, height: 780 }); const { page } = h; const J = JSON.stringify;
  const rec = (s, d) => ({ uid: "x" + d.id, summary: s, status: "needs_action", description: J(d) });
  await seed(h, { tanks: [rec("Community 40g", { id: "c", name: "Community 40g", group: "Fish", wcDays: 7, livestock: [{ name: "Zebra Nerite", count: 3 }, { name: "Cherry Shrimp", count: 40 }], updated: 1, v: 1 })] });
  await h.R("[data-open]").first().click(); await h.wait(200);
  await h.R("#ev").selectOption("added"); await h.wait(150);
  await h.R("#f_what_sel").selectOption("__other__"); await h.wait(150);
  await h.R("#f_what").fill("Chery Shrimp"); await h.R("#f_count").fill("4");
  await h.R("#logbtn").click(); await h.wait(300);
  await h.R("#dym").scrollIntoViewIfNeeded(); await h.shot("dym-added");
  console.log("layout:", J(await h.layout("dym")));
  await h.R("#dym_yes").click(); await h.wait(400); console.log("toast:", await h.toast());
  console.log("errors:", J(h.errors)); await h.browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
