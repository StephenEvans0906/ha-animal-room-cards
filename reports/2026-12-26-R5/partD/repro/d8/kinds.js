// R5 (r5D): summary of lib.js screen-reader findings per kind in a walk json.  node kinds.js <walk.json>
const j = require(require("path").resolve(process.argv[2])); const c = {};
for (const [k, v] of Object.entries(j)) { if (!v || !v.a11y) continue; for (const x of v.a11y) { const key = x.kind + " | " + (x.el || "").slice(0, 50); (c[key] = c[key] || []).push(k); } }
for (const [k, v] of Object.entries(c)) console.log("  ", k, "×" + v.length, v.slice(0, 5).join(","));
