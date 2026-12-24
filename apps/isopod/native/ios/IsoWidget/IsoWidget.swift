import SwiftUI
import WidgetKit

// "Due Today" widget for the Isopod app: what the app last saved (IsoWidgetPlugin, App Group "__GROUP__"):
// {title, sub, rows: [{name, what}], empty, updated}. Redrawn when the app saves and just after midnight.
struct DueEntry: TimelineEntry {
    let date: Date
    let title: String
    let sub: String
    let rows: [(String, String)]
    let empty: String
}

struct DueProvider: TimelineProvider {
    static let group = "__GROUP__"
    func read() -> DueEntry {
        let raw = UserDefaults(suiteName: DueProvider.group)?.string(forKey: "isowidget") ?? ""
        guard let data = raw.data(using: .utf8), var o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            return DueEntry(date: Date(), title: "Due Today", sub: "", rows: [], empty: "Open __NAME__ to see what's due")
        }
        // the app sends the next 7 days ("days": {"YYYY-MM-DD": {sub, rows, empty}}): today's, by this iPhone's clock
        if let days = o["days"] as? [String: Any] {
            let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
            if let d = days[f.string(from: Date())] as? [String: Any] { o["sub"] = d["sub"]; o["rows"] = d["rows"]; o["empty"] = d["empty"] }
            else { o["sub"] = ""; o["rows"] = []; o["empty"] = "Open __NAME__ to update" }
        }
        let rows = (o["rows"] as? [[String: Any]] ?? []).prefix(5).map { (($0["name"] as? String) ?? "", ($0["what"] as? String) ?? "") }
        return DueEntry(date: Date(), title: (o["title"] as? String) ?? "Due Today", sub: (o["sub"] as? String) ?? "", rows: Array(rows), empty: (o["empty"] as? String) ?? "")
    }
    func placeholder(in context: Context) -> DueEntry { DueEntry(date: Date(), title: "Due Today", sub: "2 Of 5 Colonies", rows: [("Rubber Ducky", "Misting"), ("Dairy Cow", "Protein")], empty: "") }
    func getSnapshot(in context: Context, completion: @escaping (DueEntry) -> Void) { completion(context.isPreview ? placeholder(in: context) : read()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DueEntry>) -> Void) {
        let midnight = Calendar.current.startOfDay(for: Date().addingTimeInterval(86400)).addingTimeInterval(60)
        completion(Timeline(entries: [read()], policy: .after(midnight)))
    }
}

struct DueView: View {
    var entry: DueEntry
    @Environment(\.widgetFamily) var family
    static let gold = Color(red: 0xB9 / 255, green: 0xEA / 255, blue: 0xA0 / 255) // leaf green, the accent
    static let parch = Color(red: 0xEF / 255, green: 0xE6 / 255, blue: 0xD0 / 255)
    static let soft = Color(red: 0xB3 / 255, green: 0xAB / 255, blue: 0x94 / 255)
    var body: some View {
        if family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 1) {
                Text(entry.rows.isEmpty ? entry.title : "\(entry.rows.count) Due Today").font(.headline)
                Text(entry.rows.isEmpty ? (entry.empty.isEmpty ? entry.sub : entry.empty) : entry.rows.map { $0.0 }.joined(separator: ", ")).font(.caption).lineLimit(2)
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline) {
                    Text(entry.title).font(.system(.headline, design: .serif)).foregroundColor(DueView.gold)
                    Spacer(minLength: 4)
                    if family != .systemSmall { Text(entry.sub).font(.caption).foregroundColor(DueView.soft).lineLimit(1) }
                }
                if entry.rows.isEmpty {
                    Spacer(minLength: 0)
                    Text(entry.empty.isEmpty ? entry.sub : entry.empty).font(.subheadline).foregroundColor(DueView.parch)
                    Spacer(minLength: 0)
                } else {
                    ForEach(Array(entry.rows.prefix(family == .systemSmall ? 3 : (family == .systemMedium ? 3 : 5)).enumerated()), id: \.offset) { _, r in
                        HStack(spacing: 4) {
                            Text(r.0).font(.subheadline.weight(.semibold)).foregroundColor(DueView.parch).lineLimit(1)
                            if family != .systemSmall { Text("— \(r.1)").font(.caption).foregroundColor(DueView.soft).lineLimit(1) }
                        }
                    }
                    Spacer(minLength: 0)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }
}

@main
struct IsoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IsoDueToday", provider: DueProvider()) { entry in
            if #available(iOS 17.0, *) {
                DueView(entry: entry).containerBackground(Color(red: 0x22 / 255, green: 0x16 / 255, blue: 0x0D / 255), for: .widget)
            } else {
                DueView(entry: entry).padding().background(Color(red: 0x22 / 255, green: 0x16 / 255, blue: 0x0D / 255))
            }
        }
        .configurationDisplayName("Due Today")
        .description("The colonies that need care today.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}
