// Step 2 of J: the NEW app starts on the phone files the old app left, and syncs with a Home Assistant holding the same
// data; then the NEW dashboard card opens on Home Assistant's lists. Reports every livestock number that moves, every write
// to Home Assistant, every toast, and the first sync's plan.
//   A: the real upgrade (the old build's sync memory is there)
//   B: a first sync (no sync memory: e.g. signing in again after the update), Home Assistant holding the same data
// Run: node upgrade-start.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, numbers, diffNumbers, fakeHA, dashboard, cardNumbers, clone } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const oldNums = P(fs.readFileSync(path.join(OUT, "old-numbers.json"), "utf8"));
const phoneFiles = (noState) => { const f = {}; for (const [k, v] of Object.entries(oldFiles)) if (!(noState && k === "sync-state.json")) f[`fishroom/${k}`] = v; return f; };
const haWrites = (ha) => ha.writes.map((x) => `${x.from} ${x.service} ${x.entity} ${x.rename || ""} ${x.desc ? x.desc.slice(0, 160) : ""}`);

async function scenario(label, noState) {
  const out = { label };
  const ha = fakeHA(oldHA);
  const app = await bootApp(phoneFiles(noState), ha);
  await app.idle();
  out.afterStart = { syncline: app.syncline(), ha_detail: app.$("ha_detail").textContent, msg: app.$("msg").textContent.trim(), plan: app.$("sync_plan").classList.contains("hidden") ? null : app.$("sp_text").textContent };
  out.haWritesBeforeOk = haWrites(ha);
  if (out.afterStart.plan) { app.$("sp_go").click(); await app.idle(); }
  await tick(4800); await app.idle(); // a follow-up sync after a recount fires 4 s later
  out.after = { syncline: app.syncline(), ha_detail: app.$("ha_detail").textContent, msg: app.$("msg").textContent.trim() };
  out.toasts = app.toasts.slice();
  out.scripts = app.scripts.map((s) => `${s.svc} -> ${J(s.r).slice(0, 300)}`);
  out.haWrites = haWrites(ha);
  out.phoneMoved = diffNumbers(oldNums, numbers(app.phone()));
  out.haMoved = diffNumbers(oldNums, numbers(ha.lists));
  // the card on the phone: what it shows
  const c = app.card();
  out.phoneCardShows = c ? diffNumbers(oldNums, cardNumbers(c)) : "no card";
  out.phoneFilesWritten = [...new Set(app.writes)];
  // did any stored record change (not just numbers)?
  const ph = app.phone(), changed = [];
  for (const n of ["tanks", "log", "supplies", "deleted"]) {
    const was = new Map(P(oldFiles[`${n}.json`]).map((x) => [x.uid, x])); const now = new Map(ph[n].map((x) => [x.uid, x]));
    for (const [u, x] of now) { const o = was.get(u); if (!o) changed.push(`${n} added: ${x.summary}`); else if (o.description !== x.description || o.summary !== x.summary) changed.push(`${n} changed: ${x.summary} :: ${o.description.slice(0, 200)} => ${x.description.slice(0, 200)}`); }
    for (const [u, x] of was) if (!now.has(u)) changed.push(`${n} removed: ${x.summary}`);
  }
  out.phoneRecordsChanged = changed;
  return { out, ha, app };
}

(async () => {
  const A = await scenario("A: upgrade with the old sync memory", false);
  console.log(J(A.out, null, 1));
  // the NEW dashboard card opens on Home Assistant's lists (as they are after A)
  const ha2 = fakeHA(A.ha.lists);
  const d = await dashboard(L.NEW, ha2); await tick(1000);
  console.log(J({ dashboard: { writesOnOpen: ha2.writes.length, scriptsCalled: ha2.scripts, toasts: d.toasts, showsVsOld: diffNumbers(oldNums, cardNumbers(d.c)) } }, null, 1));
  // and on the untouched old Home Assistant lists (the dashboard updated before the phone)
  const ha3 = fakeHA(oldHA);
  const d3 = await dashboard(L.NEW, ha3); await tick(1000);
  for (const id of [...new Set(P(ha3.lists.tanks.map((x) => x.summary).length ? "[]" : "[]"))]) void id;
  // open every tank's popup once (renders Recent, Status) and the Money popup
  for (const b of [...d3.R.querySelectorAll("[data-open]")]) { b.click(); await tick(20); const x = d3.R.getElementById("close"); if (x) { x.click(); await tick(10); } }
  console.log(J({ dashboardOnOldLists: { writesOnOpen: ha3.writes.length, scriptsCalled: ha3.scripts, toasts: d3.toasts, showsVsOld: diffNumbers(oldNums, cardNumbers(d3.c)) } }, null, 1));
  const B = await scenario("B: first sync (no sync memory), Home Assistant holding the same data", true);
  console.log(J(B.out, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
