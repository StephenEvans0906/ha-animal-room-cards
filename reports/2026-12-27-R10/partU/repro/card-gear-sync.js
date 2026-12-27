// R10 part U (2): a gear rename or swap made on the Reptiles card syncs into Corkbark with nothing lost.
// One pretend Home Assistant (test/roomlink-ha.js) whose lists ARE the card's data, so the card (card-rig.js, its stand-in
// scripts or use_logic = the script copy) and main's Corkbark (signed in, as the owner's test build) see one HA.
// Seed in HA: Rex with four gear pieces as the card / chat writes them (kind, note, brand, id, text Every, a fourth piece)
// and ✓ entries logged after the stored Last; Gus with a piece Corkbark made (no kind). The phone signs in and syncs; then
// for each card edit: card Edit → change → Save; phone Sync Now; check (a) the phone holds what HA holds byte for byte,
// (b) only the intended fields changed, (c) Corkbark and the card show the same gear rows (status, days, verb, colour),
// (d) the phone's Edit Animal saved with no change says No Changes and writes nothing, (e) a ✓ on the phone under the new
// name reaches the card. Edits: rename in place after a ✓ (Thermostat → Thermostat Probe), swap two names (Heat Mat ↔ UVB
// Tube), rename onto another row's name (refused), rename a no-kind piece (Gus Cork Hide), rename a text-Every piece
// (Screen Clean "2 weeks"), a case-only rename, and a rename while the phone ✓s a care on the same animal (offline).
//   REPO=<main> [PHONE=<older checkout as the Corkbark phone>] node card-gear-sync.js
//   (output OUT/out/card-gear-sync.txt, or card-gear-sync-<PHONE folder>.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const { J, P, sleep } = C;
const HA = require(path.join(C.REPO, "test/roomlink-ha.js"));
const OUT = path.resolve(__dirname, "..");
const PHONE = path.resolve(process.env.PHONE || C.REPO), TAGP = process.env.PHONE ? "-" + path.basename(PHONE) : "";
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const until = async (fn, what, ms = 8000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };
const sk = (d, n = 0) => Date.parse(d + "T09:00:00-07:00") + n;
const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
const REX = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", care: { water: 3 }, careSet: { water: "2026-12-01" }, updated: 1, v: 1, gear: [
  { id: "g-th", name: "Thermostat", kind: "heat", every: 30, last: "2026-11-01", note: "Herpstat", brand: "Spyder Robotics" },
  { id: "g-hm", name: "Heat Mat", kind: "heat", every: 60, last: "2026-11-20", note: "under tub" },
  { id: "g-uv", name: "UVB Tube", kind: "uvb", every: 180, last: "2026-08-01", brand: "Arcadia" },
  { id: "g-sp", name: "Spare Lamp", kind: "heat", every: 30, last: "2026-12-01" }] };
const GUS = { id: "gus", name: "Gus", species: "Leopard Gecko", feedDays: 7, acquired: "2025-01-01", updated: 1, v: 1, gear: [
  { name: "Cork Hide", every: 90, last: "2026-10-01" }, { name: "Screen Clean", every: "2 weeks", last: "12/01/2026", note: "chat" }] };
const gLog = (uid, an, what, date, n) => ({ uid, summary: `${date} · ${an.name} · Gear · ${what}`, status: "needs_action", description: J({ id: uid, animalId: an.id, type: "gear", what, date, sortKey: sk(date, n), ts: sk(date, n), updated: sk(date, n), v: 1 }) });
const store = {
  [E.animals]: [{ uid: "a1", summary: "Rex", status: "needs_action", description: J(REX) }, { uid: "a2", summary: "Gus", status: "needs_action", description: J(GUS) }],
  [E.log]: [gLog("l1", REX, "Thermostat", "2026-12-15", 1), gLog("l2", REX, "UVB Tube", "2026-12-10", 2), gLog("l3", REX, "Heat Mat", "2026-12-05", 3)],
  [E.freezer]: [], [E.supplies]: [], [E.deleted]: [] };
const ha = HA.make({ get: (x) => store[x], put: (x, a) => { store[x] = a; } }, { redirect: "app.onemoretank.reptiles://auth-callback" });
const haA = (nm) => { const it = store[E.animals].find((x) => x.summary === nm); return it ? P(it.description) : null; };
const phA = (h, nm) => (C.recs(C.keepStore(h), "animals").find((x) => x.s === nm) || {}).d || null;
const gdiff = (a, b) => { const r = []; const n = Math.max((a || []).length, (b || []).length); for (let i = 0; i < n; i++) { const x = (a || [])[i] || {}, y = (b || [])[i] || {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[k]) !== J(y[k])) r.push(`row ${i} ${k}: ${J(x[k])} -> ${J(y[k])}`); } return r; };
// the card on HA's lists as they are now; fn(r) does the edit; HA's lists take what the card wrote
async function onCard(cfg, nm, fn) {
  const r = rig.make({ [E.animals]: store[E.animals].map((x) => ({ ...x })), [E.log]: store[E.log].map((x) => ({ ...x })) }, { now: Date.parse("2026-12-21T19:00:00Z"), config: cfg }); await r.ready();
  const uid = store[E.animals].find((x) => x.summary === nm).uid;
  await r.click(`[data-open='${uid}']`); await r.click("#editbtn");
  const t0 = r.toasts.length; await fn(r); await r.click("#edsave", 150);
  const msg = r.toasts.slice(t0).map((x) => x.message).join(" | ");
  store[E.animals] = r.data[E.animals].map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x.description }));
  store[E.log] = r.data[E.log].map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x.description }));
  return msg;
}
const cardRows = async (nm) => {
  const r = rig.make({ [E.animals]: store[E.animals].map((x) => ({ ...x })), [E.log]: store[E.log].map((x) => ({ ...x })) }, { now: Date.parse("2026-12-21T19:00:00Z") }); await r.ready();
  const a = r.card._model().animals.find((x) => x.name === nm); const div = r.w.document.createElement("div"); div.innerHTML = r.card._careHtml(a);
  return [...div.querySelectorAll(".kv.care")].filter((k) => k.querySelector("[data-gear]")).map((k) => { const b = k.querySelector(".duebig"), s = b && b.nextElementSibling; return `${sq(k.firstElementChild.textContent).replace(/^\S+\s/, "")}: ${sq(b && b.textContent)} · ${sq(s && s.textContent)} [${b ? (/late|neg/.test(b.className) ? "late" : /warn/.test(b.className) ? "warn" : "plain") : "-"}]`; });
};
const appRows = async (h, nm) => { await h.openAnimal(nm); return h.$$(".trow").filter((r) => r.querySelector('[data-act="gearrep"]')).map((r) => { const d = r.querySelector(".tdue"); return `${sq(r.querySelector(".tn").textContent)}: ${sq(d && d.textContent).replace(/ \(Maintenance Day\)$/, "")} · ${sq((r.querySelector(".tx") || {}).textContent)} [${d ? d.classList.contains("late") ? "late" : d.classList.contains("warn") ? "warn" : "plain" : "-"}]`; }); };

(async () => {
  say(`# R10 part U: gear renames / swaps on the Reptiles card (${C.REPO}), synced into Corkbark (${PHONE})`);
  const NOW = Date.parse("2026-12-21T12:00:00");
  const plug = HA.plugins(ha);
  let N = await C.boot(PHONE, {}, NOW, { ha, plug });
  const link = () => N.w.__reptile.link;
  const signIn = async () => {
    await N.tab("more"); for (let k = 0; k < 7; k++) await N.click('[data-act="buildline"]', 30);
    await until(() => link().isOwner() && N.$("#rl_card"), "link shown");
    const u = N.$("#rl_url"); u.value = "stephen.ui.nabu.casa"; u.dispatchEvent(new N.w.Event("input", { bubbles: true }));
    const n0 = plug.opened.length; await N.click('[data-link="signin"]', 60); const au = new URL(plug.opened[n0]);
    await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
    await until(() => link().state.plan || (!link().state.busy && link().signedIn), "plan");
    if (link().state.plan) { await N.tab("more"); if (!N.$('[data-link="plango"]')) await N.click('[data-act="more:sync"]', 60); await N.click('[data-link="plango"]', 60); }
    await until(() => !link().state.busy && !link().state.plan, "first sync");
  };
  const sync = async (who = "phone") => { await until(() => link().signedIn && !link().state.busy, "ready").catch(() => {}); let r = null; for (let k = 0; k < 20 && !r; k++) { r = await link().sync({ manual: true }); if (!r) await sleep(150); } if (r && r.status === "review") { await N.tab("more"); if (!N.$('[data-link="plango"]')) await N.click('[data-act="more:sync"]', 60); const go = N.$('[data-link="plango"]'); if (go) { go.click(); await until(() => !link().state.busy && !link().state.plan, "plan OK"); } } say(`  ⇄ ${who} Sync Now: ${r && r.status} · ${J(N.toast())}`); return r; };
  await signIn();
  check(J(phA(N, "Rex")) === J(haA("Rex")) && J(phA(N, "Gus")) === J(haA("Gus")), "first sync: the phone holds Rex and Gus exactly as Home Assistant does", `${J(phA(N, "Rex"))}\n${J(haA("Rex"))}`);
  { const r = rig.make({ [E.animals]: store[E.animals].map((x) => ({ ...x })), [E.log]: store[E.log].map((x) => ({ ...x })) }, { now: Date.parse("2026-12-21T19:00:00Z") }); await r.ready();
    const a = r.card._model().animals.find((x) => x.name === "Rex"); const div = r.w.document.createElement("div"); div.innerHTML = r.card._careHtml(a);
    await r.click("[data-open='a1']"); await r.click("#editbtn"); const ed = r.modal();
    check(/1 more gear piece is saved but not shown here/.test(div.textContent) && /1 more gear piece is saved but not shown here/.test(ed), "the card names Rex's fourth gear piece (Spare Lamp) on the page and in Edit (R9 #6)"); }
  // agreement before any edit
  for (const nm of ["Rex", "Gus"]) { const a = await appRows(N, nm), c = await cardRows(nm); say(`  ${nm} Corkbark: ${J(a)}`); say(`  ${nm} card:     ${J(c)}`); check(J(a) === J(c), `${nm}: Corkbark and the card show the same gear rows before any edit`); }
  const step = async (label, cfg, nm, fn, expectGear, extra = {}) => {
    say(`\n## ${label} (${cfg.use_logic ? "script copy" : "stand-in scripts"})`);
    const b = haA(nm), msg = await onCard(cfg, nm, fn), a = haA(nm);
    say(`  card: ${J(msg)}`); const gd = gdiff(b.gear, a.gear); say(`  HA gear changes: ${J(gd)}`);
    const other = Object.keys({ ...b, ...a }).filter((k) => !["updated", "v", "gear", "fat"].includes(k) && J(b[k]) !== J(a[k]));
    if (expectGear) check(J(a.gear) === J(expectGear(b.gear)) && !other.length, `${label}: Home Assistant holds the expected gear and nothing else changed`, `want ${J(expectGear(b.gear))}\n got  ${J(a.gear)}\n other ${J(other)}`);
    if (extra.refused) check(extra.refused.test(msg) && J(a) === J(b), `${label}: refused, nothing written (${J(msg)})`);
    await sync();
    check(J(phA(N, nm)) === J(haA(nm)), `${label}: after Sync Now the phone holds ${nm} exactly as Home Assistant does`, `phone ${J(phA(N, nm))}\nHA    ${J(haA(nm))}`);
    const ar = await appRows(N, nm), cr = await cardRows(nm); say(`  Corkbark: ${J(ar)}`); say(`  card:     ${J(cr)}`);
    check(J(ar) === J(cr), `${label}: Corkbark and the card show the same gear rows`);
    const st0 = C.keepStore(N); await N.openAnimal(nm); await N.click('[data-act="editanimal"]', 80); await N.click('#sheethost [data-act="save"]', 150);
    const dd = C.diff(st0, C.keepStore(N)); check(!dd.length, `${label}: Corkbark Edit Animal ${nm} saved with no change writes nothing (${J(N.toast())})`, dd.join("\n"));
    const mt = N.$("#sheethost [data-act='close']"); if (mt) { mt.click(); await sleep(30); }
    return { b, a };
  };
  for (const cfg of [{}, { use_logic: true }]) {
    // reset HA and phone to the seed for each card config
    if (cfg.use_logic) {
      say("\n# again with the card's use_logic (the script copy); Home Assistant reset to the seed, the phone syncs it in");
      // put the seed back as a newer edit so the phone takes it
      const t = Date.parse("2026-12-21T12:30:00");
      store[E.animals] = [{ uid: "a1", summary: "Rex", status: "needs_action", description: J({ ...REX, updated: t }) }, { uid: "a2", summary: "Gus", status: "needs_action", description: J({ ...GUS, updated: t }) }];
      store[E.log] = store[E.log].filter((x) => ["l1", "l2", "l3"].includes(x.uid));
      await sync();
      check(J(phA(N, "Rex")) === J(haA("Rex")), "reset: the phone holds the seed again");
    }
    const ren = (i, to) => (g) => g.map((x, k) => (k === i ? { ...x, name: to, ...(i === 0 && to === "Thermostat Probe" ? { last: "2026-12-15" } : {}) } : x));
    await step("1. Rex: rename Thermostat → Thermostat Probe (✓ Dec 15 since its stored Last Nov 1)", cfg, "Rex", (r) => r.set("ed_gname_0", "Thermostat Probe"), ren(0, "Thermostat Probe"));
    await step("2. Rex: swap Heat Mat ↔ UVB Tube (names typed in each other's row)", cfg, "Rex", (r) => { r.set("ed_gname_1", "UVB Tube"); r.set("ed_gname_2", "Heat Mat"); }, (g) => [g[0], g[2], g[1], g[3]]);
    await step("3. Rex: rename Thermostat Probe onto Spare Lamp (the 4th, hidden piece's name)", cfg, "Rex", (r) => r.set("ed_gname_0", "Spare Lamp"), null, { refused: /Already In The Gear List/ });
    await step("4. Gus: rename Cork Hide (no kind, made in Corkbark) → Cork Hide XL", cfg, "Gus", (r) => r.set("ed_gname_0", "Cork Hide XL"), ren(0, "Cork Hide XL"));
    await step("5. Gus: rename Screen Clean (Every \"2 weeks\", Last \"12/01/2026\") → Screen Wipe", cfg, "Gus", (r) => r.set("ed_gname_1", "Screen Wipe"), ren(1, "Screen Wipe"));
    await step("6. Gus: case-only rename Screen Wipe → screen wipe", cfg, "Gus", (r) => r.set("ed_gname_1", "screen wipe"), null);
    // 7. the phone ✓s the renamed piece; the card reads it
    N.setNow(Date.parse("2026-12-21T13:00:00")); await N.openAnimal("Rex");
    const bt = N.$$('[data-act="gearrep"]').find((x) => x.dataset.g === "Thermostat Probe");
    if (bt) { bt.click(); await sleep(80); const go = N.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } }
    say(`\n## 7. phone ✓ Thermostat Probe: ${J(N.toast())}`); await sync();
    const cr = await cardRows("Rex"), ar = await appRows(N, "Rex"); say(`  Corkbark: ${J(ar)}`); say(`  card:     ${J(cr)}`);
    check(cr.some((x) => /^Thermostat Probe: Due In 30d/.test(x)) && J(ar) === J(cr), "7. the phone's ✓ under the new name reaches the card (Due In 30d), both pages agree");
    // 8. the card renames while the phone, offline, ✓s a care on the same animal; then the phone syncs
    say("\n## 8. card renames Heat Mat → Heat Mat 2 while the phone (not synced yet) ✓s Rex's Water Change");
    N.setNow(Date.parse("2026-12-21T13:20:00")); await N.openAnimal("Rex"); const cb = N.$$('[data-act="caredone"]')[0]; if (cb) { cb.click(); await sleep(80); } say(`  phone care ✓: ${J(N.toast())}`);
    const msg8 = await onCard(cfg, "Rex", (r) => { const i = [0, 1, 2].find((k) => r.$(`ed_gname_${k}`).value === "Heat Mat"); r.set(`ed_gname_${i}`, "Heat Mat 2"); }); say(`  card: ${J(msg8)}`);
    await sync();
    const g8 = (phA(N, "Rex").gear || []).map((x) => x.name), ha8 = (haA("Rex").gear || []).map((x) => x.name);
    check(g8.includes("Heat Mat 2") && ha8.includes("Heat Mat 2"), `8. the card's rename survives the phone's care ✓ on the same animal (phone ${J(g8)}, HA ${J(ha8)})`);
    const careL = C.recs(C.keepStore(N), "log").filter((x) => x.d.type === "care" && x.d.date === "2026-12-21").length;
    check(careL >= 1, `8. the phone's care ✓ is kept too (${careL} care entr${careL === 1 ? "y" : "ies"} today on the phone)`);
  }
  check(!N.errors.length, "no page error on the phone", N.errors.join("\n"));
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", `card-gear-sync${TAGP}.txt`), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + e.stack); fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", `card-gear-sync${TAGP}.txt`), out.join("\n") + "\n"); process.exit(1); });
