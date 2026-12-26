// R5 part C: finding 7 again, with the dam picked from the guide's suggestion (as a keeper does), so dam.guide is set.
// Also reads finding 10's wording spots. Run: REPO=<checkout> node r5-inc.js  (writes OUT/out/d5/r5-inc.txt)
const { boot, sleep, recorder } = require("./lib.js");
const fs = require("fs"), path = require("path");
const { check, note, finish } = recorder("r5-inc");
const day = (d) => Date.parse(d + "T15:00:00");
const change = async (T, id, v) => { const el = T.w.document.getElementById(id); el.value = v; el.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(40); };
async function addG(T, name, n, gid, sex) {
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", name); T.fill("a_species", n); await sleep(60);
  const use = T.$(`#sheethost [data-act="guse"][data-id="${gid}"]`); if (use) await T.click(use);
  if (sex) await T.click(`[data-act="picks"][data-v="${sex}"]`);
  await T.click('#sheethost [data-act="save"]', 60);
}
(async () => {
  for (const [gid, n] of [["ball-python", "Ball Python"], ["leopard-gecko", "Leopard Gecko"], ["corn-snake", "Corn Snake"]]) {
    const T = await boot({ now: day("2026-10-01") }); T.R.db.settings.pro = true;
    await addG(T, "Mom", n, gid, "Female"); await addG(T, "Dad", n, gid, "Male");
    const mom = T.R.model.animals.find((a) => a.name === "Mom");
    note(`${n}: Mom guide=${mom.guide || "-"}; guide inc=${JSON.stringify((T.w.ReptileGuide && T.w.ReptileGuide.byId(gid) || {}).inc)}`);
    await T.more("breeding"); await T.click('.appbar [data-act="brclutchnew"]');
    if (T.$("#b_dam").value !== mom.id) await change(T, "b_dam", mom.id);
    T.fill("b_count", "6"); if (T.$("#b_incf")) T.fill("b_incf", gid === "leopard-gecko" ? "82" : "88"); T.fill("b_date", "2026-10-01");
    const formTxt = T.sheet(); note("clutch form hint: " + (formTxt.match(/(About|Typical|Hatch)[^.]{0,120}/) || [""])[0]);
    await T.click('#sheethost [data-act="save"]', 80);
    await T.more("breeding"); const cb = T.$('[data-act="brclutch"]'); if (cb) await T.click(cb);
    const page = T.text("main").replace(/\s+/g, " ");
    const hw = (page.match(/Hatch Window ?(.{0,60})/) || [])[1] || "";
    note(`${n} clutch page: ${page.slice(0, 220)}`);
    check(`${n}: a guide-linked clutch shows a hatch window (not "Typical Range Unknown")`, !/Typical Range Unknown/.test(page), "Hatch Window " + hw);
    check(`${n}: no thrown errors`, !T.errors.length, T.errors.join(" | "));
  }
  // finding 10 wording, read from the files
  const W = path.join(require("./lib.js").REPO, "apps/reptile/www"), A = path.join(require("./lib.js").REPO, "app/www");
  const rapp = fs.readFileSync(path.join(W, "rapp.js"), "utf8"), sitter = fs.readFileSync(path.join(A, "sitter.js"), "utf8"), rmodel = fs.readFileSync(path.join(W, "rmodel.js"), "utf8"), rfeed = fs.readFileSync(path.join(W, "rfeeders.js"), "utf8");
  check("10a: 'Corkbark Free Holds 5 Animals. Remove The Samples Instead' gone", !/Holds 5 Animals\. Remove The Samples/.test(rapp));
  check("10b: 'Not Saved Yet. Press Back Again…' in sentence case", !/Not Saved Yet\. Press Back Again To Throw Away/.test(rapp), (rapp.match(/Not Saved Yet[^"`]{0,80}/) || [""])[0]);
  check("10c: hint names 'More → Freezer & Feeders'", /More → Freezer & Feeders/.test(rapp) && !/More → Freezer\.</.test(rapp));
  note("10d sitter.js feed-title fallback: " + (sitter.match(/.{0,60}"Feed"[^\n]{0,80}/) || [""])[0].trim());
  note("10e late punctuation in rmodel.js: " + [...new Set((rmodel.match(/[A-Za-z]+:? \$\{[^}]+\} Days? Late|: \$\{[^}]*\} Days Late|Days Late/g) || []))].slice(0, 6).join(" | "));
  note("10f crested gecko picks (rfeeders): " + (rfeed.match(/[^\n]*Fruit Diet[^\n]*/) || [""])[0].trim().slice(0, 200));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
