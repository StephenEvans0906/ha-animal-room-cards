// Dashboard bundle only: Fish Room card methods between `// @lazy extras` and `// @lazy end` lines in
// cards/animal-room-cards.js leave the bundle for dist/ha-animal-room-cards.extras.js, fetched on first use (build/lazy.js).
// In the bundle each one becomes a stub that loads the chunk: a method named ...Html / ...Bind / ...Wire draws nothing
// (the card draws again once the chunk is in), any other one waits for the chunk and then runs. The chunk puts the real
// methods on FishRoomCard.prototype, reading the card file's own constants from ARC._fishK (filled at the end of the
// card's closure, so every constant is there). The Siphon app and the tests load the card file whole, markers and all.
// Rules (checked here, the build stops otherwise): only plain methods (no static, getters, super or computed names), and
// no use of the file's `let` variables (they change, and the chunk would keep a stale copy).
const acorn = require("acorn"), walk = require("acorn-walk");
const START = /^[ \t]*\/\/ @lazy extras\b.*$/gm, END = /^[ \t]*\/\/ @lazy end\b.*$/gm;
const STUB_SYNC = /(Html|Bind|Wire)$/;

function split(src, file) {
  const starts = [...src.matchAll(START)].map((m) => m.index), ends = [...src.matchAll(END)].map((m) => m.index + m[0].length);
  if (starts.length !== ends.length) throw new Error(`${file}: @lazy markers don't pair up`);
  if (!starts.length) return null;
  const regions = starts.map((a, i) => { if (ends[i] < a || (starts[i + 1] != null && starts[i + 1] < ends[i])) throw new Error(`${file}: @lazy markers out of order`); return [a, ends[i]]; });
  const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script" });
  // the card's closure: (() => { ... })(); its top-level names and which of them are `let`
  const iife = ast.body.find((s) => s.type === "ExpressionStatement" && s.expression.type === "CallExpression" && s.expression.callee.type === "ArrowFunctionExpression");
  if (!iife) throw new Error(`${file}: no (() => { ... })() closure`);
  const body = iife.expression.callee.body, top = new Map();
  const names = (p, out) => { if (!p) return; if (p.type === "Identifier") out.push(p.name); else if (p.type === "ObjectPattern") p.properties.forEach((q) => names(q.type === "RestElement" ? q.argument : q.value, out)); else if (p.type === "ArrayPattern") p.elements.forEach((q) => names(q, out)); else if (p.type === "AssignmentPattern") names(p.left, out); else if (p.type === "RestElement") names(p.argument, out); };
  for (const s of body.body) {
    if (s.type === "VariableDeclaration") for (const d of s.declarations) { const o = []; names(d.id, o); o.forEach((n) => top.set(n, s.kind)); }
    else if ((s.type === "FunctionDeclaration" || s.type === "ClassDeclaration") && s.id) top.set(s.id.name, "const");
  }
  if (!top.has("FishRoomCard")) throw new Error(`${file}: no FishRoomCard class`);
  // the methods in each region: those whose container (a class body or an object literal) is outside the region
  const methods = [];
  walk.ancestor(ast, {
    MethodDefinition(n, st, anc) { methods.push({ n, kind: "class", anc }); },
    Property(n, st, anc) { if (n.method || n.kind !== "init") methods.push({ n, kind: "object", anc }); },
  });
  const out = [], used = new Set();
  let bundle = "", at = 0;
  for (const [a, b] of regions) {
    const inR = methods.filter(({ n, anc }) => n.start >= a && n.end <= b && !anc.slice(0, -1).some((x) => x !== n && x.start >= a && x.end <= b && (x.type === "MethodDefinition" || x.type === "Property")));
    if (!inR.length) throw new Error(`${file}: an empty @lazy region`);
    const kinds = new Set(inR.map((m) => m.kind));
    if (kinds.size !== 1) throw new Error(`${file}: a @lazy region spans a class and an object`);
    // nothing but these methods, commas, comments and space between the markers
    let rest = src.slice(a, b); for (const { n } of inR.slice().reverse()) rest = rest.slice(0, n.start - a) + rest.slice(n.end - a);
    if (/\S/.test(rest.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/,/g, ""))) throw new Error(`${file}: only methods between @lazy markers`);
    const stubs = [];
    for (const { n } of inR) {
      const v = n.value, name = n.key && n.key.type === "Identifier" && !n.computed ? n.key.name : null;
      if (!name || n.static || (n.kind !== "method" && n.kind !== "init") || !v || v.type !== "FunctionExpression") throw new Error(`${file}: @lazy: only plain methods (${src.slice(n.start, n.start + 40)})`);
      walk.full(v, (x) => {
        if (x.type === "Super") throw new Error(`${file}: @lazy ${name} uses super`);
        if (x.type === "Identifier" && top.has(x.name)) { if (top.get(x.name) !== "const") throw new Error(`${file}: @lazy ${name} uses \`${top.get(x.name)} ${x.name}\``); used.add(x.name); }
      });
      if (out.some((m) => m.name === name)) throw new Error(`${file}: @lazy ${name} twice`);
      out.push({ name, code: src.slice(n.start, n.end) });
      stubs.push(`${name}(...a) { return window.ARC.lazyCall(this, "extras", ${JSON.stringify(name)}, a, ${STUB_SYNC.test(name) ? 1 : 0}); }`);
    }
    const sep = inR[0].kind === "class" ? "\n" : ",\n";
    bundle += src.slice(at, a) + stubs.join(sep) + (sep === ",\n" ? "," : "");
    at = b;
  }
  bundle += src.slice(at);
  // the constants the chunk reads, put at the end of the closure
  used.add("FishRoomCard");
  const k = [...used].sort();
  const close = bundle.lastIndexOf("})();");
  if (close < 0) throw new Error(`${file}: closure end not found`);
  bundle = bundle.slice(0, close) + `window.ARC._fishK = { ${k.join(", ")} };\n` + bundle.slice(close);
  const chunk = `(() => {\nconst ARC = window.ARC;\nif (!ARC || ARC.fishExtras || !ARC._fishK) return;\nconst { ${k.join(", ")} } = ARC._fishK;\nObject.assign(FishRoomCard.prototype, {\n${out.map((m) => m.code).join(",\n")}\n});\nARC.fishExtras = true;\n})();\n`;
  return { bundle, chunk, methods: out.map((m) => m.name) };
}
module.exports = { split };
