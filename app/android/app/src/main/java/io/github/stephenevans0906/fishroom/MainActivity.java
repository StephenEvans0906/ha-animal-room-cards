package io.github.stephenevans0906.fishroom;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import android.webkit.WebView;
import android.os.Bundle;
import android.os.Environment;
import java.io.File;
import androidx.activity.SystemBarStyle;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.WebViewListener;
import java.util.Locale;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int densityDpi; // the density the page was laid out at
    private String insetsJs = null; // the last system insets, as the script that gives them to the page

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SiphonWidgetPlugin.class); // home screen widget: the app asks it to redraw after a change
        registerPlugin(SiphonBackupPlugin.class); // automatic backup to a folder the person picks (Google Drive or any other)
        registerPlugin(SiphonPhotosPlugin.class); // Share Tank: Save To Photos
        registerPlugin(SiphonRemindersPlugin.class); // phone reminders with Log It and Snooze
        registerPlugin(SiphonReviewPlugin.class); // Google Play In-App Review (Play builds) and the Play listing
        registerPlugin(SiphonProblemsPlugin.class); // Report A Problem: phone model, last crash note, email draft
        SiphonCrash.install(this); // (also done in SiphonApp; here too in case an older manifest starts without it)
        super.onCreate(savedInstanceState);
        clearCameraFiles(); // 📷 Take Photo: the camera app's full-size copies from earlier runs
        densityDpi = getResources().getConfiguration().densityDpi;
        SiphonShortcuts.publish(this); // long-press shortcuts on the icon: Log Water Change, Log Feeding, Log Water Test, Today
        // Siphon is always dark: light status/nav icons on transparent bars, and a dark window behind them,
        // so light mode never shows a white bar above the page (Android 15+ edge-to-edge).
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        getWindow().getDecorView().setBackgroundColor(0xFF0B1A1F);
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().setBackgroundColor(0xFF0B1A1F);
        watchInsets();
    }

    // The page draws edge to edge (Android 15+), and Android WebView's env(safe-area-inset-*) can say 0, nor does it
    // count Samsung's taskbar (a tappable element). So the real insets (system bars, display cutout, tappable elements:
    // the larger of each side), less what the WebView already sits clear of, go to the page as --sat/--sab/--sal/--sar
    // (CSS px), again on every change (fold, unfold, taskbar shown or hidden, rotation) and on every page load (a page
    // still loading gets them once its document exists).
    private void watchInsets() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView wv = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(wv, (v, insets) -> {
            final Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            final Insets tap = insets.getInsets(WindowInsetsCompat.Type.tappableElement());
            v.post(() -> sendInsets(wv, Insets.max(bars, tap)));
            return ViewCompat.onApplyWindowInsets(v, insets); // (the WebView's own handling, which env() comes from, stays)
        });
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) { if (insetsJs != null) view.evaluateJavascript(insetsJs, null); }
        });
        ViewCompat.requestApplyInsets(wv);
    }

    private void sendInsets(WebView wv, Insets in) {
        int[] at = new int[2];
        wv.getLocationInWindow(at);
        View root = wv.getRootView();
        float d = getResources().getDisplayMetrics().density;
        int top = Math.max(0, in.top - at[1]), left = Math.max(0, in.left - at[0]);
        int bottom = Math.max(0, in.bottom - (root.getHeight() - at[1] - wv.getHeight()));
        int right = Math.max(0, in.right - (root.getWidth() - at[0] - wv.getWidth()));
        insetsJs = String.format(Locale.US,
            "(function(){window.__siphonInsets={t:%d,b:%d,l:%d,r:%d};var put=function(){var d=document.documentElement;if(!d)return false;var i=window.__siphonInsets,s=d.style;s.setProperty('--sat',i.t+'px');s.setProperty('--sab',i.b+'px');s.setProperty('--sal',i.l+'px');s.setProperty('--sar',i.r+'px');window.dispatchEvent(new Event('siphon-insets'));return true;};if(!put())document.addEventListener('DOMContentLoaded',put,{once:true});})();",
            (int) Math.ceil(top / d), (int) Math.ceil(bottom / d), (int) Math.ceil(left / d), (int) Math.ceil(right / d));
        wv.evaluateJavascript(insetsJs, null);
    }

    // A Galaxy Fold unfolding (or the window changing size) keeps this Activity (manifest configChanges): the page must
    // be laid out again at the new size and insets, or it stays drawn at the old one.
    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        // A new density (a Galaxy Fold unfolding, or Display Size changed): Android's WebView keeps laying the page out
        // at the old one (the page drew in part of the screen with the bottom bar in the middle), so the screen is made
        // again. The page is paused first, so this is never taken for a crash.
        if (c.densityDpi != densityDpi) {
            densityDpi = c.densityDpi;
            // the page keeps its place and what was typed first (window.__siphonSave), then the screen is made again
            WebView w = getBridge() != null ? getBridge().getWebView() : null;
            if (w == null) { recreate(); return; }
            final boolean[] done = { false };
            Runnable go = () -> { if (!done[0]) { done[0] = true; recreate(); } };
            w.evaluateJavascript("window.__siphonSave && window.__siphonSave()", (r) -> go.run());
            w.postDelayed(go, 800); // (a page that doesn't answer doesn't hold the new screen back)
            return;
        }
        if (getBridge() == null) return;
        final WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.post(() -> { wv.requestLayout(); wv.invalidate(); androidx.core.view.ViewCompat.requestApplyInsets(wv); });
    }

    // 📷 Take Photo: Capacitor's file chooser hands the system camera app a file in Android/data/<app>/files/Pictures
    // (JPEG_<time>_*.jpg, through the FileProvider) and never deletes it. The page keeps its own resized copy, so the
    // originals go at the next start: they stay on the phone only, out of backups, and don't fill it up.
    private void clearCameraFiles() {
        try {
            File dir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
            File[] fs = dir == null ? null : dir.listFiles();
            if (fs == null) return;
            for (File x : fs) if (x.isFile() && x.getName().startsWith("JPEG_") && x.getName().endsWith(".jpg")) x.delete();
        } catch (Exception e) { /* nothing to clear */ }
    }
}
