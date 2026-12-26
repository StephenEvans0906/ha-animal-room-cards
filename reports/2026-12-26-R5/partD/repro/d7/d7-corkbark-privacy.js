// D7: Corkbark personal data. Puts unique marker strings in every buyer / money / shipping field (and a few allowed
// ones), then drives every way data leaves the phone and greps each output for the markers.
// Run: REPO=<checkout> node d7-corkbark-privacy.js   (default REPO=/root/w/dw7)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wD";
const { boot, sleep } = require(path.join(REPO, "test/reptile-app-rig.js"));
const { seed, animal, entry } = require(path.join(REPO, "test/breed-rig.js"));
const MARK = {
  buyer: "Zqbuyer Quill", saleNote: "Zqsalenote", track: "ZQTRACK4411", fee: "71.37", salePrice: "913.57",
  expNote: "Zqexpnote", expPrice: "444.19", paid: "812.33", enclosure: "Zqenclosure", fsPrice: "655.21", fsNote: "Zqfsnote",
  breeder: "Zqbreederco",
};
const PRIVATE = ["buyer", "saleNote", "track", "fee", "salePrice", "expNote", "expPrice", "paid"]; // (enclosure: shown for information only)
(async () => {
  const luna = animal("Luna", { species: "Ball Python", morph: "Pastel", sex: "Female", group: "snake", hatched: "2025-06-01", price: +MARK.paid, enclosure: MARK.enclosure, forSale: { since: "2026-12-20", price: +MARK.fsPrice, note: MARK.fsNote } });
  const log = [
    entry("feed", { id: "e1", animalId: "luna", type: "feed", date: "2026-12-01", prey: "Small Rat", note: "ate fine" }),
    entry("w", { id: "e2", animalId: "luna", type: "weight", date: "2026-11-15", grams: 812 }),
    entry("sale", { id: "e3", animalId: "luna", animal: "Luna", type: "sale", what: "Luna", date: "2026-12-22", price: +MARK.salePrice, buyer: MARK.buyer, note: MARK.saleNote, extra: { fee: +MARK.fee, ship: { date: "2026-12-22", carrier: "UPS", track: MARK.track } } }),
    entry("exp", { id: "e4", animalId: "luna", animal: "Luna", type: "expense", what: "Luna", date: "2025-01-01", price: +MARK.expPrice, note: MARK.expNote, cat: "Animal" }),
  ];
  const fs = require("fs"), WWW = path.join(REPO, "apps/reptile/www");
  const A = await boot(seed({ animals: [luna, animal("Rex", { sex: "Male", group: "snake" })], log, settings: { pro: true, breeder: MARK.breeder } }), Date.parse("2026-12-24T15:00:00"), (w) => { w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(WWW, "rvet.js"), "utf8")); }; });
  const W = A.w, toasts = [], cons = [];
  new W.MutationObserver(() => toasts.push(A.toast())).observe(W.document.getElementById("toastmsg"), { childList: true, characterData: true, subtree: true });
  for (const k of ["log", "info", "warn", "error", "debug"]) { const o = W.console[k]; W.console[k] = (...a) => { cons.push(a.map(String).join(" ")); }; }
  const out = {};
  const grab = (name, text) => { out[name] = String(text || ""); };
  const tap = async (sel) => { const el = typeof sel === "string" ? A.$(sel) : sel; if (!el) { out[`(missing ${sel})`] = ""; return false; } el.click(); await sleep(60); return true; };
  // 1. Hand Over Records
  await tap('[data-act="animal"][data-id="luna"]'); await tap('[data-act="sharea"]'); await tap('[data-act="handover"]'); await sleep(60);
  grab("Hand Over Records file", W.__lastDownload && W.__lastDownload.text);
  // 2. Share Animal picture (the share sheet's own button)
  await tap('[data-act="close"]');
  await tap('[data-act="sharea"]'); await tap('[data-act="shgo"]'); await sleep(200);
  grab("Share Animal picture (SVG + facts)", W.__lastShare ? W.__lastShare.svg + JSON.stringify(W.__lastShare.facts) : "");
  // 3. For Sale picture and list
  W.__lastShare = null; await tap('[data-act="close"]'); await tap('[data-act="sharea"]'); await tap('[data-act="forsale"]'); await tap('[data-act="fspic"]'); await sleep(200);
  grab("For Sale picture (SVG + facts)", W.__lastShare ? W.__lastShare.svg + JSON.stringify(W.__lastShare.facts) : "");
  await tap('[data-act="close"]'); await tap('[data-act="tab"][data-t="animals"]');
  try { grab("For Sale list text", A.R.saleListText()); } catch (e) { grab("For Sale list text", "ERR " + e.message); }
  // 4. Vet Sheet
  await tap('[data-act="tab"][data-t="animals"]'); await tap('[data-act="animal"][data-id="luna"]'); await tap('[data-act="atab"][data-t="details"]'); await tap('[data-act="vetopen"]'); await sleep(500); W.__lastDownload = null; await tap('[data-act="vetpdf"]'); await sleep(300);
  const vd = W.__lastDownload; grab("Vet Sheet PDF", vd ? (vd.base64 ? Buffer.from(vd.base64, "base64").toString("latin1") : vd.text || vd.dataUrl) : "");
  grab("Vet Sheet preview", A.$("#sheethost") ? A.$("#sheethost").innerHTML : "");
  await tap('[data-act="close"]');
  // 5. Pet Sitter Sheet (whole screen text)
  try { await A.R.openSitter("luna"); await sleep(200); } catch (e) { /* */ }
  grab("Pet Sitter Sheet (screen)", (W.document.getElementById("sitterov") || { textContent: "(sitter sheet did not open)" }).textContent);
  try { if (W.SitterSheet && W.SitterSheet.back) W.SitterSheet.back(); } catch (e) { /* */ } { const ov = W.document.getElementById("sitterov"); if (ov) ov.remove(); }
  await sleep(60);
  // 6. Labels
  await tap('[data-act="tab"][data-t="animals"]'); await tap('[data-act="animal"][data-id="luna"]'); await tap('[data-act="sharea"]'); await tap('[data-act="labelopen"]'); await tap('[data-act="lbgo"]'); await sleep(200);
  grab("Enclosure Label", W.__lastLabel ? JSON.stringify(W.__lastLabel) : "");
  await tap('[data-act="close"]');
  // 7. widget and reminders
  try { grab("Home screen widget data", JSON.stringify(W.ReptileModel ? W.ReptileModel.widgetData(A.R.model) : W.__reptile.model.widgetRows || "")); } catch (e) { grab("Home screen widget data", "ERR " + e.message); }
  try { grab("Reminder plan", JSON.stringify(await A.R.reminderPlan())); } catch (e) { grab("Reminder plan", "ERR " + e.message); }
  // 8. Send Feedback
  await tap('[data-act="tab"][data-t="more"]'); const fb = A.$('[data-act="more:feedback"]') || [...A.$$("[data-act]")].find((b) => /feedback/i.test(b.dataset.act + b.textContent)); if (fb) { fb.click(); await sleep(60); }
  grab("Send Feedback mail", W.__lastMail ? decodeURIComponent(W.__lastMail) : "");
  // 9. the owner-only Home Assistant link: it sends the lists whole (rlink.js: animals, log, freezer, supplies)
  grab("HA owner sync: the log list as sent", JSON.stringify(A.R.db.lists.log));
  grab("HA owner sync: the animals list as sent", JSON.stringify(A.R.db.lists.animals));
  grab("Toasts", toasts.join("\n")); grab("Console", cons.join("\n"));
  // report
  console.log("Corkbark: where each marker shows up (private ones must only be in the backup file)\n");
  for (const [name, text] of Object.entries(out)) {
    const hit = Object.entries(MARK).filter(([, v]) => text.includes(v)).map(([k]) => k);
    const bad = hit.filter((k) => PRIVATE.includes(k));
    console.log(`${bad.length && !/HA owner/.test(name) ? "LEAK " : "     "}${name} (${text.length} chars): ${hit.length ? hit.join(", ") : "none"}`);
  }
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
