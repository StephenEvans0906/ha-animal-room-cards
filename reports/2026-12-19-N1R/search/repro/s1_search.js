// Search (step 6): word order, case, accents, emoji, archived, removed, HTML, opening each kind of result, Back / Esc, no-tank entries.
const { boot, rec, lg, tick, assert, read, REPO } = require("./harness");
const out = [];
const say = (k, v) => { out.push(`${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`); };
(async () => {
  const tanks = [
    rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 6 }, { name: "Plécostomus", count: 1 }, { name: "🦐 Blue Dream", count: 20 }], plants2: [{ id: "p1", name: "Java Fern" }, { id: "p2", name: "Amazon Sword", gone: "2026-12-01" }] }),
    rec("Café Shrimp", { id: "tc", name: "Café Shrimp", group: "Shrimp", livestock: [{ name: "Cafe\u0301 Cherry", count: 10 }] }),
    rec("Old Betta Bowl", { id: "tb", name: "Old Betta Bowl", group: "Fish", archived: true, livestock: [{ name: "Betta", count: 1 }] }),
    rec("<img src=x onerror=alert(1)>", { id: "tx", name: "<img src=x onerror=alert(1)>", group: "Fish", livestock: [{ name: "<b>Bold</b> Fish", count: 2 }], plants2: [{ id: "px", name: "<i>Ital</i> Moss" }] }),
  ];
  const log = [
    lg("l1", "ta", "note", 1, { what: "", note: "scrubbed glass" }),
    lg("l2", "tb", "feed", 2, { what: "pellets", note: "" }),
    lg("g1", null, "note", 1, { note: "bought a new gravel vac", summary: "Note: bought a new gravel vac" }),
    lg("g2", null, "expense", 1, { what: "gravel vac", price: 12, cat: "Equipment", summary: "Expense gravel vac $12" }),
    lg("z1", "deleted-tank", "note", 3, { note: "gravel in the old tank", summary: "gravel in the old tank" }),
    lg("x1", "tx", "note", 1, { note: "<script>bad()</script> gravel", summary: "<u>gravel</u> note" }),
  ];
  const h = await boot({ tanks, log });
  const S = h.w.ARC.searchModel, m = h.card._model();
  const names = (q, g) => S(m, q).groups[g].map((x) => x.name);
  say("order+case 'TETRA neon' livestock", names("TETRA neon", "livestock"));
  say("accent 'cafe' tanks (name Café)", names("cafe", "tanks"));
  say("accent 'café' tanks", names("café", "tanks"));
  say("accent NFC 'café' livestock (row stored NFD Cafe\\u0301)", names("café", "livestock"));
  say("accent 'pleco' livestock (row Plécostomus)", names("pleco", "livestock"));
  say("emoji '🦐' livestock", names("🦐", "livestock"));
  say("tank+row words 'neon main' total", S(m, "neon main").total);
  say("archived 'betta'", S(m, "betta").groups.tanks.map((x) => [x.name, x.archived]));
  say("removed plant 'sword'", S(m, "sword").groups.plants.map((x) => [x.name, x.gone]));
  // in the card
  let box = await h.search("gravel");
  say("gravel result text", box.textContent.replace(/\s+/g, " ").trim());
  say("HTML elements injected (img/script/u/b/i) in results", box.querySelectorAll("img,script,u,i").length);
  box = await h.search("onerror");
  say("tank name with markup shown as text", box.textContent.includes("<img src=x onerror=alert(1)>"));
  say("img elements", box.querySelectorAll("img").length);
  box = await h.search("bold");
  say("<b> name shown literally", box.textContent.includes("<b>Bold</b> Fish"), );
  box = await h.search("ital");
  say("<i> plant shown literally", box.textContent.includes("<i>Ital</i> Moss"));
  // open each kind
  const clickRes = async (q, pred) => { const b = await h.search(q); const el = [...b.querySelectorAll("button")].find(pred); el.click(); await tick(); };
  await clickRes("neon", (el) => el.textContent.includes("Neon Tetra"));
  say("livestock result opens", h.$("mtitle") && h.$("mtitle").textContent);
  h.$("close").click(); await tick();
  await clickRes("fern", (el) => el.textContent.includes("Java Fern"));
  say("plant result opens", h.$("mtitle") && h.$("mtitle").textContent);
  h.$("close").click(); await tick();
  await clickRes("betta", (el) => el.textContent.includes("Old Betta Bowl"));
  say("archived tank result opens", h.$("mtitle") && h.$("mtitle").textContent);
  h.$("close").click(); await tick();
  // general (tankId null) note
  let n0 = h.toasts.length;
  await clickRes("gravel vac", (el) => el.textContent.includes("bought"));
  say("General note (tankId null) click -> toast", h.toasts.slice(n0).map((x) => x.message));
  say("  ...log editor open?", !!h.R.querySelector(".logedit"), );
  say("  ...search still open?", !!h.$("sq"));
  if (h.$("close")) { h.$("close").click(); await tick(); }
  // general expense opens money + editor
  await clickRes("gravel vac", (el) => el.textContent.includes("Expense") || el.textContent.includes("$12"));
  say("General expense click -> modal", h.$("mtitle") && h.$("mtitle").textContent, );
  say("  ...log editor open?", !!h.R.querySelector(".logedit"));
  if (h.$("lecancel")) { h.$("lecancel").click(); await tick(); }
  if (h.$("close")) { h.$("close").click(); await tick(); }
  // entry whose tank was deleted
  n0 = h.toasts.length;
  await clickRes("old tank", (el) => el.textContent.includes("old tank"));
  say("entry of a missing tank -> toast", h.toasts.slice(n0).map((x) => x.message));
  if (h.$("close")) { h.$("close").click(); await tick(); }
  // Back from a popup opened from search: where does it go?
  await clickRes("neon", (el) => el.textContent.includes("Neon Tetra"));
  h.$("close").click(); await tick();
  say("after closing a result's popup, search box still there?", !!h.$("sq"));
  // Esc while typing in the box
  await h.search("neon"); h.$("sq").focus(); h.key("Escape"); await tick();
  say("Esc from inside the input closes", !h.$("ov"));
  // app goBack: which ids it presses
  const app = read("app/www/app.js"); const gb = /for \(const id of \[([^\]]+)\]\)/.exec(app);
  say("app.js goBack presses", gb && gb[1]);
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/s1_search.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
