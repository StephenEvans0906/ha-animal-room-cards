// Makes the App Store app preview (store/ios/preview/) from the simulator recording of app/ios/scripts/preview.sh
// (Codemagic: siphon-store-preview, artifact shots/preview/raw.mov): 886x1920 portrait (what App Store Connect takes for the
// 6.9", 6.5" and 6.3" iPhone slots), 30 fps, H.264 High 4.0 at about 10 Mbps, a silent stereo AAC 256 kbps track, and a poster
// frame PNG. The 1320x2868 screen is scaled to fit, never cropped (a 0.3% squeeze up and down, too little to see). Short
// captions in the screenshots' style sit low on the screen for a moment per scene, and the last seconds say what needs Siphon Pro.
//   node scripts/store-preview-ios.js <raw.mov> [out folder]      (the cut points below are seconds into raw.mov)
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const [RAW, OUT = path.join(__dirname, "../store/ios/preview")] = process.argv.slice(2);
if (!RAW) { console.error("node scripts/store-preview-ios.js <raw.mov> [out folder]"); process.exit(1); }
// the cut: parts of the recording kept, in order [from, to] (seconds into raw.mov)
// (these are for the 2026-12-24 recording, Codemagic build 6b2d75f03bf4666d270e9cf6; a new recording needs new ones)
const KEEP = JSON.parse(process.env.KEEP || "[[0.3, 8.6], [10.5, 21], [22, 26.5], [34, 40.2]]");
// captions: [from, to] seconds into the finished video, and the words
const CAPS = JSON.parse(process.env.CAPS || JSON.stringify([[0.4, 3.2, "All Your Tanks At A Glance"], [8.6, 11.3, "Every Tank, Its Whole Story"],
  [12.6, 15.8, "Log A Water Change In Seconds"], [19.2, 22, "Today&#39;s Tasks, Grouped For You"], [25.2, 27.4, "Show Off Your Tank"],
  [27.4, 29.4, "More than 3 tanks and some features need Siphon Pro.", "small"]]));
const POSTER = Number(process.env.POSTER || 2);
const W = 886, H = 1920;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "preview-"));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // each caption as a transparent PNG the size of the video
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  for (const [i, [, , text, where]] of CAPS.entries()) {
    await p.setContent(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent;width:${W}px;height:${H}px;font-family:"Inter",system-ui,sans-serif}
      .c{position:absolute;left:40px;right:40px;${where === "top" ? "top:150px" : "bottom:600px"};display:flex;justify-content:center}
      .c span{background:rgba(9,22,31,.88);color:#eaf6f7;font-weight:800;font-size:${where === "small" ? 36 : 46}px;line-height:1.15;letter-spacing:-.5px;text-align:center;text-wrap:balance;padding:22px 34px;border-radius:30px;box-shadow:0 10px 40px rgba(0,0,0,.45);border:2px solid rgba(94,224,208,.35)}</style>
      <div class="c"><span>${text}</span></div>`);
    await p.screenshot({ path: path.join(tmp, `cap${i}.png`), omitBackground: true });
  }
  await b.close();
  const len = KEEP.reduce((n, [a, z]) => n + z - a, 0);
  // one input per kept part (seeking each, so nothing waits in memory), then the silence, then the captions
  const inputs = [], N = KEEP.length;
  KEEP.forEach(([a, z]) => inputs.push("-ss", String(a), "-t", String(z - a), "-i", RAW));
  inputs.push("-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000");
  CAPS.forEach((_, i) => inputs.push("-loop", "1", "-framerate", "30", "-t", String(len), "-i", path.join(tmp, `cap${i}.png`)));
  let f = KEEP.map((_, i) => `[${i}:v]setpts=PTS-STARTPTS,fps=30,scale=${W}:${H}:flags=lanczos,setsar=1[k${i}]`).join(";");
  f += `;${KEEP.map((_, i) => `[k${i}]`).join("")}concat=n=${KEEP.length}:v=1:a=0[v0]`;
  CAPS.forEach(([a, z], i) => { f += `;[${N + 1 + i}:v]format=rgba,fade=t=in:st=${a}:d=0.3:alpha=1,fade=t=out:st=${z - 0.3}:d=0.3:alpha=1[c${i}];[v${i}][c${i}]overlay=0:0:enable='between(t,${a},${z})'[v${i + 1}]`; });
  f += `;[v${CAPS.length}]fade=t=in:st=0:d=0.4,fade=t=out:st=${len - 0.5}:d=0.5,format=yuv420p[v]`;
  const mp4 = path.join(OUT, "siphon-preview-886x1920.mp4");
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", f, "-map", "[v]", "-map", `${N}:a`, "-t", String(len),
    "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.0", "-preset", "slow", "-b:v", "10M", "-maxrate", "12M", "-bufsize", "20M", "-r", "30",
    "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", mp4], { stdio: "inherit" });
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(POSTER), "-i", mp4, "-frames:v", "1", path.join(OUT, "siphon-preview-poster.png")], { stdio: "inherit" });
  console.log(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,profile,level,width,height,r_frame_rate,channels,sample_rate,bit_rate:format=duration,size", "-of", "compact", mp4]).toString());
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
