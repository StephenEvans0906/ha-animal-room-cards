// R7 part S (class: saves that change what wasn't touched). Automatic Doses (Siphon Pro): a pump line saved with its product in
// lower case ("easy green", as the Home Assistant chat or an older version may write it) or with ml as text "2", opened and
// saved with nothing changed. Run: REPO=<checkout> node repro/r7s-autodose-nochange.js   (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const T = [
  tank("u-a1", "Lower Case", { autoDoses: [{ id: "ad1", sid: "ad1", what: "easy green", ml: 2, per: 1, wd: null, from: "2026-12-01" }] }),
  tank("u-a2", "Text Ml", { autoDoses: [{ id: "ad2", sid: "ad2", what: "Easy Green", ml: "2", per: "1", wd: null, from: "2026-12-01" }] }),
  tank("u-a3", "All Week", { autoDoses: [{ id: "ad3", sid: "ad3", what: "Easy Green", ml: 2, per: 1, wd: [0, 1, 2, 3, 4, 5, 6], from: "2026-12-01" }] }),
];
(async () => {
  const DASH = !!process.env.DASH;
  const { h, c, rec } = await rig({ "fishroom/tanks.json": J(T) }, !DASH);
  const out = [];
  for (const t of T) {
    const before = rec("tanks", t.uid), sid = before.autoDoses[0].sid;
    Object.assign(c()._state, { open: t.uid, modal: "autodose", adEdit: sid, editing: null }); await h.render();
    h.$("toasttext").textContent = "";
    if (!h.R("#adsave")) { out.push(`${t.summary}: no Save button`); continue; }
    await h.tap("#adsave", 300);
    const after = rec("tanks", t.uid);
    out.push(`${t.summary}: ${J(h.toast().trim())} | autoDoses ${J(before.autoDoses)} → ${J(after.autoDoses)}`);
    Object.assign(c()._state, { open: null, modal: null, adEdit: null }); await h.render();
  }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
