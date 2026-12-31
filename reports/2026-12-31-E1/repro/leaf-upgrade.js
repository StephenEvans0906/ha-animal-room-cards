// D9 part U step 4, Leaflitter: an old build makes data through its own screens and scripts, then main opens the same
// phone (its data files and its WebView localStorage) as an app update does. Leaflitter has never been in a store
// (docs/launch/releases.json: play and ios null), so two old builds: OLD=old-room (3541799, the first Play release build,
// Dec 25) and OLD=old-l0 (a56859d, "Isopod app: first version", Dec 24). Each old build is booted with its own
// test/iso-boot.js (its own script list). Checks: nothing rewritten, the same counts and due days, every tab draws, Edit Bin
// saved with no change keeps everything, Maintenance Days on the carried-over bins (Today's days and the reminders follow;
// off puts them back), Mixed Bin on a carried-over bin (any species in; its animals only into another Mixed bin), the line
// checks on carried-over bins (a split into another species refused; "Orange Dairy Cow" and "Cubaris" refused into the
// Dairy Cow bin; the same species fine), and the old backup restored into main.
//   REPO=<main> OLD=<old checkout> node leaf-upgrade.js     (output OUT/out/leaf-upgrade-<old folder>.txt)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w"), OUT = path.resolve(__dirname, "..");
const OLD = path.resolve(process.env.OLD || path.join(OUT, "old-room")), TAG = path.basename(OLD);
const NB = require(path.join(__dirname, "iso-kit.js"))(REPO), OB = require(path.join(__dirname, "iso-kit.js"))(OLD);
const J = JSON.stringify, P = JSON.parse, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const LISTS = ["tanks", "log", "supplies", "deleted"];
const recs = (f, n) => P(f[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { uid: x.uid, s: x.summary, st: x.status, d }; });
function diff(a, b) { const r = []; for (const n of LISTS) { const A = recs(a, n), B = new Map(recs(b, n).map((x) => [String(x.d.id || x.uid), x])); for (const x of A) { const k = String(x.d.id || x.uid), y = B.get(k); if (!y) r.push(`${n} ${x.s} gone`); else if (J(x) !== J(y)) r.push(`${n} ${x.s}: ${J(x).slice(0, 400)}\n   -> ${J(y).slice(0, 400)}`); B.delete(k); } for (const y of B.values()) r.push(`${n} new: ${y.s}`); } return r; }
const keep = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("fishroom/") && !/before-|sync-state|journal/.test(k)));
const lsOf = (w) => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
const dow = (d) => new Date(`${d}T12:00:00`).getDay();
// what a person sees per bin: count, Today's due kinds for the next 14 days
const firsts = (sched) => { const m = {}; for (const x of sched) { const [dt, items] = [x.slice(0, 10), x.slice(11)]; for (const it of items.split("+")) if (it && !(it in m)) m[it] = dt; } return m; };
const seen = (t) => { const c = t.card; const bins = c._model().bins.filter((b) => !b._d.archived).map((b) => `${b.summary}=${b._d.count}`).join(","); let sched = []; try { sched = c.dueSchedule(14).map((d) => `${d.date}:${d.items.map((x) => `${x.kind}/${x.bin}`).sort().join("+")}`).filter((x) => !/:$/.test(x)); } catch (e) { sched = ["ERR " + e.message]; } return { bins, sched }; };
(async () => {
  say(`# Step 4 Leaflitter: old build ${TAG} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim().slice(0, 90)}) -> main`);
  // ---- the old build ----
  const o = await OB.boot({ freeColonies: 50, now: "2026-12-10T09:00:00" });
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`ok   ${n}: ${o.toast()}`); } catch (e) { steps.push(`MISS ${n}: ${e.message}`); } await tick(40); };
  const closeO = async () => { for (let i = 0; i < 3 && o.$("#close"); i++) await o.click("#close"); };
  const addBin = async (name, count) => { await closeO(); const b = o.$("#addbtn") || o.$('[data-act="add"]'); if (!b) throw new Error("no 🌱 Species"); await o.click(b, 80); o.type("#newname", name); o.type("#newcount", String(count)); await o.click("#addgo", 150); };
  await step("🌱 Species: Dairy Cow, 60", () => addBin("Dairy Cow", 60));
  await step("🌱 Species: Rubber Ducky, 30", () => addBin("Rubber Ducky", 30));
  await step("🌱 Species: Powder Blue, 40", () => addBin("Powder Blue", 40));
  const quick = async (bin, n = 0) => { await closeO(); await o.click(`[data-open="${bin}"]`, 80); const q = o.$$("[data-q]"); if (!q[n]) throw new Error("no quick button"); const name = q[n].textContent.trim(); await o.click(q[n], 120); return name; };
  for (const bin of ["Dairy Cow", "Rubber Ducky", "Powder Blue"]) await step(`${bin}: first quick button`, () => quick(bin, 0));
  await step("Dairy Cow: second quick button", () => quick("Dairy Cow", 1));
  await step("Sale: 10 Rubber Ducky $60 to Sam (the card's own log script)", async () => { const r = await o.card._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "10", price: "60", buyer: "Sam" }); if (!r.ok) throw new Error(J(r)); });
  await step("Split 10 Dairy Cow into a new bin Dairy Cow #2", async () => { await closeO(); await o.click('[data-open="Dairy Cow"]', 80); const r = await o.card._split(o.card._model().bins.find((b) => b.summary === "Dairy Cow"), "10", "\u0001new", "Dairy Cow #2", "", "2026-12-10"); if (r && r.ok === false) throw new Error(J(r)); });
  await step("Supply: Leaf Litter, 2 bags", async () => { await closeO(); if (!o.$("#supadd") && o.$("#supshow")) await o.click("#supshow", 80); if (!o.$("#supadd")) { await o.tab("more").catch(() => {}); if (o.$("#supshow")) await o.click("#supshow", 80); } const b = o.$("#supadd"); if (!b) throw new Error("no supadd"); await o.click(b, 80); o.type("#su_name", "Leaf Litter"); o.type("#su_qty", "2"); await o.click("#susave", 120); });
  await step("Edit Bin Powder Blue: notes", async () => { await closeO(); await o.tab("colonies").catch(() => {}); await o.click('[data-open="Powder Blue"]', 80); const eb = o.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); if (eb) await o.click(eb, 80); else { const c = o.card, b = c._model().bins.find((x) => x.summary === "Powder Blue"); Object.assign(c._state, { editing: b.summary, edBase: { uid: b.uid, desc: (c._items("todo.isopods").find((x) => x.uid === b.uid) || {}).description || "{}" } }); c._render(); await tick(80); } o.type("#ed_notes", "from the club"); await o.click("#edsave", 150); });
  await closeO();
  for (const s of steps) say(s);
  check(!steps.some((s) => s.startsWith("MISS")), "the old build did every step");
  const files = keep(o.files), ls = lsOf(o.w), oSeen = seen(o);
  const bkTxt = o.w.IsoApp.backupFile ? J(await o.w.IsoApp.backupFile()) : o.w.IsoApp.backupDoc ? J(o.w.IsoApp.backupDoc()) : null; // (what Save A Backup File writes)
  say(`old phone: ${recs(files, "tanks").length} bins, ${recs(files, "log").length} log, ${recs(files, "supplies").length} supplies; ${oSeen.bins}`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", `state-leaf-${TAG}.json`), J({ files, ls }));

  // ---- main on the same phone ----
  const n = await NB.boot({ files: { ...files }, ls, freeColonies: 50, now: "2026-12-10T12:00:00" });
  await tick(150);
  let d = diff(files, keep(n.files));
  check(!d.length, "main rewrites no record just by starting", d.slice(0, 4).join("\n"));
  const nSeen = seen(n);
  check(oSeen.bins === nSeen.bins, `the same bins and counts (${nSeen.bins})`, `${oSeen.bins}\n   -> ${nSeen.bins}`);
  check(J(oSeen.sched) === J(nSeen.sched), "the same care days for the next 14 days", `${J(oSeen.sched)}\n   -> ${J(nSeen.sched)}`);
  for (const tb of ["today", "colonies", "log", "money", "more"]) { try { await n.tab(tb); } catch (e) { continue; } const tx = n.sr().textContent; check(!/undefined|NaN|\[object/.test(tx.replace(/<style[\s\S]*?<\/style>/g, "")), `main: ${tb} draws`); }
  check(!n.w.__errs || !n.w.__errs.length, "no page error");
  // Edit Bin, Save with no change
  for (const bin of ["Dairy Cow", "Rubber Ducky", "Powder Blue", "Dairy Cow #2"]) {
    const before = keep(n.files);
    for (let i = 0; i < 3 && n.$("#close"); i++) await n.click("#close");
    await n.tab("colonies"); await n.click(`[data-open="${bin}"]`, 80);
    const eb = n.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await n.click(eb, 80); await n.click("#edsave", 200);
    const r0 = recs(before, "tanks").find((x) => x.s === bin).d, r1 = recs(keep(n.files), "tanks").find((x) => x.s === bin).d;
    const lost = Object.keys(r0).filter((k) => !["updated", "v"].includes(k) && J(r0[k]) !== J(r1[k])).map((k) => `${k}: ${J(r0[k])} -> ${J(r1[k])}`);
    check(!lost.length, `${bin}: Edit Bin → Save with no change keeps everything (${n.toast()}${Object.keys(r1).filter((k) => !(k in r0)).length ? `; new keys ${Object.keys(r1).filter((k) => !(k in r0)).join(",")}` : ""})`, lost.join("\n"));
  }
  // ---- Maintenance Days (More → Maintenance Days: Sat) ----
  const plain = seen(n);
  await n.tab("more"); const mrow = n.$('[data-app="maint"]');
  check(!!mrow, "More has Maintenance Days");
  if (mrow) {
    await n.click(mrow, 80); const sat = n.w.document.querySelector('#sheetbody [data-md="6"]'); sat.click(); await tick(20); n.w.document.getElementById("mdsave").click(); await tick(150);
    check(/Maintenance Days: Sat/.test(n.toast()), `saved (${n.toast()})`);
    const m = seen(n);
    const days = [...new Set(m.sched.map((x) => x.split(":")[0]))];
    say("care days without:", J(plain.sched)); say("care days with Maintenance Days on:", J(m.sched));
    const f0 = firsts(plain.sched), f1 = firsts(m.sched);
    for (const [k, dt] of Object.entries(f1)) { const was = f0[k]; check(dt === was || dow(dt) === 6, `${k}: next due ${was} -> ${dt} (${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow(dt)]})`); }
    const rem = n.w.IsoApp.remPlan().map((x) => `${x.schedule.at.toISOString().slice(0, 10)}`);
    say("reminders on:", rem.join(","));
    await n.tab("more"); await n.click('[data-app="maint"]', 80); n.w.document.querySelector('#sheetbody [data-md="6"]').click(); await tick(20); n.w.document.getElementById("mdsave").click(); await tick(150);
    check(J(seen(n).sched) === J(plain.sched), `Maintenance Days off: every care day back (${n.toast()})`, `${J(plain.sched)}\n   -> ${J(seen(n).sched)}`);
  }
  // ---- line checks on carried-over bins ----
  const card = n.card, cnt = (bn) => String((n.bins().find((x) => x.name === bn) || { d: {} }).d.count);
  const buy = async (into, what, should) => {
    for (let i = 0; i < 3 && n.$("#close"); i++) await n.click("#close");
    const c0 = cnt(into), cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived));
    await cfg.onSubmit({ what, price: "10", cat: "Isopods", forVal: into, qty: 3, note: "", date: "2026-12-10", seller: "", platform: "" }); await tick(150);
    const went = cnt(into) !== c0;
    check(went === should, `Purchase 3 "${what}" into ${into}: ${went ? "added" : "refused"} (${n.toast()}) ${c0} → ${cnt(into)}`);
  };
  await buy("Dairy Cow", "Orange Dairy Cow", false);
  await buy("Dairy Cow", "Cubaris", false);
  await buy("Dairy Cow", "Rubber Ducky", false);
  await buy("Dairy Cow", "Dairy Cow", true);
  const split = async (from, into, should) => {
    for (let i = 0; i < 3 && n.$("#close"); i++) await n.click("#close");
    const c0 = cnt(into); const r = await card._split(card._model().bins.find((b) => b.summary === from), "2", into, "", "", "2026-12-10"); await tick(120);
    const went = cnt(into) !== c0;
    check(went === should, `Split 2 ${from} into ${into}: ${went ? "split" : "refused"} (${(r && (r.error || r.why)) || n.toast()})`);
  };
  await split("Dairy Cow", "Rubber Ducky", false);
  await split("Dairy Cow", "Dairy Cow #2", true);
  // ---- Mixed Bin on a carried-over bin: Edit Bin → Mixed; then any species goes in, and its animals only into Mixed ----
  for (let i = 0; i < 3 && n.$("#close"); i++) await n.click("#close");
  await n.tab("colonies"); await n.click('[data-open="Powder Blue"]', 80);
  let eb = n.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await n.click(eb, 80);
  if (n.$("#ed_mixed")) { const mx = n.$("#ed_mixed"); mx.checked = true; mx.dispatchEvent(new n.w.Event("change", { bubbles: true })); n.type("#ed_name", "Cleanup Crew"); }
  await n.click("#edsave", 200);
  const cc = (n.bins().find((x) => x.name === "Cleanup Crew") || { d: {} }).d;
  check(cc.mixed === true, `Powder Blue made a Mixed Bin named Cleanup Crew (${n.toast()})`, J(cc));
  if (cc.mixed) { await buy("Cleanup Crew", "Rubber Ducky", true); await split("Cleanup Crew", "Dairy Cow", false); await split("Dairy Cow", "Cleanup Crew", true); }
  check(!n.w.__errs || !n.w.__errs.length, "no page error after all of that");
  // ---- the old backup restored into main ----
  if (bkTxt) {
    const f = await NB.boot({ freeColonies: 50, now: "2026-12-10T12:00:00" });
    try { await f.w.IsoApp.restore(bkTxt); } catch (e) { say("restore:", e.message); }
    await tick(300); const go = f.w.document.getElementById("rgo"); if (go) { go.click(); await tick(500); }
    const noUid = (fl) => Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, /^fishroom\/(tanks|log|supplies|deleted)\.json$/.test(k) ? J(P(v).map(({ uid, ...x }) => x)) : v]));
    const dd = diff(noUid(files), noUid(keep(f.files))).filter((x) => !/^deleted/.test(x));
    check(!dd.length, `the old backup restores in main unchanged (${f.toast()})`, dd.slice(0, 3).join("\n"));
  } else say("(no backup function in the old build)");
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(OUT, "out", `leaf-upgrade-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", `leaf-upgrade-${TAG}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
