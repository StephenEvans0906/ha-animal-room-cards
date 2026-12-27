// Shared helpers for the R6 Leaflitter tests (test3310-test3319): d9leaf.js's app boot, plus a snapshot of every stored
// field of every list, so a save with nothing changed can be checked to write nothing. From Duet's R6 part L repros
// (r6L-nochange.js). Not a test itself.
const D = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return { _raw: x.description }; } };
// every list's records → "list:uid" → {summary, status, d}
const snap = (a) => {
  const o = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) for (const x of a.lists()[k] || []) o[`${k}:${x.uid}`] = JSON.stringify({ s: x.summary, st: x.status, d: P(x) });
  return o;
};
// what changed between two snapshots → ["list:uid …"]
const diff = (p, q) => [...new Set([...Object.keys(p), ...Object.keys(q)])].filter((k) => p[k] !== q[k]).map((k) => `${k} ${p[k] || "(none)"} → ${q[k] || "(gone)"}`);
const supBtn = (a, name) => a.$$("[data-supedit]").find((el) => (el.getAttribute("aria-label") || "") === `Edit ${name}`);
module.exports = { ...D, P, snap, diff, supBtn };
