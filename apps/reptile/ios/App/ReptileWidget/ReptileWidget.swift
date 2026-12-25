import SwiftUI
import WidgetKit

// The "Due Today" home screen widget (small, medium and large), the iPhone side of android/.../ReptileWidget.java: it
// draws the JSON the app last gave ReptileWidget.update (ReptileWidgetStore, in the App Group), today's part of the week
// the app sends. The look follows the Dec 2026 widget review: the orange title with the date (or the count, on small)
// under it, a row per animal with a state dot, the task in the state's color, "+N More" and when it was updated. Small
// and large use two-line rows, medium one-line rows. No data yet says "Open <app name> To Load". A tap anywhere opens
// the app (a widget with no link opens its app).

@main
struct DueTodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: ReptileWidgetStore.kind, provider: ReptileProvider()) { ReptileWidgetView(entry: $0) }
            .configurationDisplayName("Due Today")
            .description("What's due today across your animals. Tap to open the app.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled() // the widget draws its own padding
    }
}

struct ReptileEntry: TimelineEntry {
    let date: Date
    let data: ReptileWidgetData?
}

struct ReptileProvider: TimelineProvider {
    func placeholder(in context: Context) -> ReptileEntry {
        ReptileEntry(date: Date(), data: ReptileWidgetData(header: "2 Due Today", rows: [
            .init(name: "Noodle", text: "Feed Due Today", state: "due"),
            .init(name: "Pickle", text: "Mist Enclosure", state: "late"),
        ], empty: nil, stamp: nil))
    }
    func getSnapshot(in context: Context, completion: @escaping (ReptileEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : ReptileEntry(date: Date(), data: ReptileWidgetStore.load()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ReptileEntry>) -> Void) {
        // the app reloads the widget after every change; a fresh look after midnight keeps "Updated" honest
        let next = Calendar.current.startOfDay(for: Date().addingTimeInterval(86_400)).addingTimeInterval(60)
        completion(Timeline(entries: [ReptileEntry(date: Date(), data: ReptileWidgetStore.load())], policy: .after(next)))
    }
}

enum ReptileLook {
    static func hex(_ v: UInt32) -> Color {
        Color(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }
    static let background = hex(0x06140A)
    static let accent = hex(0xF0A344)
    static let text = hex(0xF3ECE4)
    static let muted = hex(0x94A898)
    static let late = hex(0xDC664D)
    static let due = hex(0xE8A640)
    static let soon = hex(0xC4CFC6)
    static let ok = hex(0x93B46C)

    static func color(_ state: String?) -> Color {
        switch state ?? "" {
        case "late": return late
        case "due": return due
        case "soon": return soon
        default: return ok
        }
    }
}

struct ReptileWidgetView: View {
    let entry: ReptileEntry
    @Environment(\.widgetFamily) private var family

    /// rows that fit: small 2 two-line rows, medium 3 one-line rows, large 8 two-line rows (as on Android, never half a row)
    private var maxRows: Int { family == .systemSmall ? 2 : family == .systemMedium ? 3 : 8 }
    private var twoLine: Bool { family != .systemMedium }

    private var rows: [ReptileWidgetData.Row] {
        (entry.data?.rows ?? []).filter { !($0.name ?? "").trimmingCharacters(in: .whitespaces).isEmpty || !($0.text ?? "").trimmingCharacters(in: .whitespaces).isEmpty }
    }

    var body: some View {
        content
            .padding(14)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetBackground(ReptileLook.background)
            .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var content: some View {
        VStack(alignment: .leading, spacing: 4) {
            VStack(alignment: .leading, spacing: 1) {
                Text(title)
                    .font(.system(size: family == .systemSmall ? 15 : 17, weight: .semibold))
                    .foregroundColor(ReptileLook.accent)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
                Text(subLine)
                    .font(.system(size: 12))
                    .foregroundColor(ReptileLook.muted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
            }
            if entry.data == nil || entry.data?.stale == true || rows.isEmpty {
                Spacer(minLength: 0)
                Text(messageTitle)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(ReptileLook.ok)
                    .lineLimit(2)
                if let m = messageSub {
                    Text(m).font(.system(size: 12)).foregroundColor(ReptileLook.muted).lineLimit(3)
                }
                Spacer(minLength: 0)
            } else {
                let shown = Array(rows.prefix(maxRows))
                ForEach(Array(shown.enumerated()), id: \.offset) { _, r in row(r) }
                Spacer(minLength: 0)
                HStack {
                    if rows.count > shown.count {
                        Text("+\(rows.count - shown.count) More")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(ReptileLook.accent)
                    }
                    Spacer(minLength: 4)
                    // small holds "+N More" or the time, not both
                    if let s = stamp, !(family == .systemSmall && rows.count > shown.count) {
                        Text(s).font(.system(size: 10)).foregroundColor(ReptileLook.muted).lineLimit(1)
                    }
                }
            }
        }
    }

    private func row(_ r: ReptileWidgetData.Row) -> some View {
        let name = nonEmpty(r.name), text = nonEmpty(r.text), color = ReptileLook.color(r.state)
        return HStack(alignment: twoLine ? .top : .center, spacing: 6) {
            Text("●").font(.system(size: 10)).foregroundColor(color).padding(.top, twoLine ? 3 : 0).accessibilityHidden(true)
            if twoLine {
                VStack(alignment: .leading, spacing: 0) {
                    Text(name ?? text ?? "").font(.system(size: 14, weight: .medium)).foregroundColor(ReptileLook.text).lineLimit(1)
                    if name != nil, let text { Text(text).font(.system(size: 12)).foregroundColor(color).lineLimit(1) }
                }
            } else {
                Text(name ?? text ?? "").font(.system(size: 14, weight: .medium)).foregroundColor(ReptileLook.text).lineLimit(1)
                Spacer(minLength: 6)
                if name != nil, let text { Text(text).font(.system(size: 13)).foregroundColor(color).lineLimit(1).layoutPriority(1) }
            }
        }
    }

    private var header: String { nonEmpty(entry.data?.header) ?? "Due Today" }
    private var lateCount: Int { rows.filter { $0.state == "late" }.count }
    /// small: "Due Today" with the count under it ("Nothing Due Today" doesn't fit); medium and large: the count, the date under it
    private var title: String { family == .systemSmall ? "Due Today" : header }
    private var subLine: String {
        let late = lateCount > 0 ? " · \(lateCount) Late" : ""
        if family == .systemSmall, entry.data != nil, entry.data?.stale != true {
            if header.hasSuffix(" Due Today"), header.first?.isNumber == true { return header.replacingOccurrences(of: " Today", with: "") + late }
            if header.hasPrefix("Nothing") { return "Nothing Due" }
        }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US"); f.dateFormat = "EEE, MMM d"
        return f.string(from: entry.date) + late
    }
    private var messageTitle: String {
        if entry.data == nil { return "Open \(ReptileWidgetStore.appName) To Load" }
        if entry.data?.stale == true { return "Open \(ReptileWidgetStore.appName) To Update" }
        return nonEmpty(entry.data?.empty) ?? "All Caught Up"
    }
    private var messageSub: String? {
        if entry.data == nil { return "Feeds and care due today show here." }
        if entry.data?.stale == true { return "It shows a week ahead from when the app was last opened." }
        return (entry.data?.empty ?? "").hasPrefix("Add") ? "Tap to open \(ReptileWidgetStore.appName)." : nil
    }

    /// "Updated 8:05 AM" today, "Updated Dec 23, 8:05 AM" another day.
    private var stamp: String? {
        guard let ms = entry.data?.stamp, ms > 0 else { return nil }
        let d = Date(timeIntervalSince1970: ms / 1000)
        let f = DateFormatter()
        f.locale = Locale.current
        f.setLocalizedDateFormatFromTemplate(Calendar.current.isDateInToday(d) ? "jmm" : "MMMdjmm")
        return "Updated " + f.string(from: d)
    }

    private func nonEmpty(_ s: String?) -> String? {
        guard let t = s?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        return t
    }
}

extension View {
    /// iOS 17 wants the background through containerBackground; iOS 16 takes a plain background.
    @ViewBuilder func widgetBackground(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { color }
        } else {
            background(color)
        }
    }
}

