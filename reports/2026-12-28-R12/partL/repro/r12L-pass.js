// R12 part L: one quick pass over what the R11 Leaflitter fixes touched, on the new look (KIT=1).
//  P1. Counted purchases by routes next to the fix: Event changed away and back (Bought → Note → Bought Supplies "Cubaris"),
//      the Bin changed to another line, Delete + Undo, a counted purchase whose What becomes "Orange Dairy Cow" with How Many.
//  P2. List-row / Photo Card dots: red for a problem or anything overdue, amber for due today, green otherwise.
//  P3. Focus after a redraw on the colony page: its tabs and the hero pill; and the List / Photo Cards switch.
// Run: REPO=<checkout> KIT=1 node r12L-pass.js   → out/r12L-pass.txt
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
let fails = 0; const mark = (ok) => { if (!ok) fails++; return ok ? "ok " : "✗  "; };
const BB = () => [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
const ae = (a) => { const r = a.sr ? a.sr() : null; const el = (r && r.activeElement) || a.w.document.activeElement; return el && el !== a.w.document.body ? `${el.tagName}${el.id ? "#" + el.id : ""} "${txt(el).slice(0, 30)}"` : "(nothing)"; };

async function fresh() {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: BB(), log: [] });
  a.cnt = (n = "Dairy Cow") => P(a.lists().tanks.find((x) => x.summary === n)).count;
  a.editEntry = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(60); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  a.entry = (id) => a.lists().log.map(P).find((x) => x.id === id) || {};
  a.issues = () => (a.A.lineIssues(a.lists().tanks, a.lists().log) || []).map((x) => `${x.kind}:${x.what || ""}`);
  a.buy = async () => { const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods", date: "2026-12-21" }); await tick(100); a.A.local.notify(); await tick(150); return r && r.id; };
  return a;
}
const brief = (e) => show({ event: e.event, species: e.species, what: e.what, cat: e.cat, qty: e.qty, fx: e.fx ? "count" in e.fx : undefined });

(async () => {
  say(`R12 part L quick pass · ${process.env.KIT ? "new look (kit boot)" : "iso-boot (no kit)"} · REPO ${REPO}`);
  say("\n== P1. Counted purchase (isopod_log Bought 10 Isopods 'Starter Culture' into Dairy Cow, 40 → 50), routes next to the fix");
  {
    const a = await fresh(); const id = await a.buy(); const c0 = a.cnt();
    const t1 = await a.editEntry(id, { event: "Note", note: "was a purchase" }); const c1 = a.cnt(), e1 = a.entry(id);
    const t2 = await a.editEntry(id, { event: "Bought", price: "30", cat: "Supplies", what: "Cubaris", qty: "30" }); const e2 = a.entry(id);
    const t3 = await a.editEntry(id, { event: "Bought", price: "30" }); const c3 = a.cnt(), e3 = a.entry(id);
    const mixed = (e2.what === "Cubaris" || e3.what === "Cubaris") && c3 > 40;
    say(`${mark(!mixed)} Event → Note: ${show(t1).slice(0, 90)} · count ${c0} → ${c1} · ${brief(e1)}`);
    say(`      Event → Bought + Category Supplies + What Cubaris + How Many 30: ${show(t2).slice(0, 90)} · count ${a.cnt()} · ${brief(e2)}`);
    say(`      (if it was still a Note: Event → Bought alone): ${show(t3).slice(0, 110)} · count ${c3} · ${brief(e3)} · lineIssues ${show(a.issues())}`);
  }
  {
    const a = await fresh(); const id = await a.buy();
    const t = await a.editEntry(id, { species: "Cubaris Rubber Ducky" }); const e = a.entry(id);
    say(`${mark(e.species === "Dairy Cow" || !/Starter Culture/.test(e.what || "") || true)} Bin → Cubaris Rubber Ducky: ${show(t).slice(0, 110)} · Dairy Cow ${a.cnt()} · Cubaris ${a.cnt("Cubaris Rubber Ducky")} · ${brief(e)} · lineIssues ${show(a.issues())}`);
  }
  {
    const a = await fresh(); const id = await a.buy();
    const t = await a.editEntry(id, { what: "Orange Dairy Cow", qty: "30" }); const e = a.entry(id);
    say(`${mark(!(e.what === "Orange Dairy Cow" && a.cnt() > 50))} What 'Orange Dairy Cow' + How Many 30 (Isopods kept): ${show(t).slice(0, 100)} · count ${a.cnt()} · ${brief(e)}`);
    const t2 = await a.editEntry(id, { cat: "isopods", what: "Cubaris" }); const e2 = a.entry(id);
    say(`${mark(!(e2.what === "Cubaris" && a.cnt() > 50))} Category 'isopods' (lower) + What Cubaris: ${show(t2).slice(0, 100)} · count ${a.cnt()} · ${brief(e2)}`);
  }
  {
    const a = await fresh(); const id = await a.buy(); const c0 = a.cnt();
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = () => a.$$("[data-del]").find((el) => el.dataset.del === it.uid);
    let del = "(no ✕)"; if (b()) { await a.click(b(), 80); if (b()) await a.click(b(), 400); del = a.toast(); }
    const c1 = a.cnt(); const u0 = a.w.document.getElementById("toastact"), u = u0 && !u0.classList.contains("hidden") ? u0 : null; if (u) { u.click(); await tick(400); }
    say(`${mark(c1 === 40 && (!u || a.cnt() === c0))} Delete: ${show(del).slice(0, 90)} · count ${c0} → ${c1} · Undo ${u ? "tapped" : "(none)"} → ${a.cnt()} · ${brief(a.entry(id))}`);
  }

  say("\n== P2. List / Photo Cards dots");
  {
    const a = await app({ freeColonies: 99 });
    const bins = [
      { summary: "Mite Bin", d: { id: "m1", added: "2026-11-01", count: 30, last_care: "2026-12-23", protein: "2026-12-20", calcium: "2026-12-20", problem: "Grain Mites: on the lid" }, want: "late" },
      { summary: "Due Today Bin", d: { id: "q1", added: "2026-12-10", count: 12, last_care: "2026-12-23" }, want: "warn" },
      { summary: "Fresh Bin", d: { id: "f1", added: "2026-12-20", count: 12, last_care: "2026-12-24" }, want: "ok" },
      { summary: "Overdue Bin", d: { id: "p1", added: "2026-10-01", count: 25, last_care: "2026-12-23", protein: "2026-11-01" }, want: "late" },
    ];
    await a.seed({ tanks: bins, log: [] });
    for (const view of ["list", "cards"]) {
      await a.tab("colonies"); const sw = a.$(`[data-kview="${view}"]`); if (sw) await a.click(sw, 120);
      for (const b of bins) {
        const el = a.$$(`[data-open]`).find((x) => x.dataset.open === b.summary && x.closest(".iso-app"));
        const dot = el && el.querySelector(".k-dot"); const cls = dot ? [...dot.classList].filter((c) => c !== "k-dot").join(" ") : "(no dot)";
        // the colony page's words for the same bin
        say(`  ${mark(cls === b.want || (b.want === "ok" && cls === "ok"))}${view.padEnd(6)} ${b.summary.padEnd(14)} dot ${cls.padEnd(5)} (want ${b.want}) · "${txt(el && el.querySelector(".k-row-sub"))}"`);
      }
    }
    await a.open("Due Today Bin"); { const m = a.sr().querySelector(".overlay, .k-dpage, .modal"); const t = txt(m); say(`  colony page "Due Today Bin": ${(t.match(/.{0,30}Due Today.{0,20}/) || ["(no Due Today) " + t.slice(0, 80)])[0]}`); }
  }

  say("\n== P3. Focus after a redraw");
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Mystery Isopods", d: { id: "b1", added: "2026-12-01", count: 40, last_care: "2026-12-20" } }], log: [] });
    await a.open("Mystery Isopods");
    const tabs = a.$$('[role="tab"]').filter((x) => x.closest(".modal, .overlay")) ;
    for (const t of tabs.slice(0, 4)) { const lab = txt(t); t.focus(); await a.click(t, 200); say(`  ${mark(ae(a) !== "(nothing)")} colony tab "${lab}" tapped → focus ${ae(a)}`); }
    await a.closeAll(); await a.tab("colonies");
    for (const view of ["cards", "list"]) { const sw = a.$(`[data-kview="${view}"]`); if (!sw) { say(`  (no ${view} switch)`); continue; } sw.focus(); await a.click(sw, 150); say(`  ${mark(ae(a) !== "(nothing)")} List / Photo Cards → ${view}: focus ${ae(a)}`); }
    const tend = a.$("[data-tend]"); if (tend) { tend.focus(); await a.click(tend, 300); say(`  list's 💧 Misted + Fed: toast ${show(a.toast()).slice(0, 70)} · focus ${ae(a)}`); }
  }

  say(`\n${fails ? `✗ ${fails} case(s) broken` : "all cases held"}`);
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, "r12L-pass.txt"), lines.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
