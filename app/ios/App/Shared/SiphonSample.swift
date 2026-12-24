import Foundation

/// Example tanks for the widget gallery before Siphon has been opened, and for the snapshot tests.
/// Never shown on a home screen: a widget there says "Open Siphon to set up" until there is real data.
enum Sample {
    static let now = Date()

    static func file(pro: Bool = true, now: Date = Sample.now, rows: Bool = true, photo: Bool = false) -> [String: Any] {
        func d(_ n: Int) -> String { Day.string(now, plus: n) }
        func row(_ key: String, _ tank: String, _ kind: String, _ title: String, _ sub: String, _ tankShort: String, _ label: String, _ short: String, _ late: Int, amt: String = "", open: String = "") -> [String: Any] {
            var r: [String: Any] = ["key": key, "tank": tank, "kind": kind, "title": title + (amt.isEmpty ? "" : " · \(amt)"), "name": title, "amt": amt, "sub": sub, "tankShort": tankShort, "kindLabel": label, "short": short, "late": late]
            if open.isEmpty { r["log"] = ["type": kind] } else { r["open"] = open }
            return r
        }
        func v(_ n: String, _ x: String, _ u: String, _ r: String, _ out: String?) -> [String: Any] { ["name": n, "v": x, "unit": u, "range": r, "out": out ?? NSNull()] }
        let tanks: [[String: Any]] = [
            ["id": "pc", "name": "Planted Community", "short": "Planted", "group": "Fish", "size": "40 gal", "wcDays": 7, "lastWc": d(-10), "nextWc": d(-3), "lastTest": d(-2), "photo": photo ? "widget/photo_pc.jpg" : "",
             "next": NSNull(), "stock": ["species": 6, "count": 42],
             "tests": [v("pH", "7.8", "", "6–7.2", "hi"), v("Nitrate", "30", "ppm", "≤ 20 ppm", "hi"), v("Ammonia", "0", "ppm", "≤ 0 ppm", ""), v("Temp", "77", "°F", "72–80°F", ""), v("KH", "3", "dKH", "2–6 dKH", ""), v("GH", "8", "dGH", "3–10 dGH", "")],
             "warn": [["kind": "falling", "text": "KH Falling"], ["kind": "swing", "text": "pH Swung +0.6"]],
             "insights": pro ? [["title": "Nitrate Up About 3.1 ppm A Day", "sub": "Over 20 ppm: A Water Change Brings It Down", "titleShort": "Nitrate +3.1 ppm A Day", "subShort": "Over 20 ppm: Change Water"]] : [], "insightN": 1],
            ["id": "sr", "name": "Shrimp Rack", "short": "Shrimp", "group": "Invertebrates", "size": "10 gal", "wcDays": 14, "lastWc": d(-5), "nextWc": d(9), "lastTest": d(-4), "photo": photo ? "widget/photo_sr.jpg" : "",
             "next": ["kind": "test", "what": "Water Test", "date": d(3)], "stock": ["species": 2, "count": 65],
             "tests": [v("pH", "6.8", "", "6.2–7.2", ""), v("KH", "2", "dKH", "1–4 dKH", ""), v("Temp", "73", "°F", "70–76°F", "")], "warn": [Any](), "insights": [Any](), "insightN": 0],
            ["id": "qt", "name": "Quarantine", "short": "QT", "group": "Fish", "size": "10 gal", "wcDays": 0, "lastWc": NSNull(), "nextWc": NSNull(), "lastTest": NSNull(),
             "next": NSNull(), "stock": ["species": 1, "count": NSNull()] as [String: Any], "tests": [Any](), "warn": [Any](), "insights": [Any](), "insightN": 0],
        ]
        let list = [
            row("wc|pc", "pc", "wc", "30% Water Change", "Planted Community", "Planted", "Water Change", "Water Change", 3),
            row("gear|pc|canister filter", "pc", "gear", "Clean Canister Filter", "Planted Community", "Planted", "Gear", "Canister Filter", 1),
            row("dose|pc|easy green", "pc", "dose", "Dose Easy Green", "Planted Community", "Planted", "Dose", "Easy Green", 0, amt: "4 mL"),
            row("feed|qt", "qt", "feed", "Feed Frozen Brine Shrimp", "Quarantine", "QT", "Feed", "Feed Frozen Brine Shrimp", 0),
            row("test|qt", "qt", "test", "Water Test", "Quarantine", "QT", "Test", "Water Test", 0, open: "test"),
        ]
        return ["v": 2, "pro": pro, "until": d(13), "rowsFor": d(0), "rows": rows ? list : [], "tanks": tanks,
                "days": [["date": d(0), "named": ["Water Change Due: Planted Community", "Test Due: Quarantine"]] as [String: Any], ["date": d(1), "named": ["Feeding Due: Planted Community, Shrimp Rack"]] as [String: Any]]]
    }

    static var moment: Moment { Moment(now: Date(), snap: Snapshot(file(now: Date())), state: .init(json: [:]), tankId: "pc", photo: nil) }
}
