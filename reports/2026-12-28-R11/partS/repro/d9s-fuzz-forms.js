// D9 part S, step 1: junk typed into every box of Siphon's forms (the app, in jsdom, through the card's own handlers).
// Forms: Log Something (every kind), Edit Tank (every box: size, schedules, start date, livestock count, gear, doses,
// water ranges, quarantine days), Log For Several Tanks, Purchase, Sale. For each box × junk: the toast, and what was
// saved (the stored value), so a refusal can be checked for naming the box and a save for storing the right thing.
// Run: REPO=<checkout> node repro/d9s-fuzz-forms.js [only-context-prefix]
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot, seed } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const JUNK = ["abc", "75g", "1,5", "½", "-5", "0", "99999999", "🐟", "   ", "12/26", "3\n4"];
const TEXT_JUNK = ["   ", "🐟🐟", "line one\nline two", "<b>x</b>"];
const only = process.argv[2] || "";
const rows = [];
const add = (ctx, field, junk, res) => { const r = { ctx, field, junk, ...res }; rows.push(r); console.log([r.ctx, r.field, JSON.stringify(r.junk), r.saved ? `SAVED ${r.stored}` : "refused", JSON.stringify(r.toast)].join(" | ")); };
async function fresh() {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }] } });
  await h.tick(80);
  return h;
}
const BASE = { f_what: "Ember Tetras", f_count: "2", f_pct: "30", f_price: "5", f_amount: "2", f_unit: "mL", f_days: "5", f_gal: "1", f_buyer: "Bob", fdate: "2026-12-20", ftime: "10:00", fnote: "ok", f_p_temp: "78", f_p_ph: "7", f_p_no3: "10" };
const WHAT = { feed: "Micro Pellets", dose: "Prime", treat: "Paraguard", molt: "Prawn", filter: "Canister Filter", trim: "Stem Plants", note: "" };
const EVS = ["wc", "topoff", "test", "feed", "loss", "birth", "berried", "molt", "filter", "dose", "treat", "sale", "expense", "count", "added", "note", "trim", "spawn", "fry"];
(async () => {
  // ---- Log Something ----
  if ("log".startsWith(only) || only.startsWith("log")) for (const ev of EVS) {
    if (only.startsWith("log:") && only !== `log:${ev}`) continue;
    let h = await fresh();
    const open = async () => {
      const c = h.card(), t = c._model().tanks.find((x) => x.name === "Black Rose");
      c._state.editing = null; c._state.modal = null; c._skipIds = null; await h.render();
      Object.assign(c._state, { open: t.uid, ttab: "log", ev, modal: null, logSheet: false, whatSel: null }); await h.render();
      return t;
    };
    await open();
    const ids = h.RA("[id^=f_], #fdate, #ftime, #fnote").filter((e) => /^(INPUT|TEXTAREA)$/.test(e.tagName) && e.type !== "checkbox" && e.type !== "hidden").map((e) => e.id);
    for (const id of ids) {
      const numeric = /^f_(count|pct|price|amount|days|gal|p_)/.test(id) || id === "fdate" || id === "ftime";
      for (const junk of numeric ? JUNK : TEXT_JUNK) {
        await open();
        const fill = (k, v) => { const el = h.R("#" + k); if (el) el.value = v; };
        for (const k of ids) fill(k, k === "f_what" ? (WHAT[ev] ?? BASE.f_what) : BASE[k] ?? "");
        const sel = h.R("#f_what_sel"); if (sel) { const o = [...sel.options].find((x) => /Ember/.test(x.value)) || [...sel.options].find((x) => x.value && x.value !== "__other__"); if (o) sel.value = o.value; }
        fill(id, junk);
        const n0 = h.list("log").length; h.$("toasttext").textContent = "";
        await h.tap("#logbtn", 250);
        const n1 = h.list("log").length, toast = h.toast().trim();
        if (n1 > n0) {
          const d = JSON.parse(h.list("log")[n1 - 1].description);
          const key = id === "fdate" ? "date" : id === "ftime" ? "time" : id === "fnote" ? "note" : id.replace(/^f_/, "");
          add(`log:${ev}`, id, junk, { saved: true, stored: J(d[key] ?? null), toast });
          h.w.close(); h = await fresh();
        } else add(`log:${ev}`, id, junk, { saved: false, toast });
      }
    }
    h.w.close();
  }
  // ---- Edit Tank ----
  if ("edit".startsWith(only) || only === "edit") {
    let h = await fresh();
    let uid = h.list("tanks").find((x) => x.summary === "Black Rose").uid;
    const raw = () => JSON.parse(h.list("tanks").find((x) => x.uid === uid).description);
    const open = async () => {
      const c = h.card(), t = c._model().tanks.find((x) => x.name === "Black Rose");
      c._state.editing = null; c._state.open = null; await h.render();
      Object.assign(c._state, { open: t.uid, editing: t.uid, modal: null }); await h.render();
    };
    await open();
    // every text box in the form, named by id or by its row and class
    const boxes = () => h.RA(".modal input, .modal textarea").filter((e) => e.type !== "checkbox" && e.type !== "hidden" && e.type !== "radio" && e.offsetParent !== undefined);
    const keyOf = (e) => e.id || `${(e.closest("[id^=rows_]") || {}).id || "?"}[${[...(e.closest(".erow") || { parentNode: { children: [] } }).parentNode.children].indexOf(e.closest(".erow"))}].${[...e.classList].find((c) => c.startsWith("r-")) || e.className}`;
    const list = boxes().map(keyOf).filter((k) => !/ed_plants2|ed_fast|search/i.test(k));
    const find = (k) => boxes().find((e) => keyOf(e) === k);
    for (const k of list) {
      const numeric = /volume|dim|Days|qDays|count|every|amt|lo|hi|started|last/i.test(k);
      for (const junk of numeric ? JUNK : TEXT_JUNK) {
        await open();
        if (k === "ed_qDays") { const q = h.R("#ed_quarantine"); if (q && !q.checked) { q.checked = true; q.dispatchEvent(new h.w.Event("change")); await h.tick(40); } }
        const el = find(k); if (!el) { add("edit", k, junk, { saved: false, toast: "(box not found)" }); continue; }
        el.value = junk; el.dispatchEvent(new h.w.Event("input")); el.dispatchEvent(new h.w.Event("change"));
        const b = J(raw()); h.$("toasttext").textContent = "";
        await h.tap("#edsave", 300);
        const a = raw(), toast = h.toast().trim();
        if (J(a) !== b) {
          const x = JSON.parse(b), ch = Object.keys({ ...x, ...a }).filter((q) => !["updated", "fat", "v"].includes(q) && J(x[q]) !== J(a[q])).map((q) => `${q}=${J(a[q])}`.slice(0, 220)).join("; ");
          add("edit", k, junk, { saved: true, stored: ch, toast });
          h.w.close(); h = await fresh(); uid = h.list("tanks").find((x) => x.summary === "Black Rose").uid;
        } else add("edit", k, junk, { saved: false, toast });
      }
    }
    h.w.close();
  }
  // ---- Log For Several Tanks ----
  if ("several".startsWith(only) || only === "several") {
    for (const kind of ["wc", "topoff", "dose", "feed", "note"]) {
      let h = await fresh();
      const open = async () => {
        await h.tap(h.$("nav_tanks")); Object.assign(h.card()._state, { logTank: null, open: null, editing: null, modal: null }); await h.render();
        await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
        for (const n of ["Black Rose", "Lotl Lounge"]) { const t = h.card()._model().tanks.find((x) => x.name === n); await h.tap(`[data-logsel="${t.uid}"]`); }
        await h.tap(`[data-logkind="${kind}"]`);
      };
      try { await open(); } catch (e) { add(`several:${kind}`, "-", "-", { saved: false, toast: "could not open: " + e.message }); continue; }
      const ids = h.RA("[id^=lm_]").filter((e) => /^(INPUT|TEXTAREA)$/.test(e.tagName)).map((e) => e.id);
      for (const id of ids) {
        const numeric = /lm_(pct|gal|in|amt)/.test(id);
        for (const junk of numeric ? JUNK : TEXT_JUNK) {
          h.w.close(); h = await fresh();
          try { await open(); } catch (e) { add(`several:${kind}`, id, junk, { saved: false, toast: "reopen failed: " + e.message }); continue; }
          const base = { lm_pct: "30", lm_gal: "1", lm_in: "1", lm_amt: "2", lm_unit: "mL", lm_what: kind === "dose" ? "Prime" : "Flakes", lm_note: "ok" };
          const put = (el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("input")); el.dispatchEvent(new h.w.Event("change")); };
          for (const k of ids) { const el = h.R("#" + k); if (el) put(el, base[k] ?? ""); }
          put(h.R("#" + id), junk);
          const n0 = h.list("log").length; h.$("toasttext").textContent = "";
          await h.tap("#lmgo", 400);
          const n1 = h.list("log").length, toast = h.toast().trim();
          if (n1 > n0) {
            const d = JSON.parse(h.list("log")[n1 - 1].description); const key = { lm_pct: "pct", lm_gal: "gal", lm_in: "in", lm_amt: "amount", lm_unit: "unit", lm_what: "what", lm_note: "note" }[id];
            add(`several:${kind}`, id, junk, { saved: true, stored: `${n1 - n0} entries; ${key}=${J(d[key] ?? null)}`, toast });
          } else add(`several:${kind}`, id, junk, { saved: false, toast });
        }
      }
      h.w.close();
    }
  }
  // ---- Purchase and Sale ----
  if ("money".startsWith(only) || only === "money") {
    for (const [modal, ids, base, btn] of [["buy", ["bwhat", "bqty", "bprice", "bdate", "bnote"], { bwhat: "Ember Tetras", bqty: "2", bprice: "5", bdate: "2026-12-20", bnote: "ok" }, "#bsave"], ["sale", ["swhat", "sqty", "sprice", "sfee", "sbuyer", "sdate", "snote"], { swhat: "Ember Tetras", sqty: "1", sprice: "5", sfee: "", sbuyer: "Bob", sdate: "2026-12-20", snote: "ok" }, "#ssave"]]) {
      let h = await fresh();
      const open = async () => { const c = h.card(); Object.assign(c._state, { modal: null, open: null, editing: null }); await h.render(); Object.assign(c._state, { modal, saleType: "Sold", saleFor: "black-rose", buyFor: "black-rose", saleCat: null, saleWhat: null }); await h.render(); };
      for (const id of ids) {
        const numeric = /qty|price|fee|date/.test(id);
        for (const junk of numeric ? JUNK : TEXT_JUNK) {
          await open();
          if (!h.R("#" + id)) { add(`money:${modal}`, id, junk, { saved: false, toast: "(box not shown: the picker is used)" }); break; }
          for (const k of ids) { const el = h.R("#" + k); if (el) el.value = base[k] ?? ""; }
          const ws = h.R("#swhat_sel"); if (ws) { const o = [...ws.options].find((x) => /Ember/.test(x.value)) || [...ws.options].find((x) => x.value && x.value !== "__other__"); if (o) { ws.value = o.value; ws.dispatchEvent(new h.w.Event("change")); await h.tick(30); } }
          for (const k of ids) { const el = h.R("#" + k); if (el && k !== "swhat") el.value = base[k] ?? ""; }
          h.R("#" + id).value = junk;
          const n0 = h.list("log").length; h.$("toasttext").textContent = "";
          await h.tap(btn, 300);
          const n1 = h.list("log").length, toast = h.toast().trim();
          if (n1 > n0) {
            const d = JSON.parse(h.list("log")[n1 - 1].description); const key = { bqty: "count", sqty: "count", bprice: "price", sprice: "price", sfee: "fee", bdate: "date", sdate: "date", bnote: "note", snote: "note", bwhat: "what", swhat: "what", sbuyer: "buyer" }[id];
            add(`money:${modal}`, id, junk, { saved: true, stored: J(d[key] ?? null), toast });
            h.w.close(); h = await fresh();
          } else add(`money:${modal}`, id, junk, { saved: false, toast });
        }
      }
      h.w.close();
    }
  }
  const fs = require("fs");
  const outDir = path.join(__dirname, "..", "out"); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `d9s-fuzz-forms${only ? "-" + only.replace(/[^a-z0-9]/gi, "_") : ""}.json`), J(rows, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
