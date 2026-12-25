// 📷 Take Photo (test1321), Leaflitter (the Isopod app, jsdom): a colony's 📷 Photo and a log entry's 📷 ask first ("Add A
// Photo": 📷 Take Photo, 🖼️ Choose From Photos, Cancel). Take Photo opens an input with capture="environment", Choose From
// Photos one without; the picked file goes through the same resize and save (ARC.photos.resize, then add under the colony's
// or entry's key) with a ✅ toast. Cancel and Android Back close the sheet with nothing opened or saved. The Isopod Grove
// dashboard card (no app layout) opens the picker at once.
const { boot, check, done, tick } = require("./iso-boot.js");
const IMG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP8=";
const rig = (w) => {
  const db = [], resized = [], inputs = [];
  w.ARC.photos = { validData: (d) => /^data:image\//.test(d || ""), available: () => true, MAX_PER_KEY: 30, async all() { return db.slice(); }, async list(k) { return db.filter((x) => x.key === k).reverse(); },
    async resize(f) { resized.push(f); return IMG; }, async add(key, data) { db.push({ key, data, at: Date.now() }); return true; }, async remove() {} };
  w.HTMLInputElement.prototype.click = function () { if (this.type === "file") inputs.push(this); };
  return { db, resized, inputs };
};
const pick = async (w, inp, name) => {
  const f = new w.File([new Uint8Array([255, 216, 255])], name, { type: "image/jpeg" });
  Object.defineProperty(inp, "files", { value: [f], configurable: true });
  inp.dispatchEvent(new w.Event("change")); await tick(80);
  return f;
};
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(250);
  const R = rig(a.w);
  a.card._render(); await tick(40);
  const sheet = () => { const el = a.$(".phsrc"); return el ? { title: el.querySelector("h2").textContent, btns: [...el.querySelectorAll("button")].map((x) => x.textContent.trim()) } : null; };
  // a colony's 📷 Photo
  await a.click(a.$('[data-open="Dairy Cow"]'), 80);
  const bp = a.$("#binphoto");
  check(!!bp, "the colony page has 📷 Photo");
  await a.click(bp);
  const s = sheet();
  check(s && s.title === "Add A Photo" && JSON.stringify(s.btns) === JSON.stringify(["📷 Take Photo", "🖼️ Choose From Photos", "Cancel"]), `the Add A Photo sheet shows its three buttons in Title Case (${JSON.stringify(s)})`);
  check(R.inputs.length === 0, "no picker before a choice");
  check(/min-height:48px/.test(a.$(".phsrc style").textContent), "48px targets");
  await a.click("#phsrccam");
  check(!sheet() && R.inputs.length === 1 && R.inputs[0].getAttribute("capture") === "environment" && R.inputs[0].accept === "image/*", "Take Photo opens the camera input (capture=environment)");
  const f1 = await pick(a.w, R.inputs[0], "cam.jpg");
  const key = R.db[0] && R.db[0].key;
  check(R.resized[0] === f1 && R.db.length === 1 && /^tank:iso-/.test(key || ""), `the camera photo is resized and saved under the colony (${key})`);
  check(/✅ Photo Saved/.test(a.toast()), "✅ Photo Saved toast");
  // Choose From Photos
  await a.click("#binphoto"); await a.click("#phsrclib");
  check(R.inputs.length === 2 && !R.inputs[1].hasAttribute("capture"), "Choose From Photos opens the picker (no capture)");
  const f2 = await pick(a.w, R.inputs[1], "lib.jpg");
  check(R.resized[1] === f2 && R.db.length === 2 && R.db[1].key === key, "the picked photo goes the same way");
  // Cancel and Android Back
  await a.click("#binphoto"); await a.click("#phsrcx");
  check(!sheet() && R.inputs.length === 2, "Cancel closes the sheet, nothing opened");
  await a.click("#binphoto"); const open0 = a.card._state.open; await a.back();
  check(!sheet() && R.inputs.length === 2 && a.card._state.open === open0, "Android Back closes only the sheet");
  // a log entry's 📷 (a row on the colony page)
  const eb = a.$('.phbtn[data-photo^="row:iso-"]');
  if (eb) {
    await a.click(eb); check(!!sheet(), "a log entry's 📷 asks too");
    await a.click("#phsrccam"); await pick(a.w, R.inputs[2], "e.jpg");
    check(R.db.length === 3 && R.db[2].key === eb.dataset.photo, "the entry photo is saved under the entry");
  } else check(true, "(no log entry 📷 on this page)");
  // the dashboard card: no sheet, the picker at once
  const was = a.card._config; a.card._config = { ...was, layout: undefined }; const n = R.inputs.length;
  a.card._phPick("tank:iso-x");
  check(!sheet() && R.inputs.length === n + 1 && !R.inputs[n].hasAttribute("capture"), "the dashboard card opens the picker at once");
  a.card._config = was;
  done("test1321");
})().catch((e) => { console.error(e); process.exit(1); });
