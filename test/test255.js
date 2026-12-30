// Isopod Phase I6 (test255): per-bin care schedules (misting, protein, calcium, litter / substrate top-up; blank = default,
// 0 = none), dueSchedule() and the header summary from them (not only the Monday tended check), alerts that age out (mancae
// after 30 days, open problems counted in the header, "No Count In 90 Days"), and the weekly grid read from the log too.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window;
// Tue Dec 22, 2026 noon Phoenix (week of Mon Dec 21)
const RealDate = w.Date, t0 = RealDate.now(), fixed = Date.parse("2026-12-22T19:00:00Z");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const sq = (t) => String(t || "").replace(/\s+/g, " ").trim();
const bin = (uid, summary, d, status = "needs_action") => ({ uid, summary, status, description: J({ care: { looks: "ok", mist_schedule: "Weekly is fine." }, ...d }) });

const data = {
  "todo.isopods": [
    // misted Monday: tended (due next Monday); protein 20 days ago: due (default 14); calcium never: due 30 days after Added
    bin("b1", "Rubber Ducky", { added: "2026-11-01", last_care: "2026-12-21", protein: "2026-12-02", count: 30 }),
    // last misted a week ago Tuesday: due today; twice a week from the care card: every 3 days
    bin("b2", "Zebra", { added: "2026-12-01", last_care: "2026-12-15", care: { mist_schedule: "Needs misting twice a week." }, every: { protein: 0, calcium: 0 } }),
    // misted yesterday but its schedule says every 3 days: tended; mancae from October (aged out); a problem; no count since August
    bin("b3", "Dairy Cow", { added: "2026-08-01", last_care: "2026-12-21", every: { mist: 3, protein: 0, calcium: 0 }, mancae: "2026-10-01", problem: "Dec 20: mites", count: 12 }),
    // old text date ("Dec 15") still read
    bin("b4", "Panda King", { added: "Dec 1, 2026", last_care: "Dec 15", every: { protein: 0, calcium: 0 } }),
  ],
  "todo.isopod_log": [
    { uid: "l1", summary: "Dec 15 · Zebra · Misted & Fed", status: "needs_action", description: J({ type: "event", id: "e1", date: "2026-12-15", sortKey: 1, species: "Zebra", event: "Misted & Fed" }) },
    { uid: "w1", summary: "Week of Dec 14", status: "needs_action", description: J({ type: "week", week: "2026-12-14", done: [], missed: ["Zebra"] }) },
  ],
  "todo.isopod_notes": [],
};

(async () => {
  const calls = [];
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  c.hass = { states: {}, connection: {
    subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => { if (m.service === "get_items") return { response: { [m.target.entity_id]: { items: data[m.target.entity_id] } } }; calls.push(m); return { response: { ok: true, summary: "ok", id: `id${calls.length}` } }; } },
    callService: async (dm, sv, d) => { calls.push({ dm, sv, d }); if (sv === "update_item") { const it = data[d.entity_id].find((x) => x.uid === d.item); if (d.description) it.description = d.description; } } };
  await tick();
  const R = c.shadowRoot, $ = (id) => R.getElementById(id);
  const tile = (n) => sq([...R.querySelectorAll(".tile")].find((t) => t.dataset.open === n).textContent);

  // header: misting due from the schedule (Zebra twice a week, Panda King weekly from Dec 15), plus protein / calcium / problems
  const big = sq(R.querySelector(".big").textContent);
  assert.ok(/^2 Of 4 Colonies Need Tending/.test(big), big);
  assert.ok(/1 Protein Due/.test(big) && /1 Calcium Due/.test(big) && /⚠️ 1 Problem/.test(big), big);
  assert.ok(/Tended/.test(tile("Rubber Ducky")) && /Needs Tending/.test(tile("Zebra")) && /Tended/.test(tile("Dairy Cow")) && /Needs Tending/.test(tile("Panda King")));
  assert.ok(/🍤 Protein Overdue/.test(tile("Rubber Ducky")) && /🦴 Calcium Due/.test(tile("Rubber Ducky")) || /🦴 Calcium Overdue/.test(tile("Rubber Ducky")), tile("Rubber Ducky"));
  // alerts age out: mancae from October isn't shown; no count since August is
  assert.ok(!/👶/.test(tile("Dairy Cow")) && /No Count In 90d/.test(tile("Dairy Cow")), tile("Dairy Cow"));
  assert.ok(!/No Count In 90d/.test(tile("Rubber Ducky")), "added Nov 1: not 90 days yet");

  // dueSchedule: today has the overdue and due-today items; a later day has the next ones
  const ds = c.dueSchedule(14);
  assert.strictEqual(ds.length, 14); assert.strictEqual(ds[0].date, "2026-12-22");
  assert.ok(ds[0].named.some((x) => /^Misting: .*Zebra/.test(x) && /Panda King/.test(x)), J(ds[0].named));
  assert.ok(ds[0].named.some((x) => /^Protein: Rubber Ducky$/.test(x)), J(ds[0].named));
  const dc = ds.find((x) => x.items.some((i) => i.bin === "Dairy Cow" && i.kind === "Misting"));
  assert.strictEqual(dc.date, "2026-12-24", "every 3 days from Dec 21");
  assert.ok(ds.find((x) => x.items.some((i) => i.bin === "Rubber Ducky" && i.kind === "Misting")).date === "2026-12-28", "weekly from Monday");
  assert.strictEqual(w.IsopodLogic.schedEvery({}, "topup"), 30, "top-up is every 30 days by default (Dec 30 2026)"); assert.strictEqual(w.IsopodLogic.schedEvery({ every: { topup: 0 } }, "topup"), 0, "0 still turns it off");

  // Tend All tends only the bins whose misting is due
  $("tendall").click(); await tick(120);
  assert.deepStrictEqual(calls.filter((x) => x.service === "isopod_log").map((x) => x.service_data.species).sort(), ["Panda King", "Zebra"]);

  // the popup: Status lines and the weekly grid from the log (Zebra's Dec 15 misting counts for that week despite "missed")
  [...R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "Zebra").click(); await tick();
  const kv = Object.fromEntries([...R.querySelectorAll("#ov .kv")].map((k) => [sq(k.children[0].textContent), sq(k.children[1].textContent)]));
  assert.ok(/Due Today|Overdue/.test(kv["Misted + Fed"]), kv["Misted + Fed"]);
  assert.strictEqual(kv.Protein, "Never LoggedNo Schedule"); // (R7 #30: never logged, no schedule, says so)
  const cells = [...R.querySelectorAll(".wkc")].map((x) => x.className);
  assert.ok(cells[1].includes(" y"), "Dec 14 week tended from the log: " + cells.join());

  // Edit Bin: the schedule boxes show defaults as placeholders; a number saves, blank goes back to the default
  $("editbtn").click(); await tick();
  assert.strictEqual($("ev_mist").getAttribute("placeholder"), "3", "twice a week");
  assert.strictEqual($("ev_protein").value, "0");
  $("ev_topup").value = "30"; $("ev_protein").value = ""; $("edsave").click(); await tick(80);
  const z = JSON.parse(data["todo.isopods"][1].description);
  assert.strictEqual(J(z.every), J({ calcium: 0, topup: 30 }));
  $("editbtn") && $("editbtn").click(); await tick();
  if ($("ev_mist")) { $("ev_mist").value = "-1"; $("edsave").click(); await tick(); }
  console.log("test255 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
