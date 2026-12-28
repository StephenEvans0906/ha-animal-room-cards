// test3642 (R11 finding 12, first half; Corkbark with the shared look): a refusal for a box inside a closed form section
// (Edit Animal's Basics or Feeding, the kit's details.k-fsect) opens that section and puts the focus on the box, so the
// keeper sees what to fix; the section stays open next time (ui.fsec).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  const T = await boot({
    "reptileroom/animals.json": J([it("u-rex", "Rex", { id: "rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01" })]),
    "reptileroom/settings.json": J({ pro: true }),
  });
  const sec = (k) => T.$(`#sheethost details.k-fsect[data-ksec="${k}"]`);
  const edit = async () => { T.R.ui.animal = "rex"; T.R.render(); await sleep(20); await T.click('[data-act="editanimal"]'); await sleep(30); };
  for (const [k, box, bad, re] of [["feeding", "a_feed", "abc", /Feeds Every/], ["basics", "a_name", "", /Give The Animal A Name/]]) {
    await edit();
    assert.ok(sec(k), `the ${k} section is drawn`);
    sec(k).open = false; await sleep(20);
    assert.ok(!sec(k).open, `${k} closed`);
    T.fill(box, bad);
    T.$('#sheethost [data-act="save"]').click(); await sleep(60);
    assert.ok(re.test(T.$("#sherr").textContent), `${k}: ${T.$("#sherr").textContent}`);
    assert.ok(sec(k).open, `the ${k} section opened for the refusal`);
    assert.strictEqual(T.w.document.activeElement && T.w.document.activeElement.id, box, `focus on ${box}`);
    assert.strictEqual(T.R.ui.fsec[k], true, `${k} stays open: ${J(T.R.ui.fsec)}`);
    T.$('#sheethost [data-act="close"]').click(); await sleep(30);
  }
  console.log("test3642 ok: a refusal inside a closed form section opens it and focuses the box");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
