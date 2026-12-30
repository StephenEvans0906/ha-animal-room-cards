// test1311: the store kits and sites after the guide features (Dec 25 2026): Corkbark's and Leaflitter's Play listings
// (and Siphon's Play and App Store descriptions) stay within the stores' limits, the counts noted in brackets are the real
// ones, the guide counts are the guide data's, each app's 8 phone screenshots exist at 1080 × 1920 in the listed order
// (one of them a guide feature), Siphon's guide screenshot replaced Will It Fit? on Google Play and the website, and no
// stale guide count (144 / 82 reptile or isopod species, 554 fish, 167 plants) is left anywhere in store/ or site/,
// except the changelog's dated history.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const len = (s) => [...s].length; // Play counts characters, emoji and bullets as one each
const png = (p) => { const b = fs.readFileSync(path.join(ROOT, p)); assert.strictEqual(b.toString("ascii", 1, 4), "PNG", `${p} is a PNG`); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// ---- the guide data ----
global.window = global;
for (const f of ["apps/reptile/www/rguide-data.js", "apps/isopod/src/isoguide-data.js", "app/www/species-data.js", "app/www/plant-data.js"]) eval(read(f));
const R_N = window.REPTILE_GUIDE.length;
const I_SPR = window.ISOPOD_GUIDE_DATA.filter((e) => e.kind === "springtail").length, I_ISO = window.ISOPOD_GUIDE_DATA.length - I_SPR;
const SP = window.SPECIES_DATA.length, PL = window.PLANT_DATA.length;
assert.ok(R_N > 300 && I_ISO > 150 && I_SPR > 0 && SP > 700 && PL > 300, "guide data loaded");

// ---- Corkbark and Leaflitter Play kits ----
const APPS = {
  corkbark: { listing: "store/reptile/listing.md", shots: "store/reptile/screenshots", tester: "store/reptile/testers-post.md", count: `${R_N} Species`, guide: { file: "6-care-guide.png", words: /Compare/ },
    features: ["Can Share An Enclosure?", "Compare", "Use These Settings"] },
  leaflitter: { listing: "apps/isopod/store/listing.md", shots: "apps/isopod/store/screenshots", tester: "apps/isopod/store/testers-post.md", count: `${I_ISO} Species And Morphs`, guide: { file: "5-guide.png", words: /Bin Mates/ },
    features: ["Bin Mates", "Compare", "Use These Settings", `${I_SPR} springtail cultures`] },
};
for (const [slug, A] of Object.entries(APPS)) {
  const md = read(A.listing);
  const block = (h) => { const part = md.split(`## ${h}`)[1]; assert.ok(part, `${slug}: section ${h}`); const bits = part.split("\n---\n"); return { text: bits[1].trim(), note: (bits[2] || "").trim().split("\n")[0] }; };
  const title = (/App name \(title, max 30\) \| `([^`]+)` \((\d+)\)/.exec(md) || []);
  assert.ok(title[1] && len(title[1]) <= 30 && len(title[1]) === +title[2], `${slug}: title within 30 and its noted count (${title[1]})`);
  for (const [h, max] of [["Short Description", 80], ["Full Description", 4000], ["What's New", 500]]) {
    const b = block(h), n = len(b.text), noted = /^\((\d+)(?: of (\d+))?\)$/.exec(b.note);
    assert.ok(n <= max, `${slug}: ${h} is ${n}, over ${max}`);
    assert.ok(noted && +noted[1] === n, `${slug}: ${h} note says ${b.note}, the text is ${n}`);
  }
  const full = block("Full Description").text;
  assert.ok(full.includes(`Guide For ${A.count}`), `${slug}: the guide heading has the data's count (${A.count})`);
  for (const f of A.features) assert.ok(full.includes(f), `${slug}: full description names ${f}`);
  for (const m of full.matchAll(/(\d+) (?:commonly kept|species|isopod species)/gi)) assert.ok([R_N, I_ISO].includes(+m[1]), `${slug}: count "${m[0]}" is the guide's`);
  assert.ok(block("What's New").text.includes(A.count.toLowerCase()), `${slug}: What's New has the guide count`);
  assert.ok(read(A.tester).includes(A.count.toLowerCase()), `${slug}: testers post has the guide count`);

  // the 8 screenshots, in the caption list's order, each 1080 × 1920, one of them a guide feature
  const caps = [...md.split("## Screenshot Captions")[1].matchAll(/^(\d)\. `([^`]+)`: (.+)$/gm)];
  assert.deepStrictEqual(caps.map((c) => +c[1]), [1, 2, 3, 4, 5, 6, 7, 8], `${slug}: 8 captions in order`);
  assert.deepStrictEqual(fs.readdirSync(path.join(ROOT, A.shots)).filter((f) => f.endsWith(".png")).sort(), caps.map((c) => c[2]).sort(), `${slug}: the folder holds exactly the listed shots`);
  for (const [, , file] of caps) assert.deepStrictEqual(png(`${A.shots}/${file}`), [1080, 1920], `${slug}: ${file} is 1080 × 1920`);
  const g = caps.find((c) => c[2] === A.guide.file);
  assert.ok(g && A.guide.words.test(g[3]), `${slug}: ${A.guide.file} shows a guide feature (${g && g[3]})`);
}

// ---- Siphon ----
{
  const md = read("store/listing.md");
  const short = md.split("## Short Description (Max 80)\n")[1].split("\n")[0].trim();
  const full = md.split("## Full Description (Max 4000)\n")[1].split("\n## ")[0].trim();
  assert.ok(len(short) <= 80, `Siphon short description ${len(short)}`);
  assert.ok(len(full) <= 4000, `Siphon full description ${len(full)}`);
  const ios = read("store/ios/listing.md"), desc = ios.split("## Description (4000)")[1].split("```")[1].trim();
  assert.ok(len(desc) <= 4000, `Siphon App Store description ${len(desc)}`);
  for (const [name, d] of [["Play", full], ["App Store", desc]]) {
    for (const f of ["Species & Plant Guide", "Good and Bad Tankmates", "Compare", "Use These Settings"]) assert.ok(d.includes(f), `Siphon ${name}: ${f}`);
    assert.ok(d.includes(`${SP} fish`) && d.includes(`${PL} aquarium plants`), `Siphon ${name}: guide counts ${SP} and ${PL}`);
  }
  // the Play set: 8 shots, 7 is the guide now (Will It Fit? is gone from Google Play and the website, still on the iPhone set)
  const set = ["1-tanks", "2-tank", "3-widget", "4-today", "5-log-several", "6-share", "7-guide", "8-money"];
  assert.deepStrictEqual(fs.readdirSync(path.join(ROOT, "store/screenshots")).filter((f) => f.endsWith(".png")).sort(), set.map((s) => s + ".png"), "store/screenshots holds the 8 Play shots");
  for (const s of set) assert.deepStrictEqual(png(`store/screenshots/${s}.png`), [1080, 1920], `store/screenshots/${s}.png is 1080 × 1920`);
  const shots = read("scripts/store-shots.js");
  assert.ok(/file: "7-guide\.png", caption: "[^"]*Tankmates[^"]*", run: shotGuide/.test(shots), "store-shots.js makes 7-guide with a tankmates caption");
  assert.ok(md.includes("7-guide") && read("store/PLAY_CONSOLE.md").includes("7-guide"), "listing and Play Console steps name 7-guide");
  const home = read("site/index.html"), press = read("site/press/index.html");
  // the website shows the v2 set (Dec 30 2026): its tankmates shot is the guide feature, and the press kit opens the full-size store file
  const RAW = "https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/";
  assert.ok(home.includes('src="img/shots/3-tankmates.webp"') && !home.includes("7-will-it-fit"), "home page shows the guide (tankmates) shot");
  assert.ok(press.includes(`href="${RAW}store/screenshots-v2/3-tankmates.png"`) && !/7-will-it-fit\.png"/.test(press.split('<h3>iPhone</h3>')[0]), "press kit offers the guide (tankmates) shot");
  assert.ok(fs.existsSync(path.join(ROOT, "site/img/shots/3-tankmates.webp")) && fs.existsSync(path.join(ROOT, "store/screenshots-v2/3-tankmates.png")), "the site has its copy and the store has the full size");
  assert.ok(/7-will-it-fit/.test(read("scripts/store-shots-ios.js")), "the iPhone set keeps Will It Fit? (made on a Mac, not redone here)");
  // help and changelog
  const help = read("site/help/index.html");
  for (const f of ["Species &amp; Plant Guide", "Good Tankmates", "Bad Tankmates", "Compare", "Use These Settings"]) assert.ok(help.includes(f), `Siphon help: ${f}`);
  const log = read("site/changelog/index.html"), u2 = (log.split('aria-labelledby="r-update-2"')[1] || "").split("</article>")[0];
  assert.ok(/<h2 id="r-update-2">Coming In Update 2<\/h2>/.test(u2), "changelog: a Coming In Update 2 entry");
  assert.ok(log.indexOf('id="r-update-2"') < log.indexOf("<time"), "changelog: Coming In Update 2 comes first");
  for (const f of ["Species &amp; Plant Guide", "Good Tankmates", "Bad Tankmates", "Compare", "Use These Settings", `${SP} species`, `${PL} plants`]) assert.ok(u2.includes(f), `changelog Update 2: ${f}`);
}

// ---- Corkbark and Leaflitter sites name the guide features ----
for (const [slug, words] of [["corkbark", ["Can Share An Enclosure?", "Compare", "Use These Settings"]], ["leaflitter", ["Bin Mates", "Compare", "Use These Settings"]]]) {
  for (const f of ["index.html", "help/index.html"]) { const h = read(`site/${slug}/${f}`); for (const w of words) assert.ok(h.includes(w), `site/${slug}/${f}: ${w}`); }
}

// ---- no stale guide counts in store/ or site/ (the changelog's dated releases are history and keep theirs) ----
const STALE = /\b(144|82|554|167)\b(?=[^\n<]{0,30}?\b(species|plants?|morphs|commonly kept|aquarium|fish|reptiles|isopods?)\b)/i;
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
let seen = 0;
for (const f of [...walk("store"), ...walk("site")].filter((f) => /\.(md|html|txt|json|xml|js)$/.test(f))) {
  let t = read(f);
  if (f === "site/changelog/index.html") t = t.split("<article").filter((a) => a.includes('aria-labelledby="r-update-2"') || !a.includes('class="release"')).join("<article");
  t.split("\n").forEach((line, i) => { const m = STALE.exec(line); assert.ok(!m, `${f}:${i + 1}: stale count "${m && line.slice(Math.max(0, m.index - 20), m.index + 40)}"`); });
  seen++;
}
assert.ok(seen > 20, `checked the store and site text files (${seen})`);
console.log(`test1311 ok: Corkbark ${R_N}, Leaflitter ${I_ISO} + ${I_SPR}, Siphon ${SP} + ${PL}; ${seen} files free of stale counts`);
