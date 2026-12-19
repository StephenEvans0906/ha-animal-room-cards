// N1R: the 13th photo (count, drop oldest, add in one transaction). Storage fails at each step; two quick saves;
// a key that holds more than 12 after a restore (restores add only), then one new photo taken.
const { J, tick, rec, IMG2, boot2, serialIDB } = require("./h2.js");
const tank = () => rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] });
(async () => {
  const unhandled = []; process.on("unhandledRejection", (e) => unhandled.push(String((e && e.message) || e)));
  for (const op of ["getAll", "delete", "add", "commit"]) {
    const idb = serialIDB(); const h = await boot2({ tanks: [tank()] }, { idb }); const P = h.w.ARC.photos;
    for (let i = 1; i <= 12; i++) await P.add("tank:ta", IMG2(i));
    idb._fault.op = op; idb._fault.nth = (idb._counters[op] || 0) + 1; idb._fault.times = 1;
    let err = null; try { await P.add("tank:ta", IMG2(99), { dropOldest: true }); } catch (e) { err = e.message; }
    idb._fault.op = null;
    const l = await P.list("tank:ta");
    console.log(J({ failAt: op, error: err, photos: l.length, oldestKept: l.some((x) => x.data === IMG2(1)), newSaved: l.some((x) => x.data === IMG2(99)) }));
  }
  // through the card: add fails (disk full) after Yes
  {
    const idb = serialIDB(); const h = await boot2({ tanks: [tank()] }, { idb }); const P = h.w.ARC.photos;
    for (let i = 1; i <= 12; i++) await P.add("tank:ta", IMG2(i));
    await h.open("Main 40"); h.w.confirm = () => true; P.resize = async () => IMG2(99);
    idb._fault.op = "add"; idb._fault.nth = (idb._counters.add || 0) + 1;
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(80); idb._fault.op = null;
    console.log(J({ card: "13th, disk full", toast: h.last(), photos: (await P.list("tank:ta")).length }));
  }
  // two quick saves on a key with 12: Yes to both; Yes then No
  for (const answers of [[true, true], [true, false]]) {
    const h = await boot2({ tanks: [tank()] }); const P = h.w.ARC.photos;
    for (let i = 1; i <= 12; i++) await P.add("tank:ta", IMG2(i));
    await h.open("Main 40"); const asked = []; let k = 0; h.w.confirm = (m) => { asked.push(m); return answers[k++]; };
    let n = 0; P.resize = async () => IMG2("q" + (n++));
    await Promise.all([h.card._phSave("tank:ta", { type: "image/jpeg" }), h.card._phSave("tank:ta", { type: "image/jpeg" })]); await tick(100);
    const l = await P.list("tank:ta");
    console.log(J({ quickSaves: answers, asked: asked.length, toasts: h.toasts.map((t) => t.message), photos: l.length, oldestTwoGone: !l.some((x) => x.data === IMG2(1)) && !l.some((x) => x.data === IMG2(2)) }));
  }
  // a key holding 18 after a restore (6 own + 12 from a backup): one new photo, Yes to the question
  {
    const h = await boot2({ tanks: [tank()] }); const P = h.w.ARC.photos;
    for (let i = 1; i <= 6; i++) await P.add("tank:ta", IMG2("own" + i));
    const added = await P.restore(Array.from({ length: 12 }, (_, i) => ({ key: "tank:ta", at: 1000 + i, data: IMG2("bk" + i) })));
    const before = (await P.list("tank:ta")).length;
    await h.open("Main 40"); let q = ""; h.w.confirm = (m) => { q = m; return true; }; P.resize = async () => IMG2("new");
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(80);
    const after = await P.list("tank:ta");
    console.log(J({ restored: added, before, question: q, toast: h.last(), after: after.length, removedByOneNewPhoto: before + 1 - after.length }));
  }
  console.log("unhandled promise rejections:", J(unhandled));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
