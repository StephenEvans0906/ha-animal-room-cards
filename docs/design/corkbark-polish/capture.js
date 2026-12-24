// Corkbark design review screenshots at 412x915 (a Pixel-size phone), before and after the polish pass.
// Run: node docs/design/corkbark-polish/capture.js <before|after>
// Seeds Stephen's real kind of collection (snakes on a Saturday payday rhythm, a chameleon with no feed tracking,
// geckos, a rough green snake on insects, dart frogs, White's tree frogs, pacman frogs) through the app's own
// ReptileLogic, then visits every main screen and sheet. Clock fixed to Thu Dec 24 2026 10:00 (Arizona).
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..", "..", "..");
const APP = "file://" + path.join(ROOT, "apps", "reptile", "www", "index.html");
const OUT = path.join(__dirname, process.argv[2] || "after");
const NOW = "2026-12-24T10:00:00";

function seed() {
  const L = window.ReptileLogic, db = window.__reptile.db, NOWMS = Date.now();
  let t = NOWMS - 400 * 864e5;
  const d = (n) => { const x = new Date(NOWMS - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const add = (name, ch) => { const p = L.update(db.forLogic(), { animal: name, add: true, changes: ch }, ++t); if (!p.result.ok) throw new Error(p.result.error); db.apply(p); };
  const lg = (x, ago) => {
    const p = L.log(db.forLogic(), { source: "app", ...x, date: d(ago) }, NOWMS - ago * 864e5 + (++t % 1000));
    if (!p.result.ok) throw new Error("seed: " + JSON.stringify(x) + " " + p.result.error);
    p.adds.forEach((a) => { const e = JSON.parse(a.description); e.id = "app-" + (++t); a.description = JSON.stringify(e); });
    db.apply(p);
  };
  db.settings.pro = true; db.settings.feedDay = 6;
  for (const [id, name, low] of [["pinkies", "Pinkies", 6], ["fuzzies", "Fuzzies", 4], ["small_hoppers", "Small Hoppers", 4], ["small_rats", "Small Rats", 3], ["weaned_rats", "Weaned Rats", 3]])
    db.lists.freezer.push({ uid: "f" + id, summary: name, status: "needs_action", description: JSON.stringify({ id, name, low }) });
  const A = window.__seedAnimals || [];
  A.forEach(([name, ch]) => add(name, { acquired: d(200), ...ch }));
  lg({ type: "freezer", item: "pinkies", kind: "buy", qty: 20, price: 18 }, 40);
  lg({ type: "freezer", item: "fuzzies", kind: "buy", qty: 10, price: 12 }, 40);
  lg({ type: "freezer", item: "small_hoppers", kind: "buy", qty: 10, price: 14 }, 40);
  lg({ type: "freezer", item: "small_rats", kind: "buy", qty: 6, price: 15 }, 40);
  lg({ type: "freezer", item: "weaned_rats", kind: "buy", qty: 8, price: 14 }, 40);
  const feedFz = (n, fz, prey, ago) => { lg({ type: "feed", animal: n, prey, freezer_item: fz }, ago); lg({ type: "freezer", item: fz, kind: "pull", qty: 1, animal: n }, ago); };
  [33, 26, 19, 12, 5].forEach((g) => feedFz("Pip", "small_hoppers", "Small Hopper", g));
  [63, 33].forEach((g) => feedFz("Bowser", "small_rats", "Small Rat", g));
  feedFz("Duchess", "small_rats", "Small Rat", 33);
  [26, 19, 12].forEach((g) => feedFz("Kiwi", "fuzzies", "Fuzzy", g));
  [33, 19].forEach((g) => feedFz("Jade", "weaned_rats", "Weaned Rat", g));
  [19, 12, 5].forEach((g) => feedFz("Ember", "pinkies", "Pinkie", g));
  [74, 70, 66].forEach((g, i) => lg({ type: "weight", animal: "Pip", grams: g }, 30 - i * 12));
  [701, 707].forEach((g, i) => lg({ type: "weight", animal: "Bowser", grams: g }, 60 - i * 30));
  lg({ type: "weight", animal: "Duchess", grams: 1243 }, 33); lg({ type: "weight", animal: "Kiwi", grams: 39 }, 12); lg({ type: "weight", animal: "Jade", grams: 244 }, 19);
  lg({ type: "weight", animal: "Ember", grams: 11 }, 5); lg({ type: "weight", animal: "Cali", grams: 583 }, 20);
  lg({ type: "shed", animal: "Jade", quality: "retained" }, 6);
  lg({ type: "feed", animal: "Cali", prey: "Small Rat", from_shop: true }, 9);
  lg({ type: "care", animal: "Ziggy", what: "Misted", extra: { care: "mist" } }, 1);
  lg({ type: "feed", animal: "Sunny", prey: "Crickets", live: true }, 2);
  lg({ type: "feed", animal: "Mango", prey: "Fruit Diet", from_shop: true }, 2);
  lg({ type: "feed", animal: "Twig", prey: "Crickets", live: true }, 3);
  lg({ type: "feed", animal: "Bean", prey: "Crickets", live: true }, 4);
  lg({ type: "feed", animal: "Azul", prey: "Fruit Flies", live: true }, 1);
  lg({ type: "feed", animal: "Tar", prey: "Fruit Flies", live: true }, 1);
  lg({ type: "feed", animal: "White's Tree Frogs", prey: "Crickets", live: true }, 3);
  lg({ type: "expense", what: "Bioactive Substrate", price: 28, cat: "Enclosure" }, 12);
  lg({ type: "expense", what: "Fruit Fly Culture", price: 12, cat: "Food" }, 6);
  lg({ type: "sale", what: "Ball Python Hatchling", price: 120, count: 1, buyer: "Local Keeper", cat: "Animal" }, 5);
  return db.save();
}
const ANIMALS = [
  ["Pip", { species: "Ball Python", sex: "Female", feedDays: 7, prey: "Small Hopper", freezerItem: "small_hoppers" }],
  ["Bowser", { species: "Ball Python", sex: "Male", feedDays: 14, prey: "Small Rat", freezerItem: "small_rats" }],
  ["Duchess", { species: "Ball Python", sex: "Female", feedDays: 28, prey: "Small Rat", freezerItem: "small_rats" }],
  ["Kiwi", { species: "Jungle Carpet Python", feedDays: 7, prey: "Fuzzy", freezerItem: "fuzzies" }],
  ["Jade", { species: "Green Tree Python", feedDays: 14, prey: "Weaned Rat", freezerItem: "weaned_rats" }],
  ["Cali", { species: "California Kingsnake", feedDays: 10, prey: "Small Rat" }],
  ["Ember", { species: "Corn Snake", feedDays: 7, prey: "Pinkie", freezerItem: "pinkies" }],
  ["Ziggy", { species: "Veiled Chameleon", sex: "Male", noFeedTracking: true, care: { mist: 1 } }],
  ["Sunny", { species: "Giant Day Gecko", feedDays: 3, prey: "Crickets" }],
  ["Mango", { species: "Crested Gecko", feedDays: 3, prey: "Fruit Diet" }],
  ["Twig", { species: "Flying Gecko", feedDays: 3, prey: "Crickets" }],
  ["Bean", { species: "Rough Green Snake", feedDays: 3, prey: "Crickets" }],
  ["Tar", { species: "Blackfoot Dart Frog", feedDays: 2, prey: "Fruit Flies" }],
  ["Azul", { species: "Blue Dart Frog", feedDays: 2, prey: "Fruit Flies" }],
  ["White's Tree Frogs", { species: "White's Tree Frog", feedDays: 4, prey: "Crickets", notes: "Group of 9" }],
  ["Pac", { species: "Pacman Frog", feedDays: 7, prey: "Nightcrawlers" }],
  ["Man", { species: "Pacman Frog", feedDays: 7, prey: "Nightcrawlers" }],
  ["Chubs", { species: "Chubby Frog", feedDays: 5, prey: "Crickets" }],
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const shoot = async (name, fn, { scale = 1, fresh = false } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, colorScheme: "dark", timezoneId: "America/Phoenix" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto(APP); await page.waitForTimeout(250);
    if (!fresh) { await page.evaluate((a) => { window.__seedAnimals = a; }, ANIMALS); await page.evaluate(seed); await page.reload(); await page.waitForTimeout(300); }
    if (scale !== 1) await page.addStyleTag({ content: `html{font-size:${16 * scale}px !important} html,body{font-size:${16 * scale}px !important}` });
    const tap = async (s) => { await page.click(s); await page.waitForTimeout(200); };
    await fn(page, tap);
    await page.waitForTimeout(200);
    await page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    if (errs.length) console.log(name, "ERRORS", errs);
    await ctx.close(); console.log("wrote", name);
  };
  const id = (n) => `[data-act="animal"][data-id="${n}"]`;
  await shoot("00-first-run", async () => {}, { fresh: true });
  await shoot("01-animals", async () => {});
  await shoot("01b-animals-scrolled", async (p) => { await p.evaluate(() => scrollTo(0, 1400)); });
  await shoot("02-animal-snake", async (p, tap) => { await tap(id("jade")); });
  await shoot("03-animal-frog", async (p, tap) => { await tap(id("azul")); });
  await shoot("04-animal-chameleon", async (p, tap) => { await tap(id("ziggy")); });
  await shoot("05-today", async (p, tap) => { await tap('[data-act="tab"][data-t="today"]'); });
  await shoot("06-log", async (p, tap) => { await tap('[data-act="tab"][data-t="log"]'); });
  await shoot("07-log-sheet", async (p, tap) => { await tap(".fab"); await p.evaluate(() => document.activeElement && document.activeElement.blur()); });
  await shoot("08-add-animal", async (p, tap) => { await tap('.appbar [data-act="addanimal"]'); await p.evaluate(() => document.activeElement && document.activeElement.blur()); });
  await shoot("09-money", async (p, tap) => { await tap('[data-act="tab"][data-t="money"]'); });
  await shoot("10-more", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); });
  await shoot("10b-more-bottom", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await p.evaluate(() => scrollTo(0, 5000)); });
  await shoot("11-freezer", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:freezer"]'); });
  await shoot("12-settings", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:settings"]'); });
  await shoot("13-large-text-animals", async () => {}, { scale: 1.3 });
  await shoot("14-large-text-frog", async (p, tap) => { await tap(id("azul")); }, { scale: 1.3 });
  await browser.close();
}
module.exports = { seed, ANIMALS };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
