// QA sweep (qa30) 4, Leaflitter: Money's full sheet (See All Money) shows its ⚙ Money Settings button as a gear. The kit
// look turned the head's first ".x" button into the sheet's ✕, and that was the gear (class "x mgear"), so the head had two
// ✕ side by side and the first one opened Money Settings. The real ✕ (#close) gets the close icon; the gear keeps its own.
const { app, tick, check, done } = require("./iso-kit.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }],
    log: [{ summary: "Dec 20 · Dairy Cow · Sold 5 · $20", d: { type: "event", id: "s1", date: "2026-12-20", sortKey: Date.parse("2026-12-20T19:00:00Z"), species: "Dairy Cow", event: "Sold", qty: 5, price: 20, cat: "Isopods" } }] });
  await a.tab("money");
  const all = a.$$("button").find((b) => /See All Money/.test(b.textContent));
  check(!!all, "See All Money is there");
  await a.click(all, 200);
  const gear = a.$("#msettings"), x = a.$("#close");
  const isClose = (b) => !!b && /M6 6l12 12M18 6L6 18/.test(b.innerHTML);
  check(!!gear && !isClose(gear) && /<circle cx="12" cy="12" r="3"/.test(gear.innerHTML), `the ⚙ is the kit's line gear, not a ✕: ${gear && gear.innerHTML.slice(0, 120)}`);
  check(isClose(x) && x.classList.contains("k-x"), "the sheet's own ✕ is the close button");
  check(a.$$(".mhead button").filter(isClose).length === 1, `one ✕ in the head: ${a.$$(".mhead button").filter(isClose).length}`);
  done("test5503");
})().catch((e) => { console.error(e); process.exit(1); });
