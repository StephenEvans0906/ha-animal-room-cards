// Browsing history without Search: a tank's Recent list (Show More), a livestock row, plant history, removed plants,
// the archived tank, the main page's General list.
const L = require("./lib.js");
const { roomHarness } = require("./s1_queries.js");
(async () => {
  const h = await roomHarness();
  console.log("Main page text:", L.txt(h.R().querySelector("ha-card")).slice(0, 1500));
  const arch = [...h.R().querySelectorAll("button, summary, details")].filter((b) => /Archived|Betta/.test(b.textContent)).map((b) => `<${b.tagName.toLowerCase()}> ${L.txt(b).slice(0, 80)}`);
  console.log("Archived on the main page:", arch);
  L.openTank(h, "Planted 29"); await L.tick();
  const order = [...h.R().querySelectorAll(".modal .sect, .modal .stitle, .modal summary, .modal h3, .modal .sh")].map((x) => L.txt(x));
  console.log("\nPlanted 29 popup sections in order:", order.join(" | "));
  const recent = () => [...h.R().querySelectorAll(".modal .logline")].map((x) => L.txt(x).replace(/✏️✕$/, "").trim());
  console.log("Recent (first view):", recent().length, "lines\n   " + recent().join("\n   "));
  const more = () => h.$("recentmore");
  console.log("Under the list:", L.txt(more() && more().previousElementSibling), "| button:", more() && more().textContent);
  let n = 0; while (more() && n < 5) { await L.act(h, `Show More #${++n}`, async () => { more().click(); await L.tick(); }, { expectToast: false }); console.log("   lines now:", recent().length, "| under:", more() ? L.txt(more().previousElementSibling) : "(no more button)"); }
  console.log("Oldest lines:", recent().slice(-3));
  // a livestock row: is anything tappable to see its history?
  const lsKv = [...h.R().querySelectorAll(".modal .kv")].filter((k) => /Neon Tetra|Otocinclus|Kuhli/.test(k.textContent));
  for (const k of lsKv) console.log("Livestock row:", L.txt(k), "| tappable bits:", [...k.querySelectorAll("button, a, [data-open], [tabindex]")].map((b) => `${b.tagName}${b.getAttribute("aria-label") ? "(" + b.getAttribute("aria-label") + ")" : ""}`).join(", ") || "none");
  // tap the row name text anyway
  const before = h.modalText(); lsKv[0].querySelector("span").click(); await L.tick(); console.log("Tap on 'Neon Tetra' name: popup changed?", h.modalText() !== before);
  // plants
  const pls = [...h.R().querySelectorAll("[data-plhist]")];
  console.log("\nPlant buttons in the Tank Map:", pls.map((b) => L.txt(b)).join(", "));
  console.log("Tank Map text:", L.txt(h.R().querySelector(".plmap") && h.R().querySelector(".plmap").parentElement).slice(0, 0) || "", [...h.R().querySelectorAll(".plstrip, .plmap + .muted, .modal .muted.small")].map((x) => L.txt(x)).filter((x) => /plant|Removed|Seen|Floating|Wood|Not Placed/i.test(x)).join(" | "));
  for (const name of ["Rotala", "Java Fern", "Süßwassertang", "Monte Carlo"]) {
    const b = [...h.R().querySelectorAll("[data-plhist]")].find((x) => x.textContent.includes(name));
    await L.act(h, `tap plant ${name}`, async () => { b.click(); await L.tick(); }, { expectToast: false });
    console.log("   history:", L.txt(h.R().querySelector(".plhist")));
  }
  console.log("store plants2:", JSON.stringify(h.tank("Planted 29").plants2.map((p) => ({ name: p.name, added: p.added, gone: p.gone, cells: p.cells, tags: p.tags }))));
  await L.act(h, "Close plant history", async () => { L.click(h, "plhistclose"); await L.tick(); }, { expectToast: false });
  console.log("plant history open?", !!h.R().querySelector(".plhist"));
  // Back from an open plant history (Android back): closes the history or the tank?
  h.R().querySelector("[data-plhist]").click(); await L.tick();
  await h.androidBack(); console.log("Android back with plant history open →", h.$("ov") ? `[${h.title()}] history open? ${!!h.R().querySelector(".plhist")}` : "[main page]");
  // shrimp tank: estimate / history
  if (!h.$("ov")) { L.openTank(h, "Shrimp Rack 10"); await L.tick(); } else { L.click(h, "close"); await L.tick(); L.openTank(h, "Shrimp Rack 10"); await L.tick(); }
  console.log("\nShrimp Rack 10 recent:", recent().join(" / "));
  L.click(h, "close"); await L.tick();
  // archived tank from the main page
  const ab = [...h.R().querySelectorAll("[data-open], button")].find((b) => /Betta Bowl/.test(b.textContent));
  if (ab) { ab.click(); await L.tick(); console.log("\nArchived Betta Bowl popup:", h.modalText().slice(0, 600)); L.click(h, "close"); await L.tick(); }
  else { const det = [...h.R().querySelectorAll("details")].find((d) => /Archived/.test(d.textContent)); console.log("archived section:", det ? L.txt(det).slice(0, 200) : "none"); }
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
