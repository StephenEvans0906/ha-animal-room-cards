import Capacitor
import SwiftUI
import WebKit

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SiphonViewController { SiphonViewController() }
    func updateUIViewController(_ vc: SiphonViewController, context: Context) {}
}

/// Siphon's page. Registers the app's own plugins, and tells the page two things about this iPhone, as MainActivity does
/// on Android: the safe areas (Dynamic Island, home indicator) as --sat / --sab / --sal / --sar, and the text size chosen
/// in Settings.
final class SiphonViewController: CAPBridgeViewController {
    static let background = UIColor(red: 0x0B / 255, green: 0x1A / 255, blue: 0x1F / 255, alpha: 1)
    private var loading: NSKeyValueObservation?

    override func capacitorDidLoad() {
        for p in [SiphonWidgetPlugin(), SiphonRemindersPlugin(), SiphonPhotosPlugin(), SiphonReviewPlugin(), SiphonProblemsPlugin()] as [CAPPlugin] { bridge?.registerPluginInstance(p) }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = SiphonViewController.background
        webView?.isOpaque = false // (the dark window shows through until the page has drawn)
        webView?.backgroundColor = SiphonViewController.background
        webView?.scrollView.backgroundColor = SiphonViewController.background
        loading = webView?.observe(\.isLoading) { [weak self] w, _ in 
            DispatchQueue.main.async {
                guard !w.isLoading else { return }
                self?.tellPage()
                #if DEBUG
                SiphonSeed.page(w)
                #endif
            }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(tellPage), name: UIContentSizeCategory.didChangeNotification, object: nil)
    }

    override func viewSafeAreaInsetsDidChange() { super.viewSafeAreaInsetsDidChange(); tellPage() }
    override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); tellPage() }

    private var told = ""

    @objc private func tellPage() {
        guard let w = webView else { return }
        let i = view.window?.safeAreaInsets ?? view.safeAreaInsets
        let n = [i.top, i.bottom, i.left, i.right].map { Int($0.rounded(.up)) }
        let js = """
        (function(){window.__siphonInsets={t:\(n[0]),b:\(n[1]),l:\(n[2]),r:\(n[3])};var put=function(){var d=document.documentElement;if(!d)return false;var i=window.__siphonInsets,s=d.style;\
        s.setProperty('--sat',i.t+'px');s.setProperty('--sab',i.b+'px');s.setProperty('--sal',i.l+'px');s.setProperty('--sar',i.r+'px');s.webkitTextSizeAdjust='\(textPercent())%';\
        window.dispatchEvent(new Event('siphon-insets'));window.dispatchEvent(new Event('resize'));return true;};if(!put())document.addEventListener('DOMContentLoaded',put,{once:true});})();
        """
        let key = js + (w.isLoading ? "" : w.url?.absoluteString ?? "")
        if key == told { return }
        told = key
        w.evaluateJavaScript(js)
    }

    /// Settings › Accessibility › Text Size, as the share of the usual size the page's text gets (Android's WebView does the
    /// same with its own setting). The largest sizes stop at 150%, where the layouts still hold.
    private func textPercent() -> Int {
        switch traitCollection.preferredContentSizeCategory {
        case .extraSmall: return 88
        case .small: return 92
        case .medium: return 96
        case .extraLarge: return 110
        case .extraExtraLarge: return 120
        case .extraExtraExtraLarge: return 130
        case .accessibilityMedium: return 140
        case .accessibilityLarge, .accessibilityExtraLarge, .accessibilityExtraExtraLarge, .accessibilityExtraExtraExtraLarge: return 150
        default: return 100
        }
    }
}
