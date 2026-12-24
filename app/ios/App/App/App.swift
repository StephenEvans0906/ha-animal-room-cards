import Capacitor
import SwiftUI

@main
struct SiphonApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(SiphonViewController.background).ignoresSafeArea() // never a white edge or flash behind the page
                CapacitorView().ignoresSafeArea()
            }
            .onOpenURL { url in
                // a tap on a widget; every other link goes to the page as before
                if let g = Goto(url: url) { g.leave() } else { SceneDelegateProxy.shared.handle(openURL: url) }
            }
            .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { SceneDelegateProxy.shared.handle(userActivity: $0) }
        }
    }
}
