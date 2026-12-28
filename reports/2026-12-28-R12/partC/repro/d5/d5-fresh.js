// D5: a brand-new keeper's first 10 minutes in Corkbark, tap by tap, plus a wording sweep of every screen and sheet
// a new keeper reaches (looking for undefined / NaN / Siphon / tank words, and Title Case on toasts).
// Run: REPO=<checkout> node d5-fresh.js   (writes ../out/d5-fresh.txt and ../out/d5-fresh-screens.txt)
const fs = require("fs"), path = require("path");
const { boot, sleep, recorder, REPO } = require("./lib.js");
const { check, note, finish } = recorder("d5-fresh");
const screens = [];
const WWW = path.join(REPO, "apps/reptile/www");
const day = (d) => Date.parse(d + "T15:00:00");
(async () => {
  const T = await boot({ now: day("2026-12-26"), setup: (w) => { w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(WWW, "rvet.js"), "utf8")); }; } });
  const { R } = T;
  const snap = (label, sel = "#app") => { const t = T.text(sel); screens.push(`## ${label}\n${t}\n`); return t; };
  const snapSheet = (label) => { const t = T.sheet(); screens.push(`## [sheet] ${label}\n${t}\n`); return t; };
  // minute 0: the welcome
  const w0 = snap("Welcome");
  check("welcome offers Add, Samples and Restore", /Add Your First Animal/.test(w0) && /Sample Animals/.test(w0) && /Restore From A Backup/.test(w0));
  // minute 1: Try With Sample Animals
  await T.click('[data-act="samples"]', 80);
  note("samples toast: " + T.toast());
  snap("Animals with samples"); await T.tab("today"); snap("Today with samples");
  await T.tab("animals"); const sc = T.$('[data-act="animal"]'); await T.click(sc); snap("A sample animal's page");
  // backups leave samples out (the banner says so)
  await T.more("backup"); await T.click('[data-act="export"]', 150); note("backup with samples toast: " + T.toast());
  const bk = JSON.parse(T.w.__lastDownload.text);
  check("a backup with only samples holds no animals (banner: 'aren't in backups')", (bk.lists && bk.lists.animals || []).length === 0, `${(bk.lists && bk.lists.animals || []).length} animals in the file`);
  await T.tab("animals"); await T.click('[data-act="samplesclear"]', 80); note("Remove Samples toast: " + T.toast());
  check("Remove Samples empties the phone back to the welcome", /Welcome To Corkbark/.test(T.text()));
  // minute 2: Add Your First Animal with a Popular chip
  await T.click('[data-act="addanimal"]'); snapSheet("Add An Animal (empty)");
  const chips = T.$$('#sheethost [data-act="guse"]').map((b) => b.textContent); note("Popular chips: " + chips.join(", "));
  T.fill("a_name", "pancake");
  await T.click(T.$$('#sheethost [data-act="guse"]').find((b) => /Leopard Gecko/.test(b.textContent)), 60);
  note("guide fill toast: " + T.toast() + " · feed " + T.$("#a_feed").value + " · type " + T.$$('[data-act="pickt"][aria-pressed="true"]').map((b) => b.dataset.v) + " · prey '" + T.$("#a_prey").value + "'");
  snapSheet("Add An Animal after Leopard Gecko");
  await T.click('#sheethost [data-act="save"]', 80);
  const pid = R.model.animals[0].id;
  check("name typed lower case is saved capitalized", R.model.animals[0].name === "Pancake", R.model.animals[0].name);
  check("the add toast offers the Arrival Checklist", T.$("#toastgo") && /Arrival Checklist/.test(T.$("#toastgo").textContent), T.toast());
  snap("Animals after the first add");
  await T.click("#toastgo", 80); snap("Pancake page with checklist");
  const steps = T.$$('[data-act="arrstep"]').map((b) => b.textContent.replace(/\s+/g, " ").slice(0, 60));
  note("checklist steps: " + steps.join(" | "));
  // Weigh On Arrival → the weigh form → a weight checks it
  const ws = T.$$('[data-act="arrstep"]').find((b) => /Weigh On Arrival/.test(b.textContent));
  if (ws) { await T.click(ws, 60); snapSheet("Weigh form from the checklist"); T.fill("f_g", "52"); await T.click('#sheethost [data-act="save"]', 80); note("weigh toast: " + T.toast()); }
  check("Weigh On Arrival checked by the weight", R.model.byId[pid].arrival && R.model.byId[pid].arrival.done && Object.keys(R.model.byId[pid].arrival.done).includes("weigh"), JSON.stringify(R.model.byId[pid].arrival && R.model.byId[pid].arrival.done));
  // minute 4: the first feed: a quick Fed for an insect eater (no freezer)
  await T.openAnimal(pid); await T.click(`[data-act="quickfeed"][data-id="${pid}"]`, 80); note("quick Fed toast (leopard gecko): " + T.toast());
  const fe = R.model.byId[pid].logs.find((l) => l.d.type === "feed"); note("feed entry: " + JSON.stringify(fe && { prey: fe.d.prey, dust: fe.d.dust, count: fe.d.count }));
  // the full Fed sheet for an insect eater
  await T.click(`[data-act="log"][data-id="${pid}"]`); await T.click('[data-act="pickk"][data-v="feed"]').catch(() => {}); snapSheet("Log sheet: Fed for a leopard gecko");
  await T.click('[data-act="close"]');
  // the Arrival checklist says First Feeding after N days; Today on that day
  const fstep = (R.model.byId[pid].arrival.steps || []).find((s) => s.k === "feed"); note("checklist feed step: " + JSON.stringify(fstep));
  // minute 5: Today, Log, Money, More
  await T.tab("today"); snap("Today, first day");
  await T.tab("log"); snap("Log, first day");
  await T.tab("money"); snap("Money, first day");
  await T.tab("more"); snap("More");
  for (const k of ["freezer", "supplies", "breeding", "archived", "guide", "outage", "labels", "settings", "backup"]) { await T.more(k); snap("More → " + k); }
  await T.more("pro"); snapSheet("Pro (no build.json)"); await T.click('[data-act="close"]').catch(() => {});
  // minute 7: a second animal: a ball python with a frozen feeder that doesn't exist yet
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", "Noodle"); T.fill("a_species", "ball python"); await sleep(60);
  const fz = T.$("#a_fz"); note("Freezer Feeder choices with no sizes: " + [...fz.options].map((o) => o.textContent).join(", ") + " · hint: " + ((T.sheet().match(/Add feeder sizes[^.]*\./) || [""])[0]));
  await T.click('#sheethost [data-act="guse"]').catch(() => {}); await T.click('#sheethost [data-act="save"]', 80);
  // the freezer from More, then point Noodle at it
  await T.addFeeder("Small Rat", 6); note("add size toast: " + T.toast());
  await T.openAnimal("noodle"); await T.click('[data-act="editanimal"][data-id="noodle"]');
  const fz2 = T.$("#a_fz"); fz2.value = [...fz2.options].find((o) => /Small Rat/.test(o.textContent)).value; await T.click('#sheethost [data-act="save"]', 60);
  await T.openAnimal("noodle"); await T.click('[data-act="quickfeed"][data-id="noodle"]', 80); note("Noodle quick Fed: " + T.toast());
  // minute 9: save a backup
  await T.more("backup"); await T.click('[data-act="export"]', 150); note("Save Backup File toast: " + T.toast() + " · file " + (T.w.__lastDownload && T.w.__lastDownload.name));
  // the wording sweep: every log kind's sheet, the animal tabs, the Edit sheet
  await T.openAnimal("noodle");
  for (const b of T.$$('[data-act="atab"]')) { await T.click(b); snap("Noodle tab " + b.textContent); }
  await T.click(`[data-act="log"][data-id="noodle"]`);
  for (const k of T.$$('#sheethost [data-act="pickk"]').map((b) => b.dataset.v)) { const pb = T.$(`#sheethost [data-act="pickk"][data-v="${k}"]`); if (!pb) continue; await T.click(pb); snapSheet("Log sheet kind " + k); }
  await T.click('[data-act="close"]');
  await T.click('[data-act="editanimal"][data-id="noodle"]'); snapSheet("Edit Noodle"); await T.click('[data-act="close"]');
  await T.click('[data-act="sharea"][data-id="noodle"]', 60); snapSheet("Share sheet");
  await T.click('[data-act="close"]').catch(() => {});
  // the scan
  const all = screens.join("\n");
  const bad = [];
  for (const [re, why] of [[/undefined|NaN|\[object|null\b/, "a raw value"], [/Siphon/, "the fish app's name"], [/\btanks?\b(?! Studio)/i, "a fish word"], [/\bfish\b/i, "a fish word"]]) {
    for (const s0 of screens) { const s = s0.replace(/More From One More Tank Studio.*?Coming Soon/, "(studio apps)"); const m = s.match(new RegExp(`.{0,60}${re.source}.{0,60}`, re.flags.includes("i") ? "i" : "")); if (m) bad.push(`${why}: ${s.split("\n")[0]} :: …${m[0]}…`); }
  }
  check("no raw values, Siphon or fish words on any screen a new keeper sees", !bad.length, bad.join("\n          "));
  // toasts in Title Case (AGENTS.md: short labels and status statements)
  const lowerToasts = T.toasts.filter((t) => { const words = t.replace(/^[^A-Za-z]+/, "").split(/[\s:·]+/).filter((x) => /^[a-z]{4,}/.test(x) && !["with", "from", "into", "that", "than", "this", "your"].includes(x)); return words.length >= 2; });
  note("all toasts: " + T.toasts.join(" | "));
  check("toasts read in Title Case", !lowerToasts.length, lowerToasts.join(" | "));
  check("no thrown errors", !T.errors.length, T.errors.join(" | ").slice(0, 400));
  fs.writeFileSync(path.join(process.env.OUTD || path.join(__dirname, "..", "..", "out", "d5"), "d5-fresh-screens.txt"), all.slice(0, 900000));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
