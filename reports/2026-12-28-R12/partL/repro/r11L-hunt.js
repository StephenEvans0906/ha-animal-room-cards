// R11 part L: the new hunt on the new look (KIT=1: apps/shared/appkit.js and every script index.html loads).
//  S1. The main list's rows and Photo Cards (isolayout.js kBin / kRowBin / kCardBin scrape the card's tile) against the
//      tile and the colony page: problem, quarantine, on order, mancae, springtails, protein due, overdue, no count.
//  S2. The Log page's day headings (dayWord) for every date shape the card reads (R9), against the line's own date.
//  S3. Money's kit tiles (In / Spent / Net and the "N Sales" / "N Purchases" lines) against the card's own Money
//      (See All Money) for the same month: a sale with a fee, a trade, an open and a cancelled order, a $0 gift.
//  S4. List / Photo Cards: the choice is kept (localStorage isopod/view) and read again on the next start.
//  S5. The Log page's filter chips: which events each shows, against what changes a count.
//  S6. Free version (3 colonies): Add, Purchase → New Bin, Add Several Bins, Split Into New Bins at the limit; Pro sheet.
//  S7. Money's month switcher: how far back ‹ goes.
// Run: REPO=<checkout> KIT=1 node r11L-hunt.js   → out/r11L-hunt.txt
const path = require("path"), fs = require("fs");
const { app, tick, show, REPO } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const J = JSON.stringify;
const sk = (date) => Date.parse(`${date}T19:00:00Z`);
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "(none)");
const ev = (id, date, species, event, extra = {}) => ({ summary: `${date} · ${species || "General"} · ${event}`, d: { type: "event", id, date, sortKey: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? sk(date) : sk("2026-12-19"), species, event, ...extra } });

(async () => {
  say(`R11 part L hunt · ${process.env.KIT ? "new look (kit boot)" : "iso-boot (no kit)"} · REPO ${REPO}`);
  // ---------- S1
  say("\n== S1. Main list rows / Photo Cards against the tile flags");
  {
    const a = await app({ freeColonies: 99 });
    const bins = [
      { summary: "Mite Bin", d: { id: "m1", added: "2026-11-01", count: 30, last_care: "2026-12-23", problem: "Grain Mites: on the lid" } },
      { summary: "Quarantine Bin", d: { id: "q1", added: "2026-12-10", count: 12, last_care: "2026-12-23", quarantine: { since: "2026-12-20", days: 30 } } },
      { summary: "Order Bin", d: { id: "o1", added: "2026-11-01", count: 8, last_care: "2026-12-23" } },
      { summary: "Mancae Bin", d: { id: "n1", added: "2026-11-01", count: 20, last_care: "2026-12-23", mancae: "2026-12-20" } },
      { summary: "Springtail Culture", d: { id: "s1", added: "2026-11-01", kind: "springtail", last_care: "2026-12-23" } },
      { summary: "Protein Bin", d: { id: "p1", added: "2026-10-01", count: 25, last_care: "2026-12-23", protein: "2026-11-01" } },
      { summary: "Late Bin", d: { id: "l1", added: "2026-10-01", count: 25, last_care: "2026-11-20" } },
    ];
    await a.seed({ tanks: bins, log: [ev("ord1", "2026-12-21", "Order Bin", "Bought", { qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", order: "open" })] });
    const tilesOf = () => { const [ws, we] = [a.w.ARC.todayStr ? a.w.ARC.todayStr() : "", ""]; return Object.fromEntries(a.card._model().bins.map((b) => { let h = ""; try { h = a.card._tileHtml(b, "2026-12-21", "2026-12-27"); } catch (e) { h = String(e); } const d = a.w.document.createElement("div"); d.innerHTML = h; return [b.summary, [...d.querySelectorAll(".tstat, .tsub")].map(txt).filter(Boolean).join(" | ")]; })); };
    const T = tilesOf();
    for (const view of ["list", "cards"]) {
      await a.tab("colonies");
      const sw = a.$(`[data-kview="${view}"]`); if (sw) { await a.click(sw, 120); }
      say(`-- ${view === "list" ? "List" : "Photo Cards"} (switch ${sw ? "found" : "MISSING"})`);
      for (const b of bins) {
        const el = a.$$(`[data-open]`).find((x) => x.dataset.open === b.summary && x.closest(".iso-app"));
        const row = el ? txt(el.querySelector(".k-row-sub") || el) : "(no row)";
        const tile = T[b.summary] || "";
        const want = (tile.match(/Grain Mites|Quarantine|On Order|Springtails|Protein (Due|Overdue)|👶|Needs Tending|Overdue/g) || []).map((w) => w === "👶" ? "mancae" : w);
        const lost = want.filter((w) => !(w === "mancae" ? /Mancae|👶|Dec 20/.test(row) : row.includes(w)));
        say(`  ${lost.length ? "✗" : "ok"} ${b.summary.padEnd(19)} row: "${row}"${lost.length ? `  · LOST from the tile: ${lost.join(", ")}` : ""}\n       tile: "${tile}"`);
      }
    }
    // the stats strip and Today for the problem
    await a.tab("colonies"); say(`  stats strip: "${txt(a.$(".k-stats"))}"`);
    await a.tab("today"); say(`  Today has the problem: ${/Grain Mites/.test(a.sr().textContent)}`);
  }

  // ---------- S2
  say("\n== S2. The Log page's day headings for every date shape (Dec 24 2026 is today)");
  {
    const a = await app({ freeColonies: 99 });
    const shapes = ["2026-12-19", "12/19/2026", "12/19/26", "2026-12-19T10:00:00", "Dec 19", "Dec 19, 2026", "19 December 2026", "2026.12.19", "12-19-2026", "2026-12-23", "2026-12-24", "2025-12-19", "2026-02-30", "sometime", ""];
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: shapes.map((d, i) => ev(`e${i}`, d, "Dairy Cow", "Note", { note: `shape ${i} ${d || "(empty)"}` })) });
    await a.tab("log");
    const heads = a.$$(".iso-app h2.k-sect"), out = [];
    for (const h of heads) { const g = h.nextElementSibling; const ns = g ? [...g.textContent.matchAll(/shape (\d+)/g)].map((m) => +m[1]) : []; out.push(`${h.textContent.trim()}: ${ns.map((n) => show(shapes[n])).join(", ")}`); }
    out.forEach((x) => say(`  ${x}`));
    const lineDates = shapes.map((d, i) => { const l = a.$$(".logline").find((x) => x.textContent.includes(`shape ${i} `)); return l ? txt(l).slice(0, 14) : "(not shown)"; });
    say(`  line starts: ${shapes.map((d, i) => `${show(d)}→"${lineDates[i]}"`).join(" · ")}`);
  }

  // ---------- S3
  say("\n== S3. Money: the kit tiles against the card's own Money (See All Money) for December 2026");
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [
      ev("s1", "2026-12-20", "Dairy Cow", "Sold", { qty: 5, price: 50, buyer: "Lee", fee: 6.5, cat: "Isopods" }),
      ev("t1", "2026-12-21", "Dairy Cow", "Traded", { qty: 3, what: "Dairy Cow", buyer: "Kim", cat: "Isopods" }),
      ev("g1", "2026-12-21", "Dairy Cow", "Sold", { qty: 2, price: 0, buyer: "Pat", cat: "Isopods" }),
      ev("o1", "2026-12-22", "Dairy Cow", "Bought", { qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", order: "open" }),
      ev("o2", "2026-12-22", "Dairy Cow", "Bought", { qty: 10, price: 20, what: "Starter Culture", cat: "Isopods", order: "cancelled" }),
      ev("b1", "2026-12-23", "", "Bought", { price: 12.5, what: "Leaf Litter", cat: "Supplies" }),
      ev("n1", "2026-11-15", "Dairy Cow", "Sold", { qty: 1, price: 10, buyer: "Lee", cat: "Isopods" }),
    ] });
    await a.tab("money");
    const tiles = [...a.$$(".k-stats.k-money .k-stat")].map(txt);
    say(`  kit tiles: ${tiles.map((t) => `"${t}"`).join(" | ")}`);
    say(`  kit breakdown: "${txt(a.$(".k-breakdown"))}"`);
    say(`  kit Latest: "${txt(a.$(".iso-money .k-group"))}"`.slice(0, 400));
    const all = a.$("#moneyopen2"); if (all) { await a.click(all, 200); }
    say(`  See All Money summary: "${txt(a.$(".msum"))}"`.slice(0, 400));
    say(`  See All Money count line: "${txt(a.$(".mcount, .msub, .mline"))}"`.slice(0, 300));
    const m = a.$(".modal"); const t = m ? m.textContent.replace(/\s+/g, " ") : ""; const i = t.indexOf("Sale"); say(`  See All Money text near "Sale": "${t.slice(Math.max(0, i - 80), i + 120)}"`);
  }

  say("  -- and a month with no month before it (the Purchases line counts a fee as a purchase?)");
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [ev("s1", "2026-12-20", "Dairy Cow", "Sold", { qty: 5, price: 50, buyer: "Lee", fee: 6.5, cat: "Isopods" }), ev("t1", "2026-12-21", "Dairy Cow", "Traded", { qty: 3, what: "Dairy Cow", buyer: "Kim", cat: "Isopods" })] });
    await a.tab("money");
    say(`  kit tiles: ${[...a.$$(".k-stats.k-money .k-stat")].map((x) => `"${txt(x)}"`).join(" | ")}`);
    const all = a.$("#moneyopen2"); if (all) await a.click(all, 200);
    say(`  See All Money: "${txt(a.$(".msum"))}" · "${(a.$(".modal") ? a.$(".modal").textContent.replace(/\s+/g, " ").match(/\d+ Sales?[^A-Z]*(· [^·]+){0,3}/) || [""] : [""])[0]}"`);
  }

  // ---------- S4
  say("\n== S4. List / Photo Cards kept across a restart");
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [] });
    await a.tab("colonies");
    const first = a.$(".k-view [aria-pressed=true]"); say(`  first start shows: ${first ? first.getAttribute("aria-label") : "(no switch)"} · stored ${show(a.w.localStorage.getItem("isopod/view"))}`);
    const c = a.$('[data-kview="cards"]'); if (c) await a.click(c, 120);
    say(`  tap Photo Cards → stored ${show(a.w.localStorage.getItem("isopod/view"))} · toast ${show(a.toast())} · cards drawn ${a.$$(".k-pcard").length}`);
    const ls = { "isopod/view": a.w.localStorage.getItem("isopod/view") };
    const b = await app({ freeColonies: 99, ls }); await b.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [] }); await b.tab("colonies");
    const on = b.$(".k-view [aria-pressed=true]"); say(`  next start: ${on ? on.getAttribute("aria-label") : "(no switch)"} · cards ${b.$$(".k-pcard").length} · rows ${b.$$(".k-krow").length}`);
    for (const old of ["tiles", "list", "grid", ""]) { const x = await app({ freeColonies: 99, ls: { "isopod/view": old } }); await x.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [] }); await x.tab("colonies"); const o = x.$(".k-view [aria-pressed=true]"); say(`  stored ${show(old)} (an older build's) → shows ${o ? o.getAttribute("aria-label") : "(none)"}`); }
  }

  // ---------- S5
  say("\n== S5. The Log page's filter chips");
  {
    const a = await app({ freeColonies: 99 });
    const evs = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Split", "Split In", "Selected", "Arrived", "Loss", "Note", "Added"];
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }, { summary: "Dairy Cow #2", d: { id: "b2", added: "2026-11-01", count: 4 } }], log: evs.map((e, i) => ev(`f${i}`, "2026-12-20", "Dairy Cow", e, { qty: 1, price: 1, note: `ev ${i}` })) });
    await a.tab("log");
    const chips = a.$$("[data-isologf]").map((c) => c.dataset.isologf);
    say(`  chips: ${show(chips)}`);
    const shownBy = {};
    for (const k of chips) { const c = a.$(`[data-isologf="${k}"]`); await a.click(c, 100); shownBy[k] = evs.filter((e, i) => a.sr().textContent.includes(`ev ${i}`) && new RegExp(`ev ${i}(?!\\d)`).test(a.sr().textContent)); }
    for (const k of chips) say(`  ${k}: ${shownBy[k].join(", ")}`);
    const inNone = evs.filter((e) => !chips.filter((k) => k !== "all").some((k) => shownBy[k].includes(e)));
    say(`  in no chip but All: ${inNone.join(", ")}`);
    const cnt = ["Count Update", "Sold", "Traded", "Loss", "Bought", "Split", "Split In", "Arrived"];
    say(`  events that change a count but aren't under Counts: ${cnt.filter((e) => !(shownBy.counts || []).includes(e)).join(", ")}`);
  }

  // ---------- S6
  say("\n== S6. Free version (3 active colonies), on the new look");
  {
    const a = await app({ freeColonies: 3, previewFree: true });
    await a.seed({ tanks: ["Dairy Cow", "Rubber Ducky", "Zebra"].map((n, i) => ({ summary: n, d: { id: `b${i}`, added: "2026-11-01", count: 20 } })), log: [] });
    await a.tab("colonies");
    const sheetT = () => { const s = a.w.document.getElementById("appsheet"); return s.classList.contains("hidden") ? "" : a.w.document.getElementById("sheett").textContent; };
    const add = a.$("#addbtn") || a.$$("button").find((b) => /Add/.test(b.getAttribute("aria-label") || "") && b.closest(".k-bar"));
    say(`  header Add: ${add ? (add.id || add.getAttribute("aria-label")) : "(none)"}`);
    if (add) { await a.click(add, 200); say(`  → toast ${show(a.toast())} · sheet "${sheetT()}" · popup "${txt(a.$(".overlay .mtitle"))}"`); if (a.$("#newname")) { a.type("#newname", "Panda King"); await a.click("#addgo", 400); say(`  Add "Panda King" → Save: toast ${show(a.toast())} · sheet "${sheetT()}" · colonies ${a.lists().tanks.length}`); } }
    await a.closeAll(); const sx = a.w.document.getElementById("sheetx"); if (sheetT()) { sx.click(); await tick(60); }
    await a.tab("colonies"); const tools = a.$$("button").find((b) => /Colony Tools/.test(b.getAttribute("aria-label") || "")); if (tools) { await a.click(tools, 150); const bulk = a.$('[data-isotool="bulk"]'); if (bulk) { await a.click(bulk, 200); say(`  Colony Tools → Add Several Bins: toast ${show(a.toast())} · sheet "${sheetT()}" · popup "${txt(a.$(".overlay:last-of-type .mtitle"))}"`); } }
    await a.closeAll(); if (sheetT()) { a.w.document.getElementById("sheetx").click(); await tick(60); }
    await a.tab("more"); const pro = a.$('[data-app="pro"]'); say(`  More → Pro row: "${txt(pro)}"`); if (pro) { await a.click(pro, 150); say(`  → sheet "${sheetT()}": "${(a.w.document.getElementById("sheetbody").textContent || "").replace(/\s+/g, " ").slice(0, 300)}"`); }
  }

  // ---------- S7
  say("\n== S7. Money's month switcher, ‹ from December 2026 back 40 times (the earliest entry is Nov 2026)");
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [ev("n1", "2026-11-15", "Dairy Cow", "Sold", { qty: 1, price: 10, buyer: "Lee" })] });
    await a.tab("money");
    let lab = "", n = 0;
    for (; n < 40; n++) { const p = a.$('.iso-money .k-month [data-kmonth]'); if (!p || p.disabled) break; await a.click(p, 40); lab = txt(a.$(".k-month-l")); }
    say(`  after ${n} taps: "${lab}" · ‹ still on: ${!!(a.$('.iso-money .k-month [data-kmonth]') && !a.$('.iso-money .k-month [data-kmonth]').disabled)} · tiles "${[...a.$$(".k-stats.k-money .k-stat")].map(txt).join(" | ")}"`);
    const all = a.$("#moneyopen2"); if (all) { await a.click(all, 150); const prev = a.$("#mprev"); say(`  See All Money's own ‹ on its first month: ${prev ? (prev.disabled ? "off" : "on") : "(none)"}`); }
  }
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, process.env.OUTF || `r11L-hunt${process.env.KIT ? "" : "-plain"}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); say(`CRASH ${e.stack}`); process.exit(1); });
