// Names typed by hand: the forms offer the tank's own animals, catch near-misses ("Did You Mean…?"),
// and the script matches the exact name first. HA_IDX is the same matching run in Home Assistant's script.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const L = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // ---- matching parity with script.fish_log (results from Home Assistant, same cases, same order) ----
  {
    const A = [{ name: "Zebra Nerite", count: 3 }, { name: "Nerite", count: 2 }, { name: "Cherry Shrimp", count: 40 }, { name: "Neon Tetra (Paracheirodon)", count: 12 }];
    const G = [{ name: "Guppies", count: 150 }];
    const C = [{ name: "Cherry Shrimp", count: 5 }, { name: "Cherry Shrimp (Fire)", count: 7 }];
    const cases = [[A, "Nerite", "added", false], [A, "zebra nerite", "added", false], [A, "cherry", "loss", false], [A, "Neon Tetra", "count", false], [A, " NERITE ", "sale", false], [A, "Nerite", "added", true], [A, "Nerite", "loss", true], [A, "guppy", "added", false], [G, "", "loss", false], [G, "guppy", "added", false], [C, "Cherry Shrimp (Fire)", "added", false], [G, "snail", "loss", true], [G, "snail", "loss", false], [A, "", "birth", false]];
    const HA_IDX = [1, 0, 2, 3, 1, -1, -1, -1, 0, -1, 1, -1, 0, -1];
    cases.forEach(([ls, what, ev, asNew], i) => {
      const tank = { id: "t", name: "T", livestock: ls };
      const lists = { tanks: [{ uid: "u", summary: "T", status: "needs_action", description: J(tank) }], log: [], supplies: [], deleted: [] };
      const { result, ops } = L.fishLog(lists, { tank: "t", type: ev, what, count: 1, ...(asNew ? { as_new: true } : {}) }, { now: 1797350400123 });
      assert.ok(result.ok);
      const upd = ops.find((o) => o.op === "update");
      const after = upd ? JSON.parse(upd.description).livestock : ls;
      const changed = after.findIndex((x, k) => k < ls.length && x.count !== ls[k].count);
      assert.strictEqual(changed, HA_IDX[i], `case ${i} (${what}, ${ev}${asNew ? ", new" : ""}) changes the same row as Home Assistant`);
      const grew = after.length > ls.length;
      assert.strictEqual(grew, HA_IDX[i] < 0 && ["added", "count"].includes(ev) && !!what, `case ${i}: a new row only for a new kind`);
      assert.ok(!ops.some((o) => o.op === "add" && o.description.includes("as_new")), "the flag isn't stored on the entry");
    });
  }

  // ---- the card ----
  {
    const html = read("app/www/index.html");
    const files = {};
    const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
    files["fishroom/tanks.json"] = J([
      rec("Community", { id: "c", name: "Community", group: "Fish", wcDays: 7, livestock: [{ name: "Zebra Nerite", count: 3 }, { name: "Cherry Shrimp", count: 40 }], updated: 1, v: 1 }),
      rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream Neocaridina", count: 20 }], updated: 1, v: 1 }),
    ]);
    for (const k of ["log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = "[]";
    const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() {} }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    w.ARC_DEVICE_DATES = true;
    w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(150);
    const { nameMatch, nameKey } = w.ARC;
    // the matcher
    const names = ["Zebra Nerite", "Cherry Shrimp", "Neon Tetra (Paracheirodon)", "Guppies"];
    assert.strictEqual(nameKey("  Cherry-Shrimps "), "cherry shrimp");
    for (const [typed, same] of [["cherry shrimp", "Cherry Shrimp"], ["Cherry  Shrimps", "Cherry Shrimp"], ["neon tetra", "Neon Tetra (Paracheirodon)"], ["guppy", "Guppies"], ["GUPPIES", "Guppies"]]) assert.strictEqual(nameMatch(typed, names).same, same, `${typed} is ${same}`);
    for (const [typed, near] of [["Chery Shrimp", "Cherry Shrimp"], ["Nerite", "Zebra Nerite"], ["Zebra Nerrite", "Zebra Nerite"], ["Cherry Shrimp (Fire)", "Cherry Shrimp"], ["Gupies", "Guppies"]]) { const m = nameMatch(typed, names); assert.strictEqual(m.same, undefined, typed); assert.strictEqual(m.near, near, `${typed} is probably ${near}`); }
    for (const typed of ["Otocinclus", "Betta", "Amano Shrimp", ""]) assert.deepStrictEqual({ ...nameMatch(typed, names) }, {}, `${typed} is new`);

    const R = w.document.querySelector("fish-room-card").shadowRoot;
    let toast = ""; w.document.addEventListener("hass-notification", (e) => { toast = e.detail.message; });
    const tank = (id) => JSON.parse(JSON.parse(files["fishroom/tanks.json"]).find((x) => x.uid === `u-${id}`).description);
    const count = (id, name) => { const x = tank(id).livestock.find((y) => y.name === name); return x ? x.count : undefined; };
    const set = (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); };
    const openTank = async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); };

    await openTank("Community");
    // Added offers the tank's animals plus "New Kind"
    set("ev", "added", "change"); await tick();
    assert.deepStrictEqual([...R.getElementById("f_what_sel").options].map((o) => o.textContent), ["Zebra Nerite", "Cherry Shrimp", "➕ New Kind"]);
    assert.strictEqual(R.getElementById("f_what"), null, "no free text until New Kind is chosen");
    // picking one adds to it
    set("f_what_sel", "Cherry Shrimp", "change"); await tick(); set("f_count", "5"); R.getElementById("logbtn").click(); await tick(80);
    assert.strictEqual(count("c", "Cherry Shrimp"), 45); assert.ok(toast.startsWith("✅") && !toast.includes("no livestock"), toast);
    // New Kind typed as an existing one written differently: goes to the existing row, no question
    set("ev", "added", "change"); await tick(); set("f_what_sel", "__other__", "change"); await tick();
    set("f_what", "cherry shrimps"); set("f_count", "5"); R.getElementById("logbtn").click(); await tick(80);
    assert.strictEqual(R.getElementById("dym"), null); assert.strictEqual(count("c", "Cherry Shrimp"), 50); assert.strictEqual(tank("c").livestock.length, 2);
    // a typo: asked first, nothing saved yet, typed values kept
    set("ev", "added", "change"); await tick(); set("f_what_sel", "__other__", "change"); await tick();
    set("f_what", "Chery Shrimp"); set("f_count", "4"); R.getElementById("logbtn").click(); await tick(80);
    assert.ok(R.getElementById("dym"), "Did You Mean is shown"); assert.ok(R.getElementById("dym").textContent.includes("Did You Mean Cherry Shrimp?"));
    assert.strictEqual(count("c", "Cherry Shrimp"), 50, "nothing saved while asking"); assert.strictEqual(R.getElementById("f_count").value, "4", "typed values kept");
    R.getElementById("dym_yes").click(); await tick(80);
    assert.strictEqual(count("c", "Cherry Shrimp"), 54); assert.strictEqual(tank("c").livestock.length, 2, "no second Cherry Shrimp row");
    assert.ok(JSON.parse(files["fishroom/log.json"]).every((x) => !x.description.includes("Chery")), "the entry carries the proper name");
    // a shorter name that really is a different animal: "No" keeps it separate
    set("ev", "added", "change"); await tick(); set("f_what_sel", "__other__", "change"); await tick();
    set("f_what", "Nerite"); set("f_count", "2"); R.getElementById("logbtn").click(); await tick(80);
    assert.ok(R.getElementById("dym").textContent.includes("Zebra Nerite"));
    R.getElementById("dym_no").click(); await tick(80);
    assert.strictEqual(count("c", "Zebra Nerite"), 3, "the existing one is untouched"); assert.strictEqual(count("c", "Nerite"), 2, "the new kind has its own row");
    assert.ok(toast.includes("Added To This Tank's Livestock"), toast);
    // and from then on the exact name wins over the longer one that contains it
    set("ev", "loss", "change"); await tick();
    assert.ok([...R.getElementById("f_what_sel").options].some((o) => o.textContent === "Something Else"));
    set("f_what_sel", "Nerite", "change"); await tick(); set("f_count", "1"); R.getElementById("logbtn").click(); await tick(80);
    assert.strictEqual(count("c", "Nerite"), 1); assert.strictEqual(count("c", "Zebra Nerite"), 3);
    // a loss of something that isn't in the tank changes no count (one-animal tanks used to lose one anyway)
    R.getElementById("close").click(); await tick(); await openTank("Blue Dreams");
    set("ev", "loss", "change"); await tick(); set("f_what_sel", "__other__", "change"); await tick();
    set("f_what", "Pest Snail"); set("f_count", "3"); R.getElementById("logbtn").click(); await tick(80);
    assert.strictEqual(count("bd", "Blue Dream Neocaridina"), 20); assert.ok(toast.includes("No Livestock Count Changed"), toast);
    // Added with a price lands under the tank's section, not "Livestock"
    set("ev", "added", "change"); await tick(); set("f_count", "10"); set("f_price", "30"); R.getElementById("logbtn").click(); await tick(80);
    assert.strictEqual(count("bd", "Blue Dream Neocaridina"), 30);
    R.getElementById("close").click(); await tick();
    R.getElementById("moneyopen").click(); await tick(); // no sales yet: the slim Money line opens the popup
    R.querySelector('[data-mper="thisMonth"]').click(); await tick(); R.querySelector('[data-mtab="cat"]').click(); await tick();
    const moneyTxt = R.querySelector(".modal").textContent;
    assert.ok(/Shrimp\s*—\s*\$30/.test(moneyTxt) && !/Livestock\s*\$/.test(moneyTxt), "spending is filed under Shrimp");
    R.getElementById("close").click(); await tick();

    // header Sale: choosing a tank offers its animals
    R.getElementById("saleopen").click(); await tick();
    assert.strictEqual(R.getElementById("swhat_sel"), null);
    set("sprice", "12"); set("sfor", "c", "change"); await tick();
    assert.strictEqual(R.getElementById("sprice").value, "12", "typed values survive choosing the tank");
    assert.deepStrictEqual([...R.getElementById("swhat_sel").options].map((o) => o.textContent), ["Choose…", "Zebra Nerite", "Cherry Shrimp", "Nerite", "➕ New Kind"]);
    set("swhat_sel", "Cherry Shrimp", "change"); await tick(); set("sqty", "4"); R.getElementById("ssave").click(); await tick(80);
    assert.strictEqual(count("c", "Cherry Shrimp"), 50, "the sale came off the right animal"); assert.ok(toast.startsWith("✅"), toast);
    // typed with a typo: asked
    R.getElementById("saleopen").click(); await tick(); set("sfor", "c", "change"); await tick(); set("swhat_sel", "__other__", "change"); await tick();
    set("swhat", "Zebra Nerites x"); set("sprice", "5"); set("sqty", "1"); R.getElementById("ssave").click(); await tick(80);
    assert.ok(R.getElementById("dym"), "Sale asks too"); R.getElementById("dym_yes").click(); await tick(80);
    assert.strictEqual(count("c", "Zebra Nerite"), 2);

    // header Purchase: an animal bought for a tank is picked from its list and raises its count
    R.getElementById("buyopen").click(); await tick();
    set("bcat", "Fish", "change"); await tick(); set("bprice", "18"); set("bfor", "c", "change"); await tick();
    assert.strictEqual(R.getElementById("bprice").value, "18", "typed values survive choosing the tank");
    assert.deepStrictEqual([...R.getElementById("bwhat_sel").options].map((o) => o.textContent), ["Choose…", "Zebra Nerite", "Cherry Shrimp", "Nerite", "➕ New Kind"]);
    R.getElementById("bsave").click(); await tick(80); assert.ok(/Choose What You Bought/.test(toast), toast);
    // typed with a spelling mistake: asked, then added to the existing animal
    set("bwhat_sel", "__other__", "change"); await tick(); set("bwhat", "Zebra Nerrite"); set("bqty", "2"); R.getElementById("bsave").click(); await tick(80);
    assert.ok(R.getElementById("dym").textContent.includes("Did You Mean Zebra Nerite?")); assert.strictEqual(count("c", "Zebra Nerite"), 2, "nothing saved while asking");
    R.getElementById("dym_yes").click(); await tick(80);
    assert.strictEqual(count("c", "Zebra Nerite"), 4, "the purchase raised the existing animal's count"); assert.strictEqual(tank("c").livestock.length, 3, "no misspelled extra row");
    const bought = JSON.parse(JSON.parse(files["fishroom/log.json"]).pop().description);
    assert.deepStrictEqual([bought.type, bought.what, bought.count, bought.price, bought.cat, bought.tankId], ["added", "Zebra Nerite", 2, 18, "Fish", "c"]);
    assert.strictEqual(R.getElementById("ov"), null, "the form closed");
    // a brand new kind makes its own row
    R.getElementById("buyopen").click(); await tick(); set("bcat", "Fish", "change"); await tick(); set("bfor", "c", "change"); await tick();
    set("bwhat_sel", "__other__", "change"); await tick(); set("bwhat", "Otocinclus"); set("bqty", "3"); set("bprice", "9"); R.getElementById("bsave").click(); await tick(80);
    assert.strictEqual(count("c", "Otocinclus"), 3); assert.ok(toast.includes("Added To This Tank's Livestock"), toast);
    // things that aren't animals stay a plain purchase
    R.getElementById("buyopen").click(); await tick(); set("bcat", "Equipment", "change"); await tick(); set("bfor", "c", "change"); await tick();
    assert.strictEqual(R.getElementById("bwhat_sel"), null); set("bwhat", "Heater"); set("bprice", "20"); R.getElementById("bsave").click(); await tick(80);
    assert.strictEqual(JSON.parse(JSON.parse(files["fishroom/log.json"]).pop().description).type, "expense"); assert.strictEqual(tank("c").livestock.length, 4);

    // tank editor: the same animal on two rows is refused
    await openTank("Community"); R.getElementById("editbtn").click(); await tick();
    R.querySelector("[data-addrow=ls]").click();
    const rows = R.querySelectorAll("#rows_ls .erow"); const last = rows[rows.length - 1];
    last.querySelector(".r-name").value = "cherry shrimps"; last.querySelector(".r-count").value = "3";
    R.getElementById("edsave").click(); await tick(80);
    assert.ok(/livestock list twice/.test(toast), toast);
  }
  console.log("test44 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
