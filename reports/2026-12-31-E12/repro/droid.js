// E12: Siphon's real Android reminder code (SiphonReminders.java, ReminderReceiver.java, ReminderOpenActivity.java,
// ReminderBootReceiver.java, ReminderClock.java from REPO) compiled against small stubs of Android and org.json
// (repro/java/stubs, repro/java/fish) and driven one command at a time (repro/java/fish/Drive.java). The clock and time
// zone are the harness's: System.currentTimeMillis() is swapped for Clock.now() in a temp copy of the sources.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/e12w");
const SRC = path.join(REPO, "app/android/app/src/main/java/io/github/stephenevans0906/fishroom");
function build() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "e12java-")), src = path.join(tmp, "src"), out = path.join(tmp, "out");
  const files = [];
  const copyTree = (from, to) => { for (const e of fs.readdirSync(from, { withFileTypes: true })) { const f = path.join(from, e.name), t = path.join(to, e.name); if (e.isDirectory()) { fs.mkdirSync(t, { recursive: true }); copyTree(f, t); } else if (f.endsWith(".java")) { fs.mkdirSync(to, { recursive: true }); fs.copyFileSync(f, t); files.push(t); } } };
  copyTree(path.join(__dirname, "java/stubs"), src);
  const pkg = path.join(src, "io/github/stephenevans0906/fishroom"); fs.mkdirSync(pkg, { recursive: true });
  for (const f of fs.readdirSync(path.join(__dirname, "java/fish"))) { fs.copyFileSync(path.join(__dirname, "java/fish", f), path.join(pkg, f)); files.push(path.join(pkg, f)); }
  for (const f of ["SiphonReminders.java", "ReminderReceiver.java", "ReminderOpenActivity.java", "ReminderBootReceiver.java", "ReminderClock.java"]) {
    const t = path.join(pkg, f); fs.writeFileSync(t, fs.readFileSync(path.join(SRC, f), "utf8").replace(/System\.currentTimeMillis\(\)/g, "Clock.now()")); files.push(t);
  }
  fs.mkdirSync(out);
  cp.execFileSync("javac", ["-nowarn", "-encoding", "UTF-8", "-d", out, ...files], { stdio: "pipe" });
  return out;
}
class Droid {
  constructor(tz) { this.cls = build(); this.p = cp.spawn("java", ["-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", `-Duser.timezone=${tz || process.env.TZ || "America/Phoenix"}`, "-cp", this.cls, "io.github.stephenevans0906.fishroom.Drive"], { stdio: ["pipe", "pipe", "inherit"] }); this.buf = ""; this.waiting = []; this.p.stdout.setEncoding("utf8"); this.p.stdout.on("data", (d) => { this.buf += d; let i; while ((i = this.buf.indexOf("@@END\n")) >= 0) { const r = this.buf.slice(0, i).replace(/\n$/, ""); this.buf = this.buf.slice(i + 6); const w = this.waiting.shift(); if (w) w(r); } }); }
  cmd(c) { return new Promise((res) => { this.waiting.push(res); this.p.stdin.write(c.replace(/\n/g, " ") + "\n"); }); }
  close() { try { this.p.stdin.end(); } catch (e) {} }
}
module.exports = { Droid, build };
