// D7: Siphon personal data. A sale with a buyer and a note, a purchase from a private seller, then what Share Tank, the
// Tank Journal, the Pet Sitter Sheet data, the widget file and a problem report carry. Run: REPO=<checkout> node d7-siphon-privacy.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wD";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const MARK = { buyer: "Zqbuyer Quill", saleNote: "Zqsalenote", seller: "Zqseller Ames", buyNote: "Zqbuynote" };
(async () => {
  const extra = ["cards/share-card.js", "cards/journal.js", "app/www/problems.js", "app/www/sitter.js", "app/www/sitter-siphon.js"];
  const h = await boot({ pro: true, extra });
  const c = h.card(), toasts = [], cons = [];
  new h.w.MutationObserver(() => toasts.push(h.toast())).observe(h.$("toasttext"), { childList: true, characterData: true, subtree: true });
  for (const k of ["log", "info", "warn", "error"]) h.w.console[k] = (...x) => cons.push(x.map(String).join(" "));
  const ok = (r) => { if (!r || r.ok === false) console.log("  (script said)", JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Shrimp Rack", changes: { group: "Invert", size: "10 gal", started: "2026-01-05", livestock: [] } }));
  ok(await h.send("fish_log", { tank: "Shrimp Rack", type: "added", what: "Blue Dream", count: 20, price: 40, note: MARK.buyNote, date: "2026-11-01", extra: { cat: "Shrimp", seller: MARK.seller } }));
  ok(await h.send("fish_log", { tank: "Shrimp Rack", type: "sale", what: "Blue Dream", count: 5, price: 25, buyer: MARK.buyer, note: MARK.saleNote, date: "2026-12-10", extra: { cat: "Shrimp" } }));
  await h.tick(100);
  const t = c._model().tanks[0], out = {};
  try { out["Share Tank facts"] = JSON.stringify(c._shareData(t)); } catch (e) { out["Share Tank facts"] = "ERR " + e.message; }
  try { const ARCj = h.w.ARC.journal; const doc = ARCj.build(c._jnData("all"), { scope: "all" }); out["Tank Journal (built document)"] = JSON.stringify(doc); out["Tank Journal PDF"] = Buffer.from(ARCj.pdf(doc), "latin1").toString("latin1"); } catch (e) { out["Tank Journal"] = "ERR " + e.message; }
  out["Widget file"] = String(h.files["widget/widget.json"] || "");
  try { const PL = h.w.SiphonProblems; const p = PL && PL.create ? PL.create({ fs: null, lists: () => h.w.FishStore ? null : null }) : null; out["(problem report)"] = p ? "created" : "n/a"; } catch (e) { out["(problem report)"] = "n/a " + e.message; }
  // the scrubber the problem report uses, on an error message that quotes the buyer and the seller
  try { const PL = h.w.SiphonProblems; const lists = { log: JSON.parse(h.files["fishroom/log.json"]) }; out["Problem report: scrubbed error text"] = PL.scrub(`TypeError: can't read 'x' of "${MARK.buyer}" from ${MARK.seller} in Blue Dream`, PL.dictFrom(lists)); } catch (e) { out["Problem report: scrubbed error text"] = "ERR " + e.message; }
  out["HA sync: log list (owner only)"] = h.files["fishroom/log.json"];
  out.Toasts = toasts.join("\n"); out.Console = cons.join("\n");
  console.log("Siphon: where each marker shows up\n");
  for (const [k, v] of Object.entries(out)) { const hit = Object.entries(MARK).filter(([, m]) => String(v).includes(m)).map(([n]) => n); console.log(`  ${k} (${String(v).length} chars): ${hit.length ? hit.join(", ") : "none"}${/^ERR|^n\/a/.test(v) ? ` [${v.slice(0, 80)}]` : ""}`); }
  const tj = out["Tank Journal (built document)"] || ""; const i = tj.indexOf(MARK.seller); if (i >= 0) console.log(`\n  the journal's line with the seller: …${tj.slice(Math.max(0, i - 120), i + 40)}…`);
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
