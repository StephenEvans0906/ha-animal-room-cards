// Step 3 of J: after the upgrade (scenario A of upgrade-start.js), the first things a person does: one log on each side,
// a sync, Edit Tank, Edit Entry, deleting old entries, a Cherry Shrimp sale on the "lots" row. Every livestock number that
// moves is listed with the toast that went with it.
// Run: node upgrade-ops.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, numbers, diffNumbers, fakeHA, dashboard, cardNumbers } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const meta = P(fs.readFileSync(path.join(OUT, "old-meta.json"), "utf8"));
const T = meta.tankId;

(async () => {
  const files = {}; for (const [k, v] of Object.entries(oldFiles)) files[`fishroom/${k}`] = v;
  const ha = fakeHA(oldHA);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha);
  const steps = [];
  let lastP = numbers(app.phone()), lastH = numbers(ha.lists);
  const step = async (name, fn) => {
    const t0 = app.toasts.length, d0 = dash.toasts.length;
    let res; try { res = await fn(); } catch (e) { res = { threw: e.message }; }
    await tick(300);
    const p = numbers(app.phone()), h = numbers(ha.lists);
    steps.push({ step: name, result: res && typeof res === "object" ? J(res).slice(0, 300) : res, phoneMoved: diffNumbers(lastP, p), haMoved: diffNumbers(lastH, h), phoneToasts: app.toasts.slice(t0), dashToasts: dash.toasts.slice(d0) });
    lastP = p; lastH = h;
  };
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return { syncline: app.syncline(), detail: app.$("ha_detail").textContent, plan: app.$("sync_plan").classList.contains("hidden") ? null : app.$("sp_text").textContent }; };
  const logPhone = (d) => pc._script("fish_log", d).then((r) => (pc._toast && r.ok ? r : r));
  const phoneLog = (e) => app.phone().log.find((x) => P(x.description).id === e);

  // 1. one log on each side, same row (Community 75g / Neon Tetra), and one on each side on different rows
  await step("phone: Added 3 Neon Tetra (Community 75g)", () => logPhone({ tank: T["Community 75g"], type: "added", what: "Neon Tetra", count: 3 }));
  await step("dashboard: Loss 1 Neon Tetra (Community 75g)", () => dash.c._script("fish_log", { tank: T["Community 75g"], type: "loss", what: "Neon Tetra", count: 1 }));
  await step("phone: Birth 5 Guppy (Guppy Grow-out)", () => logPhone({ tank: T["Guppy Grow-out"], type: "birth", what: "Guppy", count: 5 }));
  await step("dashboard: Sale 4 Apistogramma (Cichlid 55)", () => dash.c._script("fish_log", { tank: T["Cichlid 55"], type: "sale", what: "Apistogramma", count: 4, price: 30, buyer: "Dan", cat: "Fish" }));
  await step("sync (phone), recount, follow-up sync", sync);
  // 2. the "lots" row: a sale of Cherry Shrimp, on the phone and on the dashboard
  await step("phone: Sale 5 Cherry Shrimp (Shrimp Rack 1, was \"lots\")", () => logPhone({ tank: T["Shrimp Rack 1"], type: "sale", what: "Cherry Shrimp", count: 5, price: 20, cat: "Shrimp" }));
  await step("dashboard: Sale 5 Cherry Shrimp (Shrimp Rack 1, \"lots\" in HA)", () => dash.c._script("fish_log", { tank: T["Shrimp Rack 1"], type: "sale", what: "Cherry Shrimp", count: 5, price: 20, cat: "Shrimp" }));
  await step("sync", sync);
  // 3. Edit Tank on the phone (UI): Corydoras 4 -> 5, Otocinclus renamed "Oto Cats"; Old 29g left alone
  await step("phone Edit Tank (Community 75g): Corydoras +1, rename Otocinclus to Oto Cats", async () => {
    const R = pc.shadowRoot; [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Community 75g")).click(); await tick(100);
    R.getElementById("editbtn").click(); await tick(100);
    const rows = [...R.querySelectorAll("#rows_ls .erow")];
    const cory = rows.find((x) => x.dataset.orig === "Corydoras"), oto = rows.find((x) => x.dataset.orig === "Otocinclus");
    cory.querySelector(".r-count").value = String(Number(cory.querySelector(".r-count").value) + 1);
    oto.querySelector(".r-name").value = "Oto Cats";
    R.getElementById("edsave").click(); await tick(500);
    R.getElementById("close") && R.getElementById("close").click(); await tick(50);
    return "saved";
  });
  await step("sync", sync);
  // 4. Edit Entry (UI) on the voice entry "guppies" (no fx, no row): count 7 -> 5
  await step("phone Edit Entry (UI): the voice Birth 'guppies' 7 -> 5 (Guppy Grow-out)", async () => {
    const R = pc.shadowRoot; [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Guppy Grow-out")).click(); await tick(100);
    const it = app.phone().log.find((x) => { const d = P(x.description); return d.what === "guppies" && d.type === "birth" && d.count === 7 && d.source === "ha"; });
    const b = R.querySelector(`[data-editlog="${it.uid}"]`); if (!b) return "not visible";
    b.click(); await tick(80);
    const el = R.getElementById("le_count"); el.value = "5"; el.dispatchEvent(new pc.ownerDocument.defaultView.Event("input", { bubbles: true }));
    R.getElementById("lesave").click(); await tick(400);
    R.getElementById("close") && R.getElementById("close").click(); await tick(50);
    return P(phoneLog(P(it.description).id).description).count;
  });
  // 5. Edit Entry (the card's own commit path) on a year-old entry with no fx: an Apistogramma Birth, count +2
  const oldOf = (tid, type, what, beforeDays) => app.phone().log.map((x) => ({ x, d: P(x.description) })).filter(({ d }) => d.tankId === tid && d.type === type && (!what || d.what === what) && !d.fx && d.date < new Date(Date.now() - beforeDays * 864e5).toISOString().slice(0, 10)).pop();
  const editOld = async (o, changes) => { const it = o.x, old = P(it.description), d = { ...old, ...changes }; const summary = pc._summaryFor(d, it.summary); const r = await pc._commitEdit("todo.fish_log", it, old, d, summary); const msg = r && r.error ? r.error : `✅ Saved: ${summary}${(r && r.note) || ""}`; pc._toast(msg); return msg; };
  const apBirth = oldOf(T["Cichlid 55"], "birth", "Apistogramma", 300);
  await step(`phone Edit Entry: Apistogramma Birth ${apBirth.d.date} count ${apBirth.d.count} -> ${apBirth.d.count + 2}`, () => editOld(apBirth, { count: apBirth.d.count + 2 }));
  // a Neon Tetra Loss from 2025 on Community 75g: date moved a week later
  const neLoss = oldOf(T["Community 75g"], "loss", "Neon Tetra", 200);
  await step(`phone Edit Entry: Neon Tetra Loss ${neLoss && neLoss.d.date} moved 7 days later`, () => (neLoss ? editOld(neLoss, { date: new Date(Date.parse(neLoss.d.date) + 7 * 864e5).toISOString().slice(0, 10) }) : "none"));
  // 6. deleting old entries (no fx): a Ricefish Birth from 2025, an Added of the renamed row's old name ("Cardinals"),
  // a Cherry Shrimp Birth (the "lots" row), a voice Loss "neons", a Guppy Sale
  const del = async (o, label) => { if (!o) return "none"; await pc._removeLog("todo.fish_log", o.x.uid, label); await tick(150); return o.d.summary || o.x.summary; };
  const find = (pred) => app.phone().log.map((x) => ({ x, d: P(x.description) })).filter(({ d }) => !d.fx && pred(d)).pop();
  await step("phone Delete: a 2025 Ricefish Birth (Pond Tub)", () => del(find((d) => d.tankId === T["Pond Tub"] && d.type === "birth" && d.date < "2026-01-01"), "Birth"));
  await step("phone Delete: the first Added of 'Cardinals' (renamed to Cardinal Tetra)", () => del(app.phone().log.map((x) => ({ x, d: P(x.description) })).find(({ d }) => d.what === "Cardinals" && d.type === "added"), "Added"));
  await step("phone Delete: an old Cherry Shrimp Birth (Shrimp Rack 1)", () => del(find((d) => d.tankId === T["Shrimp Rack 1"] && d.type === "birth"), "Birth"));
  await step("phone Delete: the voice Loss 'neons' (matched no row in the old rules)", () => del(find((d) => d.what === "neons" && d.type === "loss"), "Loss"));
  await step("phone Delete: a 2025 Guppy Sale (Guppy Grow-out)", () => del(find((d) => d.tankId === T["Guppy Grow-out"] && d.type === "sale" && d.date < "2026-01-01"), "Sale"));
  await step("phone Delete: a 2025 Neon Tetra Loss said by voice ('neon')", () => del(find((d) => d.tankId === T["Community 75g"] && d.type === "loss" && d.what === "neon" && d.date < "2026-06-01"), "Loss"));
  // 7. the dashboard deletes an old entry and edits one
  const findHA = (pred) => ha.lists.log.map((x) => ({ x, d: P(x.description) })).filter(({ d }) => !d.fx && pred(d)).pop();
  await step("dashboard Delete: a 2025 Blue Dream Shrimp Birth (Shrimp Rack 2)", async () => { const o = findHA((d) => d.tankId === T["Shrimp Rack 2"] && d.type === "birth" && d.date < "2026-01-01"); await dash.c._removeLog("todo.fish_log", o.x.uid, "Birth"); await tick(200); return o.d.date + " " + o.d.count; });
  await step("sync", sync);
  // the dashboard shows what Home Assistant holds; Home Assistant and the phone agree
  const pN = numbers(app.phone()), hN = numbers(ha.lists);
  console.log(J({ steps, phoneVsHA: diffNumbers(pN, hN), dashboardVsHA: diffNumbers(hN, cardNumbers(dash.c)), phoneCardVsPhone: diffNumbers(pN, cardNumbers(pc)), finalPhone: pN }, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
