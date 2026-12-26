// Leaflitter first five minutes, fresh install (test1383): the welcome has one primary action (Add Your First Colony),
// then Try With Sample Colonies and Add Several Bins At Once; no Pro, price or limit text; every tab's empty state has one
// helpful action (Today and Log: Add Your First Colony; Money: Purchase / Sale); More's Pro row talks no limits before a
// colony of your own; the widget says Add Your First Colony. Right after the first colony a card offers Misted + Fed
// Today and Open <colony>, once (Got It, a tap on it, or a phone that already had colonies: never again).
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const txt = () => a.sr().textContent;
  const prim = a.$$(".iso-empty .iso-btn.gold");
  check(/Welcome To Leaflitter/.test(txt()) && prim.length === 1 && /Add Your First Colony/.test(prim[0].textContent) && prim[0].id === "addbtn", `one primary action: Add Your First Colony (${prim.map((b) => b.textContent).join(" | ")})`);
  const bt = a.$$(".iso-empty button").map((b) => b.textContent.trim());
  check(bt.some((b) => /Try With Sample Colonies/.test(b)) && bt.some((b) => /Add Several Bins At Once/.test(b)), `samples and bulk add are there (${bt.join(" | ")})`);
  check(!/\bPro\b|Upgrade|\$\d|free colonies/i.test(a.$(".iso-wrap").textContent), "no Pro, price or limit text on the welcome");
  check(!a.$(".iso-sample"), "no banner or hint yet");

  await a.tab("today");
  check(/Nothing Due Yet/.test(txt()) && a.$(".iso-empty #addbtn") && /Add Your First Colony/.test(a.$(".iso-empty #addbtn").textContent), "Today: Add Your First Colony");
  await a.click(".iso-empty #addbtn", 80);
  check(a.$("#newname"), "Today's button opens the add form");
  await a.click("#close", 60).catch(() => {});
  await a.tab("log");
  check(/Nothing Logged Yet/.test(txt()) && a.$(".iso-empty #addbtn"), "Log: Add Your First Colony (it had no button before)");
  await a.tab("money");
  check(/No Money Logged Yet/.test(txt()) && a.$("#buyopen") && a.$("#saleopen"), "Money: Purchase and Sale Or Trade");
  await a.tab("more");
  const pro = a.$('[data-app="pro"]');
  check(pro && /Restore a purchase or see what Pro adds/.test(pro.textContent) && !/free colonies used/.test(txt()), "More: Pro row kept for restoring, no limit text yet");
  const wd = a.widget[a.widget.length - 1];
  check(wd && /add your first colony/.test(wd.empty || "") && !(wd.rows || []).length, `widget empty state (${wd && wd.empty})`);

  // the first colony
  await a.tab("colonies");
  await a.click("#addbtn", 80); a.type("#newname", "Rubber Ducky"); await a.click("#addgo", 300);
  const hint = () => a.$(".iso-hint");
  check(hint() && /Rubber Ducky Is In/.test(hint().textContent) && hint().querySelector("[data-tend]") && hint().querySelector("[data-open]"), "right after: Rubber Ducky Is In, with Misted + Fed Today and Open Rubber Ducky");
  await a.tab("more");
  check(/1 of 3 free colonies used|Unlimited colonies/.test(txt()), "with a colony of your own, More shows the plan");
  await a.tab("colonies");
  await a.click('.iso-hint [data-app="hintok"]', 80);
  check(!hint() && a.w.localStorage.getItem("isopod/hintFirst") === "1", "Got It puts it away for good");
  await a.tab("today"); await a.tab("colonies");
  check(!hint(), "it doesn't come back");

  // a tap on its button also puts it away
  const b = await boot();
  await b.click("#addbtn", 80); b.type("#newname", "Dairy Cow"); await b.click("#addgo", 300);
  await b.click(".iso-hint [data-tend]", 300);
  check(!b.$(".iso-hint") && b.w.localStorage.getItem("isopod/hintFirst") === "1", "Misted + Fed Today on it logs and puts it away");

  // a phone that already had colonies never sees it
  const c = await boot({ files: { ...b.files } });
  b.w.localStorage.removeItem("isopod/hintFirst");
  check(!c.$(".iso-hint") && c.w.localStorage.getItem("isopod/hintFirst") === "1", "an existing user never sees it");
  done("test1383");
})().catch((e) => { console.error(e); process.exit(1); });
