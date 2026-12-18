// P / Back: the Android Back button on every screen and popup of the app.
// Prints one line per case: what was open, and what one Back press left.
const { boot, rec, tick, J } = require("./harness");
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

(async () => {
  const files = {
    "fishroom/tanks.json": J([
      rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 8 }], equipmentList: [{ name: "Canister", kind: "canister", every: 30 }] }),
      rec("Shrimp 10", { id: "s10", name: "Shrimp 10", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream", count: 20 }] }),
    ]),
    "fishroom/log.json": J([
      rec(`${day(3)} · Planted 29 · Water Change · 30%`, { id: "l1", tankId: "p29", type: "wc", pct: 30, date: day(3), sortKey: Date.parse(day(3)) }),
      rec(`${day(2)} · Shrimp 10 · Sale`, { id: "l2", tankId: "s10", type: "sale", what: "Blue Dream", count: 2, price: 10, date: day(2), sortKey: Date.parse(day(2)) }),
    ]),
    "fishroom/supplies.json": J([rec("Prime", { id: "su1", qty: 1, unit: "bottle" })]),
  };
  const h = await boot({ files });
  const R = h.R, card = h.card();
  const ov = () => !!R().getElementById("ov");
  const state = () => `overlay=${ov()} view=${h.shown("cardview") ? "card" : "data"} left=${h.left} toast="${h.toast()}"`;
  const out = [];
  const reset = async () => { for (let i = 0; i < 4 && ov(); i++) { card._closeAll(); await tick(); } };
  const btn = (re) => [...R().querySelectorAll("button")].find((b) => re.test(b.textContent));
  async function tryCase(name, open, { backs = 1 } = {}) {
    await reset(); h.$("toasttext").textContent = "";
    try { await open(); } catch (e) { out.push(`${name}: could not open (${e.message})`); return; }
    const before = `overlay=${ov()}`;
    const res = [];
    for (let i = 0; i < backs; i++) { await h.back(); res.push(state()); }
    out.push(`${name}: before ${before} | after back: ${res.join(" || ")}`);
  }
  const openTank = async () => { R().querySelector(".tile[data-open]").click(); await tick(); };
  await tryCase("tank popup", openTank);
  await tryCase("Purchase", async () => { R().getElementById("buyopen").click(); await tick(); });
  await tryCase("Purchase, typed", async () => { R().getElementById("buyopen").click(); await tick(); const i = R().querySelector("#ov input[type=text], #ov input:not([type])"); if (i) { i.value = "Typed"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); } });
  await tryCase("Sale", async () => { R().getElementById("saleopen").click(); await tick(); });
  await tryCase("Add Tank", async () => { btn(/Tank/).click(); await tick(); });
  await tryCase("Add Tank, typed name (2 backs)", async () => { btn(/Tank/).click(); await tick(); const i = R().querySelector("#ov input"); i.value = "New"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); }, { backs: 2 });
  await tryCase("Money", async () => { R().getElementById("moneyopen").click(); await tick(); });
  await tryCase("Supply add", async () => { R().getElementById("supadd").click(); await tick(); });
  await tryCase("Export", async () => { R().getElementById("exportopen").click(); await tick(); });
  await tryCase("Shrimp rack water change", async () => { R().getElementById("rackwc").click(); await tick(); });
  await tryCase("Edit Tank (2 backs)", async () => { await openTank(); R().getElementById("editbtn").click(); await tick(); }, { backs: 2 });
  await tryCase("Edit Tank, changed (3 backs)", async () => { await openTank(); R().getElementById("editbtn").click(); await tick(); const i = R().querySelector("#ov input"); i.value = i.value + "x"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); }, { backs: 3 });
  await tryCase("Move (2 backs)", async () => { await openTank(); R().getElementById("movebtn").click(); await tick(); }, { backs: 2 });
  await tryCase("Edit Entry in tank popup (2 backs)", async () => { await openTank(); R().querySelector("[data-editlog]").click(); await tick(); }, { backs: 2 });
  await tryCase("Edit Entry in Money (2 backs)", async () => { R().getElementById("moneyopen").click(); await tick(); const e = R().querySelector("[data-editlog]"); if (!e) throw new Error("no edit in Money"); e.click(); await tick(); }, { backs: 2 });
  await tryCase("Log form typed in tank popup", async () => { await openTank(); const ev = R().getElementById("ev"); ev.value = "loss"; ev.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); const c = R().getElementById("f_count"); if (c) { c.value = "3"; c.dispatchEvent(new h.w.Event("input", { bubbles: true })); } });
  const typeIn = (sel, v) => { const i = R().querySelector(sel); if (!i) throw new Error("no " + sel); i.value = v; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); i.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
  await tryCase("Move, typed count", async () => { await openTank(); R().getElementById("movebtn").click(); await tick(); typeIn("#ov input[type=number], #ov input[inputmode]", "3"); });
  await tryCase("Shrimp rack water change, typed", async () => { R().getElementById("rackwc").click(); await tick(); typeIn("#ov input", "25"); });
  await tryCase("Tank note typed", async () => { await openTank(); typeIn("#fnote", "half a note"); });
  // R3 additions: the second Back discards; typed then cleared doesn't ask; a saved Log form doesn't ask; Escape and ✕
  const lossForm = async (n) => { await openTank(); const ev = R().getElementById("ev"); ev.value = "loss"; ev.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); if (n != null) typeIn("#f_count", n); };
  await tryCase("R3 Log form typed (2 backs)", () => lossForm("3"), { backs: 2 });
  await tryCase("R3 Move typed (2 backs)", async () => { await openTank(); R().getElementById("movebtn").click(); await tick(); typeIn("#ov input[type=number], #ov input[inputmode]", "3"); }, { backs: 2 });
  await tryCase("R3 rack WC typed (2 backs)", async () => { R().getElementById("rackwc").click(); await tick(); typeIn("#ov input", "25"); }, { backs: 2 });
  await tryCase("R3 Log form typed then cleared", async () => { await lossForm("3"); typeIn("#f_count", ""); });
  await tryCase("R3 Log form: Loss picked, nothing typed", () => lossForm(null));
  await tryCase("R3 Log form typed and saved (Loss 1 Neon)", async () => { await lossForm("1"); const w = R().getElementById("f_what_sel"); if (w) { w.value = "Neon"; w.dispatchEvent(new h.w.Event("change", { bubbles: true })); } R().getElementById("logbtn").click(); await tick(400); });
  await tryCase("R3 rack WC typed back to 20", async () => { R().getElementById("rackwc").click(); await tick(); typeIn("#ov input", "25"); typeIn("#ov input", "20"); });
  for (const how of ["close", "Escape"]) {
    await reset(); h.$("toasttext").textContent = "";
    await lossForm("3");
    if (how === "close") R().getElementById("close").click(); else R().getElementById("f_count").dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    await tick();
    out.push(`R3 Log form typed, ${how === "close" ? "✕" : "Escape key"}: ${state()}`);
  }
  await reset(); h.$("toasttext").textContent = "";
  // Phone Data screen and its inline panels
  async function dataCase(name, open) {
    h.$("dataopen").click(); await tick(); h.$("toasttext").textContent = "";
    await open();
    await h.back();
    out.push(`${name}: after back: ${state()} paste=${h.shown("pastebox")} preview=${h.shown("preview")} plan=${h.shown("sync_plan")} pastetext="${h.$("pastetext").value.slice(0, 20)}"`);
  }
  await dataCase("Phone Data", async () => {});
  await dataCase("Phone Data, paste box with text", async () => { h.$("pasteopen").click(); h.$("pastetext").value = "{\"half typed"; });
  out.push(`then reopen Phone Data: paste=${(h.$("dataopen").click(), h.shown("pastebox"))} pastetext="${h.$("pastetext").value.slice(0, 20)}"`);
  await h.back();
  // main screen: leaves the app
  await h.back();
  out.push(`main screen back: left=${h.left}`);
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/back.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
