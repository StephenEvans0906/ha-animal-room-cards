// D7: the counts the store texts promise (Siphon 745 species and 303 plants; Corkbark 333; Leaflitter 166 + 5 springtails).
const fs = require("fs"), path = require("path"), vm = require("vm"); const REPO = process.env.REPO || "/root/w/r5wD";
const ctx = { console }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["app/www/species-data.js", "app/www/plant-data.js", "apps/reptile/www/rguide-data.js", "apps/isopod/src/isoguide-data.js"]) { try { vm.runInContext(fs.readFileSync(path.join(REPO, f), "utf8"), ctx); } catch (e) { console.log(f, "ERR", e.message); } }
const len = (x) => (Array.isArray(x) ? x.length : x && typeof x === "object" ? (Array.isArray(x.species) ? x.species.length : Array.isArray(x.list) ? x.list.length : Object.keys(x).length) : null);
for (const k of Object.keys(ctx).filter((k) => /DATA|GUIDE|SPECIES|PLANT/i.test(k))) console.log(k, len(ctx[k]));
const iso = ctx.ISOPOD_GUIDE_DATA || []; console.log("Leaflitter springtail cultures (g or id says springtail):", iso.filter((e) => /springtail|collembola/i.test(JSON.stringify([e.g, e.n, e.sci]))).length, "of", iso.length);
