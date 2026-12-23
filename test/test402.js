// Problem reports: the person's data never gets into the log or the report, whatever fails (uncaught error,
// unhandled rejection, a plugin error, a failed save, a ⚠️ toast, a crash note, the old log moved in).
const assert = require("assert");
const { boot, tick, leaks, SECRET, J } = require("./problems-rig.js");
(async () => {
  const old = J([{ t: "2026-12-20 10:00", m: `⚠️ Couldn't Save ${SECRET.tanks[0]}: ${SECRET.notes[0]}` }, { t: "2026-12-21 11:00", m: `Sync removed 1 doubled order entry: added ${SECRET.livestock[0]} 3` }]);
  const a = await boot({ ls: { "fishroom/problems": old }, crash: { t: Date.now() - 5000, type: "java.lang.IllegalStateException", msg: `Bad row ${SECRET.tanks[1]} with note ${SECRET.notes[1]}`, stack: `at io.github.X.y(SiphonTankWidget.java:88)\n`, cause: `org.json.JSONException: Value ${SECRET.supply}\nat a.b(C.java:1)\n`, thread: "background" } });
  const w = a.w;
  // an uncaught error with a tank name in it
  const err = new w.Error(`Can't draw ${SECRET.tanks[0]} for ${SECRET.livestock[1]}`);
  w.dispatchEvent(new w.ErrorEvent("error", { message: err.message, error: err, filename: "https://localhost/card/animal-room-cards.js", lineno: 42 }));
  // an unhandled rejection
  const ev = new w.Event("unhandledrejection"); ev.reason = new w.Error(`"${SECRET.notes[0]}" failed`); w.dispatchEvent(ev);
  // a plugin error (the widget)
  w.__widgetFail = true;
  await w.Capacitor.Plugins.SiphonWidget.refresh().catch(() => {});
  // a failed save in store.js (the disk refuses)
  const st = w.Capacitor.Plugins.Filesystem, wr = st.writeFile;
  st.writeFile = async (o) => { if (/^fishroom\//.test(o.path)) throw new Error(`No space left writing ${SECRET.tanks[2]}`); return wr(o); };
  const card = w.document.querySelector("fish-room-card");
  const r = await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: SECRET.tanks[2], type: "wc", pct: 30, date: "2026-12-22" } }).then((x) => x.response, (e) => ({ ok: false, error: String(e && e.message) }));
  st.writeFile = wr;
  // a ⚠️ toast naming a tank
  w.document.dispatchEvent(new w.CustomEvent("hass-notification", { detail: { message: `⚠️ Couldn't Move ${SECRET.livestock[0]} To ${SECRET.tanks[1]}` } }));
  await tick(500);
  const kinds = a.log().map((e) => e.k);
  for (const k of ["native", "js", "promise", "plugin", "warn"]) assert.ok(kinds.includes(k), `logged a ${k} problem (${kinds})`);
  assert.ok(kinds.includes("store") || kinds.includes("save"), `the failed save is logged (${kinds}, ${J(r)})`);
  assert.strictEqual(w.localStorage.getItem("fishroom/problems"), null, "the old unscrubbed log is removed, not moved in");
  assert.ok(!a.log().some((e) => /doubled order/.test(e.m)), "none of it is kept");
  // nothing of theirs in the file on the phone
  assert.deepStrictEqual(leaks(a.files["problems/log.json"]), [], "log file has no user text");
  // nor in the report, whatever is typed as what happened (that's theirs to send) aside
  a.$("probopen").click(); await tick();
  const text = a.$("probpreview").textContent;
  if (process.env.SHOW) console.log(text);
  assert.deepStrictEqual(leaks(text), [], "report has no user text");
  assert.ok(/Crash \(Android\)/.test(text) && /SiphonTankWidget\.java:88/.test(text) && /animal-room-cards\.js:42/.test(text), "the report still says where it went wrong");
  // the old Send Feedback email gets the scrubbed log too
  w.__openUrl = (u) => { w.__mail = u; };
  a.$("fbcard").classList.remove("hidden"); a.$("feedback").click(); await tick();
  assert.deepStrictEqual(leaks(decodeURIComponent(w.__mail || "")), [], "Send Feedback's problem lines are scrubbed");
  assert.deepStrictEqual(a.errors.filter((m) => !/Can't draw|failed/.test(m)), [], "no other errors");
  console.log("test402 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
