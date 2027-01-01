// E17 part B: Leaflitter (the phone app: its own copy of the Isopod Grove card on the phone's Store) vs the dashboard Isopod
// Grove card (on a pretend Home Assistant holding the SAME lists, the scripts as IsoScripts, the JS copy the repo keeps),
// Thu Dec 31 2026 noon Phoenix: what each says is due on each of the next 7 days (dueSchedule: header, reminders, widget),
// per bin (misting, protein, calcium, top-up), Add A Job (every N days, On These Days, Just Once), and the Money totals.
// Maintenance Days are off on the phone (they are phone-only by design). REPO=<checkout> node repro/leaf-dash-parity.js
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const L = require("./leaf-lib.js"), J = L.J;
const REPO = process.env.REPO || "/root/w/e17w";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const bin = (name, last, every, extra = {}) => ({ uid: `u-${name.replace(/\W/g, "")}`, summary: name, status: "needs_action", description: J({ id: `bin-${name.replace(/\W/g, "")}`, added: "2026-06-01", last_care: last, protein: "2026-12-20", calcium: "2026-12-10", topup: "2026-12-01", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14, topup: 30 }, ...extra }) });
const ev = (sp, date, event, more = {}) => ({ uid: `l-${sp}-${date}-${event}`.replace(/\W/g, ""), summary: `${date} · ${sp} · ${event}`, status: "needs_action", description: J({ type: "event", id: `e-${sp}-${date}-${event}`.replace(/\W/g, ""), date, sortKey: Date.parse(date + "T16:00:00Z"), species: sp, event, updated: 1, v: 1, ...more }) });
const bins = [
  bin("Dairy Cow", "2026-12-29", 2, { jobs: [{ id: "j-sort", name: "Sort Mancae", weekdays: [4], every: 7, unit: "d", start: "2026-12-01" }, { id: "j-once", name: "New Leaf Litter", once: true, start: "2026-12-30" }] }),
  bin("Rubber Ducky", "2026-12-24", 3, { jobs: [{ id: "j-3", name: "Check Moss", every: 3, unit: "d", start: "2026-12-20" }] }),
  bin("Zebra", "2026-12-31", 4),
];
const log = [ev("Dairy Cow", "2026-12-10", "Sold", { quantity: 5, price: 40, fee: 4 }), ev("Zebra", "2026-12-12", "Purchase", { quantity: 10, price: 30 })];
async function dashCard() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const NOW = Date.parse("2026-12-31T19:00:00Z"), RD = w.Date, t0 = RD.now(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW + RD.now() - t0); } static now() { return NOW + RD.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/carejobs.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const lists = { "todo.isopods": JSON.parse(J(bins)), "todo.isopod_log": JSON.parse(J(log)), "todo.isopod_supplies": [], "todo.isopod_deleted": [], "todo.isopod_notes": [] };
  const subs = {};
  const hass = { states: {}, user: { name: "Stephen" }, language: "en", locale: { language: "en" }, themes: {}, config: {}, services: { script: { isopod_log: {}, isopod_add: {} }, todo: { add_item: {}, update_item: {}, remove_item: {} } },
    connection: { subscribeMessage(cb, m) { (subs[m.entity_id] = subs[m.entity_id] || []).push(cb); setTimeout(() => cb({ items: (lists[m.entity_id] || []).map((x) => ({ ...x })) }), 0); return Promise.resolve(() => {}); }, async sendMessagePromise(m) { if (m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: lists[e] || [] } } }; } return { response: { ok: false, error: "not in this test" } }; } },
    async callService() { throw new Error("not in this test"); } };
  const c = w.document.createElement("isopod-room-card"); c.setConfig({ type: "custom:isopod-room-card", ask: false }); w.document.body.appendChild(c); c.hass = hass;
  await L.tick(200);
  return { w, c };
}
const sched = (c) => c.dueSchedule(7).map((d) => `${d.date}: ${(d.named || []).join(" | ")}`);
const money = (c) => { const m = c._model(); const s = (m.money || m.spend || {}); return J(Object.keys(s).length ? s : { note: "(no money object)" }).slice(0, 300); };
(async () => {
  say(`# E17 B: Leaflitter vs the dashboard Isopod Grove card, the same lists, Thu Dec 31 2026 12:00 Phoenix (${REPO})`);
  const files = { "fishroom/tanks.json": J(bins), "fishroom/log.json": J(log) };
  const h = await L.leaflitter({ files, now: "2026-12-31T12:00:00" });
  const D = await dashCard();
  const a = sched(h.card), b = sched(D.c);
  let diffs = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const s = a[i] === b[i]; if (!s) diffs++; say(`${s ? "SAME" : "DIFF"} app ${J(a[i])}\n     dashboard ${J(b[i])}`); }
  const dn = (c) => J(c._dueNow(c._model().bins.filter((x) => !x._d.archived)));
  { const x = dn(h.card), y = dn(D.c); const s = x === y; if (!s) diffs++; say(`${s ? "SAME" : "DIFF"} due now: app ${x} | dashboard ${y}`); }
  // Money: the card's own tile numbers (the same helper on both sides)
  const tile = (c) => ((c.shadowRoot.querySelector(".mt-grid") || {}).textContent || "").replace(/\s+/g, " ").trim();
  say(`Money tile: app ${J(tile(h.card) || "(the app draws Money on its own tab)")} | dashboard ${J(tile(D.c))}`);
  say(`Leaflitter Today (the app's own screen): ${J(String(await h.tab("today")).slice(0, 400))}`);
  say(`${diffs} DIFF rows`);
  fs.writeFileSync(path.join(__dirname, "../out/leaf-dash-parity.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
