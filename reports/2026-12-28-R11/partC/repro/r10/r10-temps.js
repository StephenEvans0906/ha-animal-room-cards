// R10 part C: readTemp (Corkbark rmodel.js; the card's copy is the same text, checked by diff) on Day / Night Temps
// shapes after R9's change. Run: REPO=<checkout> node r10-temps.js   (output OUT/out/r10-temps.txt)
const fs = require("fs"), path = require("path"), vm = require("vm");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wC");
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, "apps/reptile/www/rmodel.js"), "utf8"), ctx);
const M = ctx.window.ReptileModel;
const lines = [];
for (const s of ["84-88°F (29-31°C)", "29-31°C (84-88°F)", "28-30°C", "26-32", "30-36", "32-35", "36-40", "39-46", "80-85", "28-30 c", "28 to 30 C", "80°F-85°F", "28°C-30°C", "84-88F, 29-31C", "75-80 day / 70 night", "80 - 85 F", "27-29 Celsius", "80-85 Fahrenheit", "26-29°c basking 35°c", "basking 35C, ambient 26-29", "85-90 (basking 95-100°F)", "24-27 (75-80°F)", "~28-30", "-5-0", "0-5"]) {
  const r = M.readTemp(s); lines.push(`${JSON.stringify(s).padEnd(32)} → ${r ? r.join("–") + "°F" : "not read"}`);
}
const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "r10-temps.txt"), lines.join("\n") + "\n"); console.log(lines.join("\n"));
