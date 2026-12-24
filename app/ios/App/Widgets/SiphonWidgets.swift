import SwiftUI
import WidgetKit

/// Siphon's four home screen widgets. iOS 17 and later: rows log with two taps and the tank is picked with Edit Widget.
/// iOS 16: the same widgets, read-only, showing the first tank (Water: the first tank with a test).
@main
enum SiphonWidgetsMain {
    @MainActor static func main() {
        if #available(iOS 17.0, *) { SiphonWidgets.main() } else { SiphonWidgets16.main() }
    }
}

@available(iOS 17.0, *)
struct SiphonWidgets: WidgetBundle {
    var body: some Widget { TodayWidget(); NextUpWidget(); TankWidget(); WaterWidget(); LockWidget() }
}

struct SiphonWidgets16: WidgetBundle {
    var body: some Widget { TodayWidget(); NextUpWidget(); TankWidget16(); WaterWidget16(); LockWidget() }
}

enum Kind {
    static let today = "SiphonToday", nextUp = "SiphonNextUp", tank = "SiphonTank", water = "SiphonWater", lock = "SiphonLock"
}

// MARK: - timelines

struct SiphonEntry: TimelineEntry {
    let date: Date
    var moment: Moment
}

enum Timelines {
    static var interactive: Bool { if #available(iOS 17.0, *) { return true } else { return false } }

    /// The tank to show: the one picked, else the first (Water: the first one with a test).
    static func tank(_ picked: String?, _ snap: Snapshot?, water: Bool) -> String? {
        if let picked { return picked }
        let all = snap?.tanks ?? []
        return (water ? all.first { !$0.tests.isEmpty } : nil)?.id ?? all.first?.id
    }

    static func moment(_ now: Date, picked: String? = nil, water: Bool = false, store: SiphonStore = .shared) -> Moment {
        let snap = store.snapshot(), id = tank(picked, snap, water: water)
        let photo = water ? nil : snap?.tank(id)?.photo.flatMap { PhotoLoader.load(store.folder.appendingPathComponent($0)) }
        return Moment(now: now, snap: snap, state: store.state(), tankId: id, photo: photo, interactive: interactive)
    }

    /// Now, when "Tap Again To Log" and "Logged" run out, and just after the next midnights (so a widget never keeps
    /// yesterday's rows). The same data each time: Siphon asks for a new timeline whenever it changes.
    static func make(_ first: Moment) -> Timeline<SiphonEntry> {
        let now = first.now
        var times = [now]
        if !first.state.armed.isEmpty { times.append(first.state.armedAt.addingTimeInterval(SiphonStore.armSeconds + 0.2)) }
        for q in first.state.queue { if let at = first.state.tickedAt(q["key"] as? String ?? "") { times.append(at.addingTimeInterval(SiphonStore.holdSeconds + 0.2)) } }
        let cal = Calendar.current
        for d in 1...3 { if let x = cal.date(byAdding: .day, value: d, to: cal.startOfDay(for: now)) { times.append(x.addingTimeInterval(5)) } }
        let dates = Array(Set(times.filter { $0 >= now })).sorted()
        return Timeline(entries: dates.map { var m = first; m.now = $0; return SiphonEntry(date: $0, moment: m) }, policy: .atEnd)
    }
}

/// Today and Next Up on every iOS, Tank and Water on iOS 16.
struct PlainProvider: TimelineProvider {
    var water = false
    func placeholder(in context: Context) -> SiphonEntry { SiphonEntry(date: Date(), moment: Sample.moment) }
    func getSnapshot(in context: Context, completion: @escaping (SiphonEntry) -> Void) {
        let now = Date(), m = Timelines.moment(now, water: water)
        // the widget gallery before Siphon was ever opened: example tanks, so the choice can be seen
        completion(SiphonEntry(date: now, moment: context.isPreview && (m.snap?.tanks.isEmpty ?? true) ? Sample.moment : m))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<SiphonEntry>) -> Void) { completion(Timelines.make(Timelines.moment(Date(), water: water))) }
}

@available(iOS 17.0, *)
struct TankProvider: AppIntentTimelineProvider {
    var water = false
    func placeholder(in context: Context) -> SiphonEntry { SiphonEntry(date: Date(), moment: Sample.moment) }
    func snapshot(for c: PickTankIntent, in context: Context) async -> SiphonEntry {
        let now = Date(), m = Timelines.moment(now, picked: c.tank?.id, water: water)
        return SiphonEntry(date: now, moment: context.isPreview && (m.snap?.tanks.isEmpty ?? true) ? Sample.moment : m)
    }
    func timeline(for c: PickTankIntent, in context: Context) async -> Timeline<SiphonEntry> { Timelines.make(Timelines.moment(Date(), picked: c.tank?.id, water: water)) }
}

// MARK: - the widgets

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Kind.today, provider: PlainProvider()) { TodayView(m: $0.moment) }
            .configurationDisplayName("Due Today")
            .description("What’s due today across your tanks. With Siphon Pro, tap a task twice to log it.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

struct NextUpWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Kind.nextUp, provider: PlainProvider()) { NextUpView(m: $0.moment) }
            .configurationDisplayName("Next Up")
            .description("The one task most overdue, with how late it is. With Siphon Pro, tap it twice to log it.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

private let tankText = "Your tank with its own photo: what’s next, the latest test values and its livestock. With Siphon Pro, log today’s tasks from here."
private let waterText = "One tank’s latest water test, colored against its targets, with Falling and Swing warnings. Siphon Pro adds water insights."

@available(iOS 17.0, *)
struct TankWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Kind.tank, intent: PickTankIntent.self, provider: TankProvider()) { TankView(m: $0.moment) }
            .configurationDisplayName("Tank").description(tankText)
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}

@available(iOS 17.0, *)
struct WaterWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Kind.water, intent: PickTankIntent.self, provider: TankProvider(water: true)) { WaterView(m: $0.moment) }
            .configurationDisplayName("Water Tests").description(waterText)
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}

struct TankWidget16: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Kind.tank, provider: PlainProvider()) { TankView(m: $0.moment) }
            .configurationDisplayName("Tank").description(tankText)
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}

struct WaterWidget16: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Kind.water, provider: PlainProvider(water: true)) { WaterView(m: $0.moment) }
            .configurationDisplayName("Water Tests").description(waterText)
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}

// MARK: - Lock Screen (tests 880-889; iOS 16): how many are due today and the next task. A tap opens Today.

struct LockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Kind.lock, provider: PlainProvider()) { LockView(m: $0.moment) }
            .configurationDisplayName("Due Today")
            .description("How many tasks are due today and the next one, on your Lock Screen.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

/// What the Lock Screen shows: tasks still to do today (one logged on the widget or by Siri is done) and the most
/// overdue. Before Siphon has written today's rows, only the count from the 14-day list.
struct LockFacts {
    var due = 0, next: Row?, blocker: String?

    init(_ m: Moment) {
        if let b = m.blocker { blocker = b.short; return }
        guard let snap = m.snap else { return }
        if snap.rowsAreFor(m.now) {
            let rows = snap.rows(on: m.now).filter { !m.state.covers($0.raw, on: m.today) }
            due = rows.count
            next = rows.max { $0.late < $1.late }
        } else { due = snap.dueCount(m.today) }
    }

    var headline: String { due == 0 ? "All Caught Up" : "\(due) Due Today" }
    func late(_ r: Row) -> String { r.late > 0 ? " · \(r.late)d Late" : "" }
}

struct LockView: View {
    let m: Moment
    @Environment(\.widgetFamily) private var family

    var body: some View {
        let f = LockFacts(m)
        content(f)
            .widgetURL(Goto.today.url)
            .modifier(LockBackground())
    }

    @ViewBuilder private func content(_ f: LockFacts) -> some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                if f.blocker != nil {
                    Image(systemName: "drop.fill").font(.title2)
                } else if f.due == 0 {
                    VStack(spacing: 0) { Image(systemName: "checkmark").font(.title3.weight(.bold)); Text("Done").font(.caption2) }
                } else {
                    VStack(spacing: -2) { Text("\(f.due)").font(.title2.weight(.bold)).minimumScaleFactor(0.6); Text("Due").font(.caption2) }
                }
            }
            .accessibilityLabel(f.blocker ?? (f.due == 0 ? "Siphon: All Caught Up" : "Siphon: \(f.due) Due Today"))
        case .accessoryInline:
            if let b = f.blocker { Label("Siphon: \(b)", systemImage: "drop.fill") }
            else if let n = f.next { Label("\(f.due) Due · \(n.name)", systemImage: "drop.fill") }
            else { Label(f.due == 0 ? "Siphon: All Caught Up" : "Siphon: \(f.due) Due Today", systemImage: "drop.fill") }
        default:
            VStack(alignment: .leading, spacing: 1) {
                Label(f.blocker == nil ? f.headline : "Siphon", systemImage: f.due == 0 && f.blocker == nil ? "checkmark.circle.fill" : "drop.fill")
                    .font(.headline).widgetAccentable().lineLimit(1)
                if let b = f.blocker {
                    Text(b).lineLimit(1)
                } else if let n = f.next {
                    Text(n.name).lineLimit(1)
                    Text("\(n.tankShort)\(f.late(n))").foregroundStyle(.secondary).lineLimit(1)
                } else {
                    Text(f.due == 0 ? "Nothing Due Today" : "Open Siphon to see them").lineLimit(2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// iOS 17 asks every widget for a container background; the Lock Screen's is the system's own.
private struct LockBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) { content.containerBackground(for: .widget) { Color.clear } } else { content }
    }
}
