// D9 part U step 5, Corkbark: two phones on the owner's Home Assistant lists, one on the first release build (OLD, default
// OUT/old-room = 3541799, the first Play release build, here as the owner's test build with its link) and one on main.
// Each phone signs in through its own link (7 taps on the build line, sign-in, the first sync's plan and OK) to one
// pretend Home Assistant (main's test/roomlink-ha.js, lists in memory); every later sync is the link's own Sync Now.
//   1. the old phone makes its data and syncs; main signs in and gets it all
//   2. main writes the new things: its own care item (Outdoor Time every 3), a checkup, For Sale, a UVB bulb, brumation,
//      Keep Exact Date, a dusted feed, a vet visit with a fecal, a sale with shipping; syncs
//   3. the old phone syncs, shows them, then does ordinary things on those records: Edit Animal (no change, and a note),
//      Edit Entry on the dusted feed, a feed, a weight; syncs
//   4. main syncs: nothing main wrote may be gone, and main must work on what the old phone wrote
//   REPO=<main> OLD=<old checkout> node cork-twophones.js      (output OUT/out/cork-twophones.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const { J, P, sleep } = C;
const HA = require(path.join(C.REPO, "test/roomlink-ha.js"));
const OUT = path.resolve(__dirname, "..");
const OLD = path.resolve(process.env.OLD || path.join(OUT, "old-room"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const until = async (fn, what, ms = 6000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };
const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
const data = Object.fromEntries(Object.values(E).map((e) => [e, []]));
const ha = HA.make({ get: (e) => data[e], put: (e, a) => { data[e] = a; } }, { redirect: "app.onemoretank.reptiles://auth-callback" });
async function signIn(h, plug, who) {
  const link = () => h.w.__reptile.link;
  if (!link()) throw new Error(`${who}: no link`);
  await h.tab("more"); for (let i = 0; i < 7; i++) await h.click('[data-act="buildline"]', 30);
  await until(() => link().isOwner() && h.$("#rl_card"), `${who}: link shown`);
  const u = h.$("#rl_url"); u.value = "stephen.ui.nabu.casa"; u.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  const n0 = plug.opened.length; await h.click('[data-link="signin"]', 60);
  const au = new URL(plug.opened[n0]);
  await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => link().state.plan || (!link().state.busy && link().signedIn), `${who}: plan`);
  const plan = link().state.plan ? (h.$("#rl_plan") || {}).textContent || "" : "";
  if (link().state.plan) { await h.tab("more"); if (!h.$('[data-link="plango"]')) await h.click('[data-act="more:sync"]', 60); await h.click('[data-link="plango"]', 60); }
  await until(() => !link().state.busy && !link().state.plan, `${who}: first sync`);
  say(`  ⇄ ${who} signed in; first sync${plan ? ` (plan: ${plan.replace(/\s+/g, " ").slice(0, 140)})` : ""}: ${h.toast()}`);
}
async function sync(h, who) {
  const link = h.w.__reptile.link;
  await until(() => link.signedIn && !link.state.busy, `${who}: link ready`, 8000).catch(() => {});
  let r = null;
  for (let i = 0; i < 20 && !r; i++) { r = await link.sync({ manual: true }); if (!r) await sleep(150); } // (null: the link is still starting or busy)
  if (r && r.status === "review") { await h.tab("more"); if (!h.$('[data-link="plango"]')) await h.click('[data-act="more:sync"]', 60); const go = h.$('[data-link="plango"]'); if (go) { go.click(); await until(() => !link.state.busy && !link.state.plan, `${who}: plan OK`); } r = { status: "review→ok" }; }
  say(`  ⇄ ${who} Sync Now: ${r && r.status} · ${h.toast()}`);
  return r;
}
const A = (st, name) => (C.recs(st, "animals").find((x) => x.s === name) || {}).d || {};
(async () => {
  say(`# Step 5 Corkbark: old phone ${path.basename(OLD)} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim()}) and main, one Home Assistant`);
  const NOW = Date.parse("2026-12-20T09:00:00");
  const plugO = HA.plugins(ha), plugN = HA.plugins(ha);
  // ---- 1 ----
  let O = await C.boot(OLD, {}, Date.parse("2026-12-10T09:00:00"), { ha, plug: plugO });
  const miss = await C.make(O, () => {});
  check(!miss.length, "the old phone made its data", miss.join("\n"));
  O.setNow(NOW);
  await signIn(O, plugO, "old");
  check(data[E.animals].length === 3, `Home Assistant has the old phone's 3 animals and ${data[E.log].length} log entries`);
  let N = await C.boot(C.REPO, {}, NOW, { ha, plug: plugN });
  await signIn(N, plugN, "main");
  check(C.recs(C.keepStore(N), "animals").length === 3 && C.recs(C.keepStore(N), "log").length === C.recs(C.keepStore(O), "log").length, "main got everything");

  // ---- 2. main writes the new things ----
  N.setNow(Date.parse("2026-12-20T10:00:00"));
  // Edit Animal Kyle: Your Own item Outdoor Time every 3
  await N.openAnimal("Kyle"); await N.click('[data-act="editanimal"]', 80);
  const own = [...N.w.document.querySelectorAll('[id^="a_own_n"]')].find((x) => !x.value);
  if (own) { N.fill(own.id, "Outdoor Time"); N.fill(own.id.replace("_n", "_e"), "3"); }
  await N.click('#sheethost [data-act="save"]', 120); say("main: Kyle's own care item:", N.toast());
  // Maintenance Days on (phone only), then Keep Exact Date on Loki (the box shows only while they're on)
  await N.tab("more"); await N.click('[data-act="more:settings"]', 60); N.$('[data-act="mdday"][data-v="6"]').click(); await sleep(100);
  await N.openAnimal("Loki"); await N.click('[data-act="editanimal"]', 80);
  if (N.$("#a_exact")) { N.$("#a_exact").checked = true; N.$("#a_exact").dispatchEvent(new N.w.Event("change", { bubbles: true })); }
  await N.click('#sheethost [data-act="save"]', 120); say("main: Loki Keep Exact Date:", N.toast());
  // UVB bulb and brumation on Snakey/Loki through their own buttons (Details)
  await N.openAnimal("Kyle"); await N.click('[data-act="atab"][data-t="details"]', 60);
  if (N.$('[data-act="bulbadd"]')) { await N.click('[data-act="bulbadd"]', 60); if (N.$("#b_date")) N.fill("b_date", "2026-06-01"); await N.click('#sheethost [data-act="save"]', 100); say("main: Kyle UVB bulb:", N.toast()); }
  await N.openAnimal("Loki"); await N.click('[data-act="atab"][data-t="details"]', 60);
  if (N.$('[data-act="brumstart"]')) { await N.click('[data-act="brumstart"]', 60); if (N.$("#b_start")) N.fill("b_start", "2026-12-15"); await N.click('#sheethost [data-act="save"]', 100); say("main: Loki brumation:", N.toast()); }
  // fields the newer sheets write (as D1 wrote them: checkup, For Sale; a dusted feed, a fecal, a sale with shipping)
  const db = N.R.db, setA = (name, p) => { const it = db.lists.animals.find((x) => x.summary === name); const d = P(it.description); Object.assign(d, p, { updated: N.w.__now(), v: (+d.v || 1) + 1 }); it.description = J(d); };
  setA("Kyle", { checkup: 12 }); setA("Snakey", { forSale: { since: "2026-12-20", price: 400, note: "proven" } });
  const kyle = A(C.keepStore(N), "Kyle"), snakey = A(C.keepStore(N), "Snakey");
  const add = (d, s) => db.lists.log.push({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ v: 1, updated: N.w.__now(), source: "app", ...d }) });
  add({ id: "app-dust", animalId: kyle.id, type: "feed", date: "2026-12-20", sortKey: Date.parse("2026-12-20T08:00:00"), prey: "Dubia Roaches", count: 4, dust: "d3", dusted: true }, "2026-12-20 · Kyle · Fed · 4 Dubia Roaches");
  add({ id: "app-vet", animalId: kyle.id, type: "vet", date: "2026-12-19", sortKey: Date.parse("2026-12-19T08:00:00"), note: "yearly", fecal: "pos", parasite: "Pinworms" }, "2026-12-19 · Kyle · Vet");
  add({ id: "app-sale", animalId: snakey.id, type: "sale", date: "2026-12-20", sortKey: Date.parse("2026-12-20T09:00:00"), price: 400, buyer: "Sam", ship: { date: "2026-12-21", carrier: "FedEx", track: "7700 2222" } }, "2026-12-20 · Snakey · Sale · $400");
  await db.save(); N.R.refresh && N.R.refresh(); N.R.render(); await sleep(60);
  const NEWF = (st) => { const k = A(st, "Kyle"), s = A(st, "Snakey"), l = A(st, "Loki"), log = C.recs(st, "log").map((x) => x.d);
    return { careOwn: J(k.careOwn), checkup: k.checkup, bulbs: (k.bulbs || []).length, forSale: J(s.forSale), keepExact: l.keepExact, brum: log.filter((x) => x.type === "brum").length,
      dust: J((log.find((x) => x.id === "app-dust") || {}).dust), fecal: (log.find((x) => x.id === "app-vet") || {}).fecal, ship: J((log.find((x) => x.id === "app-sale") || {}).ship) }; };
  const ownDue = (h) => { const a = h.R.model.animals.find((x) => x.name === "Kyle"); return (a.careDue || []).filter((c) => c.own).map((c) => `${c.name} every ${c.every}: ${c.due}`).join(","); };
  const want = NEWF(C.keepStore(N)), wantOwn = ownDue(N);
  say("main's new things:", J(want), "| Kyle's own care:", wantOwn);
  await sync(N, "main");
  check(J(NEWF(Object.fromEntries(Object.entries(E).map(([l, e]) => [`reptileroom/${l}.json`, J(data[e])])))) === J(want), "Home Assistant holds them as main wrote them");

  // ---- 3. the old phone ----
  O = await C.boot(OLD, C.keepStore(O), Date.parse("2026-12-20T11:00:00"), { ha, plug: plugO });
  await sync(O, "old");
  check(J(NEWF(C.keepStore(O))) === J(want), "the old phone holds them as they came", `${J(want)}\n   -> ${J(NEWF(C.keepStore(O)))}`);
  for (const t of ["today", "animals", "log", "money", "more"]) { await O.tab(t); }
  for (const n of ["Kyle", "Snakey", "Loki"]) await O.openAnimal(n);
  check(!O.errors.length, "the old phone shows them with no page error", O.errors.join("\n"));
  say("old phone sees:", J(C.seen(O)));
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`old: ${n}: ${O.toast()}`); } catch (e) { steps.push(`old: ${n}: ERR ${e.message}`); } };
  await step("Edit Animal Kyle, Save with no change", async () => { await O.openAnimal("Kyle"); await O.click('[data-act="editanimal"]', 80); await O.click('#sheethost [data-act="save"]', 120); });
  await step("Edit Animal Snakey: notes", async () => { await O.openAnimal("Snakey"); await O.click('[data-act="editanimal"]', 80); O.fill("a_notes", "old phone note"); await O.click('#sheethost [data-act="save"]', 120); });
  await step("Edit Animal Loki, Save with no change", async () => { await O.openAnimal("Loki"); await O.click('[data-act="editanimal"]', 80); await O.click('#sheethost [data-act="save"]', 120); });
  await step("Edit Entry on main's dusted feed: note", async () => { await O.tab("log"); const row = O.$$('[data-act="editlog"], [data-act="editentry"], [data-act="logedit"]').find((b) => /Kyle/.test((b.closest(".lrow, .logrow, li, .row") || b.parentElement).textContent) && /Fed/.test((b.closest(".lrow, .logrow, li, .row") || b.parentElement).textContent)); if (!row) throw new Error("no ✏️ on the log row"); row.click(); await sleep(80); if (O.$("#f_note")) O.fill("f_note", "old phone note"); await O.click('#sheethost [data-act="save"]', 120); });
  O.setNow(Date.parse("2026-12-20T11:20:00"));
  await step("Fed Kyle (quick feed)", async () => { await O.openAnimal("Kyle"); await O.click('[data-act="quickfeed"]', 80); const go = O.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } });
  for (const s of steps) say(s);
  say("after the old phone's edits:", J(NEWF(C.keepStore(O))));
  await sync(O, "old");

  // ---- 4. main ----
  const nBefore = C.keepStore(N);
  N = await C.boot(C.REPO, nBefore, Date.parse("2026-12-20T12:00:00"), { ha, plug: plugN });
  await sleep(300);
  const nBoot = C.diff(nBefore, C.keepStore(N));
  check(!nBoot.length, "main rewrites none of its records just by starting again", nBoot.slice(0, 4).join("\n"));
  const haNow = Object.fromEntries(Object.entries(E).map(([l, e]) => [`reptileroom/${l}.json`, J(data[e])]));
  for (const nm of ["Kyle", "Snakey", "Loki"]) { const a = A(nBefore, nm), b = A(haNow, nm); say(`  ${nm}: fields the old phone's sync changed in Home Assistant: ${Object.keys({ ...a, ...b }).filter((k) => !["updated", "v"].includes(k) && J(a[k]) !== J(b[k])).map((k) => `${k}: ${J(a[k])} -> ${J(b[k])}`).join("; ")}`); }
  await sync(N, "main"); await sync(O, "old"); await sync(N, "main");
  const flat = (st) => ["animals", "log", "freezer", "supplies"].map((l) => C.recs(st, l).map((x) => J([x.s, x.d])).sort().join("\n")).join("\n--\n");
  check(flat(C.keepStore(N)) === flat(C.keepStore(O)), "both phones hold the same records after the syncs");
  const got = NEWF(C.keepStore(N));
  for (const k of Object.keys(want)) check(J(got[k]) === J(want[k]), `main still has ${k} (${String(J(got[k])).slice(0, 120)})`, `${J(want[k])}\n   -> ${J(got[k])}`);
  check(ownDue(N) === wantOwn, `Kyle's own care item still works on main (${ownDue(N) || "gone"})`, `${wantOwn}\n   -> ${ownDue(N)}`);
  check(A(C.keepStore(N), "Snakey").notes === "old phone note", "main has the old phone's note");
  // what main shows for what the old phone's Edit Animal wrote (Prey)
  const prey = ["Kyle", "Snakey", "Loki"].map((nm) => `${nm}: ${J(A(C.keepStore(N), nm).prey)}`).join(", ");
  let lokiTxt = ""; for (const t of ["overview", "details", "log"]) { await N.openAnimal("Loki"); const b = N.$(`[data-act="atab"][data-t="${t}"]`); if (b) { b.click(); await sleep(60); } lokiTxt += " | " + N.$("main").textContent; }
  await N.tab("today"); lokiTxt += " | " + N.$("main").textContent;
  say("Kyle's care on main after the old phone's Edit Animal:", J(A(C.keepStore(N), "Kyle").care), "(own_outdoor_time gone from care; careOwn keeps Every 3)");
  check(!/\[object Object\]/.test(lokiTxt) && ["Kyle", "Snakey", "Loki"].every((nm) => A(C.keepStore(N), nm).prey), `main keeps each animal's Prey (${prey})`, `Loki's Details on main: ${(lokiTxt.match(/.{0,40}\[object Object\].{0,40}/) || [""])[0]}`);
  // what main does with it: Edit Animal's Prey box, and a feed logged on main
  await N.openAnimal("Loki"); await N.click('[data-act="editanimal"]', 80); const pbox = (N.$("#a_prey") || {}).value; await N.click('[data-act="close"]', 60).catch(() => {});
  N.setNow(Date.parse("2026-12-20T12:30:00")); await N.openAnimal("Snakey"); await N.click('[data-act="quickfeed"]', 80); const go2 = N.$('#sheethost [data-act="save"]'); if (go2) { go2.click(); await sleep(80); }
  const lastFeed = C.recs(C.keepStore(N), "log").filter((x) => x.d.type === "feed").pop();
  say(`main: Loki's Edit Animal Prey box shows ${J(pbox)}; Snakey Fed on main: ${N.toast()} (${lastFeed.s} · prey ${J(lastFeed.d.prey)})`);
  check(!/object/.test(pbox || ""), `main's Edit Animal doesn't show junk in Prey (${J(pbox)})`);
  check(!N.errors.length && !O.errors.length, "no page error on either phone", [...O.errors, ...N.errors].join("\n"));
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", `cork-twophones-${path.basename(OLD)}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", `cork-twophones-${path.basename(OLD)}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
