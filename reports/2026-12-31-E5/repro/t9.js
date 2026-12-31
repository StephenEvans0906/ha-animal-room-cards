// which common morph names the guide doesn't know, where Add A Colony offers another morph's entry as the only match
const L = require("./lib.js"); const { tick } = L;
(async () => { const a = await L.boot({ now: "2027-01-05T19:00:00" });
 const names = ["Orange Dairy Cow", "High White Dairy Cow", "Dairy Cow High Yellow", "Porcellio laevis Orange", "Lemon Blue", "Orange Cream", "Powder Blue", "Magic Potion", "Calico Vulgare", "Zebra Isopod", "Spanish Orange", "Ember Bee", "Montenegro", "Red Panda", "Mango", "Rubber Ducky", "Clown Isopods", "Dalmatian", "Oreo Crumble", "White Out", "Panda King", "Orange Vigor", "Dairy Cow Lava"];
 for (const n of names) { await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(60); a.put("#newname", n); await tick(150);
   const chips = [...a.$$("[data-gadd]")].filter((b) => b.dataset.gadd !== "none").map((b) => b.textContent.trim()); const txt = (a.$("#ov").textContent.match(/📖[^]*?(?=Cancel|$)/) || [""])[0].replace(/\s+/g, " ").slice(0, 120);
   console.log(`${n.padEnd(24)} → ${chips.join(" | ") || "(no chip)"}   ${txt}`); }
 process.exit(0); })();
