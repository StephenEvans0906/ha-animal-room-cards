const { boot, vis, tick } = require("./simboot.js");
const btns = (a) => [...a.$$("button"), ...a.D$$("button")].filter((b) => !b.closest(".hidden")).map((b) => `${b.id ? "#" + b.id : ""}${Object.entries(b.dataset).map(([k, v]) => `[${k}=${v}]`).join("")}:${b.textContent.trim().slice(0, 30)}`);
(async () => { const a = await boot({});
 await a.click("#addbtn", 100); a.put("#newname", "Dairy Cow"); await tick(150); a.put("#newcount", "20"); await a.click("#addgo", 600);
 const el = a.$$("[data-open]")[0]; await a.click(el, 200);
 console.log("COLONY:", vis(a).slice(0, 3000)); console.log(btns(a).join(" | "));
 process.exit(0); })();
