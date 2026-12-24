import SwiftUI
import WidgetKit

// The "Due Today" home screen widget (small and medium), the iPhone side of android/.../ReptileWidget.java: it draws
// the JSON the app last gave ReptileWidget.update (ReptileWidgetStore, in the App Group). No data yet says
// "Open <app name> To Load". A tap anywhere opens the app (a widget with no link opens its app).

@main
struct DueTodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: ReptileWidgetStore.kind, provider: ReptileProvider()) { ReptileWidgetView(entry: $0) }
            .configurationDisplayName("Due Today")
            .description("What's Due Today Across Your Animals. Tap To Open The App.")
            .supportedFamilies([.systemSmall, .systemMedium])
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
    static let background = hex(0x161310)
    static let accent = hex(0xE39B3F)
    static let text = hex(0xF3ECE4)
    static let muted = hex(0xA89D90)
    static let late = hex(0xDC664D)
    static let due = hex(0xE8A640)
    static let soon = hex(0xCFC4B6)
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

    private var maxRows: Int { family == .systemSmall ? 3 : 4 }

    private var rows: [ReptileWidgetData.Row] {
        (entry.data?.rows ?? []).filter { !($0.name ?? "").trimmingCharacters(in: .whitespaces).isEmpty || !($0.text ?? "").trimmingCharacters(in: .whitespaces).isEmpty }
    }

    var body: some View {
        content
            .padding(14)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetBackground(ReptileLook.background)
    }

    @ViewBuilder private var content: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(header)
                .font(.system(size: family == .systemSmall ? 15 : 16, weight: .bold))
                .foregroundColor(ReptileLook.accent)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            if entry.data == nil {
                Spacer(minLength: 0)
                Text("Open \(ReptileWidgetStore.appName) To Load")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(ReptileLook.muted)
                    .lineLimit(3)
                Spacer(minLength: 0)
            } else if rows.isEmpty {
                Spacer(minLength: 0)
                Text(nonEmpty(entry.data?.empty) ?? "All Caught Up")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(ReptileLook.ok)
                    .lineLimit(2)
                Spacer(minLength: 0)
            } else {
                let shown = rows.count > maxRows ? Array(rows.prefix(maxRows - 1)) : rows
                ForEach(Array(shown.enumerated()), id: \.offset) { _, r in row(r) }
                if rows.count > maxRows {
                    Text("+\(rows.count - shown.count) More")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundColor(ReptileLook.muted)
                }
                Spacer(minLength: 0)
            }
            if let s = stamp {
                Text(s)
                    .font(.system(size: 10))
                    .foregroundColor(ReptileLook.muted)
                    .lineLimit(1)
            }
        }
    }

    private func row(_ r: ReptileWidgetData.Row) -> some View {
        let name = nonEmpty(r.name), text = nonEmpty(r.text)
        let line: Text = {
            var t = Text("● ").foregroundColor(ReptileLook.color(r.state))
            if let name { t = t + Text(name).bold().foregroundColor(ReptileLook.text) }
            if name != nil, text != nil { t = t + Text(" · ").foregroundColor(ReptileLook.muted) }
            if let text { t = t + Text(text).foregroundColor(ReptileLook.color(r.state)) }
            return t
        }()
        return line
            .font(.system(size: family == .systemSmall ? 12 : 13))
            .lineLimit(family == .systemSmall ? 2 : 1)
    }

    private var header: String { nonEmpty(entry.data?.header) ?? "Due Today" }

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

