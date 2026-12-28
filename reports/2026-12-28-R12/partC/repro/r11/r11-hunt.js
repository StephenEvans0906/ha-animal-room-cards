// R11 part C: a few class hunts on what the new look added. Run on this build and 594b96e:
//   REPO=<checkout> TAG=<name> node r11-hunt.js   (output OUT/out/r11-hunt-<TAG>.txt)
// (1) Money with prices stored as text by older data or Home Assistant chat ("$1,250.50", "40"): what each Money part counts
// (2) List / Photo Cards kept after a restart, and after a backup + Restore
// (3) Search → a log entry opens it; Search → an animal; the month switcher's next button on the current month
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { item, seedStore, sleep } = L;
const TAG = process.env.TAG || "new", out = []; const say = (s) => { out.push(s); console.log(s); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const dump = (w) => Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => [w.localStorage.key(i), w.localStorage.getItem(w.localStorage.key(i))]));
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const e = (id, d) => item(`${d.date} · ${d.type}`, { id, sortKey: Date.parse(d.date + "T15:00:00Z") + id.length, updated: 1, v: 1, ...d }, "u-" + id);
  const log = [e("s1", { animalId: "rex", type: "sale", date: "2026-12-10", what: "Rex Baby", price: "$1,250.50" }), e("s2", { type: "expense", date: "2026-12-11", what: "Substrate", price: "40", cat: "Supplies" }), e("s3", { type: "expense", date: "2026-12-12", what: "Lamp", price: 20, cat: "Gear" })];
  // (1)
  const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log, settings: { pro: true } }), now: Date.parse("2026-12-24T15:00:00") });
  await T.tab("money"); await sleep(60);
  say("(1) model totals (rmodel.js money.month): " + JSON.stringify(T.R.model.money.month));
  say("    Money screen: " + sq(T.text("#app")).replace(/Log ?Animals.*$/, "").slice(0, 520));
  await L.act(T, "moneyall", {}, 60); say("    See All Money rows: " + T.$$("#app .lrow").map((x) => sq(x.textContent)).join(" | ").slice(0, 400));
  await L.act(T, "editlog", { uid: "u-s1" }, 60); say("    Edit Entry price box for the $1,250.50 sale: " + JSON.stringify((T.$("#e_price") || {}).value)); const c = T.$('#sheethost [data-act="close"]'); if (c) { c.click(); await sleep(40); }
  // (2)
  const T2 = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
  const kv = T2.$('[data-kview="cards"]');
  if (kv) { kv.click(); await sleep(60); }
  say(`(2) Photo Cards picked: ${kv ? "yes" : "no switch on this build"} · cards ${T2.$$("#app .k-pcard").length}`);
  const T3 = await L.boot({ store: dump(T2.w) }); say(`    after a restart: cards ${T3.$$("#app .k-pcard").length} · rows ${T3.$$("#app .k-row.k-card").length} · pref ${JSON.stringify(T3.w.localStorage.getItem("corkbark/pref.view"))}`);
  // (3)
  const T4 = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log, settings: { pro: true } }), now: Date.parse("2026-12-24T15:00:00") });
  await L.act(T4, "search", {}, 60); T4.fill("q_text", "substrate"); await sleep(120);
  const sl = T4.$('#q_res [data-act="srlog"]'); say("(3) Search 'substrate': " + sq((T4.$("#q_res") || {}).textContent).slice(0, 160) + ` · log result button ${!!sl}`);
  if (sl) { sl.click(); await sleep(80); say("    tap it → " + sq((T4.$("#shtitle") || {}).textContent) + " · price box " + JSON.stringify((T4.$("#e_price") || {}).value)); }
  await T4.tab("money"); const nx = T4.$$('#app .k-month [data-act="kmonth"]'); say("    month switcher buttons: " + nx.map((b) => `${b.getAttribute("aria-label")}${b.disabled ? " (disabled)" : ""}`).join(", "));
  say("errors: " + JSON.stringify([T, T2, T3, T4].flatMap((x) => x.errors)).slice(0, 300));
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, `r11-hunt-${TAG}.txt`), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
