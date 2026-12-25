#!/usr/bin/env node
// Store builds of Corkbark (apps/reptile) and Leaflitter (apps/isopod): cuts the test-only code out of a built www/ folder,
// then checks what is left, so a Google Play bundle never carries a test unlock, the owner's Home Assistant link or a test name.
//   node scripts/roomapp-store.js <www dir> --name <release appName> --id <appId>
// Rewrites the files in <www dir> in place (CI does this on its own copy; locally, `git checkout` the folder afterwards).
// Test-only code is wrapped in markers that are plain comments, so test builds and the jsdom tests run it as it is:
//   JS:   /*@test*/ ... /*@end-test*/        HTML: <!--@test--> ... <!--@end-test-->
// A marked region must leave valid code behind (each JS file is compiled after the cut). Used by roomapps-play.yml and test1250.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const MARKS = [["/*@test*/", "/*@end-test*/"], ["<!--@test-->", "<!--@end-test-->"]];
// words a store build must never show (checked in the strings of every script and in the HTML text)
const FORBIDDEN = [
  [/test build/i, "a test-build label (Unlock (Test Build), Test Build N, …)"],
  [/preview free/i, "the test builds' Preview Free switch"],
  [/show pro again/i, "the test builds' Preview Free switch"],
  [/home assistant/i, "Home Assistant (the owner-only link and the card's own words)"],
  [/\bowner\b/i, "the owner unlock"],
];

function strip(text, file = "") {
  let out = text;
  for (const [a, b] of MARKS) {
    let parts = "", at = 0;
    for (;;) {
      const i = out.indexOf(a, at);
      const stray = out.indexOf(b, at);
      if (stray >= 0 && (i < 0 || stray < i)) throw new Error(`${file}: ${b} without ${a}`);
      if (i < 0) break;
      const j = out.indexOf(b, i + a.length);
      if (j < 0) throw new Error(`${file}: ${a} without ${b}`);
      const inner = out.indexOf(a, i + a.length);
      if (inner >= 0 && inner < j) throw new Error(`${file}: ${a} inside another test-only region`);
      parts += out.slice(at, i);
      at = j + b.length;
    }
    out = parts + out.slice(at);
  }
  return out;
}

// The text of every string and template literal in a script (comments skipped), CSS comments inside them removed.
function literals(src) {
  const out = [], n = src.length, stack = [];
  const KW = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof", "yield", "await"]);
  let i = 0, depth = 0, prev = "", word = "";
  const tpl = (j) => {
    let s = "";
    while (j < n) {
      const c = src[j];
      if (c === "\\") { s += src[j + 1] || ""; j += 2; continue; }
      if (c === "`") { out.push(s); return j + 1; }
      if (c === "$" && src[j + 1] === "{") { out.push(s); stack.push(depth); return j + 2; }
      s += c; j++;
    }
    out.push(s); return n;
  };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") { const e = src.indexOf("\n", i); i = e < 0 ? n : e; continue; }
    if (c === "/" && d === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1, s = "";
      while (j < n && src[j] !== c && src[j] !== "\n") { if (src[j] === "\\") { s += src[j + 1] || ""; j += 2; } else s += src[j++]; }
      out.push(s); i = j + 1; prev = "a"; word = ""; continue;
    }
    if (c === "`") { i = tpl(i + 1); prev = "a"; word = ""; continue; }
    if (c === "}" && stack.length && depth === stack[stack.length - 1]) { stack.pop(); i = tpl(i + 1); prev = "a"; word = ""; continue; }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    if (c === "/" && (!prev || /[(,=:[!&|?{};+\-*%<>~^]/.test(prev) || KW.has(word))) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== "\n") { const x = src[j]; if (x === "\\") { j += 2; continue; } if (x === "[") cls = true; else if (x === "]") cls = false; else if (x === "/" && !cls) break; j++; }
      i = j + 1; while (i < n && /[a-z]/i.test(src[i])) i++;
      prev = "a"; word = ""; continue;
    }
    if (/[A-Za-z0-9_$]/.test(c)) { word = /[A-Za-z0-9_$]/.test(prev) ? word + c : c; prev = c; }
    else if (!/\s/.test(c)) { prev = c; word = ""; }
    i++;
  }
  return out.map((s) => s.replace(/\/\*[\s\S]*?\*\//g, ""));
}

function files(dir) {
  const all = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|html)$/.test(e.name)) all.push(p); } })(dir);
  return all.sort();
}

// What is wrong with a store www/ folder (after the cut): [] when it is fit for Google Play.
function check(dir, { name, id } = {}) {
  const problems = [];
  let named = false, ided = false;
  for (const f of files(dir)) {
    const rel = path.relative(dir, f), text = fs.readFileSync(f, "utf8");
    for (const [a, b] of MARKS) if (text.includes(a) || text.includes(b)) problems.push(`${rel}: test-only marker left in`);
    const words = f.endsWith(".html") ? [text.replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => literals(m.replace(/^<script\b[^>]*>|<\/script>$/gi, "")).join("\n"))] : literals(text);
    if (f.endsWith(".js")) { try { new vm.Script(text, { filename: rel }); } catch (e) { problems.push(`${rel}: doesn't compile after the cut (${e.message})`); } }
    for (const w of words) for (const [re, what] of FORBIDDEN) if (re.test(w)) problems.push(`${rel}: shows ${what}: "${w.trim().slice(0, 80)}"`);
    if (name && new RegExp(`"appName"\\s*:\\s*${JSON.stringify(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text)) named = true;
    if (id && text.includes(JSON.stringify(id))) ided = true;
  }
  if (name && !named) problems.push(`no "appName": "${name}" in the app's config (a store build carries the release name)`);
  if (id && !ided) problems.push(`the app id ${id} isn't in the app's config`);
  if (name && /\bTest$/.test(name)) problems.push(`the release name "${name}" is a test name`);
  return problems;
}

function main(argv) {
  const dir = argv[0], opt = {};
  for (let k = 1; k < argv.length; k += 2) opt[String(argv[k]).replace(/^--/, "")] = argv[k + 1];
  if (!dir || !fs.existsSync(dir) || !opt.name || !opt.id) { console.error("usage: node scripts/roomapp-store.js <www dir> --name <release appName> --id <appId>"); return 2; }
  let cut = 0;
  for (const f of files(dir)) {
    const text = fs.readFileSync(f, "utf8"), out = strip(text, path.relative(dir, f));
    if (out !== text) { fs.writeFileSync(f, out); cut++; console.log(`cut test-only code from ${path.relative(dir, f)}`); }
  }
  const problems = check(dir, opt);
  if (problems.length) { for (const p of problems) console.error(`::error::store build: ${p}`); return 1; }
  console.log(`store build ok: ${opt.name} (${opt.id}), ${cut} file(s) cut, no test-only words left`);
  return 0;
}

module.exports = { strip, literals, check, files, FORBIDDEN };
if (require.main === module) process.exit(main(process.argv.slice(2)));
