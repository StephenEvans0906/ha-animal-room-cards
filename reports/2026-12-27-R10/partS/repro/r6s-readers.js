// R6 part S (class: two readers for one value). The same old-shape value read by different Siphon screens:
//  1. A tank's Started saved as "12/26/2025" / "Dec 26, 2025" (the voice copy fish_tank_update accepts these; Edit Tank
//     keeps them as text): the popup's Started row, Share, the cycling offer (_cycOn: a tank under 120 days old), the
//     schedule base (water change due when nothing is logged), against the same tank with "2025-12-26".
//  2. Equipment Last Done "12/01/2026": a tank's equipment (read by ARC.oldDate) against Room Equipment (not read).
//  3. A supply's On Hand "2 bottles" (numOrNull) against a livestock count "12 adults" (ARC.oldNum: 12).
// Run: REPO=<checkout> node repro/r6s-readers.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const T = [
  ["t-iso", "Iso Start", { id: "iso", started: "2025-12-26" }],
  ["t-us", "US Start", { id: "us", started: "12/26/2025" }],
  ["t-mon", "Month Start", { id: "mon", started: "Dec 26, 2025" }],
  ["t-yr", "Year Start", { id: "yr", started: "2025" }],
].map(([u, n, d]) => mk(u, n, { name: n, group: "Fish", size: "20 gal", volume: 20, wcDays: 7, livestock: [{ name: "Nerites", count: "12 adults" }],
  equipmentList: [{ name: "Canister", kind: "canister", every: 30, last: "12/01/2026" }], ...d }));
T.push(...[["v-about", "Vol About", { volume: "about 75 gal" }], ["v-range", "Vol Range", { volume: "75-80 gal" }], ["v-tilde", "Vol Tilde", { volume: "~75" }]].map(([u, n, d]) => mk(u, n, { id: u, name: n, group: "Fish", wcDays: 7, livestock: [{ name: "Guppies", count: d.volume }], ...d })));
const SUP = [mk("s-1", "Prime", { id: "s1", qty: "2 bottles", unit: "bottles", low: 1 }), mk("g-1", "Air Pump", { id: "g1", kind: "gear", gk: "air", every: 30, last: "12/01/2026", added: "2026-01-01" })];
const window_tankGal = (c, t) => { try { return c.ownerDocument.defaultView.ARC.tankGal(t); } catch (e) { return "err"; } };
(async () => {
  const out = [];
  const h = await boot({ files: { "fishroom/tanks.json": J(T), "fishroom/supplies.json": J(SUP) } });
  const c = () => h.card();
  out.push("## 1. Started in other shapes (no log entries, today Dec 20 2026)");
  out.push("tank | started saved | popup Started row | Share started | cycling offer (_cycOn) | water change status | gear next");
  for (const t of c()._model().tanks) {
    Object.assign(c()._state, { open: t.uid, ttab: "overview", modal: null }); await h.render();
    const row = h.RA(".kv").map((e) => h.sq(e.textContent)).find((x) => /^Started/.test(x)) || "(none)";
    let cyc = "?"; try { cyc = J(c()._cycOn(t)); } catch (e) { cyc = "err"; }
    const sd = c()._shareData(t, []);
    out.push([t.name, J(t.started), J(row), J(sd.started), cyc, J(t.statusText), J((t.gear || []).map((g) => [g.name, g.last, g.next]))].join(" | "));
  }
  c()._state.open = null; await h.render();
  out.push("", "## 2. Last Done \"12/01/2026\": tank equipment vs Room Equipment");
  const tg = c()._model().tanks[0].gear[0];
  out.push(`tank equipment Canister: last=${J(tg.last)} next=${J(tg.next)} due=${J(tg.due)}`);
  const rg = c()._rgList().find((x) => x.uid === "g-1"), st = c()._rgState(rg);
  out.push(`Room Equipment Air Pump: last=${J(rg.last)} state=${J({ next: st.next, due: st.due, left: st.left, base: st.base })}`);
  out.push("", "## 3. Text counts: a supply's On Hand vs a livestock row's count");
  const sp = c()._supList().find((x) => x.uid === "s-1");
  out.push(`supply Prime qty saved "2 bottles" → list reads ${J(sp.qty)}; low ${J(sp.low)}`);
  out.push(`livestock Nerites count saved "12 adults" → model reads ${J(c()._model().tanks[0].livestock[0].count)}`);
  Object.assign(c()._state, { modal: "supplies" }); await h.render();
  const supRow = h.RA(".modal *").map((e) => h.sq(e.textContent)).find((x) => /^Prime/.test(x) && x.length < 120) || "";
  out.push(`Supplies screen row: ${J(supRow)}`);
  out.push("", "## 4. The same text in a tank's Volume (the card's own oldVal) and in a livestock count (ARC.oldNum)");
  for (const t of c()._model().tanks.filter((x) => /^Vol /.test(x.name))) out.push(`${t.name}: saved ${J(JSON.parse(h.list("tanks").find((x) => x.uid === t.uid).description).volume)} → volume ${J(t.volume)} (tankGal ${J(window_tankGal(c(), t))}); the same text as a count → ${J(t.livestock[0].count)}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
