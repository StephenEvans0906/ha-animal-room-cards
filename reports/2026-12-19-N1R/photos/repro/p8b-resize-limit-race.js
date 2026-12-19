// N1R copy of p8: IndexedDB stand-in runs transactions one after another, as real IndexedDB does.
// photos.resize with a corrupt file, a huge file (20 MB, 12000×9000), a file the canvas can't draw, and a file with no
// type; plus two photos picked quickly on a tank that has 11 (both saves see 11, both add: 13 stored, over the 12 limit).
// jsdom has no image decoder or canvas, so Image and canvas are stubbed to act as a browser would for each case.
const { J, tick, rec, IMG, IMG2, boot2 } = require("./h2.js");
(async () => {
  const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] });
  const w = h.w, PH = w.ARC.photos;
  w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
  let mode = "ok", drawn = null;
  w.Image = class { set src(v) { setTimeout(() => { if (mode === "corrupt") this.onerror && this.onerror(new Error("decode")); else { this.naturalWidth = mode === "huge" ? 12000 : 800; this.naturalHeight = mode === "huge" ? 9000 : 600; this.onload && this.onload(); } }, 0); } };
  const mk = w.document.createElement.bind(w.document);
  w.document.createElement = (n) => { const e = mk(n); if (n === "canvas") { e.getContext = () => (mode === "nocontext" ? null : { fillRect() {}, drawImage(i, x, y, cw, ch) { drawn = [cw, ch]; } }); e.toDataURL = () => (mode === "notjpeg" ? "data:," : "data:image/jpeg;base64,QUFB"); } return e; };
  await h.open("Main 40");
  const file = (type, size = 1000) => ({ type, size });
  for (const [m, f] of [["corrupt", file("image/jpeg")], ["huge", file("image/jpeg", 20 * 1024 * 1024)], ["nocontext", file("image/jpeg")], ["notjpeg", file("image/png")], ["ok", file("")], ["ok", file("application/pdf")]]) {
    mode = m; drawn = null;
    await h.card._phSave("tank:ta", f); await tick(60);
    console.log(J({ case: m, type: f.type, toast: h.last(), drawnAt: drawn }));
  }
  // the race
  const n0 = (await PH.list("tank:ta")).length;
  for (let i = n0; i < 11; i++) await PH.add("tank:ta", IMG(i));
  PH.resize = async () => IMG("quick");
  w.confirm = () => true;
  await Promise.all([h.card._phSave("tank:ta", file("image/jpeg")), h.card._phSave("tank:ta", file("image/jpeg"))]); await tick(80);
  console.log(J({ race: "two saves at 11", stored: (await PH.list("tank:ta")).length, limit: PH.MAX_PER_KEY, toasts: h.toasts.slice(-2).map((t) => t.message) }));
  // a backup can bring in a photo of any size: restore doesn't shrink or limit it
  const big = "data:image/jpeg;base64," + "A".repeat(20 * 1024 * 1024);
  const n20 = await PH.restore([{ key: "tank:tz", at: 1, data: big }]); const st20 = await PH.list("tank:tz");
  console.log(J({ restoreOf20MBPhoto: n20, storedLength: st20.map((x) => x.data.length), shrunk: st20.every((x) => x.data.length <= PH.MAX_DATA) }));
  mode = "corrupt"; const nBad = await PH.restore([{ key: "tank:ty", at: 1, data: big }]); console.log(J({ restoreOf20MBThatCantBeDecoded: nBad }));
})().catch((e) => { console.error(e); process.exit(1); });
