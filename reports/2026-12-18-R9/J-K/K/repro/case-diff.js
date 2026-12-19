// Compares Python (Jinja | lower, | upper, | trim) with JavaScript (the port) for every code point.
const fs = require("fs");
const py = JSON.parse(fs.readFileSync(__dirname + "/out/py-case.json", "utf8"));
const lo = [], up = [], ws = [];
for (const [k, [l, u, w]] of Object.entries(py)) {
  const c = String.fromCodePoint(+k);
  if (c.toLowerCase() !== l) lo.push(`U+${(+k).toString(16).toUpperCase().padStart(4, "0")} py=${JSON.stringify(l)} js=${JSON.stringify(c.toLowerCase())}`);
  if (c.toUpperCase() !== u) up.push(`U+${(+k).toString(16).toUpperCase().padStart(4, "0")}`);
  if ((c.trim() === "") !== w) ws.push(`U+${(+k).toString(16).toUpperCase().padStart(4, "0")} py strips=${w} js trims=${c.trim() === ""}`);
}
console.log("lower differs:", lo.length, lo.slice(0, 20)); console.log("upper differs:", up.length, up.slice(0, 10)); console.log("strip/trim differs:", ws);
// the one that matters for spoken names: a word-final capital sigma
const s = "ΣΑΡΔΕΛΑΣ ΝΕΟΝ"; console.log("final sigma js:", JSON.stringify(s.toLowerCase()));
