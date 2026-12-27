import Capacitor
import MessageUI
import Photos
import StoreKit
import UIKit
import UserNotifications
import WidgetKit

// The iPhone side of Siphon's own plugins: the same names, methods and answers as the Android ones
// (app/android/.../Siphon*Plugin.java), so app/www calls them the same way on both.

/// window.Capacitor.Plugins.SiphonWidget
@objc(SiphonWidgetPlugin)
final class SiphonWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SiphonWidgetPlugin", jsName = "SiphonWidget"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeQueue", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "putBack", returnType: CAPPluginReturnPromise),
    ]
    private var watch: NSObjectProtocol?

    override func load() {
        // a widget or a notification asked for a place while the app was starting or already open: the web side looks again
        watch = NotificationCenter.default.addObserver(forName: .siphonOpen, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("widgetOpen", data: ["ok": true], retainUntilConsumed: true)
        }
    }
    deinit { if let watch { NotificationCenter.default.removeObserver(watch) } }

    /// The app wrote widget/widget.json: copy it to the shared folder and draw every widget again.
    @objc func refresh(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            do {
                let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
                try SiphonStore.shared.copyIn(from: docs.appendingPathComponent("widget", isDirectory: true))
                WidgetCenter.shared.reloadAllTimelines()
                call.resolve(["ok": true])
            } catch { call.reject("Couldn't update the widget: \(error.localizedDescription)") }
        }
    }

    /// Hands over (and clears) the rows logged on a widget or a reminder, and what Siphon should open on.
    @objc func takeQueue(_ call: CAPPluginCall) {
        do {
            let r = try SiphonStore.shared.handOver()
            call.resolve(["queue": json(r.queue) ?? "[]", "open": r.open.flatMap(json) ?? ""])
        } catch { call.reject("Couldn't read the widget's taps: \(error.localizedDescription)") }
    }

    /// Rows the app couldn't save: they stay logged on the widget and are tried again next time.
    @objc func putBack(_ call: CAPPluginCall) {
        do {
            let rows = (try JSONSerialization.jsonObject(with: Data((call.getString("queue") ?? "[]").utf8))) as? [[String: Any]] ?? []
            try SiphonStore.shared.putBack(rows)
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve(["ok": true])
        } catch { call.reject("Couldn't keep the widget's taps: \(error.localizedDescription)") }
    }
}

private func json(_ v: Any) -> String? { (try? JSONSerialization.data(withJSONObject: v)).flatMap { String(data: $0, encoding: .utf8) } }

/// window.Capacitor.Plugins.SiphonReminders
@objc(SiphonRemindersPlugin)
final class SiphonRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SiphonRemindersPlugin", jsName = "SiphonReminders"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]
    private var watch: NSObjectProtocol?

    override func load() {
        watch = NotificationCenter.default.addObserver(forName: .siphonQueued, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("reminderQueued", data: ["undoMs": SiphonNotifications.loggedSeconds * 1000])
        }
    }
    deinit { if let watch { NotificationCenter.default.removeObserver(watch) } }

    private func answer(_ next: Date?) async -> [String: Any] {
        let s = await UNUserNotificationCenter.current().notificationSettings()
        let on = [.authorized, .provisional, .ephemeral].contains(s.authorizationStatus) && !(s.alertSetting == .disabled && s.notificationCenterSetting == .disabled && s.lockScreenSetting == .disabled)
        return ["ok": true, "enabled": on, "exact": true, "next": next.map { ($0.timeIntervalSince1970 * 1000).rounded() } ?? 0]
    }

    @objc func set(_ call: CAPPluginCall) {
        let text = call.getString("plan") ?? "{}"
        Task {
            do {
                guard let plan = SiphonStore.object(Data(text.utf8)) else { throw CocoaError(.fileReadCorruptFile) }
                try SiphonStore.shared.change { s in
                    s.plan = plan
                    if (plan["pro"] as? NSNumber)?.boolValue != true { s.snoozes = [] }
                    else { let now = Date().timeIntervalSince1970 * 1000; s.snoozes.removeAll { (($0["at"] as? NSNumber)?.doubleValue ?? 0) <= now } }
                }
                call.resolve(await self.answer(await ReminderSchedule.rebuild()))
            } catch { call.reject("Couldn't set the reminders: \(error.localizedDescription)") }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        Task {
            let s = SiphonStore.shared.state()
            call.resolve(await self.answer(ReminderSchedule.items(plan: s.plan, state: s, now: Date()).map(\.at).min()))
        }
    }

    @objc func test(_ call: CAPPluginCall) {
        Task {
            do { try await SiphonNotifications.test(after: 5); call.resolve(["ok": true]) } catch { call.reject("Couldn't send a test reminder: \(error.localizedDescription)") }
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let u = URL(string: UIApplication.openNotificationSettingsURLString) else { call.reject("Couldn't open Settings"); return }
            UIApplication.shared.open(u) { ok in if ok { call.resolve(["ok": true]) } else { call.reject("Couldn't open Settings") } }
        }
    }
}

/// window.Capacitor.Plugins.SiphonPhotos: Save To Photos (the whole picture, add-only permission), and Save PDF (Files)
@objc(SiphonPhotosPlugin)
final class SiphonPhotosPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "SiphonPhotosPlugin", jsName = "SiphonPhotos"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)]
    private var saving: CAPPluginCall?

    @objc func save(_ call: CAPPluginCall) {
        guard let text = call.getString("data"), let data = Data(base64Encoded: text, options: .ignoreUnknownCharacters), !data.isEmpty else { call.reject("The Image Came Out Empty"); return }
        let name = (call.getString("name") ?? "siphon-tank.png").replacingOccurrences(of: "/", with: "-")
        if call.getString("mime") == "application/pdf" { savePdf(data, name, call) } else { savePhoto(data, name, call) }
    }

    private func savePhoto(_ data: Data, _ name: String, _ call: CAPPluginCall) {
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else { call.reject("Siphon isn't allowed to add photos. Turn it on in Settings › Privacy & Security › Photos, or use Share"); return }
            PHPhotoLibrary.shared().performChanges({
                let o = PHAssetResourceCreationOptions()
                o.originalFilename = name
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: o) // (the file as it is: never resized or cropped)
            }) { ok, error in
                if ok { call.resolve(["uri": name]) } else { call.reject(error?.localizedDescription ?? "Photos Didn't Take The File") }
            }
        }
    }

    private func savePdf(_ data: Data, _ name: String, _ call: CAPPluginCall) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try data.write(to: file, options: .atomic) } catch { call.reject("Couldn't Save The PDF"); return }
        DispatchQueue.main.async {
            guard self.saving == nil, let vc = self.bridge?.viewController else { call.reject("Files is already open"); return }
            self.saving = call
            let p = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            p.delegate = self
            vc.present(p, animated: true)
        }
    }

    func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { saving?.resolve(["uri": urls.first?.lastPathComponent ?? ""]); saving = nil }
    func documentPickerWasCancelled(_ c: UIDocumentPickerViewController) { saving?.reject("cancelled"); saving = nil }
}

/// window.Capacitor.Plugins.SiphonReview: Apple's own rating card (app.js decides when, iOS decides whether it shows)
@objc(SiphonReviewPlugin)
final class SiphonReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SiphonReviewPlugin", jsName = "SiphonReview"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "installedAt", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openListing", returnType: CAPPluginReturnPromise),
    ]

    /// The app's number in the App Store (Info.plist SiphonAppStoreID, 6851736963, set in the project; ios.yml can override it).
    private var storeId: String? {
        let s = Bundle.main.object(forInfoDictionaryKey: "SiphonAppStoreID") as? String ?? ""
        return s.isEmpty || !s.allSatisfy(\.isNumber) ? nil : s
    }

    @objc func installedAt(_ call: CAPPluginCall) {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let made = (try? FileManager.default.attributesOfItem(atPath: docs.path))?[.creationDate] as? Date ?? Date()
        call.resolve(["firstInstall": (made.timeIntervalSince1970 * 1000).rounded(), "listing": storeId != nil])
    }

    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { call.resolve(["launched": false, "error": "no window"]); return }
            if #available(iOS 18.0, *) { AppStore.requestReview(in: scene) } else { SKStoreReviewController.requestReview(in: scene) }
            call.resolve(["launched": true])
        }
    }

    @objc func openListing(_ call: CAPPluginCall) {
        guard let id = storeId, let u = URL(string: "https://apps.apple.com/app/id\(id)?action=write-review") else { call.reject("Siphon isn't in the App Store yet"); return }
        DispatchQueue.main.async { UIApplication.shared.open(u) { ok in if ok { call.resolve(["via": "store"]) } else { call.reject("No app can open the App Store") } } }
    }
}

/// window.Capacitor.Plugins.SiphonProblems: Report A Problem. Sends nothing itself: the person reads the draft and sends it.
@objc(SiphonProblemsPlugin)
final class SiphonProblemsPlugin: CAPPlugin, CAPBridgedPlugin, MFMailComposeViewControllerDelegate {
    let identifier = "SiphonProblemsPlugin", jsName = "SiphonProblems"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeCrash", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "email", returnType: CAPPluginReturnPromise),
    ]

    @objc func info(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["os": "iOS", "android": UIDevice.current.systemVersion, "sdk": "", "model": SiphonCrash.model()]) }
    }

    @objc func takeCrash(_ call: CAPPluginCall) {
        let text = (try? String(contentsOf: SiphonCrash.file, encoding: .utf8)) ?? ""
        try? FileManager.default.removeItem(at: SiphonCrash.file)
        call.resolve(text.isEmpty ? [:] : ["crash": text])
    }

    @objc func email(_ call: CAPPluginCall) {
        let to = call.getString("to") ?? "", subject = call.getString("subject") ?? "Siphon Problem Report", body = call.getString("body") ?? ""
        let path = call.getString("path") ?? ""
        DispatchQueue.main.async {
            if MFMailComposeViewController.canSendMail(), let vc = self.bridge?.viewController {
                let m = MFMailComposeViewController()
                m.mailComposeDelegate = self
                m.setToRecipients(to.isEmpty ? [] : [to]); m.setSubject(subject); m.setMessageBody(body, isHTML: false)
                // only a file in the app's own cache (where the report was just written) can be attached
                let file = (path.hasPrefix("file:") ? URL(string: path) : URL(fileURLWithPath: path))?.resolvingSymlinksInPath()
                let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].resolvingSymlinksInPath()
                if let file, !path.isEmpty, file.path.hasPrefix(cache.path + "/"), let d = try? Data(contentsOf: file) { m.addAttachmentData(d, mimeType: "text/plain", fileName: file.lastPathComponent) }
                vc.present(m, animated: true) { call.resolve() }
                return
            }
            var c = URLComponents()
            c.scheme = "mailto"; c.path = to
            c.queryItems = [URLQueryItem(name: "subject", value: subject), URLQueryItem(name: "body", value: body)]
            guard let u = c.url else { call.reject("Couldn't Open An Email App"); return }
            UIApplication.shared.open(u) { ok in if ok { call.resolve() } else { call.reject("No Email App On This iPhone") } }
        }
    }

    func mailComposeController(_ c: MFMailComposeViewController, didFinishWith r: MFMailComposeResult, error: Error?) { c.dismiss(animated: true) }
}
