// the same 20 notes through the parser at 6df3647 (read from `git show 6df3647:cards/animal-room-cards.js` into
// /root/w/n1r-A/old6df), to tell new problems from old ones
const path = require("path"), fs = require("fs");
const REPO = "/root/w/n1w-A";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const src = fs.readFileSync("/root/w/n1r-A/old6df/animal-room-cards.js", "utf8").replace("window.ARC.searchModel = searchModel;", "window.ARC.searchModel = searchModel; window.__T = { parsePlantNote };");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
dom.window.eval(fs.readFileSync("/root/w/n1r-A/old6df/shared.js", "utf8")); dom.window.eval(src);
const pp = dom.window.__T.parsePlantNote;
const NOTES = require("./notes20.js");
for (const [k, note] of NOTES) console.log(`${k}: ${JSON.stringify(pp(note).map((p) => p.name))}`);
