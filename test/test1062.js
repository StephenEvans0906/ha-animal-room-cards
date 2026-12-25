// Isopod app species guide, loading and wording (test1062): the guide's data is fetched only when a screen first needs it
// (not for the Colonies page), the screens say "Loading" meanwhile and fill in when it arrives; a phone where it can't load
// still works; the guide's on-screen labels are Title Case and its sentences sentence case; the app's www has both files.
const fs = require("fs"), path = require("path");
const { boot, tick, check, done, read, ROOT } = require("./iso-boot.js");
(async () => {
  const a = await boot({ skip: ["apps/isopod/src/isoguide-data.js"] });
  const G = a.w.ARC.ISOGUIDE, tags = () => [...a.w.document.querySelectorAll('script[src="isoguide-data.js"]')];
  check(G && !G.ready && !tags().length, "the Colonies page doesn't load the guide's data");
  await a.click("#addbtn", 60);
  a.type("#newname", "Rubber Ducky");
  check(tags().length === 1 && /Loading The Guide/.test(a.$("#gsug").textContent), "the Add form asks for it once and says it is loading");
  a.type("#newname", "Rubber Duck");
  check(tags().length === 1, "asked for only once");
  a.w.eval(read("apps/isopod/src/isoguide-data.js")); tags()[0].onload(); await tick(40);
  check(G.ready && G.count() >= 80, "the data arrives");
  a.type("#newname", "Rubber Ducky");
  check(/Care from the guide: Rubber Ducky/.test(a.$("#gsug").textContent), "the Add form uses it once it has arrived");

  // a phone where the file can't load: the guide says so, adding still works without it
  const b = await boot({ skip: ["apps/isopod/src/isoguide-data.js"] });
  await b.click("#addbtn", 60); b.type("#newname", "Zebra");
  [...b.w.document.querySelectorAll('script[src="isoguide-data.js"]')][0].onerror(); await tick(40);
  b.type("#newname", "Zebra"); await b.click("#addgo", 300);
  check(b.bins().some((x) => x.name === "Zebra" && !x.d.guide) && /✅ Added Zebra/.test(b.toast()), "adding works without the guide");
  await b.tab("more"); await b.click("#guideopen", 60);
  check(/couldn't be opened/.test(b.$(".modal").textContent), "the guide screen says it couldn't load");

  // ---- wording: labels Title Case, sentences sentence case ----
  const c = await boot(); const C = c.w.ARC.ISOGUIDE;
  await c.tab("more"); await c.click("#guideopen", 60);
  const labels = [...c.$$(".modal .gchip"), ...c.$$("#gcount"), c.$("#mtitle")].map((x) => x.textContent.trim());
  labels.push(c.$("#gq").placeholder, c.$("#gq").getAttribute("aria-label"));
  await c.click('#glist [data-gid="porcellio-hoffmannseggi"]', 60);
  c.$$(".modal .kv span").forEach((x) => labels.push(x.textContent.trim()));
  c.$$(".modal .ct").forEach((x) => labels.push(x.textContent.replace(/^\S+\s/, "").trim()));
  labels.push(c.$("#gaddsp").textContent.replace(/^\S+\s/, ""), c.$("#gback").textContent.replace("‹", "").trim());
  const tc = (t) => t.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(in|sp\.)$/.test(w)).length === 0;
  const badL = labels.filter((t) => t && !tc(t));
  check(!badL.length, `guide labels are Title Case${badL.length ? `: ${badL.join(" | ")}` : ""}`);
  const sentences = [...c.$$(".modal .note"), ...c.$$(".modal .care div:not(.ct)")].map((x) => x.textContent.trim());
  check(sentences.length > 4 && sentences.every((t) => /^[A-Z]/.test(t) && /[.]$/.test(t) && !/\b[a-z]+ [A-Z][a-z]+ [A-Z][a-z]+\b/.test(t.replace(/Porcellio|Armadillidium|Cubaris/g, ""))), "care lines and notes are sentences");
  check(!/\btick/i.test(read("apps/isopod/src/isoguide.js")), "no tick wording");
  // every built-in toast headline in the guide is Title Case
  const toasts = [...read("apps/isopod/src/isoguide.js").matchAll(/_toast(?:Act)?\(`([^`]+)`/g)].map((m) => m[1].replace(/\$\{[^}]+\}/g, "X"));
  check(toasts.length >= 6 && toasts.every((t) => tc(t.replace(/^\S+\s/, ""))), "guide toasts are Title Case headlines");

  // ---- the build copies both files ----
  require("child_process").execSync("node apps/isopod/scripts/build.js", { cwd: ROOT });
  check(fs.existsSync(path.join(ROOT, "apps/isopod/www/isoguide.js")) && fs.existsSync(path.join(ROOT, "apps/isopod/www/isoguide-data.js")) && /src="isoguide.js"/.test(read("apps/isopod/www/index.html")) && !/src="isoguide-data.js"/.test(read("apps/isopod/www/index.html")), "www has the guide; the page loads its rules, not its data");
  done("test1062");
})().catch((e) => { console.error(e); process.exit(1); });
