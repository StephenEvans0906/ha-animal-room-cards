// E10: hostile strings and a scanner that finds any markup they made.
// Every payload carries "xqz" so anything it builds can be found: an element with an id / class / src / href that holds
// xqz, an on* attribute, a <script> with xqz in it, a javascript: link, or an attribute whose NAME came from the payload.
// jsdom here runs no inline handlers (runScripts "outside-only"), so "did it run" is judged by "did it become markup":
// a payload that became markup would run on a phone's WebView.
const XSS = [
  `<img src=xqz1 onerror=alert(1)>`,
  `"><svg onload=xqz2>`,
  `'><b id=xqz3 class=xqz3>bold</b>`,
  `</textarea></title></style><i id=xqz4>`,
  `<script>window.xqz5=1</script>`,
  `javascript:xqz6()`,
  `<a href="javascript:xqz7()">x</a>`,
  `" onmouseover="xqz8" x="`,
  `' onfocus='xqz9' autofocus x='`,
  `<iframe src=xqz10>`,
  `\${xqz11}{{xqz11}}`,
  `<!--xqz12-->`,
];
const ONE = XSS[0] + XSS[1] + XSS[2]; // a short all-in-one for fields that take one string
// other hostile text: emoji with ZWJ and flags, RTL and bidi controls, zero-width characters, & < > " ' that must show as typed
const EMOJI = "👨‍👩‍👧‍👦 🏳️‍🌈 🇺🇸🇯🇵 🦎🐍 ❤️‍🔥 👍🏽";
const RTL = "سمكة ذهبية עברית";
const BIDI = "Tank\u202Eevil\u202C\u2066x\u2069\u200F";
const ZW = "Ze\u200Bro\u200C\u200D\uFEFFWidth";
const AMP = `Tom & Jerry's "Tank" <3 > 2`;
const LONG = (n = 5000) => ("Long" + "x".repeat(n)).slice(0, n);

// walk a document and every shadow root under it
function* allRoots(doc) {
  const stack = [doc];
  while (stack.length) {
    const r = stack.pop(); yield r;
    for (const el of r.querySelectorAll("*")) if (el.shadowRoot) stack.push(el.shadowRoot);
  }
}
// what the payloads built: [{where, what}]
function scan(doc, label = "") {
  const hits = [];
  for (const r of allRoots(doc)) {
    for (const el of r.querySelectorAll("*")) {
      const tag = el.tagName.toLowerCase();
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase(), v = String(a.value || "");
        if (/xqz/i.test(n)) hits.push({ where: label, what: `<${tag}> has attribute NAMED from a payload: ${n}` });
        else if (/^on/.test(n) && /xqz|alert/i.test(v)) hits.push({ where: label, what: `<${tag} ${n}="${v.slice(0, 40)}">` });
        else if ((n === "id" || n === "class" || n === "src") && /(^|\s)xqz\d+($|\s)/i.test(v)) hits.push({ where: label, what: `<${tag} ${n}="${v.slice(0, 40)}">` });
        else if ((n === "href" || n === "src" || n === "action" || n === "formaction") && /^\s*javascript:/i.test(v)) hits.push({ where: label, what: `<${tag} ${n}="${v.slice(0, 40)}">` });
        else if (n === "autofocus" && /xqz/.test(el.outerHTML)) hits.push({ where: label, what: `<${tag} autofocus> from a payload` });
      }
      if (tag === "script" && /xqz/.test(el.textContent)) hits.push({ where: label, what: "<script> with a payload" });
      if (tag === "iframe" && /xqz/.test(el.getAttribute("src") || "")) hits.push({ where: label, what: "<iframe> from a payload" });
    }
    // a comment node made from the payload
    const tw = (r.ownerDocument || r).createTreeWalker(r, 128 /* SHOW_COMMENT */);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/xqz/.test(n.nodeValue)) hits.push({ where: label, what: `<!-- comment from a payload -->` });
  }
  return hits;
}
// an HTML string (a PDF page, sitter sheet, share text) parsed on its own
function scanHtml(JSDOM, html, label) {
  const d = new JSDOM(`<!doctype html><body>${html}</body>`).window.document;
  return scan(d, label);
}
// text that is shown escaped twice ("&amp;", "&lt;", "&#39;") where the user typed & < '
const doubleEsc = (s) => /&(amp|lt|gt|quot|#39|#x27|#0?39);/.test(String(s || ""));
// visible text of a document and its shadow roots
function allText(doc) { let t = ""; for (const r of allRoots(doc)) for (const n of (function* w(x) { for (const c of x.childNodes) { if (c.nodeType === 3) yield c; else if (c.nodeType === 1 && !/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)) yield* w(c); } })(r)) t += n.nodeValue + " "; return t; }
// every attribute value under a document (aria-labels, titles, data-*)
function allAttrs(doc) { const out = []; for (const r of allRoots(doc)) for (const el of r.querySelectorAll("*")) for (const a of el.attributes) out.push(a.value); return out; }
module.exports = { XSS, ONE, EMOJI, RTL, BIDI, ZW, AMP, LONG, scan, scanHtml, doubleEsc, allText, allAttrs, allRoots };
