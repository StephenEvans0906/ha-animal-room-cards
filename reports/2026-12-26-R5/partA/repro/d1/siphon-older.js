// D1 Siphon: phones made by older builds (Z4's real states from builds 82-85, and their Full Backups) opened in this build.
// Nothing may be rewritten, double counted or prompted for, and none of the new features may invent anything (no trip,
// no open health case, no cycling card, no automatic dose, no shopping item, no room equipment).
//   REPO=<checkout> node siphon-older.js [Z4 out folder]
const path = require("path"), fs = require("fs");
const S = require("./sip.js");
const { J, P, tick } = S;
const Z4 = process.argv[2] || "/root/w/dr/reports/2026-12-19-Z4/out";
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + extra); } };
(async () => {
  S.setClock("2026-12-20T10:00:00");
  for (const b of ["b82", "b83", "b85"]) {
    const st = P(fs.readFileSync(path.join(Z4, `state-${b}.json`), "utf8"));
    const files = { ...st.files };
    const before = { ...files };
    const h = await S.boot({ read: S.newReader(), label: b, files });
    await h.card()._render(); await tick(80);
    const d = S.diff(before, h.files);
    check(!d.length, `${b}: this build starts on that phone with no record rewritten`, d.slice(0, 2).join(" | "));
    check(J(S.numbers(P(before["fishroom/tanks.json"]))) === J(S.numbers(P(h.files["fishroom/tanks.json"]))), `${b}: every livestock number the same`);
    const c = h.card(), m = c._model();
    const invented = m.tanks.map((t) => ({ t: t.name, away: (c._awayRanges && c._awayRanges(t)) || null, open: c._hlOpen(t).length, auto: c._adRaw(t).length })).filter((x) => x.away || x.open || x.auto);
    check(!invented.length, `${b}: no trip, open health case or automatic dose invented`, J(invented));
    check(!c._shopItems().filter((x) => !x.sup).length && !c._rgList().length, `${b}: no typed Shopping List item or Room Equipment invented (a Low supply listed by itself is by design)`, J([c._shopItems(), c._rgList()]));
    check(!h.dialogs.length && !h.toasts.some((x) => /\?/.test(x)), `${b}: no prompt`, J([h.dialogs, h.toasts]));
    check(!h.errors.length, `${b}: no error`, J(h.errors));
    // and its Full Backup restored here
    const bk = fs.readFileSync(path.join(Z4, `backup-${b}.json`), "utf8");
    const n = await S.boot({ read: S.newReader(), label: `${b}-restore` });
    S.pickBackupFile(n, "b.json", bk); await tick(300); n.$a("pgo").click(); await tick(900);
    const bd = P(bk); const want = J(S.numbers(bd.lists.tanks));
    check(J(S.numbers(P(n.files["fishroom/tanks.json"]))) === want, `${b}: its Full Backup restores with the same numbers (${n.$a("msg").textContent.slice(0, 80)})`);
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(S.OUT, "out", "siphon-older.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
