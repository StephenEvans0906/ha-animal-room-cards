const L = require("./lib.js"); const { tick, vis } = L;
(async () => { let a = await L.boot({ now: "2027-01-01T08:00:00" });
 for (const [n, c] of [["Dairy Cow", 20], ["Powder Orange", 15], ["Temperate White Springtails", ""]]) console.log(await L.addColony(a, { name: n, count: c, kind: /Spring/.test(n) ? "springtail" : "" }));
 console.log(a.bins().map((b) => [b.name, b.d.guide, b.d.kind, b.d.count]));
 a = await L.boot({ files: a.files, now: "2027-01-09T08:00:00" });
 await a.tab("today"); console.log("TODAY:", vis(a).slice(0, 2500)); console.log(L.btns(a).join(" | "));
 process.exit(0); })();
