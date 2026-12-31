// D9 part U step 5, Leaflitter: two phones on the owner's Home Assistant lists, one on the first release build (OLD,
// default OUT/old-room = 3541799, the first Play release build, as the owner's test build with its link) and one on main,
// through each one's own link (7 taps on the build line, sign-in, first sync's plan) and one pretend Home Assistant
// (main's test/roomlink-ha.js). Each phone boots with its own test/iso-boot.js and its own link parts.
//   A. one after the other: main writes the new things (Line / Generation / Selected For, a Mixed Bin, Keep Exact Date, a
//      food on a Protein entry, shipping and DOA on a sale); syncs; the old phone syncs, shows them, then does ordinary
//      things on those records (quick care on the lined bin, Edit Bin notes on the Mixed one, Edit Entry on the sale, a
//      split, a sale); syncs; main syncs: nothing may be gone
//   B. at the same time: both in sync; main sets a Line on a bin; the old phone (not synced yet) logs a quick care on the
//      same bin; then main syncs first and the old phone second (and the other order)
//   REPO=<main> OLD=<old checkout> node leaf-twophones.js     (output OUT/out/leaf-twophones-<old folder>.txt)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w"), OUT = path.resolve(__dirname, "..");
const OLD = path.resolve(process.env.OLD || path.join(OUT, "old-room")), TAG = path.basename(OLD);
const NB = require(path.join(__dirname, "iso-kit.js"))(REPO), OB = require(path.join(__dirname, "iso-kit.js"))(OLD);
const HA = require(path.join(REPO, "test/roomlink-ha.js"));
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } }, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const until = async (fn, what, ms = 6000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await tick(20); } };
const linkOf = (root) => ["app/www/haauth.js", "app/www/sync.js", "apps/shared/roomlink.js", "apps/isopod/link/isolink.js"].map((p) => fs.readFileSync(path.join(root, p), "utf8")).join("\n;\n");
const LK = { old: linkOf(OLD), main: linkOf(REPO) };
const E = { tanks: "todo.isopods", log: "todo.isopod_log", supplies: "todo.isopod_supplies", deleted: "todo.isopod_deleted" };
function world() { const data = Object.fromEntries(Object.values(E).map((e) => [e, []])); const ha = HA.make({ get: (e) => data[e], put: (e, a) => { data[e] = a; } }, { redirect: "app.onemoretank.isopods://auth-callback", pagesUp: true }); return { data, ha }; }
// a phone: boot (its own iso-boot), plugins and link, sign in once (later boots keep the sign-in in its plug)
async function phone(which, W, files, now, plug) {
  const B = which === "old" ? OB : NB;
  const t = await B.boot({ files: { ...files }, freeColonies: 50, now });
  const { w } = t, P0 = w.Capacitor.Plugins, add0 = P0.App.addListener;
  P0.App.addListener = (ev, fn) => { plug.App.addListener(ev, fn); return add0.call(P0.App, ev, fn); };
  P0.App.getLaunchUrl = async () => null;
  Object.assign(P0, { Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin });
  w.WebSocket = W.ha.WS; w.eval(LK[which]); w.IsoApp.loadLink(); await tick(120);
  t.link = () => w.IsoApp.link; t.which = which;
  return t;
}
async function signIn(t, W, plug) {
  await t.tab("more"); for (let i = 0; i < 7; i++) await t.click("#isover", 20);
  await until(() => t.link().isOwner() && t.$("#rl_card"), `${t.which}: link shown`);
  const u = t.$("#rl_url"); u.value = "https://stephen.ui.nabu.casa/lovelace/isopods"; u.dispatchEvent(new t.w.Event("input", { bubbles: true, composed: true }));
  const n0 = plug.opened.length; await t.click('[data-link="signin"]'); await tick(40);
  const au = new URL(plug.opened[n0]);
  await plug.callback(`app.onemoretank.isopods://auth-callback?code=${W.ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => t.link().state.plan || (!t.link().state.busy && t.link().signedIn), `${t.which}: plan`);
  if (t.link().state.plan) { await t.tab("more"); await t.click('[data-link="plango"]'); }
  await until(() => !t.link().state.busy && !t.link().state.plan, `${t.which}: first sync`);
  say(`  ⇄ ${t.which} signed in, first sync: ${t.toast()}`);
}
async function sync(t) {
  await until(() => t.link().signedIn && !t.link().state.busy, `${t.which}: link ready`, 8000).catch(() => {});
  let r = null; for (let i = 0; i < 20 && !r; i++) { r = await t.link().sync({ manual: true }); if (!r) await tick(150); }
  if (r && r.status === "review") { await t.tab("more"); await t.click('[data-link="plango"]'); await until(() => !t.link().state.busy && !t.link().state.plan, `${t.which}: plan OK`); r = { status: "review→ok" }; }
  say(`  ⇄ ${t.which} Sync Now: ${r && r.status} · ${t.toast()}`);
  return r;
}
const keep = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("fishroom/") && !/before-|journal/.test(k)));
const bin = (t, n) => { const x = t.w.IsoApp.store.lists.tanks.find((y) => y.summary === n); return x ? P(x.description) : null; };
const haBin = (W, n) => { const x = W.data[E.tanks].find((y) => y.summary === n); return x ? P(x.description) : null; };
async function patch(t, eid, match, p) { const c = t.card; const it = c._items(eid).find((x) => match(x, P(x.description))); if (!it) throw new Error(`no record in ${eid}`); await c._hass.callService("todo", "update_item", { entity_id: eid, item: it.uid, description: J(c._stamp(eid, { ...P(it.description), ...p })) }); await tick(60); }
const openEdit = async (t, name) => { for (let i = 0; i < 3 && t.$("#close"); i++) await t.click("#close"); await t.tab("colonies").catch(() => {}); await t.click(`[data-open="${name}"]`, 80); const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); if (eb) await t.click(eb, 80); else { const c = t.card, b = c._model().bins.find((x) => x.summary === name); Object.assign(c._state, { editing: b.summary, edBase: { uid: b.uid, desc: (c._items(E.tanks).find((x) => x.uid === b.uid) || {}).description || "{}" } }); c._render(); await tick(80); } };
(async () => {
  say(`# Step 5 Leaflitter: old phone ${TAG} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim()}) and main, one Home Assistant`);
  // ================= A =================
  let W = world(); const pO = HA.plugins(W.ha), pN = HA.plugins(W.ha);
  let O = await phone("old", W, {}, "2026-12-10T09:00:00", pO);
  for (const [sp, n] of [["Dairy Cow", 60], ["Rubber Ducky", 30], ["Powder Blue", 40]]) { const r = await O.card._script("isopod_add", { species: sp, count: String(n) }); if (!r.ok) throw new Error(J(r)); }
  await O.card._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "10", price: "60", buyer: "Sam" });
  await O.card._script("isopod_log", { species: "Dairy Cow", event: "Protein" }); await tick(80);
  await signIn(O, W, pO);
  let N = await phone("main", W, {}, "2026-12-10T10:00:00", pN);
  await signIn(N, W, pN);
  check(N.w.IsoApp.store.lists.tanks.length === 3, "main got the old phone's bins");
  // main writes the new things, through Edit Bin's own form and the card's save path
  await openEdit(N, "Dairy Cow"); N.type("#ed_line", "line a"); N.type("#ed_gen", "f2"); N.type("#ed_selFor", "High White"); N.type("#ed_lineFrom", "Bug Barn"); await N.click("#edsave", 200); say("main: Edit Bin Dairy Cow → Line:", N.toast());
  await openEdit(N, "Powder Blue"); if (N.$("#ed_mixed")) { N.$("#ed_mixed").checked = true; N.$("#ed_mixed").dispatchEvent(new N.w.Event("change", { bubbles: true })); } N.type("#ed_name", "Cleanup Crew"); await N.click("#edsave", 200); say("main: Powder Blue → Mixed Bin Cleanup Crew:", N.toast());
  await patch(N, E.tanks, (x) => x.summary === "Rubber Ducky", { maintExact: true });
  await patch(N, E.log, (x, d) => d.event === "Protein" || /Protein/.test(x.summary), { what: "Shrimp Pellets" });
  await patch(N, E.log, (x) => /Sold/i.test(x.summary), { ship: { date: "2026-12-10", carrier: "USPS", track: "9400 1000" }, doa: { date: "2026-12-12", n: 2, refund: 12 } });
  const NEW = (lists) => { const B = (n) => { const x = lists.tanks.find((y) => y.summary === n); return x ? P(x.description) : {}; }; const L = lists.log.map((x) => P(x.description));
    const dc = B("Dairy Cow"), cc = B("Cleanup Crew"), rd = B("Rubber Ducky"), sale = L.find((x) => x.ship) || {}, pro = L.find((x) => x.what === "Shrimp Pellets") || {};
    return { line: [dc.line, dc.gen, dc.selFor, dc.lineFrom].join("|"), mixed: cc.mixed === true, maintExact: rd.maintExact === true, food: pro.what || "", ship: J(sale.ship), doa: J(sale.doa) }; };
  const nl = () => N.w.IsoApp.store.lists, ol = () => O.w.IsoApp.store.lists, hl = () => ({ tanks: W.data[E.tanks], log: W.data[E.log] });
  const want = NEW(nl()); say("main's new things:", J(want));
  await sync(N);
  check(J(NEW(hl())) === J(want), "Home Assistant holds them as main wrote them", J(NEW(hl())));
  O = await phone("old", W, keep(O.files), "2026-12-10T11:00:00", pO);
  await sync(O);
  check(J(NEW(ol())) === J(want), "the old phone holds them as they came", J(NEW(ol())));
  for (const tb of ["today", "colonies", "log", "money", "more"]) await O.tab(tb).catch(() => {});
  check(!O.w.__errs || !O.w.__errs.length, "the old phone shows them with no page error");
  // ordinary things on the old phone, on those very records
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`old: ${n}: ${O.toast()}`); } catch (e) { steps.push(`old: ${n}: ERR ${e.message}`); } };
  await step("Dairy Cow: quick care (first quick button)", async () => { for (let i = 0; i < 3 && O.$("#close"); i++) await O.click("#close"); await O.tab("colonies").catch(() => {}); await O.click('[data-open="Dairy Cow"]', 80); await O.click(O.$$("[data-q]")[0], 120); });
  await step("Edit Bin Cleanup Crew: notes", async () => { await openEdit(O, "Cleanup Crew"); O.type("#ed_notes", "old phone note"); await O.click("#edsave", 200); });
  await step("Edit Bin Rubber Ducky: count 20 → 22", async () => { await openEdit(O, "Rubber Ducky"); O.type("#ed_count", "22"); await O.click("#edsave", 200); });
  await step("Split 5 Dairy Cow into a new bin Dairy Cow #2", async () => { const r = await O.card._split(O.card._model().bins.find((b) => b.summary === "Dairy Cow"), "5", "\u0001new", "Dairy Cow #2", "", "2026-12-10"); if (r && r.ok === false) throw new Error(J(r)); });
  await step("Split 3 Dairy Cow into Cleanup Crew (an old phone has no Mixed Bin check)", async () => { const r = await O.card._split(O.card._model().bins.find((b) => b.summary === "Dairy Cow"), "3", "Cleanup Crew", "", "", "2026-12-10"); if (r && r.ok === false) throw new Error(J(r)); });
  await step("Split 3 Rubber Ducky into Dairy Cow #2 (another species into a lined bin)", async () => { const r = await O.card._split(O.card._model().bins.find((b) => b.summary === "Rubber Ducky"), "3", "Dairy Cow #2", "", "", "2026-12-10"); if (r && r.ok === false) throw new Error(J(r)); });
  await step("Purchase 4 Orange Dairy Cow into Dairy Cow", async () => { const cfg = O.card._purchaseCfg(O.card._model().bins.filter((b) => !b._d.archived)); await cfg.onSubmit({ what: "Orange Dairy Cow", price: "10", cat: "Isopods", forVal: "Dairy Cow", qty: 4, note: "", date: "2026-12-10", seller: "", platform: "" }); await tick(150); });
  for (const s of steps) say(s);
  say("old phone after its edits:", J(NEW(ol())), "| bins", ol().tanks.map((x) => `${x.summary}=${P(x.description).count}${P(x.description).line ? `[${P(x.description).line}]` : ""}`).join(","));
  await sync(O);
  N = await phone("main", W, keep(N.files), "2026-12-10T12:00:00", pN);
  await sync(N); await sync(O); await sync(N);
  // R6: main checks the lines after a sync (IsoApp.syncLineCheck, 2.5 s after the link's change; test3230)
  if (N.w.IsoApp.syncLineCheck) {
    await tick(3000);
    const warned = (() => { try { return JSON.parse(N.w.localStorage.getItem("isopod/lineWarned") || "[]"); } catch (e) { return []; } })();
    const iss = N.w.IsoApp.lineIssues(nl().tanks, nl().log).map((x) => `${x.kind}:${x.bin}:${x.what || ""}`);
    say(`R6: main's line check after the sync: issues ${J(iss)}; warned once in a toast: ${J(warned)}`);
    check(warned.length > 0 && iss.length > 0, "R6: main names the old phone's line mixing after the sync (⚠️ toast)", J({ iss, warned }));
  }
  const got = NEW(nl());
  for (const k of Object.keys(want)) check(J(got[k]) === J(want[k]), `main still has ${k} (${String(J(got[k])).slice(0, 100)})`, `${J(want[k])}\n   -> ${J(got[k])}`);
  check(P((nl().tanks.find((x) => x.summary === "Cleanup Crew") || {}).description || "{}").notes === "old phone note", "main has the old phone's note");
  // what the old phone's line-mixing did on main: main's own checks are skipped by an old phone; does main say so?
  const dc2 = P((nl().tanks.find((x) => x.summary === "Dairy Cow #2") || {}).description || "{}"), dcm = P((nl().tanks.find((x) => x.summary === "Dairy Cow") || {}).description || "{}");
  say(`main after the old phone's splits and purchase: Dairy Cow ${J({ count: dcm.count, line: dcm.line })}, Dairy Cow #2 ${J({ count: dc2.count, line: dc2.line, parent: dc2.parent })}`);
  await N.tab("colonies"); const ntext = N.sr().textContent;
  check(!N.w.__errs || !N.w.__errs.length, "no page error on main");
  const flat = (L) => ["tanks", "log", "supplies"].map((n) => (L[n] || []).map((x) => J([x.summary, P(x.description)])).sort().join("\n")).join("\n--\n");
  check(flat(nl()) === flat(ol()), "both phones hold the same records at the end of A");

  // ================= B: at the same time =================
  for (const order of [["main", "old"], ["old", "main"]]) {
    W = world(); const qO = HA.plugins(W.ha), qN = HA.plugins(W.ha);
    let o2 = await phone("old", W, {}, "2026-12-11T09:00:00", qO);
    await o2.card._script("isopod_add", { species: "Zebra", count: "50" }); await tick(80);
    await signIn(o2, W, qO);
    let n2 = await phone("main", W, {}, "2026-12-11T09:05:00", qN); await signIn(n2, W, qN);
    // main: Line A on Zebra (Edit Bin); the old phone, a minute later and not synced: a quick care on Zebra
    n2 = await phone("main", W, keep(n2.files), "2026-12-11T10:00:00", qN);
    await openEdit(n2, "Zebra"); n2.type("#ed_line", "Line A"); n2.type("#ed_gen", "F1"); await n2.click("#edsave", 200);
    o2 = await phone("old", W, keep(o2.files), "2026-12-11T10:01:00", qO);
    await o2.tab("colonies").catch(() => {}); await o2.click('[data-open="Zebra"]', 80); await o2.click(o2.$$("[data-q]")[0], 120); const careTxt = o2.toast();
    const A1 = order[0] === "main" ? n2 : o2, A2 = order[0] === "main" ? o2 : n2;
    await sync(A1); await sync(A2); await sync(A1); await sync(A2);
    const nz = P((n2.w.IsoApp.store.lists.tanks.find((x) => x.summary === "Zebra") || {}).description || "{}"), hz = haBin(W, "Zebra") || {}, oz = P((o2.w.IsoApp.store.lists.tanks.find((x) => x.summary === "Zebra") || {}).description || "{}");
    say(`B (${order[0]} syncs first): main set Line A / F1; old: ${careTxt}. After: main ${J({ line: nz.line, gen: nz.gen, last_care: nz.last_care })} · HA ${J({ line: hz.line, last_care: hz.last_care })} · old ${J({ line: oz.line, last_care: oz.last_care })}`);
    check(nz.line === "Line A" && nz.gen === "F1" && hz.line === "Line A", `B, ${order[0]} syncs first: main's Line A / F1 survives the old phone's care on the same bin`, J({ main: nz, ha: hz }));
    check(nz.last_care === oz.last_care && !!nz.last_care, `B, ${order[0]} syncs first: the old phone's care is kept too (${nz.last_care})`);
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", `leaf-twophones-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", `leaf-twophones-${TAG}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
