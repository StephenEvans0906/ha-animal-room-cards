// test5973 (Leaflitter seller sim D3/D7, Dec 30 2026): a buyer's page counts a Paid claim in Paid You (and says how much of it
// isn't logged as a sale yet), so it never says "Paid You $0" beside "Paid · $80"; a waitlist entry turns into a claim in one
// tap (🔖 Claim opens Add A Claim filled in), and adding it takes the buyer off that waitlist, with one Undo.
const { app, tick, check, done } = require("./d9leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const C = a.card, s = C._state, S = a.w.ARC.ISOSELL, A = a.w.IsoApp;
  await a.seed({ tanks: [{ summary: "Milkback", d: { id: "m1", added: "2026-12-01", count: 100 } }, { summary: "Dairy Cow", d: { id: "d1", added: "2026-12-01", count: 80 } }],
    log: [{ summary: "Sold", d: { type: "event", id: "s1", date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00Z"), species: "Dairy Cow", event: "Sold", qty: 10, price: 30, buyer: "Megan", cat: "Isopods" } }] });
  await A.buyersSave(S.norm({ v: 1, b: { megan: { name: "Megan", wants: [], claims: [{ id: "c1", what: "Milkback", n: 2, size: 10, price: 40, state: "paid", at: "2026-12-22" }] },
    priya: { name: "Priya S", wants: [{ id: "w1", what: "Dairy Cow", n: 10, at: "2026-12-10" }] } } }));
  C._render(); await tick(60);
  S.go(C, "buyer", { isoBuyer: "megan" }); await tick(120);
  const pg = a.$("#isotoolov").textContent.replace(/\s+/g, " ");
  check(/\$110(\.00)? ?Paid You/.test(pg) && /\$80(\.00)? of that is on Paid claims, not logged as a sale yet/.test(pg), `Paid You counts the paid claim: ${pg.slice(0, 220)}`);
  check(S.people(C, C._model()).find((x) => x.key === "megan").paid === 110, "the Buyer Book's figure is the same");
  // a waitlist entry → a claim
  await a.closeAll(); S.go(C, "buyer", { isoBuyer: "priya s" }); await tick(120);
  const btn = a.$('[data-isowantclaim="w1"]');
  check(btn && /🔖 Claim/.test(btn.textContent) && btn.getAttribute("aria-label") === "Claim Dairy Cow For Priya S", `the waitlist row has 🔖 Claim (${btn && btn.getAttribute("aria-label")})`);
  await a.click(btn, 150);
  check(s.isoTool === "claims" && a.$("#cl_line").value === "Dairy Cow" && a.$("#cl_who").value === "Priya S" && a.$("#cl_n").value === "1", "Add A Claim is filled in: Dairy Cow, Priya S, 1");
  a.type("#cl_n", "2"); await a.click("#cl_add", 200);
  const pr = S.book().b["priya s"];
  check(pr.claims && pr.claims.length === 1 && pr.claims[0].what === "Dairy Cow" && pr.claims[0].n === 2 && !pr.wants.length, `claimed and off the waitlist (${JSON.stringify(pr)})`);
  check(/🔖 Claimed: Priya S · 2 × Dairy Cow · Off The Waitlist/.test(a.toast()) && a.w.document.getElementById("toastact").textContent === "Undo", `one toast with Undo (${a.toast()})`);
  a.w.document.getElementById("toastact").click(); await tick(150);
  const pu = S.book().b["priya s"];
  check(!(pu.claims || []).length && pu.wants.length === 1, `Undo puts the waitlist back and the claim away (${JSON.stringify(pu)})`);
  done("test5973");
})().catch((e) => { console.error(e); process.exit(1); });
