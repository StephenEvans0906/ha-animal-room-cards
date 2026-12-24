import UIKit

// SwiftUI owns the window, and a scene delegate that implements scene(_:openURLContexts:) would take URL delivery away
// from App.swift's .onOpenURL, so this never does. It holds what SwiftUI does not surface: the Home Screen quick actions
// (Info.plist UIApplicationShortcutItems; tests 880-889). Each leaves the widget's open note, which the app reads.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    /// Siphon started from a quick action.
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        if let item = connectionOptions.shortcutItem { _ = QuickAction.run(item) }
    }

    /// A quick action while Siphon was in the background.
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        completionHandler(QuickAction.run(shortcutItem))
    }
}

/// "app.siphon.wc" and the like: the kind after the last dot.
enum QuickAction {
    static func kind(_ type: String) -> String? {
        guard type.hasPrefix("app.siphon."), let k = type.split(separator: ".").last.map(String.init), Goto.shortcutKinds.contains(k) else { return nil }
        return k
    }

    static func run(_ item: UIApplicationShortcutItem) -> Bool {
        guard let k = kind(item.type) else { return false }
        Goto.shortcut(k, tank: "").leave()
        return true
    }
}
