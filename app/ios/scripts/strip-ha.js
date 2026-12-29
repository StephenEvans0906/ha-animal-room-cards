// Takes the owner-only Home Assistant link out of the iPhone's copy of the web app (App/App/public, written by
// `npx cap sync ios`): haauth.js (sign-in) and sync.js (two-way sync) are deleted, their <script> tags go, and the hidden
// Home Assistant card in index.html keeps only its empty element ids (app.js still wires them up, so they must exist).
// Nothing on an iPhone could reach that code (test530), but App Review dislikes code a build doesn't use (guideline 2.3.1).
// app/www itself is never touched, so Android and the dashboard are unchanged. localhass.js stays: despite its name it is
// the phone's own offline stand-in for Home Assistant that the card runs on.
//   node app/ios/scripts/strip-ha.js [folder]      (default: app/ios/App/App/public; web.sh runs it)
// test835 runs it on a copy of app/www and boots the result.
const fs = require("fs"), path = require("path");

const FILES = ["haauth.js", "sync.js"];
// photo sync with Home Assistant's media folder (apps/shared/photosync.js, copied by app/scripts/copy-card.js): only the
// link uses it, so it goes too
const CARD_FILES = ["card/photosync.js"];
// What must not be left anywhere in the folder afterwards: the sign-in addresses and the sync module's names.
const BANNED = [/\/auth\/authorize/, /\/auth\/token/, /auth-callback/, /\/api\/websocket/, /root\.HAAuth\s*=/, /root\.FishSync\s*=/, /<script src="(haauth|sync)\.js">/, /Sign in to your own Home Assistant/];

function stubCard(html) {
  const start = html.indexOf('<section class="card hidden" id="hacard"');
  if (start < 0) throw new Error("index.html: the Home Assistant card (#hacard) wasn't found");
  const end = html.indexOf("</section>", start);
  if (end < 0) throw new Error("index.html: #hacard has no </section>");
  const block = html.slice(start, end);
  const els = [];
  for (const m of block.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    if (m[2] === "hacard") continue;
    els.push(m[1] === "input" ? `<input id="${m[2]}" type="hidden">` : `<${m[1]} id="${m[2]}" class="hidden"></${m[1]}>`);
  }
  return html.slice(0, start) + `<section class="card hidden" id="hacard" data-grp="sync" hidden aria-hidden="true">${els.join("")}` + html.slice(end);
}

function strip(dir) {
  for (const f of FILES) fs.rmSync(path.join(dir, f), { force: true });
  const ix = path.join(dir, "index.html");
  let html = fs.readFileSync(ix, "utf8");
  for (const f of CARD_FILES) fs.rmSync(path.join(dir, f), { force: true });
  for (const f of FILES.concat(CARD_FILES)) html = html.replace(new RegExp(`\\s*<script src="${f.replace(/\./g, "\\.")}"></script>`), "");
  html = stubCard(html);
  fs.writeFileSync(ix, html);
  const bad = check(dir);
  if (bad.length) throw new Error(`Home Assistant code is still in the iPhone web files:\n${bad.join("\n")}`);
  return html;
}

// every file under dir with a banned pattern, as "file: pattern"
function check(dir) {
  const bad = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(js|html|json|css)$/.test(e.name)) continue;
      if (FILES.includes(e.name) || CARD_FILES.includes(path.relative(dir, p).split(path.sep).join("/"))) { bad.push(`${path.relative(dir, p)}: the file itself`); continue; }
      const t = fs.readFileSync(p, "utf8");
      for (const re of BANNED) if (re.test(t)) bad.push(`${path.relative(dir, p)}: ${re}`);
    }
  };
  walk(dir);
  return bad;
}

module.exports = { strip, check, FILES, CARD_FILES, BANNED };
if (require.main === module) {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, "..", "App", "App", "public"));
  try { strip(dir); console.log(`No Home Assistant sign-in or sync code in ${dir}`); }
  catch (e) { console.error(e.message); process.exit(1); }
}
