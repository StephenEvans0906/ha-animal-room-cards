import XCTest

/// Siphon on an iPhone simulator, with made-up tanks: the four tabs, + Log to the water change form in one tap, the safe
/// areas around the Dynamic Island, bigger text, and the real widgets on the real home screen (added, then tapped).
final class SiphonUITests: XCTestCase {
    private var app: XCUIApplication!
    private let env = ProcessInfo.processInfo.environment

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        for k in ["SIPHON_SEED", "SIPHON_SEED_JS"] { if let v = env[k] { app.launchEnvironment[k] = v } }
    }

    /// Put away as a person would (home first), so the next start doesn't think Siphon crashed.
    override func tearDown() { XCUIDevice.shared.orientation = .portrait; XCUIDevice.shared.press(.home); sleep(1); app.terminate() }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways
        add(a)
        guard let dir = env["SHOTS_DIR"] else { return }
        try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: dir).appendingPathComponent("\(name).png"))
    }

    private var web: XCUIElement { app.webViews.firstMatch }
    /// Something on the page by its label (exact, or how it starts).
    private func on(_ label: String, starts: Bool = false) -> XCUIElement {
        web.descendants(matching: .any).matching(NSPredicate(format: starts ? "label BEGINSWITH %@" : "label == %@", label)).firstMatch
    }
    private func tap(_ label: String, starts: Bool = false, _ line: UInt = #line) {
        let e = on(label, starts: starts)
        XCTAssertTrue(e.waitForExistence(timeout: 20), "no \(label)\n\(app.debugDescription.prefix(6000))", line: line)
        e.tap()
    }
    private func start(_ args: [String] = []) {
        app.launchArguments = args
        app.launch()
        XCTAssertTrue(on("Planted Community", starts: true).waitForExistence(timeout: 60), "the tanks never showed\n\(app.debugDescription.prefix(6000))")
        let skip = on("Skip"); if skip.waitForExistence(timeout: 3) { skip.tap() } // Quick Tips
        sleep(3) // (photos)
    }

    func test1Tabs() {
        start()
        shot("app-1-tanks")
        // nothing sits under the Dynamic Island or the home indicator
        let screen = app.windows.firstMatch.frame, tab = on("Money")
        XCTAssertTrue(tab.waitForExistence(timeout: 10))
        XCTAssertLessThanOrEqual(tab.frame.maxY, screen.maxY - 20, "the bottom bar clears the home indicator")
        XCTAssertGreaterThan(tab.frame.minY, screen.height * 0.8, "the bottom bar is at the bottom")
        tap("Today", starts: true); sleep(1); shot("app-2-today")
        tap("Money"); sleep(1); shot("app-3-money")
        tap("More"); sleep(1)
        XCTAssertTrue(on("Backup & Restore", starts: true).waitForExistence(timeout: 10))
        shot("app-4-more")
        tap("Backup & Restore", starts: true); sleep(1)
        XCTAssertTrue(on("iCloud Backup").waitForExistence(timeout: 10), "says what backs this iPhone up")
        shot("app-5-backup")
        XCTAssertFalse(on("Android", starts: true).exists)
        XCTAssertFalse(on("Siphon closed unexpectedly", starts: true).exists)
    }

    func test2LogWaterChange() {
        start()
        tap("Log Something"); sleep(1)
        shot("app-6-log-sheet")
        tap("Water Change"); sleep(1)
        XCTAssertTrue(on("Percent Changed", starts: true).waitForExistence(timeout: 10), "one tap opened the form\n\(app.debugDescription.prefix(9000))")
        XCTAssertFalse(on("Quick Tips", starts: true).exists)
        shot("app-7-water-change")
        XCTAssertFalse(app.buttons["Berried"].exists, "the menu isn't open over the form")
    }

    func test3BigText() {
        start(["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"])
        shot("app-8-bigtext-tanks")
        tap("Today", starts: true); sleep(1); shot("app-9-bigtext-today")
    }

    func test4Landscape() {
        start()
        XCUIDevice.shared.orientation = .landscapeLeft; sleep(2)
        shot("app-10-landscape")
        XCUIDevice.shared.orientation = .portrait
    }

    /// The widget from the real gallery onto the real home screen. iOS's own screens change between versions, so a gallery
    /// that can't be driven is reported as skipped; a widget that shows and doesn't work fails.
    func test5WidgetOnHomeScreen() throws {
        start()
        sleep(4) // (the app writes the widget's data a moment after it opens)
        XCUIDevice.shared.press(.home)
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        sleep(2)
        home.swipeLeft(); sleep(1) // a page with free room
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6)).press(forDuration: 2.5)
        let edit = home.buttons["Edit"].firstMatch
        guard edit.waitForExistence(timeout: 8) else { shot("home-0-noedit"); throw XCTSkip("the home screen didn't go into editing\n\(home.debugDescription.prefix(4000))") }
        edit.tap()
        let add = home.buttons["Add Widget"].firstMatch
        guard add.waitForExistence(timeout: 5) else { shot("home-0-nomenu"); throw XCTSkip("no Add Widget\n\(home.debugDescription.prefix(4000))") }
        add.tap()
        let search = home.searchFields.firstMatch
        guard search.waitForExistence(timeout: 15) else { shot("home-0-nosearch"); throw XCTSkip("no gallery search\n\(home.debugDescription.prefix(4000))") }
        search.tap(); search.typeText("Siphon"); sleep(2)
        shot("home-1-gallery")
        let found = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Siphon' AND elementType != 49 AND elementType != 45")).allElementsBoundByIndex.last { $0.isHittable }
        guard let found else { throw XCTSkip("Siphon isn't listed\n\(home.debugDescription.prefix(6000))") }
        found.tap(); sleep(2)
        home.swipeLeft(); sleep(1) // the medium size
        shot("home-2-sizes")
        let put = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).firstMatch
        guard put.waitForExistence(timeout: 8) else { throw XCTSkip("no Add Widget button\n\(home.debugDescription.prefix(6000))") }
        put.tap(); sleep(2)
        let done = home.buttons["Done"].firstMatch; if done.exists { done.tap() } else { XCUIDevice.shared.press(.home) }
        sleep(4)
        shot("home-3-widget")
        let row = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Tap twice to log'")).firstMatch
        guard row.waitForExistence(timeout: 15) else { throw XCTSkip("no row on the widget\n\(home.debugDescription.prefix(8000))") }
        let armed = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Tap again to log'")).firstMatch
        let logged = home.buttons.matching(NSPredicate(format: "label CONTAINS 'logged. Tap to undo'")).firstMatch
        // the same spot on the screen each time: the row's words change after a tap, so it can't be looked up by them
        let f = row.frame, spot = home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
        // once for the picture: asked, then left alone, the row goes back by itself
        spot.tap()
        XCTAssertTrue(armed.waitForExistence(timeout: 5), "the first tap asks")
        shot("home-4-armed"); usleep(700_000); shot("home-4-armed-b")
        XCTAssertTrue(armed.waitForNonExistence(timeout: 20), "it stops asking after a few seconds")
        // then for real: tap, see it ask, tap again within its 5 seconds (a slow simulator may need another go)
        for _ in 1...3 where !logged.exists {
            spot.tap()
            guard armed.waitForExistence(timeout: 5) else { continue }
            spot.tap()
            if logged.waitForExistence(timeout: 6) { break }
            _ = armed.waitForNonExistence(timeout: 10)
        }
        XCTAssertTrue(logged.exists, "the second tap logs it\n\(home.buttons.allElementsBoundByIndex.map(\.label))")
        sleep(1); shot("home-5-logged")
        app.activate()
        XCTAssertTrue(app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Logged From Widget'")).firstMatch.waitForExistence(timeout: 20), "Siphon logs it when it opens")
        shot("app-11-logged-from-widget")
    }

    /// The App Store's pictures (app/ios/scripts/store.sh only): store-page.js sets each screen up in the page and says when it is
    /// ready through a file in the pictures' folder; this takes the picture and answers the same way.
    func test6StorePictures() throws {
        guard env["SIPHON_STORE"] == "1", let dir = env["SHOTS_DIR"] else { throw XCTSkip("only for the App Store pictures") }
        let fm = FileManager.default, at = { (n: String) in URL(fileURLWithPath: dir).appendingPathComponent(n) }
        try fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
        app.launch()
        for name in ["pro-sheet", "1-tanks", "2-tank", "4-today", "5-log-several", "6-share", "7-will-it-fit", "8-money"] {
            let end = Date().addingTimeInterval(120)
            while !fm.fileExists(atPath: at("ready-\(name)").path) {
                if let why = try? String(contentsOf: at("failed"), encoding: .utf8) { shot("failed"); XCTFail("the page couldn't set up \(why)"); return }
                if Date() > end { shot("late-\(name)"); XCTFail("\(name) was never ready"); return }
                usleep(300_000)
            }
            usleep(500_000)
            shot(name)
            try Data("ok".utf8).write(to: at("go-\(name)"))
        }
    }

    /// The screen sweep (app/ios/scripts/sweep.sh only): sweep-page.js sets up every screen and sheet in turn and writes
    /// ready-<n> ({name, tap}); for a form it names a spot to tap, so iOS opens its real keyboard over the page. SIPHON_SWEEP_TEXT
    /// is the text size (Settings › Accessibility › Larger Text), SIPHON_SWEEP_TAG goes in front of each picture's name.
    func test7Sweep() throws {
        guard let dir = env["SIPHON_SWEEP_DIR"] else { throw XCTSkip("only for the screen sweep") }
        let fm = FileManager.default, at = { (n: String) in URL(fileURLWithPath: dir).appendingPathComponent(n) }
        let tag = env["SIPHON_SWEEP_TAG"] ?? "sweep"
        try fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
        if let t = env["SIPHON_SWEEP_TEXT"], !t.isEmpty { app.launchArguments = ["-UIPreferredContentSizeCategoryName", t] }
        app.launch()
        for n in 0..<200 {
            let end = Date().addingTimeInterval(n == 0 ? 150 : 60)
            while !fm.fileExists(atPath: at("ready-\(n)").path) {
                if fm.fileExists(atPath: at("done").path) { return }
                if let why = try? String(contentsOf: at("failed"), encoding: .utf8) { shot("\(tag)-failed"); XCTFail("the page stopped: \(why)"); return }
                if Date() > end { shot("\(tag)-late-\(n)"); XCTFail("scene \(n) was never ready"); return }
                usleep(250_000)
            }
            usleep(300_000)
            let info = (try? JSONSerialization.jsonObject(with: Data(contentsOf: at("ready-\(n)")))) as? [String: Any] ?? [:]
            let name = info["name"] as? String ?? "scene"
            var note = ""
            if let p = info["tap"] as? [Double], p.count == 2 {
                let f = web.frame
                app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.minX + p[0], dy: f.minY + p[1])).tap()
                let kb = app.keyboards.firstMatch
                note = kb.waitForExistence(timeout: 4) ? "keyboard \(Int(kb.frame.minY))" : "no keyboard"
                sleep(1)
            }
            shot(String(format: "%@-%02d-%@", tag, n, name))
            try Data(note.utf8).write(to: at("kb-\(n)"))
            try Data("ok".utf8).write(to: at("go-\(n)"))
        }
    }

    /// The App Store's app preview (app/ios/scripts/preview.sh only): preview-page.js walks through Siphon while preview.sh records
    /// the screen; this puts the widget on the home screen beforehand (off camera), starts and stops the recording through files
    /// in the folder (rec-start, recording, rec-stop), and does the home screen part on camera: the widget logs a task.
    func test7StorePreview() throws {
        guard env["SIPHON_PREVIEW"] == "1", let dir = env["SHOTS_DIR"] else { throw XCTSkip("only for the App Store preview") }
        let fm = FileManager.default, at = { (n: String) in URL(fileURLWithPath: dir).appendingPathComponent(n) }
        try fm.createDirectory(atPath: dir, withIntermediateDirectories: true)
        func until(_ name: String, _ secs: Double = 240) -> Bool {
            let end = Date().addingTimeInterval(secs)
            while !fm.fileExists(atPath: at(name).path) {
                if let why = try? String(contentsOf: at("failed"), encoding: .utf8) { shot("failed"); XCTFail("the page couldn't go on: \(why)"); return false }
                if Date() > end { shot("late-\(name)"); XCTFail("never \(name)"); return false }
                usleep(100_000)
            }
            return true
        }
        let go = { (n: String) in try? Data("ok".utf8).write(to: at("go-\(n)")) }
        app.launch()
        guard until("ready-setup") else { return }
        sleep(3) // (the app writes the widget's data a moment after it opens)
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCUIDevice.shared.press(.home); sleep(2) // (a new simulator has one page, with room below its apps: no swipe, which would open the App Library)
        var widget = false
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6)).press(forDuration: 2.5)
        if home.buttons["Edit"].firstMatch.waitForExistence(timeout: 8) {
            home.buttons["Edit"].firstMatch.tap()
            if home.buttons["Add Widget"].firstMatch.waitForExistence(timeout: 5) {
                home.buttons["Add Widget"].firstMatch.tap()
                let search = home.searchFields.firstMatch
                if search.waitForExistence(timeout: 15) {
                    search.tap(); search.typeText("Siphon"); sleep(2)
                    if let found = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Siphon' AND elementType != 49 AND elementType != 45")).allElementsBoundByIndex.last(where: { $0.isHittable }) {
                        found.tap(); sleep(2)
                        home.swipeLeft(); sleep(1) // the medium size
                        let put = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).firstMatch
                        if put.waitForExistence(timeout: 8) { put.tap(); sleep(2); widget = true }
                    }
                }
            }
        }
        let done = home.buttons["Done"].firstMatch; if done.exists { done.tap() } else { XCUIDevice.shared.press(.home) }
        sleep(3); shot("preview-0-widget")
        app.activate(); sleep(2)
        go("setup")
        guard until("ready-rec") else { return }
        try Data("ok".utf8).write(to: at("rec-start"))
        guard until("recording", 30) else { return }
        sleep(1) // (the recorder's first frames)
        go("rec")
        guard until("ready-home") else { return }
        XCUIDevice.shared.press(.home); sleep(2)
        let row = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Tap twice to log'")).firstMatch
        if widget, row.waitForExistence(timeout: 5) {
            let logged = home.buttons.matching(NSPredicate(format: "label CONTAINS 'logged. Tap to undo'")).firstMatch
            let f = row.frame, spot = home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
            sleep(1); spot.tap(); usleep(1_300_000); spot.tap()
            _ = logged.waitForExistence(timeout: 6); sleep(2)
        } else { try? Data("no widget".utf8).write(to: at("no-widget")); sleep(1) }
        app.activate()
        go("home")
        guard until("ready-done", 120) else { return }
        usleep(500_000)
        try Data("ok".utf8).write(to: at("rec-stop"))
        sleep(3)
    }
}
