// R9 finding 22, Leaflitter's items (part L 6-9): the Available List offers "Dairy Cow" Line "A" and "Dairy Cow #2" Line
// "Line A" as one line, as the app's line check reads them (and a want for "Dairy Cow (Line A)" waits for both); the Buyer
// Book says how many of a buyer's entries are undated (Money and the Sales Log count those only under All Time); Restore's
// no-letter rename carries a Waitlist want along, tells "🐛" and "🐛 " apart and says Renamed, not Left Out; Edit Bin says
// when a stored schedule is read another way ("100000 days" isn't read, "0.4" is every 1 day). From r9L-hunt.js 6, 8.
const { app, tick, check, done } = require("./d9leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const S = a.w.ARC.ISOSELL;
  await a.seed({
    tanks: [
      { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 200, line: "A" } },
      { summary: "Dairy Cow #2", d: { id: "b2", added: "2026-12-01", count: 150, line: "Line A" } },
      { summary: "Sched", d: { id: "b3", added: "2026-12-01", count: 5, every: { mist: "100000 days", protein: "0.4", calcium: "21" } } },
    ],
    log: [
      { summary: "Dec 20 · Dairy Cow · Sold 2 · $40 · → Lee", d: { type: "event", id: "s1", date: "2026-12-20", species: "Dairy Cow", event: "Sold", qty: 2, price: 40, buyer: "Lee" } },
      { summary: "Dec 99 · Dairy Cow · Sold 1 · $70 · → Lee", d: { type: "event", id: "s2", date: "Dec 99", species: "Dairy Cow", event: "Sold", qty: 1, price: 70, buyer: "Lee" } },
    ],
  });
  const C = () => { const m = a.card._model(); return { parsed: m.parsed, live: m.bins.filter((b) => !b._d.archived) }; };
  const rows = S.lines(a.card, C()).filter((x) => /^Dairy Cow/.test(x.line));
  check(rows.length === 1 && rows[0].bins.length === 2, `one Available List line for A and Line A: ${JSON.stringify(rows.map((x) => [x.line, x.bins.map((b) => b.summary)]))}`);
  const lee = S.people(a.card, C()).find((p) => p.name === "Lee");
  check(lee && lee.n === 2 && lee.undated === 1, `the Buyer Book counts the undated entry: ${lee && JSON.stringify([lee.n, lee.undated])}`);
  a.card._state.isoBuyer = lee.key;
  const bh = S.html(a.card, C(), "buyer").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  check(/1 entry has no readable date, so Money and the Sales Log count it only under All Time/.test(bh), `Lee's page says so: ${(bh.match(/1 entry[^.]*\./) || [""])[0]}`);
  const bb = S.html(a.card, C(), "buyers").replace(/<[^>]+>/g, " ");
  check(/1 Undated/.test(bb), "the Buyer Book row says 1 Undated");
  // a want for one Line waits for both bins of it, however the Line box spells it
  await a.A.buyersSave({ v: 1, b: { kim: { name: "Kim", wants: [{ id: "w1", what: "Dairy Cow (Line A)", at: "2026-12-20" }] } } });
  check(S.waitingFor(a.card, "Dairy Cow").length === 1 && S.waitingFor(a.card, "Dairy Cow #2").length === 1, "a want for Dairy Cow (Line A) waits for Line A and A");
  // Edit Bin's schedule boxes say how a stored text is read
  const ed = a.card._editBinHtml(a.card._model().bins.find((x) => x.summary === "Sched")).replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ");
  check(/Misting: "100000 days" isn(&#39;|')t read, so every 7 days \(the default\) is used\./.test(ed), `Edit Bin on "100000 days": ${(ed.match(/Misting: "[^.]*\./) || [""])[0]}`);
  check(/Protein: "0\.4" is read as every 1 day\./.test(ed) && !/Calcium: "21"/.test(ed), `Edit Bin on "0.4": ${(ed.match(/Protein: "[^.]*\./) || [""])[0]}`);
  // Restore: "🐛" and "🐛 " are renamed apart, said as renamed, and Kim's want follows "🐛"
  const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: {
    bins: [{ summary: "🐛", status: "needs_action", description: JSON.stringify({ id: "c1", added: "2026-12-01", count: 10 }) }, { summary: "🐛 ", status: "needs_action", description: JSON.stringify({ id: "c2", added: "2026-12-01", count: 20 }) }],
    log: [], supplies: [], deleted: [], notes: [] },
    buyers: { v: 1, b: { kim: { name: "Kim", wants: [{ id: "w9", what: "🐛", at: "2026-12-20", n: 2 }] } } } };
  const r = a.A.readBackup(JSON.stringify(doc));
  const w = (r.warn || []).join(" ");
  check(r.ok && /So They Were Renamed:/.test(w) && !/Left Out/.test(w) && /"🐛 ": Renamed Colony 🐛 2/.test(w) && /"🐛": Renamed Colony 🐛 \(/.test(w), `the sheet tells them apart: ${w}`);
  check(r.buyers && r.buyers.b.kim.wants[0].what === "Colony 🐛" && /1 Waitlist Want Follows Its Renamed Colony: Kim: 🐛 → Colony 🐛/.test(w), `Kim's want follows: ${JSON.stringify(r.buyers && r.buyers.b.kim.wants)}`);
  await tick(10);
  done("test3454");
})();
