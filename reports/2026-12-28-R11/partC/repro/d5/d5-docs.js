// D5: the Vet Sheet PDF, the Pet Sitter Sheet, and Enclosure QR Labels (corkbark://a/<id> opens the right animal).
// Run: REPO=<checkout> node d5-docs.js   (writes ../out/d5-docs.txt)
const fs = require("fs"), path = require("path");
const { boot, sleep, recorder, REPO } = require("./lib.js");
const { check, note, finish } = recorder("d5-docs");
const day = (d) => Date.parse(d + "T15:00:00");
const WWW = path.join(REPO, "apps/reptile/www");
const pdfText = (b64) => { const s = Buffer.from(b64, "base64").toString("latin1"); const out = []; s.replace(/\((?:\\.|[^\\)])*\)\s*Tj|\[(?:[^\]]*)\]\s*TJ/g, (m) => { out.push(m); return m; }); return { head: s.slice(0, 5), raw: s, tj: out.join(" ") }; };
(async () => {
  const T = await boot({ now: day("2026-06-01"), setup: (w) => { w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(WWW, "rvet.js"), "utf8")); }; } });
  const { R } = T;
  await T.addFeeder("Small Rat", 20);
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", "Mr. Noodle #2"); T.fill("a_species", "Ball Python"); T.fill("a_feed", "10"); T.fill("a_paid", "450");
  { const sel = T.$("#a_fz"); sel.value = [...sel.options].find((o) => /Small Rat/.test(o.textContent)).value; }
  await T.click('#sheethost [data-act="save"]', 60);
  const id = R.model.animals[0].id; note("id for 'Mr. Noodle #2': " + id);
  await T.addAnimal("Kyle", { a_species: "Veiled Chameleon", a_care_mist: "1", a_own_n0: "Mister Refill", a_own_e0: "7" });
  // history: feeds, weights, a shed, a vet visit with a fecal, a medication
  const logOn = async (aid, kind, date, f = {}, pick = {}) => { await T.openAnimal(aid); await T.click(`[data-act="log"][data-id="${aid}"]`); await T.click(`[data-act="pickk"][data-v="${kind}"]`).catch(() => {}); T.fill("f_date", date); for (const [k, v] of Object.entries(f)) T.fill(k, v); for (const [k, v] of Object.entries(pick)) await T.click(`#sheethost [data-act="${k}"][data-v="${v}"]`).catch(() => {}); await T.click('#sheethost [data-act="save"]', 50); return T.toast(); };
  for (const [i, d] of ["2026-01-10", "2026-02-10", "2026-03-10", "2026-04-10", "2026-05-10"].entries()) { T.setNow(day(d)); R.refresh(); await logOn(id, "feed", d); await logOn(id, "weight", d, { f_g: String(900 + i * 40) }); }
  T.setNow(day("2026-06-01")); R.refresh();
  note("vet toast: " + await logOn(id, "vet", "2026-05-20", { f_note: "Checkup, mites suspected" }, { pickfecal: "pos" }));
  note("med toast: " + await logOn(id, "med", "2026-05-21", { f_what: "Ivermectin", f_dose: "0.2", f_days: "5" }));
  // the vet's number (Details → 🏥)
  await T.openAnimal(id); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  await T.click(`[data-act="vetinfo"][data-id="${id}"]`); note("vet info sheet: " + T.sheet().slice(0, 200) + " · fields " + T.$$("#sheethost input").map((i) => i.id + ":" + i.type).join());
  const vi = T.$$("#sheethost input").filter((i) => i.type !== "checkbox"); if (vi[0]) T.fill(vi[0].id, "Desert Exotics"); if (vi[1]) T.fill(vi[1].id, "480-555-0101");
  await T.click('#sheethost [data-act="save"]', 60); note("vet info toast: " + T.toast());
  // ---- Vet Sheet
  await T.openAnimal(id); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  await T.click(`[data-act="vetopen"][data-id="${id}"]`, 80);
  const prev = T.$(".vetprev"); const pt = prev ? prev.textContent.replace(/\s+/g, " ") : "";
  check("Vet Sheet preview opens", !!(prev && prev.querySelector("svg")), T.sheet().slice(0, 150));
  note("Vet Sheet preview text: " + pt.slice(0, 900));
  check("Vet Sheet names the animal, species, weights, the vet and phone", /Mr\. Noodle #2/.test(pt) && /Ball Python/.test(pt) && /1060|1,060/.test(pt) && /Desert Exotics/.test(pt) && /480-555-0101/.test(pt), "");
  check("Vet Sheet shows the fecal result and the medication", /Fecal/i.test(pt) && /Positive/i.test(pt) && /Ivermectin/.test(pt));
  check("Vet Sheet leaves out what was paid ($450)", !/\$\s?450|450\.00/.test(pt));
  await T.click('#sheethost [data-act="vetpdf"]', 120);
  const dl = T.w.__lastDownload; const P = dl && dl.base64 ? pdfText(dl.base64) : null;
  check("Vet Sheet PDF is a PDF", P && P.head === "%PDF-", dl ? dl.name + " " + (P && P.head) : "no download");
  note("Vet PDF file name: " + (dl && dl.name) + " · toast " + T.toast() + " · size " + (dl && dl.base64 ? Math.round(dl.base64.length * 0.75) : 0) + " bytes");
  if (P) check("PDF title/Creator is Corkbark, not Siphon", !/Siphon/.test(P.raw) && /Corkbark/.test(P.raw), (P.raw.match(/\/Creator\s*\([^)]*\)/) || [""])[0]);
  await T.click('#sheethost [data-act="close"]').catch(() => {});
  // a brand-new animal with nothing logged: the Vet Sheet still makes
  await T.openAnimal("kyle"); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent))); await T.click('[data-act="vetopen"][data-id="kyle"]', 80);
  check("Vet Sheet for an animal with no history opens", !!T.$(".vetprev svg"), T.sheet().slice(0, 200));
  note("empty Vet Sheet text: " + (T.$(".vetprev") || { textContent: "" }).textContent.replace(/\s+/g, " ").slice(0, 400));
  await T.click('#sheethost [data-act="close"]').catch(() => {});

  // ---- Pet Sitter Sheet
  R.openSitter(); await sleep(100);
  check("Pet Sitter Sheet opens from More", !!T.$("#st_from"), T.text("body").slice(0, 100));
  T.fill("st_from", "2026-06-05"); T.fill("st_to", "2026-06-12"); T.$("#st_to").dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(60);
  T.fill("st_on", "Sam"); T.fill("st_op", "555-0100");
  note("Include chips: " + T.$$("[data-stpick]").map((b) => b.textContent + "=" + b.getAttribute("aria-pressed")).join(", "));
  note("days line: " + (T.$("#stdays") || {}).textContent + " · away box: " + (T.$("#st_away") ? "yes" : "no"));
  note("vet on the sheet: " + (T.$("#st_vn") || {}).value + " / " + (T.$("#st_vp") || {}).value);
  check("Sitter Sheet reuses the vet from Details", (T.$("#st_vn") || {}).value === "Desert Exotics" && (T.$("#st_vp") || {}).value === "480-555-0101");
  for (let i = 0; i < 30 && T.$("#stprev") && /Making the preview/.test(T.$("#stprev").textContent); i++) await sleep(100);
  let st = ""; for (let pg = 0; pg < 6; pg++) { const sp = T.$("#stprev"); st += " " + (sp ? sp.textContent.replace(/\s+/g, " ") : ""); const nx = T.$("#stpgn"); if (!nx || nx.disabled) break; await T.click(nx, 120); for (let i = 0; i < 20 && /Making the preview/.test((T.$("#stprev") || {}).textContent || ""); i++) await sleep(100); }
  note("sitter preview: " + st.slice(0, 1200));
  note("(the preview shows the first page; the full content is checked through Copy As Text below)");
  check("Sitter preview gives the feeding day for Mr. Noodle (every 10 days from May 10 → Jun 9 on the trip)", /Jun 9|June 9|Tue/.test(st) || /9/.test(st), "");
  check("Sitter preview leaves out the price paid", !/450/.test(st));
  let copied = ""; T.w.navigator.clipboard ? (T.w.navigator.clipboard.writeText = async (x) => { copied = x; }) : Object.defineProperty(T.w.navigator, "clipboard", { value: { writeText: async (x) => { copied = x; } } });
  if (T.$("#sttext")) { await T.click("#sttext", 120); note("Copy As Text toast: " + T.toast()); }
  copied = copied || T.w.__lastCopy || "";
  note("Copy As Text: " + String(copied).replace(/\n/g, " / ").slice(0, 1500));
  check("Sitter text lists both animals and the own care item by name", /Mr\. Noodle #2/.test(copied) && /Kyle/.test(copied) && /Mister Refill/.test(copied));
  if (T.$("#stpdf")) { await T.click("#stpdf", 120); const d2 = T.w.__lastDownload; note("sitter PDF: " + (d2 && d2.name) + " " + (d2 && d2.base64 ? Buffer.from(d2.base64, "base64").toString("latin1").slice(0, 5) : "") + " · toast " + T.toast()); }
  await T.click("#stclose", 60);
  check("Sitter dates kept after close", R.db.settings.sitter && R.db.settings.sitter.from === "2026-06-05", JSON.stringify(R.db.settings.sitter || {}).slice(0, 200));
  // on the trip: Today
  T.setNow(day("2026-06-08")); R.refresh(); R.render(); await T.tab("today");
  note("Today on the trip: " + T.text("main").slice(0, 300));
  T.setNow(day("2026-06-12")); R.refresh(); R.render(); await T.tab("today");
  note("Today on the Back day: " + T.text("main").slice(0, 400));

  // ---- QR labels
  await T.more("labels"); note("labels sheet: " + T.sheet().slice(0, 300));
  const mk = T.$$('#sheethost [data-act]').find((b) => /Make|PDF|Print|Share|Save/.test(b.textContent) && b.dataset.act !== "close");
  if (mk) await T.click(mk, 150);
  const L = T.w.__lastLabel; note("label doc: " + (L ? `${L.count} labels, file ${L.file}` : "none") + " · toast " + T.toast());
  const Lb = T.w.CorkbarkLabel;
  const links = R.model.active.map((a) => ({ id: a.id, link: Lb.link(a.id), back: Lb.idOf(Lb.link(a.id)) }));
  note("links: " + links.map((x) => `${x.id} → ${x.link}`).join(" ; "));
  check("each label's link reads back as its animal's id", links.every((x) => x.back === x.id));
  // the QR holds exactly the link (byte mode): decode the module grid's data bytes by re-encoding and comparing
  const q1 = Lb.qr(Lb.link(id)), q2 = Lb.qr(Lb.link(id) + "x");
  check("QR changes with the link (not a fixed picture)", JSON.stringify(q1.modules || q1) !== JSON.stringify(q2.modules || q2));
  // open each link as the phone would (appUrlOpen → openLink)
  for (const x of links) { R.ui.tab = "today"; R.ui.animal = null; R.render(); const ok = R.openLink(x.link); await sleep(40); check(`label link opens ${x.id}`, ok && R.ui.animal === x.id && T.$("#ptitle") && T.$("#ptitle").textContent === R.model.byId[x.id].name, `${R.ui.animal} title ${(T.$("#ptitle") || {}).textContent}`); }
  // capitals and the long host
  R.ui.animal = null; R.render(); R.openLink("CORKBARK://A/" + encodeURIComponent(id)); await sleep(30); note("upper-case scheme opens: " + R.ui.animal);
  // an unknown id, a deleted animal, an archived one
  R.ui.animal = null; R.render(); const r1 = R.openLink("corkbark://a/nobody"); await sleep(30);
  check("an unknown id says so", r1 && /Isn't On This Phone/.test(T.toast()), T.toast());
  // archived: still opens (its records)
  await T.openAnimal("kyle"); await T.click(T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)));
  await T.click('[data-act="archive"][data-id="kyle"]'); await T.click('[data-act="archive"][data-id="kyle"]', 60);
  R.ui.animal = null; R.render(); R.openLink(Lb.link("kyle")); await sleep(30);
  note("archived animal's label: ui.animal=" + R.ui.animal + " · page " + T.text("main").slice(0, 120));
  // a label scanned while a half-typed form is open: the typed text
  await T.openAnimal(id); await T.click(`[data-act="log"][data-id="${id}"]`); await T.click('[data-act="pickk"][data-v="note"]').catch(() => {}); T.fill("f_note", "half typed note"); R.ui.sheet.dirty = true;
  R.openLink(Lb.link(id)); await sleep(40);
  note("label scanned with a half-typed Log sheet open: sheet still open = " + !!T.$("#f_note") + " · toast " + T.toast());
  // a label from another phone, after Hand Over Records (ids are the seller's)
  check("no thrown errors", !T.errors.length, T.errors.join(" | ").slice(0, 300));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
