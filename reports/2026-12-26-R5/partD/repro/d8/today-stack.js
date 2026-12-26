// D8: Today as a big keeper on a busy morning, in each room app: Leaflitter 25 colonies nine days on (everything due),
// then on a trip (sitter.json away) and the day after it; Corkbark 15 animals nine days on. Counts the sections, rows and
// buttons on Today, and keeps the outline.
//   REPO=<checkout> node today-stack.js  → out/today-stack.txt
const L = require("./lib.js");
const out = [];
const report = (tag, doc) => {
  const ol = L.outline(doc.body), c = L.census([doc.body]);
  const heads = ol.filter((l) => l.trim().startsWith("# ")).map((l) => l.trim().slice(2));
  out.push(`== ${tag}: ${c.controls} controls, ${c.words} words, ${ol.length} lines; headings: ${heads.join(" | ")}`);
  out.push(...ol.slice(0, 120).map((l) => "   " + l));
};
const deep = (w, sel) => L.allEls(w.document).filter((e) => { try { return e.matches(sel); } catch (x) { return false; } });
(async () => {
  // Leaflitter
  const files = {};
  let T = await L.bootLeaflitter({ files, now: "2026-12-24T10:00:00" });
  const tap = async (sel) => { const e = deep(T.w, sel).find((x) => L.rendered(x)); if (!e) return false; e.click(); await L.tick(200); return true; };
  await tap("[data-app=samples]"); await L.tick(300);
  const sp = ["Porcellio Laevis Dairy Cow", "Armadillidium Vulgare Magic Potion", "Porcellio Scaber Orange", "Cubaris Murina Papaya", "Armadillidium Maculatum"];
  for (let n = 0; T.bins().length < 25 && n < 40; n++) { if (!(await tap("#addbtn"))) { await T.back(); continue; } const i = deep(T.w, "#newname")[0]; i.value = `${sp[n % sp.length]} ${n + 1}`; i.dispatchEvent(new T.w.Event("input", { bubbles: true })); await tap("#addgo"); await L.tick(150); for (let k = 0; k < 3 && deep(T.w, ".overlay, .modal").some((x) => L.rendered(x)); k++) await T.back(); }
  out.push(`Leaflitter colonies: ${T.bins().length}`);
  T = await L.bootLeaflitter({ files, now: "2027-01-02T10:00:00" });
  await T.tab("today"); await L.tick(300); report("Leaflitter, 25 colonies, 9 days on", T.w.document);
  files["fishroom/sitter.json"] = JSON.stringify({ v: 1, from: "2027-01-01", to: "2027-01-06", away: true });
  const keys = Object.keys(files).filter((k) => /sitter/.test(k)); out.push("sitter files: " + keys.join(", "));
  T = await L.bootLeaflitter({ files, now: "2027-01-02T10:00:00" }); await T.tab("today"); await L.tick(300); report("Leaflitter, on a trip (sitter.json away, Jan 1-6)", T.w.document);
  // Corkbark
  const C = await L.bootCorkbark({});
  const ctap = async (sel) => { const e = deep(C.w, sel).find((x) => L.rendered(x)); if (!e) return false; e.click(); await L.tick(120); return true; };
  await ctap("[data-act=samples]"); C.R.db.settings.pro = true; await C.R.db.save(); C.R.refresh(); C.R.render();
  const names = ["Ziggy", "Biscuit", "Pickles", "Mango", "Olive", "Pretzel", "Waffles", "Nugget", "Juniper", "Clementine", "Bandit", "Pepper"];
  for (let i = 0; i < names.length; i++) await C.addAnimal(names[i], { a_feed: String([7, 10, 14][i % 3]) });
  C.setNow(Date.parse("2027-01-02T15:00:00")); C.R.refresh(); C.R.render(); await ctap('[data-act="tab"][data-t="today"]');
  report("Corkbark, 15 animals (12 added Dec 24 with no acquired date), 9 days on", C.w.document);
  L.writeOut("today-stack.txt", out.join("\n") + "\n");
  console.log(out.filter((l) => l.startsWith("==") || !l.startsWith("   ")).join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
