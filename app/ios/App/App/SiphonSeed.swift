#if DEBUG
import Capacitor
import UIKit
import WebKit

/// Test builds only (left out of every release build): the simulator checks start Siphon with made-up tanks.
/// SIPHON_SEED: a Siphon backup file on the Mac, written as the phone's data when there is none, with its dates moved to
/// today. SIPHON_SEED_JS: a script run once the page is ready (it adds the tank photos).
enum SiphonSeed {
    static let env = ProcessInfo.processInfo.environment
    static let made = "2026-12-20" // the day scripts/emulator/seed-backup.json is written around

    static func files() {
        guard let p = env["SIPHON_SEED"], let text = try? String(contentsOfFile: p, encoding: .utf8) else { return }
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("fishroom", isDirectory: true)
        let shift = Day.between(made, Day.string(Date())) ?? 0
        guard let lists = SiphonStore.object(Data(moved(text, shift).utf8))?["lists"] as? [String: Any] else { return }
        try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
        for name in ["tanks", "log", "supplies", "deleted"] {
            let f = docs.appendingPathComponent("\(name).json")
            if !FileManager.default.fileExists(atPath: f.path), let d = try? JSONSerialization.data(withJSONObject: lists[name] ?? []) { try? d.write(to: f) }
        }
    }

    static func moved(_ text: String, _ days: Int) -> String {
        guard days != 0, let re = try? NSRegularExpression(pattern: "20\\d\\d-\\d\\d-\\d\\d") else { return text }
        let out = NSMutableString(string: text)
        for m in re.matches(in: text, range: NSRange(text.startIndex..., in: text)).reversed() {
            if let d = Day.parse(out.substring(with: m.range)) { out.replaceCharacters(in: m.range, with: Day.string(d, plus: days)) }
        }
        return out as String
    }

    private static var ran = false
    @MainActor static func page(_ w: WKWebView) {
        guard !ran, !w.isLoading, let p = env["SIPHON_SEED_JS"], let js = try? String(contentsOfFile: p, encoding: .utf8) else { return }
        ran = true
        w.evaluateJavaScript(js) { _, e in if let e { NSLog("seed script: \(e)") } }
    }
}
#endif
