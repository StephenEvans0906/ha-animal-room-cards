// Hall Log card (cards/hall-log-card.js, mode: catch). Mixed lists: catch shots in the Hall Log, and Fame/Shame shots
// under mode: catch.
const fs = require("fs"), path = require("path");
const { REPO } = require("./harness");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const w = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/hall-log-card.js"), "utf8"));
const J = JSON.stringify, tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const items = [
  { summary: "Fame", description: J({ t: 1766000000, kind: "fame", score: 8, cap: "KSP on the fence", img: "a.jpg" }) },
  { summary: "Shame", description: J({ t: 1766000100, kind: "shame", score: 2, cap: "KSP in the trash", img: "b.jpg" }) },
  { summary: "Catch", description: J({ t: 1766000200, kind: "catch", score: 9, cap: "Axolotl", img: "c.jpg" }) },
];
const mount = (config) => { const c = w.document.createElement("hall-log-card"); c.setConfig(config); w.document.body.appendChild(c); c.hass = { states: {}, callWS: async () => ({ items }) }; return c; };
(async () => {
  let c = mount({}); await tick();
  console.log("Hall Log (default), list has 1 fame, 1 shame, 1 catch:");
  console.log("  header:", txt(c.shadowRoot.querySelector(".sub")), "| tiles under All:", c.shadowRoot.querySelectorAll(".tile").length, "| badges:", [...c.shadowRoot.querySelectorAll(".badge")].map(txt).join(" "));
  c = mount({ mode: "catch" }); await tick();
  console.log("mode: catch, no entity (defaults to todo.ksp_hall_log), same list:");
  console.log("  title:", txt(c.shadowRoot.querySelector(".title")), "| header:", txt(c.shadowRoot.querySelector(".sub")), "| badges:", [...c.shadowRoot.querySelectorAll(".badge")].map(txt).join(" "));
  c = mount({ mode: "catch", title: "<b>Fish</b> Cam" }); await tick();
  console.log("custom title escaped:", c.shadowRoot.querySelector(".title").innerHTML);
  process.exit(0);
})();
