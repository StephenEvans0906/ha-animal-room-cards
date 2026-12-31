// R9 part U (2): Corkbark gear with Every blank / 0 and renamed gear, on data an OLD build made, after the R8 fixes.
// For each old build (OLDS = comma list of checkouts, default every OUT/old-* Corkbark build that has gear in its form):
//   1. the old phone (its own sheets) adds "Gus" with gear Cork Hide (Every blank), Heat Mat (Every 0), UVB Tube (every 180),
//      then ✓ the Heat Mat on Dec 12. What Home Assistant's card or chat also writes on a gear row (kind, note) is then put
//      on the stored rows by hand (Cork Hide note "cork round", Heat Mat kind heat + note "Herpstat", UVB Tube kind uvb).
//   2. main opens that phone: nothing rewritten, the gear rows (No Schedule / due), and the Reptiles card on the same items.
//   3. main: Edit Animal saved with no change writes nothing; each piece renamed alone changes only its name (Last, kind,
//      note, Every kept; the Heat Mat keeps its Dec 12 ✓ as Last); the UVB Tube's Every cleared saves as No Schedule.
//   4. the card (main's, its own stand-in scripts and with use_logic: the script copy) renames the Heat Mat and the Cork Hide.
//   5. two phones, one pretend Home Assistant: the old phone makes Gus and signs in; main signs in, renames Heat Mat →
//      Heat Pad and clears the UVB Tube's Every, syncs; the old phone syncs, saves Edit Animal with no change and feeds Gus,
//      syncs; main syncs. Main and Home Assistant must keep Heat Pad's Last / kind / note and every No Schedule row.
//   REPO=<main> [OLDS=<old checkout>,...] node cork-gear-old.js    (output OUT/out/cork-gear-old.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const { J, P, sleep } = C;
const HA = require(path.join(C.REPO, "test/roomlink-ha.js"));
const OUT = path.resolve(__dirname, "..");
const OLDS = (process.env.OLDS || ["old-room", "old-27", "old-r6", "old-r7", "old-r8", "old-r9", "old-r10", "old-fix"].map((t) => path.join(OUT, t)).join(",")).split(",").filter((p) => fs.existsSync(path.join(p, "apps/reptile/www/rapp.js")));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const until = async (fn, what, ms = 6000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };
const GUS = (st) => (C.recs(st, "animals").find((x) => x.s === "Gus") || {}).d || {};
const sheetErr = (h) => sq((h.$("#sheethost .err, #sheethost .sheeterr, #sheethost [role=alert]") || {}).textContent);
// the old phone's own sheets: Add An Animal with three gear rows; if it refuses Every blank / 0, the same with numbers
async function makeGus(h) {
  const tries = [["", "0", "180"], ["", "", "180"], ["60", "90", "180"]];
  for (const ev of tries) {
    await h.tab("animals"); await h.click('[data-act="addanimal"]'); h.fill("a_name", "Gus"); h.fill("a_species", "Leopard Gecko"); h.fill("a_feed", "7");
    ["Cork Hide", "Heat Mat", "UVB Tube"].forEach((n, i) => { h.fill(`a_gear${i}`, n); h.fill(`a_gevery${i}`, ev[i]); });
    await h.click('[data-act="save"]', 100);
    const g = GUS(C.keepStore(h)).gear;
    if (g) return { ev, toast: h.toast(), gear: g };
    const why = sheetErr(h) || h.toast(); await h.click('[data-act="close"]', 40).catch(() => {});
    say(`  old phone refused Every ${J(ev)}: ${J(why)}`);
  }
  return null;
}
async function gearDone(h, name) { await h.openAnimal("Gus"); const b = h.$$('[data-act="gearrep"]').find((x) => x.dataset.g === name); if (!b) throw new Error(`no ✓ for ${name}`); b.click(); await sleep(80); const go = h.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } }
const addHaFields = (st) => {
  const L = P(st["reptileroom/animals.json"]); const it = L.find((x) => x.summary === "Gus"); const d = P(it.description);
  const by = (n) => d.gear.find((g) => g && g.name === n) || {};
  Object.assign(by("Cork Hide"), { note: "cork round" }); Object.assign(by("Heat Mat"), { kind: "heat", note: "Herpstat" }); Object.assign(by("UVB Tube"), { kind: "uvb" });
  it.description = J(d); st["reptileroom/animals.json"] = J(L); return st;
};
const appRows = async (h) => { await h.openAnimal("Gus"); return h.$$(".trow").filter((r) => r.querySelector('[data-act="gearrep"]')).map((r) => { const d = r.querySelector(".tdue"); return `${sq(r.querySelector(".tn").textContent)}: ${sq(d && d.textContent)} · ${sq((r.querySelector(".tx") || {}).textContent)} [${d ? d.className.replace("tdue", "").trim() || "plain" : "-"}]`; }); };
const cardRows = async (st) => {
  const r = rig.make({ "todo.reptiles": P(st["reptileroom/animals.json"]), "todo.reptile_log": P(st["reptileroom/log.json"] || "[]") }, { now: Date.parse("2026-12-21T19:00:00Z") }); await r.ready();
  const a = r.card._model().animals.find((x) => x.name === "Gus"); const div = r.w.document.createElement("div"); div.innerHTML = r.card._careHtml(a);
  return [...div.querySelectorAll(".kv.care")].map((k) => { const b = k.querySelector(".duebig"), s = b && b.nextElementSibling; return `${sq(k.firstElementChild.textContent).replace(/^\S+\s/, "")}: ${sq(b && b.textContent)} · ${sq(s && s.textContent)} [${b ? (/late|neg/.test(b.className) ? "late" : /warn/.test(b.className) ? "warn" : "plain") : "-"}]`; });
};
// one gear row of main's Edit Animal changed, Save: what is stored and what changed beside the change
async function editGear(st, NOW, fn, label) {
  const h = await C.boot(C.REPO, st, NOW); await h.openAnimal("Gus"); await h.click('[data-act="editanimal"]', 80);
  const before = GUS(C.keepStore(h)); fn(h); await h.click('#sheethost [data-act="save"]', 150);
  const after = GUS(C.keepStore(h)), err = sheetErr(h);
  const other = Object.keys({ ...before, ...after }).filter((k) => !["updated", "v", "gear"].includes(k) && J(before[k]) !== J(after[k]));
  return { h, before, after, err, toast: h.toast(), other, label };
}
const gearDiff = (b, a) => { const r = []; const n = Math.max((b || []).length, (a || []).length); for (let i = 0; i < n; i++) { const x = (b || [])[i] || {}, y = (a || [])[i] || {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[k]) !== J(y[k])) r.push(`row ${i} ${k}: ${J(x[k])} -> ${J(y[k])}`); } return r; };

(async () => {
  say(`# R9 part U: Corkbark gear (Every blank / 0, renames) on old builds' data; main ${C.REPO}`);
  const NOW = Date.parse("2026-12-21T12:00:00");
  for (const OLD of OLDS) {
    const TAG = path.basename(OLD), sha = (require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim();
    say(`\n## ${TAG} (${sha})`);
    // ---- 1 ----
    const o = await C.boot(OLD, {}, Date.parse("2026-12-10T09:00:00"));
    const made = await makeGus(o);
    if (!made) { check(false, `${TAG}: the old phone saves Gus with gear`); continue; }
    say(`  old phone: Add An Animal with gear Every ${J(made.ev)}: ${J(made.toast)} · stored gear ${J(made.gear)}`);
    o.setNow(Date.parse("2026-12-12T09:00:00"));
    try { await gearDone(o, "Heat Mat"); say(`  old phone: ✓ Heat Mat on Dec 12: ${J(o.toast())}`); } catch (e) { say(`  old phone: ✓ Heat Mat: ${e.message}`); }
    const st = addHaFields(C.keepStore(o));
    say(`  stored (with the card / chat's kind and note): ${J(GUS(st).gear)}`);
    // ---- 2 ----
    const n = await C.boot(C.REPO, st, NOW);
    check(!n.errors.length, `${TAG}: main starts with no page error`, n.errors.join("\n"));
    const d0 = C.diff(st, C.keepStore(n)); check(!d0.length, `${TAG}: main rewrites nothing at start`, d0.join("\n"));
    const ar = await appRows(n), cr = await cardRows(st);
    say(`  main's gear rows: ${J(ar)}`); say(`  card's gear rows: ${J(cr)}`);
    const noSch = made.ev[0] === "";
    if (noSch) {
      check(ar.some((x) => /^Cork Hide: .*No Schedule/.test(x)) && ar.some((x) => /^Heat Mat: .*No Schedule/.test(x)), `${TAG}: main shows Cork Hide and Heat Mat as No Schedule`);
      check(cr.some((x) => /^Cork Hide: .*No Schedule/.test(x)) && cr.some((x) => /^Heat Mat: .*No Schedule/.test(x)), `${TAG}: the card shows Cork Hide and Heat Mat as No Schedule`);
      check(J(ar) === J(cr), `${TAG}: app and card give the same gear rows word for word`);
    }
    const nm = (x) => x.split(":")[0];
    check(J(ar.map(nm)) === J(cr.map(nm)), `${TAG}: app and card list the same gear rows`);
    // ---- 3 ----
    let e = await editGear(st, NOW, () => {}, "no change");
    const dd = C.diff(st, C.keepStore(e.h)).filter((x) => !/^log new/.test(x));
    check(!dd.length, `${TAG}: Edit Animal → Save with no change writes nothing (${J(e.toast)})`, dd.join("\n"));
    for (const [i, from, to] of [[0, "Cork Hide", "Cork Hide XL"], [1, "Heat Mat", "Heat Pad"], [2, "UVB Tube", "UVB T5"]]) {
      e = await editGear(st, NOW, (h) => h.fill(`a_gear${i}`, to), `rename ${from}`);
      const gd = gearDiff(e.before.gear, e.after.gear), want = [`row ${i} name: ${J(from)} -> ${J(to)}`];
      // (Heat Mat's ✓ was logged under its old name: Corkbark keeps it as the row's Last, which may add last)
      const ok = gd.filter((x) => !(i === 1 && /row 1 last: (null|undefined|"[^"]*") -> "2026-12-12"/.test(x))).join("|") === want.join("|");
      const pageRow = (await appRows(e.h)).find((x) => x.startsWith(to + ":")) || "(no row)";
      check(ok && !e.other.length && !e.err, `${TAG}: rename ${from} → ${to} changes only its name (${J(e.toast)}; page: ${pageRow})`, [...gd, ...e.other, e.err].join("\n"));
      if (i === 1) check(/12/.test(J(e.after.gear[1].last)) || /Dec 12|9d Ago|Replaced 9d|Replaced Dec/.test(pageRow), `${TAG}: the renamed Heat Pad keeps its Dec 12 ✓ as Last (${J(e.after.gear[1].last)})`);
    }
    e = await editGear(st, NOW, (h) => h.fill("a_gevery2", ""), "UVB Every blank");
    check(!e.err && e.after.gear && +e.after.gear[2].every === 0 && gearDiff(e.before.gear, e.after.gear).length <= 1, `${TAG}: the UVB Tube's Every cleared saves as No Schedule (${J(e.toast)}; stored ${J(e.after.gear && e.after.gear[2])})`, e.err);
    // ---- 4: the card ----
    for (const cfg of [{}, { use_logic: true }]) {
      for (const [i, to] of [[1, "Heat Pad"], [0, "Cork Hide XL"]]) {
        const r = rig.make({ "todo.reptiles": P(st["reptileroom/animals.json"]), "todo.reptile_log": P(st["reptileroom/log.json"] || "[]") }, { now: Date.parse("2026-12-21T19:00:00Z"), config: cfg }); await r.ready();
        const uidG = P(st["reptileroom/animals.json"]).find((x) => x.summary === "Gus").uid;
        const b0 = r.animal("Gus").gear; await r.click(`[data-open='${uidG}']`); await r.click("#editbtn"); r.set(`ed_gname_${i}`, to);
        const t0 = r.toasts.length; await r.click("#edsave", 120);
        const gd = gearDiff(b0, r.animal("Gus").gear);
        // (R10: since R9 the card, as Corkbark, keeps the newest ✓ logged under the old name as a renamed row's Last: AGENTS.md
        // "Corkbark R9"; the Heat Mat's Dec 12 ✓ may become its Last)
        const gd2 = gd.filter((x) => !(i === 1 && /row 1 last: (null|undefined|"[^"]*") -> "2026-12-12"/.test(x)));
        check(gd2.length === 1 && /name/.test(gd2[0]), `${TAG}: card (${cfg.use_logic ? "script copy" : "stand-in scripts"}) rename ${b0[i].name} → ${to} changes only its name (${J(r.toasts.slice(t0).map((x) => x.message).join(" | "))})`, gd.join("\n"));
      }
    }
    // ---- 5: two phones ----
    const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
    const data = Object.fromEntries(Object.values(E).map((x) => [x, []]));
    const ha = HA.make({ get: (x) => data[x], put: (x, a) => { data[x] = a; } }, { redirect: "app.onemoretank.reptiles://auth-callback" });
    const signIn = async (h, plug, who) => {
      const link = () => h.w.__reptile.link; if (!link()) throw new Error(`${who}: no link`);
      await h.tab("more"); for (let k = 0; k < 7; k++) await h.click('[data-act="buildline"]', 30);
      await until(() => link().isOwner() && h.$("#rl_card"), `${who}: link shown`);
      const u = h.$("#rl_url"); u.value = "stephen.ui.nabu.casa"; u.dispatchEvent(new h.w.Event("input", { bubbles: true }));
      const n0 = plug.opened.length; await h.click('[data-link="signin"]', 60); const au = new URL(plug.opened[n0]);
      await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
      await until(() => link().state.plan || (!link().state.busy && link().signedIn), `${who}: plan`);
      if (link().state.plan) { await h.tab("more"); if (!h.$('[data-link="plango"]')) await h.click('[data-act="more:sync"]', 60); await h.click('[data-link="plango"]', 60); }
      await until(() => !link().state.busy && !link().state.plan, `${who}: first sync`);
    };
    const sync = async (h, who) => { const link = h.w.__reptile.link; await until(() => link.signedIn && !link.state.busy, `${who}: ready`, 8000).catch(() => {}); let r = null; for (let k = 0; k < 20 && !r; k++) { r = await link.sync({ manual: true }); if (!r) await sleep(150); } if (r && r.status === "review") { await h.tab("more"); if (!h.$('[data-link="plango"]')) await h.click('[data-act="more:sync"]', 60); const go = h.$('[data-link="plango"]'); if (go) { go.click(); await until(() => !link.state.busy && !link.state.plan, `${who}: plan OK`); } } say(`  ⇄ ${who} Sync Now: ${r && r.status} · ${J(h.toast())}`); };
    const haGus = () => { const it = data[E.animals].find((x) => x.summary === "Gus"); return it ? P(it.description) : {}; };
    try {
      const plugO = HA.plugins(ha), plugN = HA.plugins(ha);
      let O = await C.boot(OLD, {}, Date.parse("2026-12-10T09:00:00"), { ha, plug: plugO });
      await makeGus(O); O.setNow(Date.parse("2026-12-12T09:00:00")); await gearDone(O, "Heat Mat").catch(() => {});
      // the kind / note as the card or chat writes them, put on the old phone's copy before its first sync
      { const s2 = addHaFields(C.keepStore(O)); O.w.localStorage.setItem("reptileroom/animals.json", s2["reptileroom/animals.json"]); O = await C.boot(OLD, C.keepStore(O), NOW, { ha, plug: plugO }); }
      await signIn(O, plugO, "old");
      let N = await C.boot(C.REPO, {}, NOW, { ha, plug: plugN }); await signIn(N, plugN, "main");
      await N.openAnimal("Gus"); await N.click('[data-act="editanimal"]', 80); N.fill("a_gear1", "Heat Pad"); N.fill("a_gevery2", ""); await N.click('#sheethost [data-act="save"]', 150);
      say(`  main: rename Heat Mat → Heat Pad and clear UVB Tube's Every: ${J(N.toast())} · ${J(GUS(C.keepStore(N)).gear)}`);
      const want = GUS(C.keepStore(N)).gear;
      await sync(N, "main");
      O = await C.boot(OLD, C.keepStore(O), Date.parse("2026-12-21T13:00:00"), { ha, plug: plugO }); await sync(O, "old");
      check(J(GUS(C.keepStore(O)).gear) === J(want), `${TAG}: the old phone holds main's gear as main wrote it`, `${J(want)}\n   -> ${J(GUS(C.keepStore(O)).gear)}`);
      say(`  old phone's gear rows: ${J(await appRows(O).catch((x) => x.message))}`);
      await O.openAnimal("Gus"); await O.click('[data-act="editanimal"]', 80); await O.click('#sheethost [data-act="save"]', 150); say(`  old: Edit Animal, no change: ${J(O.toast())}`);
      O.setNow(Date.parse("2026-12-21T13:10:00")); await O.openAnimal("Gus"); const qf = O.$('[data-act="quickfeed"]'); if (qf) { qf.click(); await sleep(80); const go = O.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } } say(`  old: fed Gus: ${J(O.toast())}`);
      await sync(O, "old");
      check(J(haGus().gear) === J(want), `${TAG}: Home Assistant still holds main's gear after the old phone's edits`, `${J(want)}\n   -> ${J(haGus().gear)}`);
      N = await C.boot(C.REPO, C.keepStore(N), Date.parse("2026-12-21T14:00:00"), { ha, plug: plugN }); await sync(N, "main");
      check(J(GUS(C.keepStore(N)).gear) === J(want), `${TAG}: main still holds Heat Pad (Last, kind, note) and the No Schedule rows`, `${J(want)}\n   -> ${J(GUS(C.keepStore(N)).gear)}`);
      say(`  main's gear rows after: ${J(await appRows(N))}`);
      check(!N.errors.length && !O.errors.length, `${TAG}: no page error on either phone`, [...N.errors, ...O.errors].join("\n"));
    } catch (x) { check(false, `${TAG}: two phones ran`, x.stack); }
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", "cork-gear-old.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", "cork-gear-old.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
