// R6 part U (2): Siphon, no-change saves on carried-over records. main opens each old phone kept by sip-upgrade.js
// (out/state-old-play.json = Play 1.0.8, state-old-ios.json = iPhone 1.0, state-old-old-27.json = build 194 / 8546da2),
// opens ✏️ Edit Entry on every log entry and Edit Tank on every tank, saves with nothing changed, and checks the phone's
// files are byte for byte the same and the toast says No Changes. Run: REPO=<checkout> node nochange-sip.js
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { J, P, tick } = L;
const out = [], say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = [];
const check = (ok, what, more) => { say(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) { fails.push(what); if (more) say("     " + String(more).slice(0, 900)); } };
const LISTS = ["tanks", "log", "supplies"];
const items = (files, n) => P(files[`fishroom/${n}.json`] || "[]");
(async () => {
  for (const tag of (process.env.TAGS || "play,ios,old-27,old-r6,old-r7,old-r8,old-r9,old-r10,old-fix").split(",")) {
    const f = path.join(L.OUT, "out", `state-old-${tag}.json`);
    if (!fs.existsSync(f)) { say(`(no ${f}: run sip-upgrade.js${tag === "ios" ? " with IOS=1" : tag === "old-27" ? " with OLD=<8546da2> TAG=old-27" : ""} first)`); continue; }
    const st = P(fs.readFileSync(f, "utf8"));
    say(`# ${tag}: main ${L.REPO} on the old phone`);
    L.setClock("2026-12-20T10:00:00");
    const n = await L.boot({ read: L.newReader(), label: `main ${tag}`, files: { ...st.files }, ls: st.ls, idb: L.clone(st.idb), ios: /^ios/.test(tag) });
    await n.card()._render(); await tick(100);
    const c = n.card(), s = c._state, R = () => c.shadowRoot;
    const snap = () => J(LISTS.map((k) => n.files[`fishroom/${k}.json`] || ""));
    const tanks = items(n.files, "tanks"), byId = new Map(tanks.map((t) => { const d = P(t.description || "{}"); return [String(d.id), t.uid]; }));
    let nLog = 0, nTank = 0;
    for (const it of items(n.files, "log")) {
      const d = P(it.description || "{}"), before = snap();
      const toast0 = n.toasts.length;
      const tryOpen = async (how) => { Object.assign(s, { open: null, modal: null, editing: null, editLog: null, confirmDel: null }); how(); s.editLog = it.uid; s.editLogEid = "todo.fish_log"; c._render(); await tick(60); return R().getElementById("lesave"); };
      let btn = byId.has(String(d.tankId)) ? await tryOpen(() => { s.open = byId.get(String(d.tankId)); }) : null;
      if (!btn) btn = await tryOpen(() => { s.modal = "money"; });
      if (!btn) btn = await tryOpen(() => { s.modal = "search"; });
      if (!btn) { say(`  (no Edit Entry for ${it.summary})`); continue; }
      btn.click(); await tick(150);
      const said = n.toasts.slice(toast0).join(" | ");
      nLog++;
      check(snap() === before && !/Saved/.test(said), `Edit Entry → Save, no change: ${it.summary} (${said || "no toast"})`, snap() === before ? "" : L.diffNumbers ? "files changed" : "");
    }
    for (const t of tanks) {
      const before = snap(), toast0 = n.toasts.length;
      Object.assign(s, { open: t.uid, modal: null, editing: t.uid, editLog: null }); c._render(); await tick(80);
      const b = R().getElementById("edsave") || R().getElementById("savetank") || R().getElementById("tsave");
      if (!b) { say(`  (no Edit Tank save for ${t.summary})`); continue; }
      b.click(); await tick(200); nTank++;
      const said = n.toasts.slice(toast0).join(" | ");
      check(snap() === before && /No Changes/.test(said), `Edit Tank → Save, no change: ${t.summary} (${said || "no toast"})`);
    }
    check(!n.errors.length, `${tag}: no page error`, n.errors.join("\n"));
    say(`${tag}: ${nLog} entries and ${nTank} tanks saved unchanged`);
  }
  say(""); say("FAILS:"); say(fails.length ? fails.join("\n") : "(none)");
  fs.writeFileSync(path.join(L.OUT, "out", `nochange-sip${process.env.TAGS ? "-" + process.env.TAGS.replace(/,/g, "_") : ""}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
