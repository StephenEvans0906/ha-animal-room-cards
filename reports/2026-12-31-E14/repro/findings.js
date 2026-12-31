// E14: one check per finding (numbers match the report). Prints expected vs actual and ✗ (still there) or ✓ (fixed).
//   REPO=<checkout> node findings.js [n ...]        output also in OUT/out/findings.txt
const fs = require("fs"), path = require("path");
const S = require("./sip-boot.js"), L = require("./leaf-boot.js"), C = require("./cork-boot.js");
const { person } = require("./person.js");
const OUT = path.join(__dirname, "..", "out"); fs.mkdirSync(OUT, { recursive: true });
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const want = process.argv.slice(2).map(Number);
const F = {};
const corkBoot = async (store, now = "2027-01-04T08:00:00", pro = true) => { const h = await C.boot({ store, now: Date.parse(now) }); const st = h.w.document.createElement("style"); st.textContent = fs.readFileSync(path.join(C.REPO, "apps/reptile/www/styles.css"), "utf8"); h.w.document.head.appendChild(st); if (pro) h.R.db.settings.pro = true; return h; };
const lsOf = (w) => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };

// 1. Siphon: a tank added with its real Started date is hundreds of days overdue on day one (Corkbark and Leaflitter aren't)
F[1] = async () => {
  S.setNow("2027-01-04T08:00:00"); const h = await S.boot({ forcePro: true }); const P = person(h.w);
  await P.tap("Use The Full Tank Form", 300);
  await P.fill("#ed_name", "Reef 40"); await P.fill("#ed_volume", "40"); await P.fill("#ed_started", "2025-05-01"); await P.fill("#ed_wcDays", "7"); await P.fill("#ed_testDays", "7");
  await P.tap("Save", 500); await P.tap(/^Today/, 300);
  const t = P.text(); const od = (t.match(/\[[^\]]*Reef 40[^\]]*Overdue[^\]]*\]|\[[^\]]*Overdue[^\]]*Reef 40[^\]]*\]/g) || []);
  say(`1 Siphon Today after Add A Tank (Started May 1, 2025; water change and test every 7 days), the same day:\n   ${od.join("\n   ") || "(nothing overdue)"}`);
  say(`  ${od.some((x) => /\d{3} Days Overdue/.test(x)) ? "✗" : "✓"} expected: due today or in 7 days, as Corkbark's Add An Animal and Leaflitter's Add A Colony start from the day added`);
  // Corkbark: same keeper, an animal acquired Jun 1, 2025, no Last Fed
  const c = await corkBoot({}); const Q = person(c.w);
  await Q.tap("Add Your First Animal", 300); await Q.fill("#a_name", "Rex"); await Q.fill("#a_species", "Leopard Gecko"); await Q.tap(/^More Details/, 150); await Q.fill("#a_acq", "2025-06-01"); await Q.tap(Q.findSel('#sheethost [data-act="save"]'), 400);
  const ct = c.text(); say(`  Corkbark, same day, animal acquired Jun 1, 2025, Animals row: "${(Q.names().find((n) => /^Rex/.test(n)) || "").slice(0, 90)}"`);
  h.pause();
};
// 2. Siphon Free: one-tap logging from Today is Pro; Corkbark and Leaflitter Free log from Today in one tap
F[2] = async () => {
  for (const pro of [false, true]) {
    S.setNow("2027-01-04T08:00:00"); const h = await S.boot({ forcePro: pro }); const P = person(h.w);
    await P.tap(/Explore With A Sample Tank/, 600); await P.tap(/^Today/, 300);
    const names = P.names().filter((n) => /Sample: Planted 20|Siphon Pro/.test(n));
    say(`2 Siphon ${pro ? "Pro " : "Free"} Today rows: ${names.slice(0, 7).join(" | ")}`);
    h.pause();
  }
  say(`  ✗ expected (Rule 0): Free logs a due job from Today as Corkbark Free (Fed: ▸ Fed) and Leaflitter Free (one chip) do; see the tap counts in out/sip-jobs-free.txt (feeding 3 tanks: 11 taps) vs out/cork-jobs-free.txt (Done For All: 3) and out/leaf-jobs-free.txt (Log All Due: 2)`);
};
// 3. Corkbark: a sale typed with the animal's name isn't the animal's sale (For stays General): no Archive As Sold, the animal stays
F[3] = async () => {
  const c = await corkBoot({}); const P = person(c.w);
  await P.tap("Try With Sample Animals", 500); await P.tap("Keep Them", 300);
  const tabs = (t) => P.controls().find((e) => e.dataset && e.dataset.act === "tab" && P.name(e).startsWith(t));
  await P.tap(tabs("Money"), 250); await P.tap(/^Sale$/, 300); await P.fill("#m_what", "Mango"); await P.fill("#m_price", "60"); await P.fill("#m_buyer", "Sam");
  const forSel = c.$("#m_animal"); const forVal = forSel.options[forSel.selectedIndex].text;
  await P.tap(P.findSel('#sheethost [data-act="save"]'), 400);
  const archive = /Archive Mango As Sold/.test(c.w.document.body.textContent);
  const still = c.R.db.lists.animals.map((x) => JSON.parse(x.description)).find((a) => a.name === "Mango");
  say(`3 Corkbark Money › Sale, What "Mango" (an animal's exact name), For left at "${forVal}": toast "${c.toasts.slice(-1)[0] || ""}" · Archive offer: ${archive ? "yes" : "no"} · Mango archived: ${!!(still && still.archived)} · the sale's animal: ${(() => { const s = c.R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "sale"); return s ? s.animalId || "(none)" : "?"; })()}`);
  say(`  ${!archive ? "✗" : "✓"} expected: the What box matches the animal (as Siphon's What picks the tank's own livestock), or For is asked first, so the sale is the animal's and Archive As Sold is offered`);
};
// 4. Leaflitter Free at its limit: Add A Colony takes the whole form, then refuses. Siphon and Corkbark say so before any typing
F[4] = async () => {
  const a = await L.boot({ now: "2027-01-04T08:00:00", pro: false }); const P = person(a.w);
  for (const n of ["Dairy Cow", "Powder Orange", "Rubber Ducky", "Zebra", "Magic Potion"]) { await P.tap(P.find("Add A Colony") || P.find("Add Your First Colony"), 200); await P.fill("#newname", n); await tick(120); await P.tap(P.findSel("#addgo"), 400); for (let i = 0; i < 4 && a.$("#close"); i++) { a.$("#close").click(); await tick(50); } }
  await P.tap("Add A Colony", 300); const form = !!a.$("#newname");
  if (form) { await P.fill("#newname", "Cubaris Jupiter"); await tick(150); await P.fill("#newcount", "12"); await P.tap(P.findSel("#addgo"), 400); }
  say(`4 Leaflitter Free with 5 colonies › Add A Colony: form opened: ${form} · after typing and Add: "${a.toast()}"`);
  say(`  ${form ? "✗" : "✓"} expected (Rule 0): the limit is said on the Add tap, before typing, as Siphon (Add A Tank → "Siphon Free covers 3 tanks…") and Corkbark (Add Animal → "You have 5 active animals…") do`);
};
// 5. Leaflitter: a colony's first week shows ✗ (missed) on Weekly Tending although nothing was due in it
F[5] = async () => {
  const a = await L.boot({ now: "2027-01-04T08:00:00", pro: true }); const P = person(a.w);
  await P.tap("Add Your First Colony", 200); await P.fill("#newname", "Zebra"); await tick(120); await P.tap(P.findSel("#addgo"), 400); for (let i = 0; i < 4 && a.$("#close"); i++) { a.$("#close").click(); await tick(50); }
  const files = JSON.parse(JSON.stringify(a.files)), ls = lsOf(a.w);
  const b = await L.boot({ now: "2027-01-11T08:00:00", pro: true, files, ls }); const Q = person(b.w);
  await Q.tap(/^Zebra/, 300); const t = Q.text(); const wk = (/# Weekly Tending[\s\S]*?(Tended[^\n]*|No Weekly History Yet)/.exec(t) || [""])[0].replace(/\s+/g, " ");
  const job = (/\[Misted \+ Fed: [^\]]*\]/.exec(t) || [""])[0];
  say(`5 Leaflitter: Zebra added Mon Jan 4 (Misted + Fed every 7 days); on Mon Jan 11 its page says ${job} and Weekly Tending: "${wk.slice(0, 140)}"`);
  say(`  ${/✗/.test(wk) ? "✗" : "✓"} expected: the week before its first job was due is not a missed week (blank or ·, as weeks before the colony was added are)`);
};
// 6. "Tick" / "Untick" on screens (Leaflitter 5, Corkbark 1); never "WC" (clean)
F[6] = async () => {
  require("child_process").execFileSync(process.execPath, [path.join(__dirname, "strings.js")], { env: { ...process.env }, stdio: "pipe" });
  const t = fs.readFileSync(path.join(OUT, "strings-wc-tick.txt"), "utf8").split("\n").filter((l) => /^(tick|WC)/.test(l));
  const screen = t.filter((l) => !/kid-lights-card|problems\.js|isosell\.js:754/.test(l));
  say(`6 screen strings with "tick" or "WC" (out/strings-wc-tick.txt; code, CSS and the report scrubber's allowlist left out):\n   ${screen.join("\n   ")}`);
  const un = require("child_process").execSync(`grep -rnoE "Untick[^\\\`\\"<]{0,60}" ${path.join(S.REPO, "apps/isopod/src/isoapp.js")} ${path.join(S.REPO, "apps/reptile/www/rapp.js")} || true`).toString().trim();
  say(`   and "Untick":\n   ${un.split("\n").map((l) => l.replace(S.REPO + "/", "")).join("\n   ")}`);
  say(`  ${screen.length || un ? "✗" : "✓"} expected: none ("Check In Quarantine…", "Check the colonies…", "Uncheck One First")`);
};
// 7. Corkbark says "Version 1.0" on every build; Siphon and Leaflitter show only a build number
F[7] = async () => {
  const src = fs.readFileSync(path.join(C.REPO, "apps/reptile/www/rapp.js"), "utf8"); const ln = src.split("\n").findIndex((l) => /`Version 1\.0 · Build/.test(l)) + 1;
  const c = await corkBoot({}, "2027-01-04T08:00:00"); const P = person(c.w); await P.tap(P.controls().find((e) => e.dataset && e.dataset.act === "tab" && P.name(e).startsWith("More")), 250);
  say(`7 Corkbark More footer: "${(P.names().find((n) => /^Version|Build/.test(n)) || "")}" (apps/reptile/www/rapp.js:${ln}: the text is fixed); the store has iPhone 1.0.2 and Play build 9. Siphon About: "Build 2412 · 9be7746 · …", Leaflitter: "Leaflitter · Build 10 (…)": neither shows the store version`);
  say(`  ✗ expected (Rule 0): each app shows the version its store shows (App.getInfo().version, which appupdate.js already reads), the same way in all three`);
};
// 8. Leaflitter: Add A Colony's toast runs two sentences together
F[8] = async () => {
  const a = await L.boot({ now: "2027-01-04T08:00:00", pro: true }); const P = person(a.w);
  await P.tap("Add Your First Colony", 200); await P.fill("#newname", "Cubaris Jupiter"); await tick(150); await P.fill("#newprice", "60"); await P.tap(P.findSel("#addgo"), 400);
  say(`8 Leaflitter Add A Colony toast: "${a.toast()}"`);
  say(`  ${/\. · .* Spent Care/.test(a.toast()) ? "✗" : "✓"} expected: "✅ Added Cubaris Jupiter · $60 Counted As Spent · Care And Targets From The Guide (Jupiter)"`);
};
// 9. Leaflitter's Log form boxes have no visible label (placeholder only); Siphon's and Corkbark's do
F[9] = async () => {
  const a = await L.boot({ now: "2027-01-04T08:00:00", pro: true }); const P = person(a.w);
  await P.tap("Try With Sample Colonies", 500); await P.tap(/^Dairy Cow/, 300); await P.tap(/^Log Something/, 300); await P.tap("Split", 300);
  const boxes = ["#qty", "#fsplitnew", "#fnote", "#fdate"].map((s) => a.$(s)).filter(Boolean);
  const vis = boxes.map((b) => { const lab = b.closest("label"); const own = lab ? [...lab.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join("") : ""; return `#${b.id}: visible label "${own}", placeholder "${b.placeholder || ""}"`; });
  say(`9 Leaflitter › Dairy Cow › Log Something › Split:\n   ${vis.join("\n   ")}`);
  say(`  ${vis.some((v) => /label ""/.test(v)) ? "✗" : "✓"} expected (Rule 0): a label over each box that stays once typed in, as Siphon's Log form ("How Many", "Note (Optional)", "Date") and Corkbark's sheets have`);
};
// 10. New Arrival Checklist offered for animals and colonies a switcher has kept for years (Corkbark without an Acquired date; Leaflitter always)
F[10] = async () => {
  const c = await corkBoot({}); const P = person(c.w);
  for (const [n, lf] of [["Kernel", "2026-12-28"], ["Pepper", "2026-12-30"]]) { await P.tap(P.find("Add Animal") || P.find("Add Your First Animal"), 300); await P.fill("#a_name", n); await P.fill("#a_species", "Corn Snake"); await tick(120); await P.fill("#a_lastfed", lf); await P.tap(P.findSel('#sheethost [data-act="save"]'), 400); }
  await P.tap(P.controls().find((e) => e.dataset && e.dataset.act === "tab" && P.name(e).startsWith("Today")), 250);
  say(`10 Corkbark: two corn snakes added with Last Fed (the "Moving in an animal you already keep?" path): Today: ${P.names().filter((n) => /Arrival/.test(n)).join(" | ")}`);
  const a = await L.boot({ now: "2027-01-04T08:00:00", pro: true }); const Q = person(a.w);
  await Q.tap("Add Your First Colony", 200); await Q.fill("#newname", "Dairy Cow"); await tick(120); await Q.fill("#newcount", "60"); await Q.tap(Q.findSel("#addgo"), 400); for (let i = 0; i < 4 && a.$("#close"); i++) { a.$("#close").click(); await tick(50); } await Q.tap(/^Dairy Cow/, 300);
  say(`   Leaflitter: a colony of ~60 added: its page: ${/New Arrival Checklist/.test(Q.text()) ? "New Arrival Checklist offered" : "no checklist"}`);
  say(`  ✗ expected: no checklist for an animal moved in with its Last Fed / an established colony (or one "Not New" choice on the form)`);
};
// 11. Backup: three paths for one job (Siphon 4 taps with the file at the bottom of Export; Corkbark 4; Leaflitter 2)
F[11] = async () => {
  const pick = (f, re) => { const t = fs.existsSync(path.join(OUT, f)) ? fs.readFileSync(path.join(OUT, f), "utf8") : ""; const m = new RegExp(`. ${re}[^\\n]*\\n[^\\n]*`).exec(t); return m ? m[0].replace(/\s+/g, " ") : `(run ${f.replace(".txt", "").replace(/-(pro|free)$/, ".js $1")})`; };
  say(`11 Back up everything to a file:\n   Siphon: ${pick("sip-jobs-pro.txt", "Back up")}\n   Corkbark: ${pick("cork-jobs-pro.txt", "Back up")}\n   Leaflitter: ${pick("leaf-jobs-pro.txt", "Back up")}`);
};
(async () => {
  for (const k of Object.keys(F).map(Number)) { if (want.length && !want.includes(k)) continue; try { await F[k](); } catch (e) { say(`${k} ERROR ${e.message.slice(0, 400)}`); } }
  fs.writeFileSync(path.join(OUT, "findings.txt"), lines.join("\n") + "\n"); process.exit(0);
})();
