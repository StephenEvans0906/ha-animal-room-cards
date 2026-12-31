const L = require("./lib.js"); const { tick } = L;
(async () => { const a = await L.boot({ now: "2027-01-05T19:00:00" });
 // Orange Dairy Cow with the Dairy Cow chip tapped, then a split into a new bin (name left blank)
 await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(100); a.put("#newname", "Orange Dairy Cow"); a.put("#newcount", "40"); await tick(200);
 [...a.$$("[data-gadd]")].find((b) => b.dataset.gadd !== "none").click(); await tick(100); await a.click("#addgo", 500); await L.closeAll(a);
 console.log("split ODC → new bin:", await L.logEv(a, "Orange Dairy Cow", "Split", { qty: 5 }));
 const G = a.w.ARC.ISOGUIDE; console.log("G.match('Orange Dairy Cow') =", JSON.stringify(G.match("Orange Dairy Cow")).slice(0, 120));
 // a Zebra bin re-linked to Chocolate Zebra in the Species Guide
 await L.addColony(a, { name: "Zebra", count: 40 }); const z = a.lists().tanks.find((x) => x.summary === "Zebra"); const d = JSON.parse(z.description); d.guide = "maculatum-chocolate";
 await a.w.IsoApp.store.restoreLists({ ...a.lists(), tanks: a.lists().tanks.map((x) => (x.uid === z.uid ? { ...x, description: JSON.stringify(d) } : x)) }); a.w.IsoApp.local.notify(); await tick(150);
 console.log("split Zebra (linked to Chocolate Zebra) → new bin:", await L.logEv(a, "Zebra", "Split", { qty: 5 }));
 console.log("bins:", a.bins().map((b) => b.name).join(", "));
 process.exit(0); })();
