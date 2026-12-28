// R6 part U (2): Leaflitter, no-change saves on carried-over records. main (REPO, its own test/iso-boot.js) opens each old
// phone kept by leaf-upgrade.js (out/state-leaf-old-room.json = 3541799, old-l0 = a56859d, old-27 = 8546da2) and saves
// ✏️ Edit Entry on every log line (from each bin's popup, then the Money screen for the rest) and Edit Supply with nothing
// changed: the lists must stay byte for byte the same and the toast say No Changes. (Edit Bin is in leaf-upgrade.js.)
// Run: REPO=<checkout> node nochange-leaf.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU"), OUT = path.resolve(__dirname, "..");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify, P = JSON.parse, tick = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [], say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = [];
const check = (ok, what, more) => { say(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) { fails.push(what); if (more) say("     " + String(more).slice(0, 900)); } };
(async () => {
  for (const tag of (process.env.TAGS || "old-room,old-l0,old-27,old-r6,old-r7,old-r8,old-r9,old-r10,old-fix").split(",")) {
    const f = path.join(OUT, "out", `state-leaf-${tag}.json`);
    if (!fs.existsSync(f)) { say(`(no ${f}: run leaf-upgrade.js with that OLD first)`); continue; }
    const st = P(fs.readFileSync(f, "utf8"));
    say(`# ${tag}: main ${REPO} on the old phone`);
    const n = await B.boot({ files: { ...st.files }, ls: st.ls, freeColonies: 50, now: "2026-12-10T12:00:00" });
    await tick(150);
    const c = n.w.document.querySelector("isopod-room-card"), s = c._state, R = () => c.shadowRoot;
    const lists = () => J(["tanks", "log", "supplies"].map((k) => n.files[`fishroom/${k}.json`] || ""));
    const done = new Set();
    // the real way in: the ✏️ beside the entry (the Log tab, else the bin's popup, else Money)
    const btnFor = async (uid, binUid) => {
      const sel = `[data-editlog="${uid}"]`;
      Object.assign(s, { open: null, modal: null, editing: null, editLog: null, confirmDel: null }); c._render(); await tick(40);
      for (const t of ["log", "colonies", "money", "today"]) { try { await n.tab(t); } catch (e) { continue; } await tick(40); let b = R().querySelector(sel); if (!b && R().querySelector("[data-more], #logmore, .rmore button")) { const m = R().querySelector("[data-more], #logmore, .rmore button"); m.click(); await tick(60); b = R().querySelector(sel); } if (b) return b; }
      if (binUid) { s.open = binUid; c._render(); await tick(60); const tb = [...R().querySelectorAll("[data-ttab], [data-tab]")].find((x) => /log|history/i.test(x.textContent)); if (tb) { tb.click(); await tick(60); } const b = R().querySelector(sel); if (b) return b; }
      return null;
    };
    const saveLe = async (it, binUid) => {
      const b0 = await btnFor(it.uid, binUid); if (!b0) return false;
      b0.click(); await tick(60);
      const b = R().getElementById("lesave"); if (!b) { say(`  (${it.summary}: ✏️ opened no form: ${n.toast()})`); return true; }
      const before = lists(); b.click(); await tick(160);
      check(lists() === before && /No Changes/i.test(n.toast()), `Edit Entry → Save, no change: ${it.summary} (${n.toast() || "no toast"})`, lists() === before ? "" : "the lists changed");
      done.add(it.uid); return true;
    };
    const logs = P(n.files["fishroom/log.json"] || "[]"), bins = P(n.files["fishroom/tanks.json"] || "[]");
    for (const it of logs) {
      const d = (() => { try { return P(it.description || "{}"); } catch (e) { return {}; } })();
      const bin = bins.find((b) => b.summary === d.species);
      if (await saveLe(it, bin && bin.uid)) continue;
      say(`  (no ✏️ found for ${it.summary})`);
    }
    for (const x of P(n.files["fishroom/supplies.json"] || "[]")) {
      Object.assign(s, { modal: "supply", supEdit: x.uid, supBase: { uid: x.uid, d: P(x.description || "{}") }, open: null }); c._render(); await tick(60);
      const b = R().getElementById("susave"); if (!b) { say(`  (no Edit Supply for ${x.summary})`); continue; }
      const before = lists(); b.click(); await tick(160);
      check(lists() === before && /No Changes/i.test(n.toast()), `Edit Supply → Save, no change: ${x.summary} (${n.toast() || "no toast"})`, lists() === before ? "" : "the lists changed");
    }
    check(!n.w.__errs || !n.w.__errs.length, `${tag}: no page error`);
    say(`${tag}: ${done.size} of ${logs.length} log lines saved through Edit Entry`);
  }
  say(""); say("FAILS:"); say(fails.length ? fails.join("\n") : "(none)");
  fs.writeFileSync(path.join(OUT, "out", `nochange-leaf${process.env.TAGS ? "-" + process.env.TAGS.replace(/,/g, "_") : ""}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
