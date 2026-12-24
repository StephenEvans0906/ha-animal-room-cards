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
    var body: some Widget { TodayWidget(); NextUpWidget(); TankWidget(); WaterWidget() }
}

struct SiphonWidgets16: WidgetBundle {
    var body: some Widget { TodayWidget(); NextUpWidget(); TankWidget16(); WaterWidget16() }
}

enum Kind {
    static let today = "SiphonToday", nextUp = "SiphonNextUp", tank = "SiphonTank", water = "SiphonWater"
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
