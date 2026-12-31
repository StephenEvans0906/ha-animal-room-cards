// Leaflitter: More → Help → Share Leaflitter (test6154). The share sheet gets a short message and the app's page on the
// project site (it links to both stores); a cancelled share is silent; with no share sheet the link is copied ("Link Copied").
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const copied = []; let mode = "ok";
  const a = await boot({ setup: (w) => {
    const orig = w.Capacitor.Plugins.Share.share;
    w.Capacitor.Plugins.Share.share = async (o) => { if (mode === "cancel") throw new Error("Share canceled"); if (mode === "none") throw new Error("not here"); return orig(o); };
    w.Capacitor.Plugins.Clipboard = { async write(o) { copied.push(o.string); } };
  } });
  await a.tab("more");
  const row = a.$('[data-app="shareapp"]');
  check(!!row, "More has Share Leaflitter");
  check(row && /Share Leaflitter/.test(row.textContent) && /Send It To A Friend/.test(row.textContent), "label and sublabel");
  const help = [...a.sr().querySelectorAll("h2")].find((h) => h.textContent === "Help");
  check(help && help.nextElementSibling && help.nextElementSibling.contains(row), "in the Help group");
  await a.click(row, 120);
  const s = a.shared.find((x) => x.share && x.share.url);
  check(s && s.share.text === "Leaflitter, the isopod keeping app I use:", "message");
  check(s && s.share.url === "https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/", "link to the app's page");
  check(/Thanks For Sharing Leaflitter/.test(a.toast()), "says it was shared");
  mode = "cancel"; a.w.document.getElementById("toast").classList.add("hidden"); await tick(550);
  await a.click('[data-app="shareapp"]', 120);
  check(a.toast() === "", "a cancelled share is silent");
  mode = "none"; await tick(550);
  await a.click('[data-app="shareapp"]', 120);
  check(copied.length === 1 && copied[0] === "Leaflitter, the isopod keeping app I use: https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/", "no share sheet: the link is copied");
  check(a.toast() === "🔗 Link Copied", "Link Copied");
  done("test6154");
})().catch((e) => { console.error(e); process.exit(1); });
