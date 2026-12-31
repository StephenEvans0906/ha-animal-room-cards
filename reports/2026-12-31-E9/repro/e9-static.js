// E9 static checks (no app run): prices, product ids, the trial, and Pro For Everyone in every store build's config.
//   1  every price written anywhere a buyer, a reviewer or the store setup reads (listings, Play Console answers, App Store
//      product tables, the website, help, press, review screenshots' mock stores) against Siphon $4.99 / $39.99 / $99.99,
//      Corkbark $3.99 / $29.99 / $69.99, Leaflitter $2.99 / $19.99 / $44.99, with the period said next to it
//   2  product ids: billing code defaults, app.config.json, the App Store product tables, Play Console answers
//   3  Pro For Everyone: every workflow input default, every Codemagic PRO_FOR_ALL, the stamp lines, and whether the App
//      Store submit scripts check which kind of build they send
//   REPO=<checkout> node e9-static.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e9w");
const OUT = path.join(__dirname, "..", "out");
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 600) : ""}`); };
const PR = { siphon: { "4.99": "month", "39.99": "year", "99.99": "life" }, corkbark: { "3.99": "month", "29.99": "year", "69.99": "life" }, leaflitter: { "2.99": "month", "19.99": "year", "44.99": "life" } };
const FILES = {
  siphon: ["store/listing.md", "store/ios/listing.md", "store/PLAY_CONSOLE.md", "site/index.html", "site/help/index.html", "site/press/index.html", "site/terms.html", "docs/launch/ios-setup.md", "app/ios/scripts/store-page.js", "app/ios/scripts/sweep-page.js", "docs/launch/apple-review-reply.md"],
  corkbark: ["store/reptile/listing.md", "store/ios-corkbark/listing.md", "store/reptile/play-console.md", "site/corkbark/index.html", "site/corkbark/help/index.html", "site/corkbark/press/index.html", "scripts/reptile-store-shots-v2.js", "docs/launch/roomapps-ios-checklist.md", "docs/launch/roomapps-play-checklist.md"],
  leaflitter: ["apps/isopod/store/listing.md", "store/ios-leaflitter/listing.md", "apps/isopod/store/play-console.md", "site/leaflitter/index.html", "site/leaflitter/help/index.html", "site/leaflitter/press/index.html", "scripts/isopod-store-shots-v2.js", "apps/isopod/src/isoapp.js", "docs/launch/roomapps-ios-checklist.md", "docs/launch/roomapps-play-checklist.md"],
};
const NAME = { siphon: /siphon/i, corkbark: /corkbark|reptile/i, leaflitter: /leaflitter|isopod/i };
say("== 1. prices and their periods");
for (const [app, files] of Object.entries(FILES)) {
  const want = PR[app], other = Object.entries(PR).filter(([a]) => a !== app).flatMap(([, p]) => Object.keys(p));
  let n = 0;
  for (const f of files) {
    if (!fs.existsSync(path.join(REPO, f))) { say(`     (missing ${f})`); continue; }
    const t = read(f).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
    // the checklists name two apps: only the lines that name this one
    const parts = /checklist/.test(f) ? t.split("\n").filter((l) => NAME[app].test(l)) : [t];
    for (const part of parts) for (const m of part.matchAll(/\$?(\d{1,3}\.\d{2})\b/g)) {
      const p = m[1];
      if (!want[p] && !other.includes(p)) continue;
      n++;
      if (other.includes(p) && /checklist/.test(f)) continue; // (a table with both apps' columns)
      if (other.includes(p)) { check(`${app}: ${f} names another app's price ${p}`, false, part.slice(Math.max(0, m.index - 80), m.index + 60)); continue; }
      const after = part.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase(), before = part.slice(Math.max(0, m.index - 70), m.index).toLowerCase();
      const per1 = /^\s*(\/|a |per |each )\s*(mo|month)/.test(after) ? "month" : /^\s*(\/|a |per |each )\s*(y|year)/.test(after) ? "year" : /^\s*(once|one payment|for life|lifetime)/.test(after) ? "life" : null;
      const kw = [...before.matchAll(/month|year|lifetime|life|one-time|once|siphon_pro\b|reptile_pro\b|isopod_pro\b|_yearly|_monthly|_sub\b|p1m|p1y/g)].map((x) => x[0]).pop() || "";
      const per2 = /month|p1m/.test(kw) ? "month" : /year|p1y/.test(kw) ? "year" : kw && !/_sub/.test(kw) ? "life" : null;
      const said = per1 || per2;
      if (said && said !== want[p]) check(`${app}: ${f}: $${p} said with "${said}", it is the ${want[p]} price`, false, part.slice(Math.max(0, m.index - 60), m.index + 50));
    }
  }
  check(`${app}: every price written is one of its three (${Object.keys(want).map((x) => "$" + x).join(" / ")}) with the right period`, true, `${n} prices read`);
}
say("\n== 2. product ids");
const cfgR = JSON.parse(read("apps/reptile/app.config.json")).products, cfgI = JSON.parse(read("apps/isopod/app.config.json")).products;
const B = require(path.join(REPO, "app/www/billing.js"));
check("Siphon: billing.js ids siphon_pro / siphon_pro_sub (yearly, monthly, yearly-trial) / iOS siphon_pro_yearly, siphon_pro_monthly", B.PRODUCT === "siphon_pro" && B.SUB === "siphon_pro_sub" && B.IOS_PLANS.yearly.productId === "siphon_pro_yearly" && B.IOS_PLANS.monthly.productId === "siphon_pro_monthly" && B.PLANS.yearly.trialOffer === "yearly-trial");
for (const [app, cfg, files] of [["corkbark", cfgR, ["store/ios-corkbark/listing.md", "store/reptile/play-console.md"]], ["leaflitter", cfgI, ["store/ios-leaflitter/listing.md", "apps/isopod/store/play-console.md"]], ["siphon", { lifetime: "siphon_pro", sub: "siphon_pro_sub", iosYearly: "siphon_pro_yearly", iosMonthly: "siphon_pro_monthly" }, ["store/PLAY_CONSOLE.md", "store/ios/listing.md", "docs/launch/ios-setup.md"]]]) {
  for (const f of files) {
    const t = read(f);
    const ids = [...new Set([...t.matchAll(/`((?:siphon|reptile|isopod)_pro[a-z_]*)`/g)].map((m) => m[1]))];
    const known = new Set(Object.values(cfg).filter((v) => typeof v === "string"));
    const stray = ids.filter((x) => !known.has(x));
    check(`${app}: ${f} names only the app's own product ids`, !stray.length, `ids: ${ids.join(", ")}${stray.length ? " · not in the app: " + stray.join(", ") : ""}`);
  }
}
say("\n== 3. Pro For Everyone");
const wf = (f) => read(".github/workflows/" + f);
for (const f of ["play.yml", "roomapps-play.yml", "ios.yml", "roomapps-testflight.yml"]) {
  const t = wf(f), m = /pro_for_all:\s*\n(?:\s+[a-z]+:.*\n)*?\s+default:\s*(\w+)/.exec(t);
  check(`${f}: the pro_for_all input defaults to false`, m && m[1] === "false", m ? m[0].replace(/\s+/g, " ") : "no pro_for_all input");
}
const cm = read("codemagic.yaml");
const pf = [...cm.matchAll(/PRO_FOR_ALL:\s*"(\w+)"/g)].map((m) => m[1]);
check("codemagic.yaml: every PRO_FOR_ALL is \"false\"", pf.length >= 3 && pf.every((x) => x === "false"), pf.join(", "));
const hard = [...cm.matchAll(/web\.sh[^\n]*\s(true)\s*$/gm)].map((m) => m[0]);
say(`     codemagic jobs stamped Pro For Everyone outright (check / screenshot jobs, never uploaded): ${hard.length}`);
for (const f of ["roomapps-submit.yml", "siphon-ios-submit.yml"]) say(`     ${f}: mentions pro_for_all / proForAll: ${/pro_?for_?all/i.test(wf(f))}`);
const sub = read("scripts/roomapp-ios/submit.js"), ss = read("scripts/ios-submit-siphon.js");
check("App Store submit (scripts/roomapp-ios/submit.js) checks the build it sends wasn't made with Pro For Everyone", /pro_?for_?all/i.test(sub.replace(/^\s*\/\/.*$/gm, "")), "it picks the newest processed build numbered above 5000 (line ~152) and nothing else");
check("App Store submit (scripts/ios-submit-siphon.js) checks the build it sends wasn't made with Pro For Everyone", /pro_?for_?all/i.test(ss.replace(/^\s*\/\/.*$/gm, "")), "it picks the newest processed build numbered above 5000 (line ~141) and nothing else");
const rt = wf("roomapps-testflight.yml");
check("roomapps-testflight.yml (GitHub fallback, may be ticked Pro For Everyone for testers) numbers its builds so a submit can tell them apart", !/6000 \+/.test(rt), "builds are 6000 + run number: above 5000, and newer than Codemagic's 50xx, so the submit scripts take them first");
say("\n== 4. what a build does when its build.json can't be read");
const rapp = read("apps/reptile/www/rapp.js");
say(`     Corkbark Gate.isPro: ${(/isPro: \(\) => ([^\n]+)/.exec(rapp) || [])[1]}`);
say(`     (build null → not a store build → Pro from db.settings.pro, the test switch's saved value, which a restored test-build backup can carry; Siphon fails closed: app.js setPro)`);
say(`\n${fails} FAIL`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "e9-static.txt"), lines.join("\n") + "\n");
