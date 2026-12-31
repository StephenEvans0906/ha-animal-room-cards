// test5995 (leaftend2, Dec 30 2026): small trust fixes. A colony's Weekly Tending strip reads its Misted & Fed log when
// there are no weekly records (it said "No Weekly History Yet" after weeks of tending); a springtail culture's purchase is
// Springtails in Money, not Isopods; Room Over Time marks a split once, as Split Out (a split was shown as an Arrival);
// a Done chip tapped by mistake stays on Today as Not Done, with a toast whose Undo logs it again; the Room Over Time row
// is one line for a few colonies (the list's end clear of + Log on a small phone).
const R = require("./leaftend-rig.js");
const { check, done, tick } = R;
const ev = (species, event, date, extra = {}) => ({ summary: `${date} · ${species} · ${event}`, d: { type: "event", id: `e-${species}-${event}-${date}`, species, event, date, ...extra } });
const LISTS = {
  tanks: [...R.LISTS.tanks, { summary: "Zebra 2", d: { id: "zebra-2", count: 10, added: "2026-12-10", last_care: "2026-12-21", protein: "2026-12-20", calcium: "2026-12-20", topup: "2026-12-20" } },
    { summary: "Springs", d: { id: "springs", kind: "springtail", count: 200, added: "2026-12-01", starterPrice: 12, last_care: "2026-12-22" } },
    { summary: "Bugs", d: { id: "bugs", kind: "springtail", count: 100, added: "2026-12-01", last_care: "2026-12-22" } }],
  log: [ev("Zebra", "Misted & Fed", "2026-12-01"), ev("Zebra", "Misted & Fed", "2026-12-08"), ev("Zebra", "Misted & Fed", "2026-12-15"),
    ev("Zebra", "Count Update", "2026-11-05", { qty: 50 }), ev("Zebra", "Split", "2026-12-10", { qty: 10, note: "Into Zebra 2" }), ev("Zebra 2", "Added", "2026-12-10", { qty: 10 }), ev("Zebra 2", "Split In", "2026-12-10", { qty: 10, note: "From Zebra" }),
    ev("Bugs", "Bought", "2026-12-01", { what: "Starter Culture", price: 9, cat: "Isopods", qty: 100 })],
};
(async () => {
  const a = await R.app({ files: R.filesOf(LISTS) });
  // Weekly Tending
  await a.open("Zebra");
  const wk = a.$$("#ov .muted").map((x) => x.textContent).find((t) => /Tended|No Weekly History/.test(t)) || "";
  // (E5 #9, test6553: the week it arrived, Sun Nov 1, isn't missed care, so it isn't counted)
  check(/^Tended 3 of the last 7 weeks\.$/.test(wk.trim()), `Weekly Tending reads the log (${wk.trim()})`);
  check(a.$$("#ov .wkc.y").length >= 3, "three tended weeks are marked");
  await a.closeAll();
  // Money: springtail purchases
  const m = a.card._model().money;
  const bugs = m.spends.find((x) => x.entity === "Bugs"), springs = m.spends.find((x) => x.entity === "Springs");
  check(bugs && bugs.cat === "Springtails", `a springtail purchase saved as Isopods shows as Springtails (${bugs && bugs.cat})`);
  check(springs && springs.starter && springs.cat === "Springtails", `a springtail starter price too (${springs && springs.cat})`);
  check(m.spends.filter((x) => x.cat === "Isopods").length === 0, "nothing else moved");
  // Room Over Time: a split is not an arrival
  const CH = a.w.ARC.ISOCHARTS, room = CH.room(a.card);
  check(room.iso && room.iso.marks.some((x) => x.kind === "split") && !room.iso.marks.some((x) => x.kind === "arrive" || x.kind === "splitin"), `the room marks the split once, as Split Out (${room.iso && room.iso.marks.map((x) => x.kind).join(",")})`);
  const z2 = CH.binSeries(a.card, a.card._model().bins.find((b) => b.summary === "Zebra 2"));
  check(z2.marks.some((x) => x.kind === "splitin") && CH.MARK.splitin.word === "Split In", "the new colony's own chart says Split In");
  // the Room Over Time row: one line for a few colonies
  const live = a.card._model().bins.filter((b) => !b._d.archived), tmp = a.w.document.createElement("div");
  tmp.innerHTML = CH.roomRowHtml(a.card, { live: live.slice(0, 5) });
  check(tmp.querySelector(".few") && /\.isoch-row\.few small \{ display: none; \}/.test(CH.css), "Room Over Time is one line with 5 colonies or fewer");
  tmp.innerHTML = CH.roomRowHtml(a.card, { live });
  check(!tmp.querySelector(".few"), "and keeps its second line with more");
  // a Done chip tapped by mistake
  await a.tab("today");
  await a.card._quickLog("Cow", "Misted & Fed"); await tick(300);
  let chip = a.$('[data-tjob="mist"][data-bin="Cow"]');
  check(chip && chip.classList.contains("done"), "Cow's Misted + Fed done today is a struck-through chip");
  await a.click(chip, 400);
  chip = a.$('[data-tjob="mist"][data-bin="Cow"]');
  check(chip && !chip.classList.contains("done") && /Not Done/.test(chip.textContent), `a stray tap takes it back and the chip stays (${chip && chip.textContent.trim()})`);
  check(!a.logOf("Cow").some((x) => x.event === "Misted & Fed" && x.date === "2026-12-24"), "the entry is gone");
  check(/Taken Back/.test(a.toast()) && a.w.document.getElementById("toastact").textContent === "Undo", `the toast says so, with Undo (${a.toast()})`);
  check(!a.w.ARC.ISOTEND.dueList(a.card, { live: a.card._model().bins.filter((b) => !b._d.archived) }).names.includes("Cow"), "Log All Due doesn't log the taken-back chip");
  a.w.document.getElementById("toastact").click(); await tick(500);
  chip = a.$('[data-tjob="mist"][data-bin="Cow"]');
  check(a.logOf("Cow").some((x) => x.event === "Misted & Fed" && x.date === "2026-12-24") && chip && chip.classList.contains("done"), "Undo logs it again");
  done("test5995");
})().catch((e) => { console.error(e); process.exit(1); });
