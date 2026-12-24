import Foundation
import MetricKit
import UIKit

/// Problem reports without tracking, as on Android: when the app crashes, a small note (time, build, the kind of crash, code
/// locations) is kept on this iPhone in problems/crash.json. Siphon reads it on its next start, scrubs it and keeps it in
/// the problem log, which the person can choose to send. Nothing is sent by the app.
/// Two sources: an Objective-C exception writes the note itself; for every other crash iOS hands the app its own report the
/// next time it starts (MetricKit), on a real iPhone only.
final class SiphonCrash: NSObject, MXMetricManagerSubscriber {
    static let shared = SiphonCrash()

    static var file: URL {
        let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("problems", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("crash.json")
    }

    static func install() {
        _ = file
        // the problem log (files/problems in the app's Documents) stays on this iPhone: never in its iCloud Backup
        var log = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("problems", isDirectory: true)
        try? FileManager.default.createDirectory(at: log, withIntermediateDirectories: true)
        var v = URLResourceValues()
        v.isExcludedFromBackup = true
        try? log.setResourceValues(v)
        NSSetUncaughtExceptionHandler { e in
            SiphonCrash.write(type: e.name.rawValue, msg: e.reason ?? "", stack: e.callStackSymbols.prefix(14).map(SiphonCrash.frame).joined(separator: "\n"), at: Date())
        }
        MXMetricManager.shared.add(shared)
    }

    func didReceive(_ payloads: [MXDiagnosticPayload]) {
        for p in payloads { for c in p.crashDiagnostics ?? [] {
            let type = c.signal.map { SiphonCrash.signals[$0.intValue] ?? "Signal\($0)" } ?? "Crash"
            SiphonCrash.write(type: type, msg: c.terminationReason ?? "", stack: SiphonCrash.stack(c.callStackTree.jsonRepresentation()), at: p.timeStampEnd, version: c.applicationVersion)
        } }
    }

    static let signals = [4: "SIGILL", 5: "SIGTRAP", 6: "SIGABRT", 8: "SIGFPE", 9: "SIGKILL", 10: "SIGBUS", 11: "SIGSEGV"]

    static func write(type: String, msg: String, stack: String, at: Date, version: String? = nil) {
        let v = version ?? (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")
        let j: [String: Any] = ["t": (at.timeIntervalSince1970 * 1000).rounded(), "thread": "main", "type": type, "msg": String(msg.prefix(300)), "stack": stack, "version": v]
        if let d = try? JSONSerialization.data(withJSONObject: j) { try? d.write(to: file, options: .atomic) }
    }

    /// "3  App  0x0000 $s3App… + 120" → "at App.$s3App…"
    private static func frame(_ s: String) -> String {
        let p = s.split(separator: " ", omittingEmptySubsequences: true).map(String.init)
        return p.count > 3 ? "at \(p[1]).\(p[3])" : "at \(s)"
    }

    /// The first call stack of iOS's report: binary names and offsets.
    private static func stack(_ data: Data) -> String {
        guard let j = SiphonStore.object(data), let s = (j["callStacks"] as? [[String: Any]])?.first else { return "" }
        var out: [String] = [], level = s["callStackRootFrames"] as? [[String: Any]] ?? []
        while let f = level.first, out.count < 14 {
            out.append("at \(f["binaryName"] as? String ?? "?")+\((f["offsetIntoBinaryTextSegment"] as? NSNumber)?.intValue ?? 0)")
            level = f["subFrames"] as? [[String: Any]] ?? []
        }
        return out.joined(separator: "\n")
    }

    /// "iPhone17,1"
    static func model() -> String {
        if let m = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] { return "\(m) (Simulator)" }
        var u = utsname()
        uname(&u)
        return withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
    }
}
