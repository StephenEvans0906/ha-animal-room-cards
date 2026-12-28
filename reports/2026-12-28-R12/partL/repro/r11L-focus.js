// R11 part L: the New Arrival Checklist (isoarrive.js) on a colony's page: does focus stay on the step that was ticked,
// and are its rows' 48px rules still in place, on the new look (KIT=1) as on iso-boot? (test1368's round-2 step, alone)
// Run: REPO=<checkout> [KIT=1] node r11L-focus.js   → out/r11L-focus[-kit].txt
const path = require("path"), fs = require("fs");
const { app, tick } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const a = await app({ freeColonies: 99 });
  await a.tab("colonies");
  await a.click("#addbtn", 80); a.type("#newname", "Mystery Isopods"); await a.click("#addgo", 300);
  await a.closeAll(); await a.tab("colonies");
  await a.click(a.$$("[data-open]").find((x) => x.dataset.open === "Mystery Isopods"), 120);
  const st = a.$('[data-nac="start"]'); say(`checklist offer on the colony page: ${!!st}`);
  if (st) await a.click(st, 150);
  const rows = () => a.$$("#nac .nacrow"), sr = a.sr();
  say(`rows: ${rows().length}`);
  if (rows().length) {
    rows()[0].focus(); say(`focused before: ${sr.activeElement && sr.activeElement.getAttribute("data-nacstep")}`);
    await a.click(rows()[0], 250);
    const ae = sr.activeElement;
    say(`after the tap: step 0 ${rows()[0].getAttribute("aria-checked")} · focus on ${ae ? `${ae.tagName}${ae.id ? "#" + ae.id : ""} data-nacstep=${ae.getAttribute("data-nacstep")} "${(ae.getAttribute("aria-label") || ae.textContent || "").trim().slice(0, 50)}"` : "(nothing)"}`);
    const css = a.$("#nac").parentNode.innerHTML;
    say(`48px rules in the checklist's own style: nacrow ${/\.nac \.nacrow\{[^}]*min-height:48px/.test(css)} · nacb ${/button\.nacb\{[^}]*min-height:48px/.test(css)} · naclink ${/\.naclink\{[^}]*min-height:48px/.test(css)} · nacdone ${/button\.nacdone\{[^}]*min-height:48px/.test(css)}`);
    say(`the checklist's <style> is ${a.$("#nac").parentNode.querySelector("style") ? "beside it" : "elsewhere"}; any style with .nacrow in the shadow root: ${a.$$("style").some((s) => /\.nacrow\{[^}]*min-height:48px/.test(s.textContent))}`);
  }
  // a second case: the colony's Log Something → Count Update typed and logged (the page redraws), and a Misted + Fed pill
  for (const [label, prep, sel] of [
    ["Log Something: a Count Update of 45, then Log", async () => { if (a.$('[data-kdtab="log"]')) await a.click('[data-kdtab="log"]', 80); const q = a.$("#fqty") || a.$("#lqty") || a.$$("input").find((x) => /count/i.test((x.closest("label") || {}).textContent || "")); if (q) a.type(q, "45"); }, "#logbtn"],
    ["the Misted + Fed quick button (the hero's pill on the new look)", async () => {}, ".k-pills button, .modal button[data-q=\"Misted & Fed\"]"],
  ]) {
    await prep(); const el = a.$(sel);
    if (!el) { say(`${label}: (no ${sel})`); continue; }
    const key = el.id ? `#${el.id}` : null; el.focus(); await a.click(el, 250);
    const ae = sr.activeElement;
    say(`${label}: toast ${JSON.stringify(a.toast()).slice(0, 80)} · focus now ${ae ? `${ae.tagName}${ae.id ? "#" + ae.id : ""} "${(ae.getAttribute("aria-label") || ae.textContent || "").trim().slice(0, 40)}"` : "(nothing)"}${key ? ` · same button: ${ae === a.$(key)}` : ""}`);
  }
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, `r11L-focus${process.env.KIT ? "-kit" : ""}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
