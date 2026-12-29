// Your Own Species in Corkbark and Leaflitter, how it's wired and worded (test4706): the shared kit is copied into both
// apps unchanged and loaded before the screens that use it (never into the dashboard bundles, which don't offer it);
// Suggest It To Us writes only to each app's own support address from its config (no address in the code); labels and
// buttons are Title Case, never "tick"; no store-forbidden words; targets at least 48px; a species stays on the phone
// (Corkbark: db.settings, Leaflitter: localStorage) and the sync links don't know it.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const code = (s) => s.replace(/^\s*\/\/.*$/gm, "");
execFileSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
execFileSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { stdio: "ignore" });
const KIT = read("apps/shared/ownspkit.js");
assert.strictEqual(read("apps/reptile/www/ownspkit.js"), KIT, "Corkbark's copy is the kit as it is");
assert.strictEqual(read("apps/isopod/www/lib/ownspkit.js"), KIT, "Leaflitter's copy is the kit as it is");
assert.ok(/www\/ownspkit\.js/.test(read("apps/reptile/.gitignore")), "Corkbark's copy isn't committed twice");
// load order
const rep = read("apps/reptile/www/index.html"), iso = read("apps/isopod/src/index.html");
assert.ok(rep.indexOf('src="ownspkit.js"') > 0 && rep.indexOf('src="ownspkit.js"') < rep.indexOf('src="rapp.js"'), "Corkbark: the kit before rapp.js");
assert.ok(iso.indexOf('src="isoguide.js"') < iso.indexOf('src="lib/ownspkit.js"') && iso.indexOf('src="lib/ownspkit.js"') < iso.indexOf('src="isoownsp.js"') && iso.indexOf('src="isoownsp.js"') < iso.indexOf('src="isoapp.js"'), "Leaflitter: guide, kit, isoownsp.js, then the app");
for (const f of ["build/applook-rep.json", "build/applook-iso.json"]) assert.ok(!/ownspkit|isoownsp/.test(read(f)), `${f}: not on the dashboard`);
// the support address: each app's own, from its config; none in the code
const repMail = JSON.parse((s => s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1))(read("apps/reptile/www/config.js"))).feedbackEmail;
const isoMail = JSON.parse(read("apps/isopod/app.config.json")).feedbackEmail;
const siphon = /SIPHON_FEEDBACK_EMAIL\s*=\s*"([^"]+)"/.exec(read("app/www/index.html"))[1];
assert.ok(repMail && repMail === siphon && isoMail === siphon, "the apps' existing support address");
assert.ok(read("apps/isopod/www/appconfig.js").includes(`"feedbackEmail": ${JSON.stringify(isoMail)}`), "Leaflitter's build carries it");
const own = [KIT, read("apps/isopod/src/isoownsp.js")];
const rapp = read("apps/reptile/www/rapp.js"), ownPart = rapp.slice(rapp.indexOf("// ---------- Your Own Species"), rapp.indexOf("function ownMissHtml"));
for (const s of [...own, ownPart]) {
  assert.ok(!/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(s), "no email address in the code");
  assert.ok(!/\btick/i.test(code(s)), 'never "tick"');
  for (const w of [/\bowner\b/i, /home assistant/i, /test build/i, /preview free/i]) assert.ok(!w.test(s), `no ${w}`);
}
assert.ok(/address: \(\) => CFG\.feedbackEmail/.test(ownPart) && /address: \(\) => CFG\.feedbackEmail \|\| ""/.test(read("apps/isopod/src/isoownsp.js")));
// labels and buttons, Title Case
const tc = (t) => t.split(/\s+/).every((w) => !/^[a-z]/.test(w) || /^(°F|in|sp\.)$/.test(w));
const labels = [...ownPart.matchAll(/label: "([^"]+)"/g), ...read("apps/isopod/src/isoownsp.js").matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
assert.ok(labels.length > 40, labels.length);
for (const l of labels) assert.ok(tc(l), `Title Case label: ${l}`);
const chips = [...ownPart.matchAll(/\[\[?"?[\w-]+"?, "([^"]+)"\]/g), ...read("apps/isopod/src/isoownsp.js").matchAll(/\["?[\w-]+"?, "([^"]+)"\]/g)].map((m) => m[1]);
for (const l of chips) assert.ok(tc(l.replace(/~?\$[\d–-]+/g, "")), `Title Case choice: ${l}`);
const btns = [...KIT.matchAll(/class="osbtn[^"]*"[^>]*>([^<]+)</g), ...rapp.matchAll(/data-act="own\w+"[^>]*>([^<$]+)</g)].map((m) => m[1].trim()).filter((x) => !/\$\{/.test(x));
assert.ok(btns.length >= 8, btns.join("|"));
for (const b of btns) assert.ok(tc(b.replace(/^\S+\s/, "")), `Title Case button: ${b}`);
for (const t of ["Add Your Own Species", "Edit Your Species", "Suggest It To Us", "Save Species", "Save Changes", "Delete Species", "No Email App Opened?"]) assert.ok(KIT.includes(t), t);
// every toast the kit gives is Title Case after its icon
for (const m of KIT.matchAll(/say\(([`"])(.+?)\1/g)) { const t = m[2].replace(/\$\{[^}]+\}/g, "X").replace(/^\S+\s/, ""); assert.ok(tc(t), `toast: ${m[2]}`); }
// 44px and more: every button, chip and box is at least 48px tall
for (const sel of ["osx", "oschip", "osbtn"]) assert.ok(new RegExp(`\\.${sel}\\{[^}]*min-height:48px`).test(KIT), `${sel} 48px`);
assert.ok(/#ownspov input,#ownspov select,#ownspov textarea\{[^}]*min-height:48px/.test(KIT));
assert.ok(/overflow-wrap:anywhere/.test(KIT) && /flex-wrap:wrap/.test(KIT), "long words and big text wrap");
// on the phone only: Corkbark's settings (backup file) and Leaflitter's localStorage + backup; the sync code doesn't know it
assert.ok(/db\.settings\.ownSpecies = list/.test(ownPart));
for (const f of ["apps/reptile/link/rlink.js", "apps/isopod/link/isolink.js", "apps/shared/roomlink.js", "app/www/sync.js"]) assert.ok(!/ownSpecies|species\.own|REPTILE_OWN|ISOOWN/.test(read(f)), `${f} doesn't sync it`);
assert.ok(/ownSpecies: ARC\.ISOOWN\.all\(\)/.test(read("apps/isopod/src/isoapp.js")) && /ARC\.ISOOWN\.fromBackup\(doc\.ownSpecies\)/.test(read("apps/isopod/src/isoapp.js")), "Leaflitter's backup file has it");
// free: nothing about Pro in it
for (const s of [...own, ownPart]) assert.ok(!/isPro|Gate\.|PRO\b/.test(code(s)), "no Pro gate");
console.log("test4706 ok");
