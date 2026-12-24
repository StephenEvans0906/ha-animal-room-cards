import SwiftUI
import WidgetKit
import XCTest
@testable import App

/// Every widget at every size, drawn to a PNG the way the home screen lays it out: on the smallest and a big iPhone, Siphon
/// Free and Pro, each state, with bigger text, and in iOS's tinted mode. ios.yml puts them on a sheet (docs/design/ios).
@MainActor
final class WidgetSnapshots: XCTestCase {
    // points, from Apple's widget size table: 375 x 667 and 402 x 874 screens
    private let sizes: [(String, [WidgetFamily: CGSize])] = [
        ("se", [.systemSmall: CGSize(width: 148, height: 148), .systemMedium: CGSize(width: 321, height: 148), .systemLarge: CGSize(width: 321, height: 324)]),
        ("17", [.systemSmall: CGSize(width: 162, height: 162), .systemMedium: CGSize(width: 344, height: 162), .systemLarge: CGSize(width: 344, height: 366)]),
    ]
    private let names: [WidgetFamily: String] = [.systemSmall: "small", .systemMedium: "medium", .systemLarge: "large"]
    private let now = Calendar.current.date(bySettingHour: 10, minute: 0, second: 0, of: Date())!

    private func moment(pro: Bool = true, tank: String = "pc", photo: Bool = true, rows: Bool = true, state: [String: Any] = [:], file: Bool = true, plus: Int = 0) -> Moment {
        Moment(now: Calendar.current.date(byAdding: .day, value: plus, to: now)!, snap: file ? Snapshot(Sample.file(pro: pro, now: now, rows: rows)) : nil,
               state: .init(json: state), tankId: tank, photo: photo ? picture : nil)
    }
    private lazy var picture: UIImage? = ProcessInfo.processInfo.environment["SIPHON_PHOTO"].flatMap { PhotoLoader.load(URL(fileURLWithPath: $0)) }

    private func draw<V: View>(_ name: String, _ family: WidgetFamily, _ view: V, type: DynamicTypeSize = .large, mode: WidgetRenderingMode = .fullColor) throws {
        for (device, table) in sizes {
            let size = table[family]!
            let v = view.environment(\.testFamily, family).environment(\.testMode, mode).environment(\.siphonStandalone, true)
                .environment(\.dynamicTypeSize, type).environment(\.colorScheme, .dark)
                .frame(width: size.width, height: size.height).clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            let r = ImageRenderer(content: v)
            r.scale = 3
            let image = try XCTUnwrap(r.uiImage, name)
            XCTAssertEqual(image.size, size, name)
            XCTAssertGreaterThan(colors(image), 12, "\(name): the widget drew nothing")
            let file = "\(name)-\(names[family]!)-\(device).png", data = try XCTUnwrap(image.pngData())
            let a = XCTAttachment(data: data, uniformTypeIdentifier: "public.png")
            a.name = file; a.lifetime = .keepAlways
            add(a)
            if let dir = ProcessInfo.processInfo.environment["SHOTS_DIR"] {
                try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
                try data.write(to: URL(fileURLWithPath: dir).appendingPathComponent(file))
            }
        }
    }

    /// How many different colors a sample of the picture has (an empty card has only its gradient).
    private func colors(_ i: UIImage) -> Int {
        guard let cg = i.cgImage else { return 0 }
        let n = 64
        var px = [UInt8](repeating: 0, count: n * n * 4)
        px.withUnsafeMutableBytes { buf in
            let c = CGContext(data: buf.baseAddress, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            c?.draw(cg, in: CGRect(x: 0, y: 0, width: n, height: n))
        }
        var seen = Set<Int>()
        for i in 0..<(n * n) {
            let r = Int(px[i * 4]) / 8, g = Int(px[i * 4 + 1]) / 8, b = Int(px[i * 4 + 2]) / 8
            seen.insert(r * 1024 + g * 32 + b)
        }
        return seen.count
    }

    private let all: [WidgetFamily] = [.systemSmall, .systemMedium, .systemLarge]
    private var logged: [String: Any] { ["queue": [["key": "wc|pc", "at": now.timeIntervalSince1970 * 1000 - 60000, "date": Day.string(now)]], "armed": "gear|pc|canister filter", "armedAt": now.timeIntervalSince1970] }

    func testToday() throws {
        for f in all {
            try draw("today-pro", f, TodayView(m: moment()))
            try draw("today-free", f, TodayView(m: moment(pro: false)))
            try draw("today-taps", f, TodayView(m: moment(state: logged)))
            try draw("today-clear", f, TodayView(m: moment(rows: false)))
            try draw("today-bigtext", f, TodayView(m: moment()), type: .xxxLarge)
            try draw("today-tinted", f, TodayView(m: moment()), mode: .accented)
        }
        try draw("today-setup", .systemSmall, TodayView(m: moment(file: false)))
        try draw("today-newday", .systemMedium, TodayView(m: moment(plus: 1)))
    }

    func testNextUp() throws {
        for f in [WidgetFamily.systemSmall, .systemMedium] {
            try draw("nextup-pro", f, NextUpView(m: moment()))
            try draw("nextup-free", f, NextUpView(m: moment(pro: false)))
            try draw("nextup-armed", f, NextUpView(m: moment(state: ["armed": "wc|pc", "armedAt": now.timeIntervalSince1970])))
            try draw("nextup-logged", f, NextUpView(m: moment(state: ["queue": [["key": "wc|pc", "at": now.timeIntervalSince1970 * 1000, "date": Day.string(now)]]])))
            try draw("nextup-clear", f, NextUpView(m: moment(rows: false)))
            try draw("nextup-bigtext", f, NextUpView(m: moment()), type: .xxxLarge)
            try draw("nextup-tinted", f, NextUpView(m: moment()), mode: .accented)
        }
    }

    func testTank() throws {
        for f in all {
            try draw("tank-photo", f, TankView(m: moment()))
            try draw("tank-nophoto", f, TankView(m: moment(photo: false)))
            try draw("tank-calm", f, TankView(m: moment(tank: "sr")))
            try draw("tank-free", f, TankView(m: moment(pro: false)))
            try draw("tank-bigtext", f, TankView(m: moment()), type: .xxxLarge)
            try draw("tank-tinted", f, TankView(m: moment(photo: false)), mode: .accented)
        }
        try draw("tank-gone", .systemSmall, TankView(m: moment(tank: "x")))
    }

    func testWater() throws {
        for f in all {
            try draw("water-pro", f, WaterView(m: moment()))
            try draw("water-free", f, WaterView(m: moment(pro: false)))
            try draw("water-good", f, WaterView(m: moment(tank: "sr")))
            try draw("water-notests", f, WaterView(m: moment(tank: "qt")))
            try draw("water-bigtext", f, WaterView(m: moment()), type: .xxxLarge)
            try draw("water-tinted", f, WaterView(m: moment()), mode: .accented)
        }
    }

    func testEveryIconDraws() {
        for i in [Icon.wc, .feed, .gear, .dose, .test, .treat, .quar, .task, .mark, .falling, .rising, .swing, .alert, .bulb, .refresh] {
            let b = PathData.path(i.rawValue).boundingRect
            XCTAssertGreaterThan(b.width, 6, i.rawValue); XCTAssertGreaterThan(b.height, 6, i.rawValue)
            XCTAssertTrue(CGRect(x: -0.5, y: -0.5, width: 25, height: 25).contains(b), "\(i.rawValue): \(b)")
        }
    }
}
