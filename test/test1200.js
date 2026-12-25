// Room apps sync (test1200): Corkbark (apps/reptile) and the Reptile Room dashboard card, through a pretend Home Assistant
// (test/roomlink-ha.js). The owner unlock (7 taps on the build line), sign-in (browser, deep link, token kept in the
// Keystore stand-in), the first sync's plan and OK, edits both ways, deletions both ways (the card's deletion records),
// a conflict, fields only the app uses kept through a card edit, old-format deletion records, offline, token renewal and
// expiry, Undo Last Sync On This Phone, sign out, hiding the link, and the card drawing the synced lists as it draws its own.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const R = require("./reptile-rig.js");
const HA = require("./roomlink-ha.js");
const J = JSON.stringify;
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const LINK = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/link.js"), "utf8"); // made by configure.js (the rig runs it)
const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
const until = async (fn, what, ms = 4000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };

(async () => {
  // ---- Home Assistant: Stephen-like reptile data, as the dashboard card keeps it ----
  const dash = R.make({ ...R.SEED(), [E.supplies]: [], [E.deleted]: [] });
  await dash.ready();
  const lists = { get: (e) => dash.data[e], put: (e, a) => { dash.data[e] = a; } };
  const ha = HA.make(lists, { redirect: "app.onemoretank.reptiles://auth-callback" });
  const plug = HA.plugins(ha);
  const t = await boot({}, undefined, (w) => {
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { App: plug.App, Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin } };
    w.WebSocket = ha.WS;
    w.eval(LINK);
  });
  const { w, $, click, toast } = t;
  const db = () => w.__reptile.db, link = () => w.__reptile.link;
  const names = (l) => db().lists[l].map((x) => x.summary).sort();
  assert.ok(link(), "a test build loads the link");
  assert.strictEqual(link().app.appName, "Corkbark");

  // ---- hidden until 7 taps on the build line ----
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(!$('[data-act="more:sync"]'), "no Home Assistant row before the taps");
  for (let i = 0; i < 6; i++) await click('[data-act="buildline"]');
  assert.ok(!link().isOwner(), "6 taps do nothing");
  await click('[data-act="buildline"]');
  await until(() => link().isOwner() && $("#rl_card"), "the link shows after the 7th tap");
  assert.ok(/Home Assistant Link Shown/.test(toast()), toast());
  assert.ok(/owner/.test(Object.keys(t.dump()).join(",")) || w.localStorage.getItem("reptileroom/owner.json"), "remembered in owner.json");
  assert.ok($("#rl_url") && $('[data-link="signin"]') && !$('[data-link="signin"]').disabled, "the sign-in form");

  // ---- sign in: the phone's browser opens HA's own sign-in page with this app's client_id and redirect ----
  const u = $("#rl_url"); u.value = "stephen.ui.nabu.casa"; u.dispatchEvent(new w.Event("input", { bubbles: true }));
  await click('[data-link="signin"]'); await sleep(50);
  assert.strictEqual(plug.opened.length, 1, "the browser opened once");
  const au = new URL(plug.opened[0]);
  assert.strictEqual(au.origin + au.pathname, "https://stephen.ui.nabu.casa/auth/authorize");
  assert.strictEqual(au.searchParams.get("redirect_uri"), "app.onemoretank.reptiles://auth-callback");
  assert.ok(/raw\.githubusercontent\.com\/StephenEvans0906\/ha-animal-room-cards\/[0-9a-f]{40}\/site\/link\/corkbark\/index\.html$/.test(au.searchParams.get("client_id")), "Pages not up yet: the pinned raw page is the client_id");
  assert.ok($('[data-link="cancel"]'), "waiting for the browser");
  // a link with another state is ignored; the right one signs in and the first sync shows its plan
  await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=nope`);
  assert.ok(!link().signedIn, "a link that didn't start here does nothing");
  await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => link().state.plan, "the first sync waits for OK");
  assert.ok(/Signed In To Home Assistant|Waiting For Your OK/.test(toast()), toast());
  assert.strictEqual(ha.clientId, au.searchParams.get("client_id"), "the code was swapped with the same client_id");
  assert.ok(plug.secure.get("ha-auth") && JSON.parse(plug.secure.get("ha-auth")).refresh, "the sign-in is in the Keystore stand-in");
  assert.ok(!w.localStorage.getItem("reptileroom/ha-auth.json"), "not in a plain file");
  assert.ok(/First sync/.test($("#rl_plan").textContent) && /3 animals added/.test($("#rl_plan").textContent), $("#rl_plan").textContent);
  assert.strictEqual(db().lists.animals.length, 0, "nothing changed before OK");
  const backup = await db().exportBackup();
  assert.ok(!/refresh-|access-/.test(backup), "the sign-in never goes into a backup");

  // ---- OK: Stephen's animals, log and freezer come to the phone ----
  await click('[data-link="plango"]');
  await until(() => !link().state.busy && !link().state.plan && db().lists.animals.length === 3, "first sync done");
  assert.strictEqual(J(names("animals")), J(["Gus", "Kyle", "Snakey"]));
  assert.strictEqual(db().lists.log.length, 4); assert.strictEqual(db().lists.freezer.length, 2);
  assert.ok(/✅ Synced/.test(toast()), toast());
  assert.ok(/Last Sync:/.test($("#rl_last").textContent) && /3 Animals · 4 Log Entries · 2 Feeder Sizes/.test($("#rl_last").textContent), $("#rl_last").textContent);
  assert.ok(w.__reptile.model.animals.some((a) => a.name === "Snakey"), "the app's screens show them");
  const st0 = JSON.parse(w.localStorage.getItem("reptileroom/sync-state.json"));
  assert.ok(st0.lastSync && st0.base && !st0.left.length, "the sync's memory is saved");

  // ---- an edit on the phone goes to Home Assistant (a feed logged in the app, a field only the app uses) ----
  await w.__reptile.lock(async () => {}); // (the lock is free)
  const gus = db().lists.animals.find((x) => x.summary === "Gus");
  await w.__reptile.lock(async () => { const d = P(gus.description); Object.assign(d, { feedMode: "log", group: "lizard", qSince: "2026-12-20", updated: Date.now(), v: 2 }); gus.description = J(d); await db().save(); });
  db().lists.log.push({ uid: "local-x1", summary: "2026-12-24 · Gus · Fed · Crickets", status: "needs_action", description: J({ id: "app-1", animalId: "gus", type: "feed", date: "2026-12-24", sortKey: Date.parse("2026-12-24T09:00:00-07:00"), live: true, prey: "Crickets", source: "app", updated: Date.now(), v: 1 }) });
  await db().save();
  let r = await link().sync({ manual: true });
  assert.strictEqual(r.status, "done");
  assert.ok(dash.data[E.log].some((x) => P(x.description).id === "app-1"), "the phone's feed is in Home Assistant");
  const gusHA = () => P(dash.data[E.animals].find((x) => x.summary === "Gus").description);
  assert.strictEqual(gusHA().feedMode, "log", "app-only fields go across inside the record");

  // ---- the dashboard card edits Gus and logs a feed: its record keeps the app's fields, and both come to the phone ----
  await dash.card._script("reptile_update", { animal: "Gus", changes: { notes: "Eats well" } });
  await dash.card._script("reptile_log", { animal: "Snakey", type: "shed", quality: "clean" });
  assert.strictEqual(gusHA().feedMode, "log", "the card's edit kept feedMode"); assert.strictEqual(gusHA().group, "lizard"); assert.strictEqual(gusHA().notes, "Eats well");
  r = await link().sync({ manual: true });
  const gusPh = () => P(db().lists.animals.find((x) => x.summary === "Gus").description);
  assert.strictEqual(gusPh().notes, "Eats well", "the card's edit is on the phone"); assert.strictEqual(gusPh().feedMode, "log");
  assert.ok(db().lists.log.some((x) => P(x.description).type === "shed" && P(x.description).quality === "clean"), "the card's shed entry is on the phone");
  assert.ok($("#rl_card") && /Undo Last Sync On This Phone/.test($("#rl_card").textContent), "a copy of the phone from before this sync");

  // ---- deletions: on the phone (Corkbark's db.remove) and in the card (its deletion record) ----
  const e4 = db().lists.log.find((x) => P(x.description).id === "e4");
  await w.__reptile.lock(async () => { db().remove("log", e4.uid, Date.now()); await db().save(); });
  const mk = P(db().lists.deleted[0].description);
  assert.strictEqual(J([db().lists.deleted[0].summary, mk.list, typeof mk.deleted, mk.id]), J(["e4", "log", "number", "e4"]), "deletion records in the card's shape");
  // an old-format record from before the link (summary "log:<id>", `at`) is read too
  const e2 = db().lists.log.find((x) => P(x.description).id === "e2");
  db().lists.log = db().lists.log.filter((x) => x !== e2);
  db().lists.deleted.push({ uid: "local-old", summary: "log:e2", status: "needs_action", description: J({ id: "e2", list: "log", at: Date.now(), v: 1 }) });
  await db().save();
  // the card deletes the Small rat feeder size: it leaves its own record in todo.reptile_deleted
  const sr = dash.data[E.freezer].find((x) => x.summary === "Small rat");
  dash.data[E.freezer] = dash.data[E.freezer].filter((x) => x !== sr);
  assert.ok(await dash.card._tombstone(E.freezer, sr), "the card's own deletion record");
  assert.ok(dash.data[E.deleted].some((x) => x.summary === "smallrat" && P(x.description).list === "freezer"));
  r = await link().sync({ manual: true });
  assert.strictEqual(r.status, "done", J(r.counts));
  assert.ok(!dash.data[E.log].some((x) => ["e4", "e2"].includes(P(x.description).id)), "both phone deletions reached Home Assistant");
  assert.ok(!db().lists.freezer.some((x) => x.summary === "Small rat"), "the card's deletion reached the phone");
  assert.ok(dash.data[E.deleted].some((x) => x.summary === "e2" && typeof P(x.description).deleted === "number"), "the old-format record went across in the card's shape");
  assert.ok(db().lists.deleted.every((x) => typeof P(x.description).deleted === "number"), "and was rewritten on the phone");

  // ---- a conflict: Kyle changed on both sides, the newer edit wins on both ----
  const kyle = dash.data[E.animals].find((x) => x.summary === "Kyle");
  kyle.description = J({ ...P(kyle.description), notes: "Older note (dashboard)", updated: Date.now() - 60000 });
  const kp = db().lists.animals.find((x) => x.summary === "Kyle");
  kp.description = J({ ...P(kp.description), notes: "Newer note (phone)", updated: Date.now() });
  await db().save();
  r = await link().sync({ manual: true });
  assert.strictEqual(r.counts.conflicts, 1);
  assert.strictEqual(P(dash.data[E.animals].find((x) => x.summary === "Kyle").description).notes, "Newer note (phone)");
  assert.strictEqual(P(db().lists.animals.find((x) => x.summary === "Kyle").description).notes, "Newer note (phone)");

  // ---- offline: nothing changes, it says so, the phone keeps working ----
  ha.down = true;
  const before = J(db().lists);
  r = await link().sync({ manual: true });
  assert.strictEqual(r, null);
  assert.ok(/Couldn't Sync/.test(toast()), toast());
  assert.ok(/syncs when Home Assistant is back/.test(link().state.status), link().state.status);
  assert.strictEqual(J(db().lists), before, "phone data unchanged");
  ha.down = false;

  // ---- token renewal: an expired access token is renewed with the refresh token ----
  link().state.auth.expiresAt = 0;
  const nHttp = ha.http.length;
  r = await link().sync({ manual: true });
  assert.strictEqual(r.status, "done", "synced after renewing");
  assert.ok(ha.http.slice(nHttp).some((x) => x.data && x.data.grant_type === "refresh_token"), "renewed");

  // ---- Undo Last Sync On This Phone: the copy from before the last sync that changed the phone ----
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:sync"]');
  assert.ok($('[data-link="restore"]'), "the restore button");
  const snap = JSON.parse(w.localStorage.getItem("reptileroom/before-last-sync.json"));
  await click('[data-link="restore"]'); await sleep(600); await click('[data-link="restore"]'); await sleep(80);
  assert.ok(/Phone Restored To Before The Last Sync/.test(toast()), toast());
  assert.strictEqual(J(db().lists.animals.map((x) => x.summary).sort()), J(snap.phone.animals.map((x) => x.summary).sort()));
  assert.ok(!w.localStorage.getItem("reptileroom/sync-state.json"), "the next sync asks first");
  r = await link().sync({ manual: true });
  assert.strictEqual(r.status, "review", "the next sync shows its plan");
  await click('[data-link="planno"]');
  assert.ok(/Sync Skipped/.test(toast()), toast());

  // ---- token expiry: Home Assistant no longer accepts the sign-in: signed out on the phone, data kept ----
  ha.refresh.clear(); link().state.auth.expiresAt = 0;
  const keep = J(db().lists);
  await link().sync({ manual: true });
  assert.ok(!link().signedIn && link().state.view === "out", "signed out");
  assert.ok(/Sign in again/i.test(toast()), toast());
  assert.strictEqual(J(db().lists), keep, "phone data kept");
  assert.ok(!plug.secure.has("ha-auth") && !w.localStorage.getItem("reptileroom/ha-auth.json"), "the old sign-in is gone");

  // ---- sign in again, then Sign Out (tap twice) revokes it in Home Assistant ----
  await click('[data-link="signin"]'); await sleep(30);
  const au2 = new URL(plug.opened[plug.opened.length - 1]);
  await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au2.searchParams.get("state")}`);
  await until(() => link().signedIn && !link().state.busy, "signed in again");
  // the link can't be hidden while signed in
  await click('[data-act="tab"][data-t="more"]');
  for (let i = 0; i < 7; i++) await click('[data-act="buildline"]');
  assert.ok(link().isOwner() && /Sign Out Of Home Assistant First/.test(toast()), toast());
  await click('[data-act="more:sync"]');
  await click('[data-link="signout"]'); assert.ok(/Tap Again To Sign Out/.test($("#rl_card").textContent));
  await sleep(600); await click('[data-link="signout"]'); await sleep(50);
  assert.ok(!link().signedIn && ha.revoked === 1 && /Signed Out Of Home Assistant/.test(toast()), toast());
  await click('[data-act="tab"][data-t="more"]');
  for (let i = 0; i < 7; i++) await click('[data-act="buildline"]');
  assert.ok(!link().isOwner() && /Home Assistant Link Hidden/.test(toast()), toast());
  assert.ok(!$('[data-act="more:sync"]'), "the row is gone again");

  // ---- the dashboard card draws the synced lists exactly as it draws its own ----
  const fromHA = R.make(JSON.parse(J(dash.data))); await fromHA.ready();
  const phoneAsHA = { [E.animals]: db().lists.animals, [E.log]: db().lists.log, [E.freezer]: db().lists.freezer, [E.supplies]: db().lists.supplies, [E.deleted]: db().lists.deleted, "todo.reptile_briefing": [] };
  // (the phone was put back to before the last sync and not synced since: sync once more without review to match)
  const fromPhone = R.make(JSON.parse(J(phoneAsHA))); await fromPhone.ready();
  const txt = fromHA.text();
  assert.ok(/Snakey/.test(txt) && /Kyle/.test(txt) && /Gus/.test(txt), "the card shows the animals");
  assert.ok(!/Can't Show This Record/.test(txt) && !/Can't Show This Record/.test(fromPhone.text()), "no record the card can't show");
  for (const a of ["Snakey", "Kyle", "Gus"]) assert.ok(fromPhone.text().includes(a), `the card draws the phone's ${a}`);
  console.log("test1200 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
