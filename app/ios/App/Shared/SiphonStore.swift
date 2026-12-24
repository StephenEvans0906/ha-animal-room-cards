import Foundation

/// What the app and its widgets share: the App Group folder. The app's web side writes widget/widget.json and the tank
/// photos into its own Documents folder, exactly as on Android; SiphonWidgetPlugin.refresh copies them here, because a
/// widget runs in a process of its own and can't read the app's files. Taps on a widget and a reminder's Log It wait in
/// state.json (the queue), and Siphon logs them when it next opens (SiphonWidgetPlugin.takeQueue).
/// Every change to state.json happens under a file lock, so the app and a widget can't overwrite each other's taps.
final class SiphonStore {
    static let group = "group.app.siphon.tanks"
    /// How long "Tap Again To Log" waits for the second tap, and how long Next Up shows a task just logged (seconds).
    static let armSeconds: TimeInterval = 5
    static let holdSeconds: TimeInterval = 8

    static let shared = SiphonStore(folder: SiphonStore.defaultFolder())

    let folder: URL
    init(folder: URL) {
        self.folder = folder
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    /// The App Group's folder. Without the entitlement (a build signed without it) the app still works on its own
    /// folder; only its widgets stay on "Open Siphon to set up".
    static func defaultFolder() -> URL {
        let fm = FileManager.default
        let base = fm.containerURL(forSecurityApplicationGroupIdentifier: group)
            ?? fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("widget", isDirectory: true)
    }

    // MARK: widget.json

    var fileURL: URL { folder.appendingPathComponent("widget.json") }

    func snapshot() -> Snapshot? {
        guard let data = try? Data(contentsOf: fileURL), let json = SiphonStore.object(data) else { return nil }
        return Snapshot(json)
    }

    static func object(_ data: Data) -> [String: Any]? { (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] }

    /// Copies widget.json and the photos it names from the app's own folder. Photos no longer used are removed.
    func copyIn(from source: URL) throws {
        let data = try Data(contentsOf: source.appendingPathComponent("widget.json"))
        let fm = FileManager.default
        let wanted = Set((SiphonStore.object(data).map(Snapshot.init)?.tanks ?? []).compactMap { $0.photo })
        for name in wanted {
            let from = source.appendingPathComponent(name), to = folder.appendingPathComponent(name)
            guard fm.fileExists(atPath: from.path) else { continue }
            if let a = SiphonStore.stamp(from), let b = SiphonStore.stamp(to), a == b { continue }
            try? Data(contentsOf: from).write(to: to, options: .atomic)
            if let d = (try? fm.attributesOfItem(atPath: from.path))?[.modificationDate] as? Date {
                try? fm.setAttributes([.modificationDate: d], ofItemAtPath: to.path)
            }
        }
        for name in (try? fm.contentsOfDirectory(atPath: folder.path)) ?? [] where name.hasPrefix("photo_") && !wanted.contains(name) {
            try? fm.removeItem(at: folder.appendingPathComponent(name))
        }
        try data.write(to: fileURL, options: .atomic)
    }

    private static func stamp(_ u: URL) -> String? {
        guard let a = try? FileManager.default.attributesOfItem(atPath: u.path) else { return nil }
        return "\((a[.size] as? NSNumber)?.intValue ?? 0)|\((a[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0)"
    }

    // MARK: state.json (taps, the reminder plan, snoozes)

    struct State {
        var json: [String: Any]
        /// Rows logged on a widget or a reminder: {key, row, at (ms), date (yyyy-MM-dd), from?}
        var queue: [[String: Any]] { get { json["queue"] as? [[String: Any]] ?? [] } set { json["queue"] = newValue } }
        /// What Siphon should open on: {today: true}, {pro: true} or {tank, open: "tank" | "test"}
        var open: [String: Any]? { get { json["open"] as? [String: Any] } set { json["open"] = newValue } }
        var armed: String { get { json["armed"] as? String ?? "" } set { json["armed"] = newValue } }
        var armedAt: Date {
            get { Date(timeIntervalSince1970: (json["armedAt"] as? NSNumber)?.doubleValue ?? 0) }
            set { json["armedAt"] = newValue.timeIntervalSince1970 }
        }
        var plan: [String: Any] { get { json["plan"] as? [String: Any] ?? [:] } set { json["plan"] = newValue } }
        var snoozes: [[String: Any]] { get { json["snoozes"] as? [[String: Any]] ?? [] } set { json["snoozes"] = newValue } }

        func queued(_ key: String) -> [String: Any]? { queue.first { $0["key"] as? String == key } }
        func isQueued(_ key: String) -> Bool { queued(key) != nil }
        func isArmed(_ key: String, _ now: Date) -> Bool {
            key == armed && now >= armedAt.addingTimeInterval(-1) && now.timeIntervalSince(armedAt) <= SiphonStore.armSeconds
        }
        func tickedAt(_ key: String) -> Date? {
            guard let ms = (queued(key)?["at"] as? NSNumber)?.doubleValue else { return nil }
            return Date(timeIntervalSince1970: ms / 1000)
        }
        /// Logged for this row already: that day, or on any day since the row became due.
        func covers(_ row: [String: Any], on date: String) -> Bool {
            let key = row["key"] as? String ?? "", due = row["due"] as? String ?? ""
            return queue.contains { q in
                guard q["key"] as? String == key else { return false }
                let d = q["date"] as? String ?? ""
                return d.isEmpty || d == date || (!due.isEmpty && d >= due)
            }
        }
    }

    private var stateURL: URL { folder.appendingPathComponent("state.json") }

    func state() -> State { locked { self.readState() } }

    private func readState() -> State {
        State(json: (try? Data(contentsOf: stateURL)).flatMap(SiphonStore.object) ?? [:])
    }

    /// Reads, changes and writes the state in one locked step. Throws when it couldn't be written (nothing changed then).
    @discardableResult
    func change<T>(_ body: (inout State) throws -> T) throws -> T {
        try locked {
            var s = self.readState()
            let r = try body(&s)
            let data = try JSONSerialization.data(withJSONObject: s.json)
            // (readable while the phone is locked: a reminder's Log It works from the lock screen)
            try data.write(to: self.stateURL, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return r
        }
    }

    private func locked<T>(_ body: () throws -> T) rethrows -> T {
        let fd = open(folder.appendingPathComponent("state.lock").path, O_CREAT | O_RDWR, 0o644)
        if fd >= 0 { flock(fd, LOCK_EX) }
        defer { if fd >= 0 { flock(fd, LOCK_UN); close(fd) } }
        return try body()
    }

    // MARK: a tap on a widget row (the same steps as Android's WidgetTapActivity)

    enum TapResult: Equatable { case ignored, free, undone, armed, logged, open(tank: String, form: String) }

    /// The first tap arms the row for 5 seconds, the second puts it on the queue, a tap on a row on the queue takes it
    /// back off. held: the tap is on Next Up's "Logged" face, which may only undo while it is meant to show.
    @discardableResult
    func tap(_ key: String, held: Bool = false, now: Date = Date()) throws -> TapResult {
        guard !key.isEmpty, let snap = snapshot() else { return .ignored }
        if !snap.pro { return .free }
        return try change { s in
            if held {
                guard let at = s.tickedAt(key), now.timeIntervalSince(at) <= SiphonStore.holdSeconds + 2 else { return .ignored }
            }
            if s.isQueued(key) {
                s.queue.removeAll { $0["key"] as? String == key }
                s.armed = ""
                return .undone
            }
            guard let row = snap.rows(on: now).first(where: { $0.key == key }) else { return .ignored }
            if !row.open.isEmpty { return .open(tank: row.tank, form: row.open) }
            if s.isArmed(key, now) {
                s.queue.append(["key": key, "row": row.raw, "at": (now.timeIntervalSince1970 * 1000).rounded(), "date": Day.string(now)])
                s.armed = ""
                return .logged
            }
            s.armed = key
            s.armedAt = now
            return .armed
        }
    }

    func setOpen(_ note: [String: Any]) { try? change { $0.open = note } }

    /// Hands the queue and the open note to the app, and clears them.
    /// (not "take": Swift's optionals have a take() of their own)
    func handOver() throws -> (queue: [[String: Any]], open: [String: Any]?) {
        try change { s in
            let r = (s.queue, s.open)
            s.queue = []; s.open = nil; s.armed = ""
            return r
        }
    }

    /// Rows the app couldn't save go back on the queue: they stay logged on the widget and are tried again next time.
    func putBack(_ rows: [[String: Any]]) throws {
        try change { s in
            for r in rows { if let k = r["key"] as? String, !k.isEmpty, !s.isQueued(k) { s.queue.append(r) } }
        }
    }
}

// MARK: - dates (yyyy-MM-dd, the phone's own day)

enum Day {
    static func string(_ d: Date, plus: Int = 0) -> String {
        let cal = Calendar.current, x = cal.date(byAdding: .day, value: plus, to: d) ?? d
        let c = greg.dateComponents(in: cal.timeZone, from: x)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    private static let greg = Calendar(identifier: .gregorian)

    /// Noon that day (so a daylight saving change never moves it to another day), or nil when it isn't a date.
    static func parse(_ s: String?) -> Date? {
        guard let s, s.count >= 10 else { return nil }
        let p = s.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, (1...12).contains(p[1]), (1...31).contains(p[2]) else { return nil }
        var c = DateComponents()
        c.year = p[0]; c.month = p[1]; c.day = p[2]; c.hour = 12
        return greg.date(from: c)
    }

    /// Whole days from a to b (b later: positive).
    static func between(_ a: String?, _ b: String?) -> Int? {
        guard let x = parse(a), let y = parse(b) else { return nil }
        return Int((y.timeIntervalSince(x) / 86400).rounded())
    }

    static func format(_ d: Date, _ f: String) -> String {
        let x = DateFormatter()
        x.locale = Locale(identifier: "en_US_POSIX")
        x.dateFormat = f
        return x.string(from: d)
    }

    static func short(_ s: String?) -> String { parse(s).map { format($0, "MMM d") } ?? "" }
    static func ago(_ n: Int) -> String { n <= 0 ? "Today" : n == 1 ? "Yesterday" : "\(n)d Ago" }

    /// "Tomorrow", "Fri" within a week, else "Jan 4".
    static func when(_ s: String?, today: String) -> String {
        guard let d = parse(s), let n = between(today, s) else { return "" }
        return n == 1 ? "Tomorrow" : format(d, n < 7 ? "EEE" : "MMM d")
    }
}

// MARK: - widget.json, read with care: an odd field never blanks the widget

private func str(_ j: [String: Any], _ k: String) -> String {
    if let s = j[k] as? String { return s }
    if let n = j[k] as? NSNumber { return n.stringValue }
    return ""
}
private func int(_ j: [String: Any], _ k: String) -> Int? { (j[k] as? NSNumber)?.intValue }

struct Row: Identifiable {
    let raw: [String: Any]
    var id: String { key }
    var key: String { str(raw, "key") }
    var tank: String { str(raw, "tank") }
    var kind: String { str(raw, "kind") }
    var title: String { let t = str(raw, "title"); return t.isEmpty ? str(raw, "text") : t }
    var name: String { let t = str(raw, "name"); return t.isEmpty ? title : t }
    var amount: String { str(raw, "amt") }
    var short: String { str(raw, "short") }
    var sub: String { str(raw, "sub") }
    var tankShort: String { let t = str(raw, "tankShort"); return t.isEmpty ? sub : t }
    var kindLabel: String { let t = str(raw, "kindLabel"); return t.isEmpty ? "Task" : t }
    var late: Int { max(0, int(raw, "late") ?? 0) }
    var open: String { str(raw, "open") }
}

struct Value: Identifiable {
    let id: Int
    let name, value, unit, range: String
    /// "hi" / "lo" outside the target, "" inside it, nil with no target
    let out: String?
    var bad: Bool { out == "hi" || out == "lo" }
    var arrow: String { out == "hi" ? " ↑" : out == "lo" ? " ↓" : "" }
}

struct Tank: Identifiable {
    let raw: [String: Any]
    var id: String { str(raw, "id") }
    var name: String { let t = str(raw, "name"); return t.isEmpty ? "Tank" : t }
    var short: String { let t = str(raw, "short"); return t.isEmpty ? name : t }
    var group: String { str(raw, "group") }
    var size: String { str(raw, "size") }
    var lastWc: String { str(raw, "lastWc") }
    var nextWc: String { str(raw, "nextWc") }
    var wcDays: Int { int(raw, "wcDays") ?? 30 }
    var lastTest: String { str(raw, "lastTest") }
    var next: (kind: String, what: String, date: String)? {
        guard let n = raw["next"] as? [String: Any], !str(n, "date").isEmpty else { return nil }
        return (str(n, "kind"), str(n, "what"), str(n, "date"))
    }
    var species: Int { int(raw["stock"] as? [String: Any] ?? [:], "species") ?? 0 }
    var stockCount: Int? { int(raw["stock"] as? [String: Any] ?? [:], "count") }
    var tests: [Value] {
        (raw["tests"] as? [[String: Any]] ?? []).enumerated().map { i, x in
            Value(id: i, name: str(x, "name"), value: str(x, "v"), unit: str(x, "unit"), range: str(x, "range"), out: x["out"] as? String)
        }
    }
    /// Out of range first (they matter most when the space runs out), then the rest in the tank's order.
    var testsBadFirst: [Value] { let t = tests; return t.filter(\.bad) + t.filter { !$0.bad } }
    var warnings: [(kind: String, text: String)] { (raw["warn"] as? [[String: Any]] ?? []).map { (str($0, "kind"), str($0, "text")) } }
    var insights: [(title: String, sub: String, titleShort: String, subShort: String)] {
        (raw["insights"] as? [[String: Any]] ?? []).map { (str($0, "title"), str($0, "sub"), str($0, "titleShort"), str($0, "subShort")) }
    }
    var insightCount: Int { int(raw, "insightN") ?? insights.count }
    /// The photo's file name in the shared folder ("photo_<id>.jpg"), only ever one the app wrote there.
    var photo: String? {
        let p = str(raw, "photo")
        guard p.hasPrefix("widget/photo_"), !p.contains("..") else { return nil }
        let n = String(p.dropFirst("widget/".count))
        return n.contains("/") ? nil : n
    }
}

struct Snapshot {
    let json: [String: Any]
    init(_ json: [String: Any]) { self.json = json }
    var pro: Bool { (json["pro"] as? NSNumber)?.boolValue ?? false }
    var until: String { str(json, "until") }
    var tanks: [Tank] { (json["tanks"] as? [[String: Any]] ?? []).map(Tank.init).filter { !$0.id.isEmpty } }
    func tank(_ id: String?) -> Tank? { id.flatMap { i in tanks.first { $0.id == i } } }

    /// Past the last day the file covers.
    func outOfDate(_ now: Date) -> Bool { !until.isEmpty && until < Day.string(now) }
    /// The rows are for the day Siphon wrote them; a new day only knows how much is due until Siphon opens.
    func rowsAreFor(_ now: Date) -> Bool { str(json, "rowsFor") == Day.string(now) }
    func rows(on now: Date) -> [Row] {
        rowsAreFor(now) ? (json["rows"] as? [[String: Any]] ?? []).map(Row.init).filter { !$0.key.isEmpty } : []
    }
    /// How many things are due on a day, from the 14-day list ("Water Change Due: A, B +2" is 4).
    func dueCount(_ date: String) -> Int {
        let day = (json["days"] as? [[String: Any]] ?? []).first { str($0, "date") == date }
        return (day?["named"] as? [String] ?? []).filter { !$0.isEmpty }.reduce(0) { $0 + Snapshot.namedCount($1) }
    }
    static func namedCount(_ s: String) -> Int {
        guard let c = s.range(of: ": ") else { return 1 }
        var names = String(s[c.upperBound...]), extra = 0
        if let m = names.range(of: " \\+\\d+$", options: .regularExpression) {
            extra = Int(names[m].dropFirst(2)) ?? 0
            names = String(names[..<m.lowerBound])
        }
        return names.components(separatedBy: ", ").count + extra
    }
}
