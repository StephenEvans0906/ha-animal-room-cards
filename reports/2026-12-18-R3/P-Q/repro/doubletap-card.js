// P / double taps on the card's main buttons, inside the app. Two taps on the same spot, 0 ms and 120 ms apart
// (the second tap finds whatever button is at that spot then). Counts what was saved.
const { boot, rec, tick, J } = require("./harness");
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const P = JSON.parse;

async function fresh() {
  const files = {
    "fishroom/tanks.json": J([
      rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 8, base: { n: 8, ids: [] } }], equipmentList: [{ name: "Canister", kind: "canister", every: 30 }] }),
      rec("Shrimp 10", { id: "s10", name: "Shrimp 10", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream", count: 20, base: { n: 20, ids: [] } }] }),
    ]),
    "fishroom/log.json": J([rec(`${day(3)} · Planted 29 · Water Change · 30%`, { id: "l1", tankId: "p29", type: "wc", pct: 30, date: day(3), sortKey: Date.parse(day(3)) })]),
    "fishroom/supplies.json": J([rec("Prime", { id: "su1", qty: 3, unit: "bottle" })]),
  };
  return boot({ files });
}
(async () => {
  const out = [];
  async function caseOf(name, setup, sel, gap, measure) {
    const h = await fresh(); const R = h.R;
    const before = measure(h);
    await setup(h);
    const a = R().querySelector(sel); if (!a) { out.push(`${name}: no ${sel}`); return; }
    a.click();
    if (gap) await tick(gap);
    const b = R().querySelector(sel); if (b && !b.disabled) b.click();
    await tick(600);
    const after = measure(h);
    out.push(`${name} (gap ${gap} ms): ${before} -> ${after}${b ? (b.disabled ? " [2nd tap hit a disabled button]" : "") : " [2nd tap: button gone]"} · toast "${h.toast()}"`);
    h.w.close();
  }
  const nLog = (h) => `${h.lists("log").length} log`;
  const openP = async (h) => { h.R().querySelector('.tile[data-open]').click(); await tick(); };
  const nTanks = (h) => `${h.lists("tanks").length} tanks`;
  const neon = (h) => { const t = P(h.lists("tanks").find((x) => x.summary === "Planted 29").description); return `${nLog(h)}, Neon ${t.livestock[0].count}`; };
  const sup = (h) => `Prime qty ${P(h.lists("supplies")[0].description).qty}`;
  for (const gap of [0, 120]) {
    await caseOf("Quick 30% WC", openP, '[data-wc="30"]', gap, nLog);
    await caseOf("Quick Fed", openP, '[data-feed]', gap, nLog);
    await caseOf("Gear Cleaned", openP, '[data-gear]', gap, nLog);
    await caseOf("Log button (Loss 1 Neon)", async (h) => { await openP(h); const R = h.R(); const ev = R.getElementById("ev"); ev.value = "loss"; ev.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); const s = R.getElementById("f_what_sel"); if (s) { s.value = "Neon"; s.dispatchEvent(new h.w.Event("change", { bubbles: true })); } const c = R.getElementById("f_count"); c.value = "1"; c.dispatchEvent(new h.w.Event("input", { bubbles: true })); }, "#logbtn", gap, neon);
    await caseOf("Supply +", async () => {}, "[data-supinc]", gap, sup);
    await caseOf("Add Tank Save", async (h) => { [...h.R().querySelectorAll("button")].find((b) => /Tank/.test(b.textContent)).click(); await tick(); const i = h.R().querySelector("#ov input"); i.value = "Dbl Tank"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); }, "#edsave", gap, nTanks);
    await caseOf("Purchase Save", async (h) => { h.R().getElementById("buyopen").click(); await tick(); const R = h.R(); const c = R.getElementById("bcat"); if (c) { c.value = [...c.options].map((o) => o.value).find((v) => v) || c.value; c.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); } for (const [id, v] of [["bwhat", "Food"], ["bqty", "1"], ["bprice", "5"]]) { const el = R.getElementById(id); if (el) { el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); } } }, "#bsave", gap, nLog);
    // R3 additions: the other save buttons
    const typ = (h, id, v) => { const el = h.R().getElementById(id); if (!el) return false; el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); return true; };
    const sale = (h) => `${nLog(h)}, Blue Dream ${P(h.lists("tanks").find((x) => x.summary === "Shrimp 10").description).livestock[0].count}`;
    await caseOf("R3 Sale Save", async (h) => { h.R().getElementById("saleopen").click(); await tick(); const sel = h.R().getElementById("sfor"); if (sel) { const o = [...sel.options].find((x) => /Shrimp/.test(x.textContent)); if (o) { sel.value = o.value; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); } } if (!typ(h, "swhat", "Blue Dream")) typ(h, "swhat_sel", "Blue Dream"); await tick(); typ(h, "sqty", "1"); typ(h, "scount", "1"); typ(h, "sprice", "5"); }, "#ssave", gap, sale);
    const both = (h) => { const c = (n) => P(h.lists("tanks").find((x) => x.summary === n).description).livestock.map((x) => `${x.name} ${x.count}`).join(","); return `${nLog(h)}, P29 [${c("Planted 29")}], S10 [${c("Shrimp 10")}]`; };
    await caseOf("R3 Move Save", async (h) => { await openP(h); h.R().getElementById("movebtn").click(); await tick(); typ(h, "mv_count", "2"); }, "#mvsave", gap, both);
    await caseOf("R3 Edit Tank Save (top)", async (h) => { await openP(h); h.R().getElementById("editbtn").click(); await tick(); typ(h, "ed_name", "Planted 29b"); }, "#edsave2", gap, (h) => `${nTanks(h)}, names ${h.lists("tanks").map((x) => x.summary).join("/")}`);
    await caseOf("R3 Supply Save (new)", async (h) => { h.R().getElementById("supadd").click(); await tick(); typ(h, "sp_name", "Salty"); typ(h, "sp_qty", "1"); }, "#spsave", gap, (h) => `${h.lists("supplies").length} supplies`);
    await caseOf("Rack WC Save", async (h) => { h.R().getElementById("rackwc").click(); await tick(); }, "#rwcsave", gap, nLog);
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/doubletap-card.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
