// D7: Leaflitter personal data. Marker strings go into buyers (sale buyer, Buyer Book name / note / wants), shipping
// (tracking), DOA notes and sale notes; then every way data leaves the phone is driven and each output is grepped.
// Canvas images are read by recording every fillText on a fake canvas. Run: REPO=<checkout> node d7-leaflitter-privacy.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wD";
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const MARK = { buyer: "Zqbuyer Quill", bbNote: "Zqbbnote", bbWant: "Zqwant", bbOnly: "Zqonly Person", track: "ZQTRACK4411", doaNote: "Zqdoanote", saleNote: "Zqsalenote", price: "913.57", fee: "71.37" };
const PRIVATE = ["buyer", "bbNote", "bbWant", "bbOnly", "track", "doaNote", "saleNote", "fee"];
(async () => {
  const drawn = [];
  const a = await boot({ setup: (w) => {
    const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "fillText" || k === "strokeText" ? (t) => drawn.push(String(t)) : k === "measureText" ? (t) => ({ width: String(t).length * 8 }) : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
    w.HTMLCanvasElement.prototype.getContext = () => ctx; w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AAAA";
    w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob(["x"], { type: "image/png" })); };
    w.Image = class { set src(v) { this._s = v; this.width = this.naturalWidth = 800; this.height = this.naturalHeight = 600; setTimeout(() => this.onload && this.onload(), 1); } get src() { return this._s; } };
  } });
  const W = a.w, C = a.card, toasts = [], cons = [];
  new W.MutationObserver(() => toasts.push(a.toast())).observe(W.document.getElementById("toastmsg"), { childList: true, characterData: true, subtree: true });
  for (const k of ["log", "info", "warn", "error", "debug"]) W.console[k] = (...x) => cons.push(x.map(String).join(" "));
  for (const [sp, n] of [["Rubber Ducky", 80], ["Dairy Cow", 60]]) await C._script("isopod_add", { species: sp, count: String(n) });
  await tick(80);
  // a sale through the real Sale form with shipping, fee and a note
  await a.tab("money"); await a.click("#saleopen");
  if (a.$("#sship")) { a.$("#sship").open = true; a.$("#sship").dispatchEvent(new W.Event("toggle")); }
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "10"); a.type("#sprice", MARK.price); a.type("#sbuyer", MARK.buyer);
  if (a.$("#sfee")) a.type("#sfee", MARK.fee); if (a.$("#snote")) a.type("#snote", MARK.saleNote);
  if (a.$("#sh_car")) { a.type("#sh_pack", "heat"); a.type("#sh_car", "USPS"); a.type("#sh_trk", MARK.track); }
  await a.click("#ssave", 500);
  const sale = a.lists().log.map((x) => JSON.parse(x.description)).find((d) => d.event === "Sold");
  // a DOA report on that sale (as the sale page saves it)
  if (sale && C._patchEntry) { try { await C._patchEntry(sale.id, { doa: { date: "2026-12-24", n: 2, refund: 5, note: MARK.doaNote } }); } catch (e) { /* */ } }
  // the Buyer Book: a note and a want for the buyer, and a person who only exists in the book
  await W.IsoApp.buyersSave({ v: 1, b: { [MARK.buyer.toLowerCase()]: { name: MARK.buyer, note: MARK.bbNote, wants: [{ what: `Dairy Cow ${MARK.bbWant}`, n: 10 }] }, [MARK.bbOnly.toLowerCase()]: { name: MARK.bbOnly, note: MARK.bbNote, wants: [{ what: "Rubber Ducky", n: 5 }] } } });
  await tick(60);
  const out = {}, grab = (k, v) => { out[k] = String(v || ""); };
  const tool = async (t) => { await a.tab("colonies"); await a.click('[data-isotool="tools"]'); await a.click(`#isotoolov [data-isotool="${t}"]`); };
  // 1. Available List: text and image
  await tool("sales"); await a.click("#isoavailopen");
  grab("Available List text", a.$("#isoavtext") && a.$("#isoavtext").textContent);
  drawn.length = 0; a.shared.length = 0; await a.click("#av_img", 800);
  grab("Available List image (canvas text)", drawn.join("\n"));
  try { await a.click("#av_copy", 200); } catch (e) { /* */ }
  grab("Available List copied text", (W.__lastCopy || "") + JSON.stringify(a.shared.filter((x) => x.share)));
  // 2. Share Colony (the colony that was sold from)
  await a.back(); await a.back(); await a.tab("colonies"); await a.click('[data-open="Rubber Ducky"]');
  const ch = a.$("#isochshare"); if (ch) { await a.click(ch); const im = a.$(".isoch-prev img"); grab("Share Colony preview (SVG)", im ? decodeURIComponent(im.getAttribute("src")) : ""); drawn.length = 0; if (a.$("#isochgo")) await a.click("#isochgo", 400); grab("Share Colony image (canvas text)", drawn.join("\n")); await a.back(); }
  // 3. Bin Labels
  await a.tab("colonies"); await a.click('[data-open="Rubber Ducky"]');
  try { W.ARC.ISOLABEL.open(C, ["Rubber Ducky", "Dairy Cow"]); await tick(80); } catch (e) { /* */ }
  a.shared.length = 0; if (a.$("#isolblgo")) await a.click("#isolblgo", 600);
  const pdf = a.shared.find((x) => x.name && /\.pdf$/.test(x.name));
  grab("Bin Labels PDF", pdf ? Buffer.from(pdf.data, "base64").toString("latin1") : "(no PDF made)");
  try { W.ARC.ISOLABEL.close(C); } catch (e) { /* */ }
  // 4. Pet Sitter Sheet
  try { await W.IsoSitter.open({}); await tick(200); } catch (e) { /* */ }
  grab("Pet Sitter Sheet (screen)", (W.document.getElementById("sitterov") || { textContent: "(did not open)" }).textContent);
  try { W.IsoSitter.back(); } catch (e) { /* */ } { const ov = W.document.getElementById("sitterov"); if (ov) ov.remove(); }
  // 5. widget, reminders, feedback
  grab("Home screen widget data", JSON.stringify(a.widget));
  grab("Phone reminders scheduled", JSON.stringify([...a.pending.values()]));
  try { W.IsoApp.info && 0; } catch (e) { /* */ }
  const fbBtn = [...W.document.querySelectorAll("button, [data-act]")].find((b) => /feedback/i.test(b.id + b.textContent));
  await a.tab("more"); { const b = [...C.shadowRoot.querySelectorAll("button"), ...W.document.querySelectorAll("button")].find((x) => /Send Feedback|Feedback/i.test(x.textContent)); if (b) { b.click(); await tick(80); } }
  grab("Send Feedback mail", a.opened.map((u) => decodeURIComponent(u)).join("\n"));
  // 6. the owner-only HA link sends the store's lists whole (isolink.js: tanks, log, supplies); buyers.json is not a list
  grab("HA owner sync: log list", JSON.stringify(a.lists().log));
  grab("HA owner sync: bins and supplies", JSON.stringify([a.lists().tanks, a.lists().supplies]));
  grab("buyers.json (phone file, goes only in the backup)", a.files["fishroom/buyers.json"]);
  const bk = await W.IsoApp.backupFile(); grab("Backup file (allowed)", JSON.stringify(bk));
  grab("Toasts", toasts.join("\n")); grab("Console", cons.join("\n"));
  console.log("Leaflitter: where each marker shows up\n");
  for (const [name, text] of Object.entries(out)) {
    const hit = Object.entries(MARK).filter(([, v]) => text.includes(v)).map(([k]) => k);
    const bad = hit.filter((k) => PRIVATE.includes(k));
    const allowed = /HA owner|buyers\.json|Backup file/.test(name);
    console.log(`${bad.length && !allowed ? "LEAK " : "     "}${name} (${text.length} chars): ${hit.length ? hit.join(", ") : "none"}`);
  }
  console.log("\nsale entry as saved:", JSON.stringify(sale));
  console.log("\ntoasts with a marker:\n" + toasts.filter((t, i) => t && toasts.indexOf(t) === i && Object.values(MARK).some((v) => t.includes(v))).join("\n"));
  console.log("files on the phone:", Object.keys(a.files).join(", "));
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
