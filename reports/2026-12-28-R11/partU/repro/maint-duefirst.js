// R7 part U (3): Maintenance Days on (one Monday a week, Closest) are phone-only on purpose (AGENTS.md: "Phone only: it never
// goes to Home Assistant, so the dashboard's dates don't move"; owner: a 10-day job landing every 7 is fine). This shows the
// app and its dashboard card on the same 10-day jobs, so the difference is seen as the documented one, and that each app's
// Due first big line agrees with its own Today. Run: REPO=<checkout> node maint-duefirst.js
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim(), tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
(async () => {
  console.log(`# Maintenance Days (Mon, Closest) on 10-day jobs: app vs its dashboard card; ${REPO}`);
  // ---- Leaflitter: app (phone has maint) vs the dashboard card (no maint) ----
  const bin = { summary: "Ten", status: "completed", d: { id: "ten", species: "Porcellio scaber", kind: "isopod", count: 30, added: "2026-11-01", last_care: "2026-12-23", protein: "2026-12-17", every: { protein: 10 } } };
  const files = { "fishroom/tanks.json": J([{ uid: "b0", summary: bin.summary, status: bin.status, description: J(bin.d) }]), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  const a = await B.boot({ files, freeColonies: 99, ls: { "isopod/maint": J({ days: [1], mode: "closest" }) } });
  const card = a.w.document.querySelector("isopod-room-card"), R = card.shadowRoot; await tick(200);
  R.querySelector('[data-open="Ten"]').click(); await tick(100);
  const prow = [...R.querySelectorAll("#ov .kv")].find((x) => sq(x.children[0].textContent) === "Protein");
  const today = card.dueSchedule(14).find((d) => d.items.some((it) => it.kind === "Protein"));
  console.log(`Leaflitter app (maint on): Protein "${sq(prow && prow.children[1].textContent)}"; listed for ${today && today.date}`);
  // the dashboard card on the same bin (no app, no maint)
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window, RD = w.Date, t0 = RD.now(), fixed = RD.parse("2026-12-24T17:00:00Z");
  w.Date = class extends RD { constructor(...x) { if (x.length) super(...x); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
  const data = { "todo.isopods": [{ uid: "b0", summary: "Ten", status: "completed", description: J(bin.d) }], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_notes": [] };
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  c.hass = { states: {}, callService: async () => ({}), callWS: async () => ({}), connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => ({ response: { [m.target && m.target.entity_id]: { items: data[m.target && m.target.entity_id] || [] } } }) } };
  await tick(200);
  c.shadowRoot.querySelector('[data-open="Ten"]').click(); await tick(100);
  const drow = [...c.shadowRoot.querySelectorAll("#ov .kv")].find((x) => sq(x.children[0].textContent) === "Protein");
  console.log(`Leaflitter dashboard card (no maint): Protein "${sq(drow && drow.children[1].textContent)}"`);
  // ---- Corkbark: app with maint vs the Reptiles card ----
  const an = [{ uid: "m1", summary: "Tenny", status: "needs_action", description: J({ id: "tenny", species: "Ball Python", feedDays: 10, care: { water: 10 }, careSet: { water: "2026-12-01" } }) }];
  const lg = [{ uid: "m2", summary: "w", status: "needs_action", description: J({ id: "w1", animalId: "tenny", type: "care", care: "water", date: "2026-12-17", sortKey: Date.parse("2026-12-17T16:00:00Z"), ts: Date.parse("2026-12-17T16:00:00Z") }) }];
  const h = await C.boot(REPO, { "reptileroom/animals.json": J(an), "reptileroom/log.json": J(lg), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/settings.json": J({ maint: { days: [1], mode: "closest" } }) }, Date.parse("2026-12-21T12:00:00"));
  await h.openAnimal("Tenny");
  const tr = h.$('[data-act="caredone"][data-care="water"]'), row = tr && tr.closest(".trow");
  console.log(`Corkbark app (maint on): Water "${sq(row && row.querySelector(".tdue").textContent)}" / "${sq(row && row.querySelector(".tx").textContent)}"; settings ${J(h.R.model && h.R.db ? h.R.db.settings : "")}`);
  const r = rig.make({ "todo.reptiles": an.map((x) => ({ ...x })), "todo.reptile_log": lg.map((x) => ({ ...x })) }, { now: Date.parse("2026-12-21T19:00:00Z") });
  await r.ready();
  const div = r.w.document.createElement("div"); div.innerHTML = r.card._careHtml(r.card._model().animals[0]);
  console.log(`Reptiles card (no maint): Water "${sq(div.querySelector(".duebig").textContent)}" / "${sq(div.querySelector(".duebig").nextElementSibling.textContent)}"`);
  console.log("(different on purpose: Maintenance Days are phone only; not reported)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
