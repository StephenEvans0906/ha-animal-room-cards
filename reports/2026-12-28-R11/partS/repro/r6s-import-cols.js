// R6 part S (class: junk that gets through). The importer's other columns, with junk in each cell: Water Change
// (Gallons), Top Off (Gallons), Top Off (Inches), Fed, Tank Size, and a purchases file (Item, Price, Count, Category, From).
// Prints the mapping guesses, the problems the check lists, and every entry saved, so junk saved as a number can be seen.
// The tank is 20 gal, 24 x 12 x 16 in (Log Something refuses a Top Off over 16 in / 20 gal and a Water Change over 100%).
// Run: REPO=<checkout> node repro/r6s-import-cols.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { bootApp, rec } = require(path.join(REPO, "test/import-rig.js"));
const KEYS = ["date", "type", "pct", "gal", "in", "what", "count", "price", "cat", "seller", "note", "extra"];
async function run(name, csv, tanks) {
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify(tanks) });
  const { $ } = h;
  await h.open(name, csv);
  const cols = [...h.w.document.querySelectorAll(".sicols label")].map((l) => `${l.firstChild.textContent} → ${h.$(l.getAttribute("for")).value}`);
  console.log(`\n## ${name}`);
  console.log("mapping guesses:", cols.join(" | "));
  await h.check();
  console.log("summary:", $("si_sum") && $("si_sum").textContent);
  console.log("problems:", $("si_problems") && $("si_problems").textContent);
  console.log("skipped rows:", $("si_skipped") && $("si_skipped").textContent);
  if ($("si_go")) await h.go(); else console.log("warn:", $("si_warn") && $("si_warn").textContent);
  for (let k = 0; k < 3 && !h.$("sheetimp").classList.contains("hidden"); k++) {
    const t = h.$("sheetimp").textContent.replace(/\s+/g, " ").slice(0, 400);
    const btn = h.$("si_go") || [...h.$("sheetimp").querySelectorAll("button")].find((b) => /Import|Yes|Keep|Go/i.test(b.textContent));
    console.log("still open:", t.slice(0, 120), "| warn:", h.$("si_warn") && h.$("si_warn").textContent, "| into:", [...h.$("sheetimp").querySelectorAll("select[id^=si_tm]")].map((s) => s.value));
    if (!btn) break; btn.click(); for (let i = 0; i < 200 && !h.$("sheetimp").classList.contains("hidden"); i++) await new Promise((r) => setTimeout(r, 25));
  }
  console.log("toast:", h.toast());
  for (const d of h.log()) console.log("entry:", JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => KEYS.includes(k) || /^p_/.test(k)))));
  console.log("tanks:", JSON.stringify(h.tanks().map((t) => ({ name: t.name, size: t.size, volume: t.volume, livestock: t.livestock }))));
  h.w.close();
}
(async () => {
  const T = [rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [] })];
  const WH = "Date,Tank,Water Change (Gallons),Top Off (Gallons),Top Off (Inches),Fed\r\n";
  const WROWS = ["12/1/2026,Reef 20,5,1,,yes", "12/2/2026,Reef 20,99999999,,,", "12/2/2026,Reef 20,,99999999,,", "12/3/2026,Reef 20,30,,,", "12/3/2026,Reef 20,,40,,",
    "12/4/2026,Reef 20,-5,-5,-5,", "12/5/2026,Reef 20,abc,abc,,🐟", "12/5/2026,Reef 20,,,999,", "12/6/2026,Reef 20,,,40,", "12/6/2026,Reef 20,\"1,5\",\"1,5\",,", "12/7/2026,Reef 20,0,0,0,no"];
  for (const r of WROWS) await run(`water: ${r}`, WH + r + "\r\n", T);
  await run("newtank.csv", "Date,Tank,Tank Size,Water Change %\r\n" +
    "12/1/2026,Brand New,abc,30\r\n" +
    "12/1/2026,Second New,🐟🐟,30\r\n" +
    "12/1/2026,Third New,-5 gal,30\r\n", []);
  const PH = "Date,Tank,Item,Price,Qty,Category,From\r\n";
  const PROWS = ["12/1/2026,Reef 20,Clownfish,$25,2,Fish,LFS", "12/2/2026,Reef 20,Salt,-5,1,Supplies,", "12/5/2026,Reef 20,Coral,10,-3,Coral,", "12/6/2026,Reef 20,Snails,10,abc,Inverts,",
    "12/7/2026,Reef 20,Gobies,12,99999999,Fish,", "12/7/2026,Reef 20,Gobies,12,\"1,5\",Fish,", "12/7/2026,Reef 20,Gobies,12,0,Fish,", "12/8/2026,Reef 20,🐟,5,1,🐟,🐟"];
  for (const r of PROWS) await run(`purchase: ${r}`, PH + r + "\r\n", T);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
