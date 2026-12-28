// R6 part U (2): Corkbark, no-change saves on carried-over records. main (REPO) opens each old phone kept by
// cork-upgrade.js (out/state-cork-old-room.json = 3541799, old-c0 = b728435, old-27 = 8546da2) and saves Edit Animal,
// Edit Entry (every log entry), Edit Feeder and Edit Supply with nothing changed. Every list must stay byte for byte the
// same and the toast say No Changes. Run: REPO=<checkout> node nochange-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
const OUT = path.resolve(__dirname, "..");
const J = JSON.stringify, P = JSON.parse;
const out = [], say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = [];
const check = (ok, what, more) => { say(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) { fails.push(what); if (more) say("     " + String(more).slice(0, 900)); } };
async function act(h, a, data = {}, ms = 60) { const b = h.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); (h.w.document.getElementById("app") || h.w.document.body).appendChild(b); b.click(); b.remove(); await C.sleep(ms); }
(async () => {
  for (const tag of (process.env.TAGS || "old-room,old-c0,old-27,old-r6,old-r7,old-r8,old-r9,old-r10,old-fix").split(",")) {
    const f = path.join(OUT, "out", `state-cork-${tag}.json`);
    if (!fs.existsSync(f)) { say(`(no ${f}: run cork-upgrade.js with that OLD first)`); continue; }
    const st = P(fs.readFileSync(f, "utf8"));
    say(`# ${tag}: main ${C.REPO} on the old phone`);
    const h = await C.boot(C.REPO, st, Date.parse("2026-12-20T10:00:00"));
    const snap = () => J(h.R.db.lists);
    const save = async (label, a, data) => {
      await act(h, "close"); await act(h, a, data, 90);
      const btn = h.$('#sheethost [data-act="save"]'); if (!btn) { say(`  (${label}: no sheet)`); return; }
      const before = snap(); h.w.document.getElementById("toastmsg") && (h.w.document.getElementById("toastmsg").textContent = "");
      btn.click(); await C.sleep(120);
      const t = h.toast(), same = snap() === before;
      const ch = []; if (!same) { const A = P(before), B = h.R.db.lists; for (const l of Object.keys(B)) for (const x of B[l]) { const y = (A[l] || []).find((z) => z.uid === x.uid); if (!y || y.description !== x.description) ch.push(`${l} ${x.summary}: ${y ? y.description.slice(0, 300) : "(new)"}\n       -> ${x.description.slice(0, 300)}`); } }
      check(same && /No Changes/i.test(t), `${label} → Save, no change (${t || "no toast"})`, ch.join("\n     "));
    };
    for (const a of h.R.model.animals) await save(`Edit Animal ${a.name}`, "editanimal", { id: String(a.id) });
    for (const it of h.R.db.lists.log.slice()) await save(`Edit Entry ${it.summary}`, "editlog", { uid: it.uid });
    for (const z of h.R.model.allFreezer || []) await save(`Edit Feeder ${z.name}`, "fzedit", { id: z.id });
    for (const x of h.R.model.supplies || []) await save(`Edit Supply ${x.name}`, "supedit", { id: x.id });
    check(!h.errors.length, `${tag}: no page error`, h.errors.join("\n"));
  }
  say(""); say("FAILS:"); say(fails.length ? fails.join("\n") : "(none)");
  fs.writeFileSync(path.join(OUT, "out", `nochange-cork${process.env.TAGS ? "-" + process.env.TAGS.replace(/,/g, "_") : ""}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
