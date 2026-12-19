// W1 area 1 probes: plants typed in Add A Tank and saved without tapping Done; an empty plant row left open.
const L = require("./lib.js");
const { act, set, setEl, click, clickSel, openTank, tick } = L;
const show = (label, s) => console.log(`    [${label}] ${s}`);
(async () => {
  let h = await L.boot({});
  await act(h, "Add A Tank: name, + Add Plant 'Anubias', tap a grid cell, tap Save (no Done)", async () => {
    click(h, "firsttank"); await tick(); set(h, "ed_name", "Nano 5");
    click(h, "pl_add"); await tick(); setEl(h, h.$("pl_name"), "Anubias"); clickSel(h, '[data-plcell="mc"]'); click(h, "edsave");
  }, { wait: 400 });
  show("plants saved", L.J((h.tank("Nano 5") || {}).plants2));
  h = await L.boot({});
  await act(h, "Add A Tank: name, tap + Add Plant by mistake, tap Save", async () => { click(h, "firsttank"); await tick(); set(h, "ed_name", "Nano 6"); click(h, "pl_add"); await tick(); click(h, "edsave"); }, { wait: 400 });
  show("saved?", String(!!h.tank("Nano 6")));
  show("Remove button visible in the open row?", String(!!h.$("pl_rm")));
  await act(h, "Tap Remove on the empty row, then Save", async () => { click(h, "pl_rm"); await tick(); click(h, "edsave"); }, { wait: 400 });
  show("saved?", String(!!h.tank("Nano 6")));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
