// test5975 (Leaflitter seller sim D7/D35, Dec 30 2026): selling shows outside Money. Today has a 🔖 Selling card while any
// claim is open: the counts by state (Claimed · Held · Hold Ended · Paid To Ship), each hold that ended (red) and each paid
// claim waiting to ship, and Open goes to Claims And Holds on that line.
const { app, tick, check, done } = require("./d9leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const C = a.card, s = C._state, S = a.w.ARC.ISOSELL, A = a.w.IsoApp;
  await a.seed({ tanks: [{ summary: "Calico", d: { id: "c1", added: "2026-12-01", count: 200 } }, { summary: "Milkback", d: { id: "m1", added: "2026-12-01", count: 200 } }] });
  await a.tab("today"); await tick(60);
  check(!/🔖 Selling/.test(a.$(".iso-wrap").textContent), "no claims: no Selling card");
  await A.buyersSave(S.norm({ v: 1, b: {
    tom: { name: "Tom", wants: [], claims: [{ id: "c1", what: "Calico", n: 3, size: 10, state: "held", until: "2026-12-20", at: "2026-12-10" }] },
    megan: { name: "Megan", wants: [], claims: [{ id: "c2", what: "Milkback", n: 2, size: 10, price: 40, state: "paid", at: "2026-12-22" }] },
    kim: { name: "Kim", wants: [], claims: [{ id: "c3", what: "Calico", n: 1, size: 10, state: "claimed", at: "2026-12-23" }, { id: "c4", what: "Milkback", n: 1, size: 10, state: "held", until: "2026-12-30", at: "2026-12-23" }] } } }));
  C._render(); await tick(80);
  const t = a.$(".iso-wrap").textContent.replace(/\s+/g, " ");
  check(/🔖 Selling \(4\)/.test(t) && /Claims And Holds ?1 Claimed · 1 Held · 3 Hold Ended · 2 Paid To Ship/.test(t), `the counts: ${(t.match(/🔖 Selling.{0,140}/) || [""])[0]}`);
  check(/Tom · Calico ?Hold Ended Dec 20/.test(t) && /Megan · Milkback ?Paid · 2 × 10 ct · Waiting To Ship/.test(t) && !/Kim · Milkback/.test(t), "the ended hold and the paid claim each have a row; a hold still running doesn't");
  const late = a.$$(".k-row").find((el) => /Tom · Calico/.test(el.textContent));
  check(late && late.querySelector(".late"), "the ended hold is red");
  await a.click(a.$('[aria-label="Open Claims On Calico"]'), 150);
  check(s.isoTool === "claims" && s.isoClaimLine === "Calico" && /Hold Ended Dec 20/.test(a.$("#isotoolov").textContent), `Open goes to Calico's claims (${s.isoTool} ${s.isoClaimLine})`);
  done("test5975");
})().catch((e) => { console.error(e); process.exit(1); });
