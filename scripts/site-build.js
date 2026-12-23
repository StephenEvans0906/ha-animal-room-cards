// Builds the published website from site/ (run by .github/workflows/pages.yml):
//   node scripts/site-build.js [from=site] [to=_site]
// Copies every file except config.json, and picks the Google Play button: pages mark it as
//   <!--play-->COMING SOON MARKUP<template data-play-live>GET IT ON GOOGLE PLAY MARKUP</template><!--/play-->
// site/config.json {"playLive": false} keeps "Coming Soon To Google Play"; true puts the real link in its place.
// Opened straight from site/ (no build), a browser shows Coming Soon and ignores the <template>.
const fs = require("fs");
const path = require("path");

const PLAY_RE = /<!--play-->([\s\S]*?)<template data-play-live>([\s\S]*?)<\/template><!--\/play-->/g;

function pickPlay(html, live) { return html.replace(PLAY_RE, (m, soon, real) => (live ? real : soon)); }

function readConfig(from) {
  const cfg = JSON.parse(fs.readFileSync(path.join(from, "config.json"), "utf8"));
  if (typeof cfg.playLive !== "boolean") throw new Error("site/config.json: playLive must be true or false");
  return cfg;
}

function build(from, to, cfg) {
  cfg = cfg || readConfig(from);
  fs.rmSync(to, { recursive: true, force: true });
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(from, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) { fs.mkdirSync(path.join(to, r), { recursive: true }); walk(r); continue; }
      if (r === "config.json") continue;
      const src = path.join(from, r), dst = path.join(to, r);
      if (r.endsWith(".html")) fs.writeFileSync(dst, pickPlay(fs.readFileSync(src, "utf8"), cfg.playLive));
      else fs.copyFileSync(src, dst);
    }
  };
  fs.mkdirSync(to, { recursive: true });
  walk("");
  return cfg;
}

module.exports = { build, pickPlay, readConfig, PLAY_RE };

if (require.main === module) {
  const root = path.join(__dirname, "..");
  const from = path.resolve(root, process.argv[2] || "site"), to = path.resolve(root, process.argv[3] || "_site");
  const cfg = build(from, to);
  console.log(`Built ${path.relative(root, to)} from ${path.relative(root, from)} (Google Play button: ${cfg.playLive ? "Get It On Google Play" : "Coming Soon"})`);
}
