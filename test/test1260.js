// QA night (test1260), Leaflitter seams after guide v2 met the app: springtail cultures and the guide.
// 1. Add Species with Kind = Isopods never offers a springtail entry ("Temperate White Springtails", "Pink"), and a
//    springtail picked in the guide then switched to Isopods isn't saved as the colony's species
// 2. Guide → a springtail → Add This Culture saves that culture linked to its entry with that species' care
//    (Orange Springtails: 70-80°F, twice a week), not the generic starter card; its popup shows the guide block
// 3. a springtail culture's popup has no Protein / Calcium buttons or rows and no Mancae Seen; its springtails aren't
//    counted as Isopods on the Colonies stats
// 4. guide search while typing finds a whole plural ("dairy cows"); a colony named run together ("Dairycow") asks
const { boot, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot({ freeColonies: 500 });
  // 1. isopod Kind: no springtail chips
  await a.click("#addbtn", 60);
  for (const q of ["Temperate White Springtails", "Pink", "Springtails"]) {
    a.type("#newname", q);
    const ids = a.$$("#gsug [data-gadd]").map((x) => x.dataset.gadd);
    check(!ids.some((id) => id.startsWith("springtail-")), `Kind Isopods, "${q}": no springtail offered (${ids.join(", ")})`);
  }
  a.type("#newname", "Temperate White Springtails"); a.type("#newcount", "50"); await a.click("#addgo", 300);
  const iso = a.bins().find((x) => x.name === "Temperate White Springtails");
  check(iso && iso.d.kind !== "springtail" && !String(iso.d.guide || "").startsWith("springtail-"), "an isopod colony with that name isn't linked to a springtail");
  a.card._state.modal = null; a.card._render();

  // 2. Guide → Orange Springtails → Add This Culture
  await a.tab("more"); await a.click("#guideopen", 80);
  await a.click('[data-gf="springtail"]', 60);
  await a.click('#glist [data-gid="springtail-orange"]', 80);
  await a.click("#gaddsp", 80);
  check(a.$("#newkind").value === "springtail" && /Care from the guide: Orange Springtails/.test(a.$("#gsug").textContent), `the Add form is a springtail culture with its guide line (${a.$("#gsug").textContent.trim()})`);
  await a.click("#addgo", 300);
  const o = a.bins().find((x) => x.name === "Orange Springtails");
  check(o && o.d.kind === "springtail" && o.d.guide === "springtail-orange" && /Yuukianura/.test(o.d.care.name) && /70-80°F/.test(o.d.care.temperature) && /Twice a week/.test(o.d.care.mist_schedule) && o.d.tgt && o.d.tgt.moist === "humid", `saved with its own entry and care (${o && JSON.stringify({ g: o.d.guide, t: o.d.care.temperature })})`);
  check(/✅ Added Orange Springtails \(Springtails\)/.test(a.toast()), `the toast confirms (${a.toast()})`);
  // a switch to Isopods after picking a springtail in the guide
  await a.tab("more"); await a.click("#guideopen", 80); await a.click('[data-gf="springtail"]', 60);
  await a.click('#glist [data-gid="springtail-silver"]', 80); await a.click("#gaddsp", 80);
  a.type("#newkind", ""); a.type("#newname", "Silver Thing");
  check(!/Silver Springtails/.test(a.$("#gsug").textContent), "switched to Isopods: the springtail is no longer offered");
  await a.click("#addgo", 300);
  const st = a.bins().find((x) => x.name === "Silver Thing");
  check(st && st.d.kind !== "springtail" && !String(st.d.guide || "").startsWith("springtail-"), "and isn't saved as the isopod colony's species");

  // 3. the culture's popup and the Colonies stats
  a.card._state.modal = null; await a.tab("colonies");
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Orange Springtails", event: "Count Update", quantity: 200 } });
  await a.tick(200);
  await a.click('[data-open="Orange Springtails"]', 80);
  const pop = a.$(".modal").textContent;
  check(!a.$('.modal [data-q="Protein"]') && !a.$('.modal [data-q="Calcium"]') && !/Mancae Seen/.test(pop) && !/\bProtein\b(?!\s*&)/.test(pop.replace(/Protein & Calcium/g, "")), "a culture's popup: no Protein / Calcium buttons or rows, no Mancae Seen");
  check(/Species Guide/.test(pop) && /Yuukianura aphoruroides · springtail/.test(pop) && /Sources: .+ · Checked Dec 2026/.test(pop), "and its guide block with sources");
  check(a.$('.modal [data-q="Misted & Fed"]') && a.$(".modal #binsold"), "Misted + Fed and Sale stay");
  a.card._state.open = null; a.card._state.modal = null; a.card._render(); await a.tick(40);
  const stats = (a.$(".iso-stats") || {}).textContent || "";
  check(!/200\s*Isopods/.test(stats.replace(/\s+/g, " ")), `the 200 springtails aren't counted as Isopods (${stats.trim().replace(/\s+/g, " ")})`);

  // 4. search
  const G = a.w.ARC.ISOGUIDE;
  check((G.search("dairy cows", 3, true)[0] || {}).id === "laevis-dairy-cow" && (G.search("rubber duckies", 3, true)[0] || {}).id === "cubaris-rubber-ducky", "a whole plural typed finds the morph while typing");
  const m = G.match("Dairycow");
  check(m && ((m.choices || []).includes("laevis-dairy-cow") || m.id === "laevis-dairy-cow"), `a colony named Dairycow is asked about Dairy Cow (${JSON.stringify(m)})`);
  done("test1260");
})().catch((e) => { console.error(e); process.exit(1); });
