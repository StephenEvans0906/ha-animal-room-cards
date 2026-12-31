// E9: Siphon (Google Play store build) when Pro lapses with more than 3 tanks, what Free keeps, what comes back on
// renewal, and the restore / import routes while lapsed or Free. Real billing code against the store mock (e9-boot.js).
//   A  Pro Monthly, 6 tanks (3 used a lot lately, 3 less) → the subscription runs out → cold start: Siphon Pro Ended,
//      pick 3 (the app's own pick), 3 paused
//   B  lapsed: Add A Tank refused; Unarchive refused
//   C  lapsed: restore this phone's own Automatic Backup (Phone Data) → what is active, paused, archived after it
//   D  subscribe again → every tank active again? (paused and limit-archived)
//   E  a fresh Free phone restores a 6-tank backup → 3 archived "past the free limit" → buys Pro → how many come back
//   REPO=<checkout> node e9-lapse-siphon.js
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 500) : ""}`); };
const tanks = (h) => JSON.parse(h.files["fishroom/tanks.json"] || "[]").map((x) => ({ name: x.summary, d: JSON.parse(x.description || "{}") }));
const state = (h) => tanks(h).map((t) => `${t.name}:${t.d.archived ? "archived" + (t.d.archivedWhy ? "(" + t.d.archivedWhy + ")" : "") : t.d.paused ? "paused" : "active"}`).join(", ");
const count = (h, k) => tanks(h).filter((t) => (k === "archived" ? t.d.archived : k === "paused" ? !t.d.archived && t.d.paused : !t.d.archived && !t.d.paused)).length;
const send = (h, service, data) => h.card()._script(service, data);
const sheetText = (h) => { const r = h.card().shadowRoot; const m = r.querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ") : ""; };
async function restoreText(h, text) {
  await h.tap("#nav_more", 150); const b = h.q('[data-more="backup"]'); if (b) await h.tap(b, 150);
  h.$("pastetext").value = text; h.$("pastego").click(); await h.tick(200);
  const pd = h.$("p_detail").textContent;
  h.$("pgo").click(); await h.tick(300);
  if (/Tap Again|Sure/i.test(h.$("pgo").textContent)) { h.$("pgo").click(); await h.tick(300); }
  await h.tick(800);
  return pd;
}
(async () => {
  E.setNow("2026-11-01T09:00:00");
  const phone = { app: "siphon", store: "play", shop: {} };
  phone.shop.owned = { lifetime: false, sub: { plan: "monthly", expires: "2026-12-15T00:00:00Z", willCancel: true } };
  let h = await E.boot(phone);
  check("setup: Pro Monthly", h.w.SiphonPro.active);
  const names = ["Big Planted", "Shrimp Rack", "Betta Cube", "Old Quarantine", "Snail Jar", "Garage 75"];
  for (const n of names) { const r = await send(h, "fish_tank_update", { add: true, tank: n, changes: { group: "Fish", wcDays: 7, livestock: [], equipmentList: [] } }); if (!r || !r.ok) say("seed failed " + JSON.stringify(r)); }
  // the first 3 used lately (water changes every few days), the last 3 not since September
  for (const [i, n] of names.entries()) for (let k = 0; k < 6; k++) await send(h, "fish_log", { tank: n, type: "wc", pct: 25, date: i < 3 ? `2026-12-${String(1 + k * 2).padStart(2, "0")}` : `2026-09-${String(1 + k).padStart(2, "0")}` });
  E.setNow("2026-12-12T09:00:00");
  await h.close();
  // A: lapse
  E.setNow("2026-12-16T09:00:00");
  h = await E.boot(phone);
  check("A Pro ended: Free", !h.w.SiphonPro.active, h.toasts.join(" | "));
  await h.tick(1500);
  const st = h.card()._state;
  check("A 'Siphon Pro Ended' asks which 3 to keep", st.modal === "actives", sheetText(h).slice(0, 300));
  const save = h.card().shadowRoot.getElementById("actsave"); if (save) { save.click(); await h.tick(400); }
  say(`     after the pick: ${state(h)}`);
  check("A 3 active (the 3 used lately), 3 paused, none deleted", count(h, "active") === 3 && count(h, "paused") === 3 && tanks(h).length === 6 && ["Big Planted", "Shrimp Rack", "Betta Cube"].every((n) => tanks(h).find((t) => t.name === n && !t.d.paused)), state(h));
  // B: lapsed limits
  const nb = tanks(h).length;
  const c = h.card(); c._state.modal = "addtank"; c._render(); await h.tick(60);
  const nm = c.shadowRoot.getElementById("tname") || c.shadowRoot.querySelector('#ov input[type="text"], #ov input:not([type])');
  if (nm) { nm.value = "Fourth Tank"; nm.dispatchEvent(new h.w.Event("input", { bubbles: true })); }
  const go = c.shadowRoot.getElementById("save") || [...c.shadowRoot.querySelectorAll("#ov button")].find((b) => /^Add|Save/.test(b.textContent.trim()));
  if (go) { go.click(); await h.tick(400); }
  check("B lapsed: a new tank is refused (3 active + 3 paused)", tanks(h).length === nb, `${h.toasts.slice(-1)[0]}`);
  // C: restore this phone's own Automatic Backup while lapsed
  await h.w.SiphonAutoBackup();
  const auto = h.files["fishroom/auto-backup.json"];
  check("C the Automatic Backup was made", !!auto, auto ? `${auto.length} bytes` : "");
  if (auto) {
    const pd = await restoreText(h, auto);
    say(`     the restore said before: ${pd}`);
    say(`     after the restore: ${state(h)}`);
    say(`     toasts: ${h.toasts.slice(-3).join(" | ")}`);
    check("C restoring its own backup while lapsed changes nothing (3 active, 3 paused, none archived)", count(h, "active") === 3 && count(h, "paused") === 3 && count(h, "archived") === 0, state(h));
    check("C the restore didn't archive one of the 3 tanks the person picked to keep", ["Big Planted", "Shrimp Rack", "Betta Cube"].every((n) => tanks(h).find((t) => t.name === n && !t.d.archived && !t.d.paused)), state(h));
  }
  await h.close();
  // D: subscribe again
  phone.shop.owned.sub = { plan: "yearly", expires: "2027-12-20T00:00:00Z" };
  E.setNow("2026-12-20T09:00:00");
  phone.toasts.length = 0;
  h = await E.boot(phone); await h.tick(1500);
  say(`     after subscribing again (in the store, then opening Siphon): ${state(h)}; toasts: ${h.toasts.join(" | ")}`);
  check("D Pro again: every tank active again", h.w.SiphonPro.active && count(h, "active") === 6, state(h));
  h.pause(); await h.resume(1000);
  say(`     after the app comes back once more: ${state(h)}`);
  await h.close();
  h = await E.boot(phone); await h.tick(1500);
  say(`     after another cold start: ${state(h)}; toasts: ${h.toasts.slice(-2).join(" | ")}`);
  check("D ...or at the latest on the next cold start", count(h, "active") === 6, state(h));
  await h.close();
  // E: a fresh Free phone restores a 6-tank backup
  E.setNow("2026-12-21T09:00:00");
  const p2 = { app: "siphon", store: "play", shop: { trialUsed: true } };
  h = await E.boot(p2); await h.tick(1000);
  const pd2 = await restoreText(h, auto);
  say(`     Free restore said before: ${pd2}`);
  say(`     after: ${state(h)}; ${h.toasts.slice(-1)[0]}`);
  check("E Free restore of 6: 3 active, 3 archived past the limit, none lost", count(h, "active") === 3 && tanks(h).filter((t) => t.d.archivedWhy === "limit").length === 3 && tanks(h).length === 6, state(h));
  await h.close();
  p2.shop.owned.lifetime = true;
  h = await E.boot(p2); await h.tick(1500);
  say(`     after buying Lifetime: ${state(h)}; toasts: ${h.toasts.slice(-2).join(" | ")}`);
  const pro = h.card().shadowRoot;
  await h.tap("#nav_tanks", 200);
  const bring = [...pro.querySelectorAll("button")].find((b) => /Bring Back/i.test(b.textContent));
  check("E Pro bought: the 3 tanks archived past the free limit come back (or one 'Bring Back All' does it, as in Corkbark and Leaflitter)", count(h, "active") === 6 || !!bring, `${state(h)}; Bring Back button: ${bring ? bring.textContent : "none"}`);
  await h.close();
  say(`\n${fails} FAIL`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "e9-lapse-siphon.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
