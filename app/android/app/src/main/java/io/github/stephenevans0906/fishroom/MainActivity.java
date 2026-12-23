package io.github.stephenevans0906.fishroom;

import android.content.res.Configuration;
import android.graphics.Color;
import android.webkit.WebView;
import android.os.Bundle;
import androidx.activity.SystemBarStyle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int densityDpi; // the density the page was laid out at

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
        densityDpi = getResources().getConfiguration().densityDpi;
        // Siphon is always dark: light status/nav icons on transparent bars, and a dark window behind them,
        // so light mode never shows a white bar above the page (Android 15+ edge-to-edge).
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        getWindow().getDecorView().setBackgroundColor(0xFF0B1A1F);
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().setBackgroundColor(0xFF0B1A1F);
    }

    // A Galaxy Fold unfolding (or the window changing size) keeps this Activity (manifest configChanges): the page must
    // be laid out again at the new size and insets, or it stays drawn at the old one.
    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        // A new density (a Galaxy Fold unfolding, or Display Size changed): Android's WebView keeps laying the page out
        // at the old one (the page drew in part of the screen with the bottom bar in the middle), so the screen is made
        // again. The page is paused first, so this is never taken for a crash.
        if (c.densityDpi != densityDpi) { densityDpi = c.densityDpi; recreate(); return; }
        if (getBridge() == null) return;
        final WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.post(() -> { wv.requestLayout(); wv.invalidate(); androidx.core.view.ViewCompat.requestApplyInsets(wv); });
    }
}
