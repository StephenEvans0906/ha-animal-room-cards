package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Google Play In-App Review (com.google.android.play:review) and the Play listing.
 * app.js decides when (Play builds only, rules in docs/playbook/DECISIONS.md); Play decides whether the card shows.
 * Nothing is sent to the developer: the review goes from Play's own card straight to Google Play.
 */
@CapacitorPlugin(name = "SiphonReview")
public class SiphonReviewPlugin extends Plugin {
    // the store listing is the Play app's, also from the test build (app.siphon.tanks.test has no listing)
    static final String LISTING_ID = "app.siphon.tanks";

    /** When this app was first installed on the phone (ms), for the "installed 7+ days" rule. */
    @PluginMethod
    public void installedAt(PluginCall call) {
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("firstInstall", pi.firstInstallTime);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Couldn't read the install date: " + e.getMessage());
        }
    }

    /**
     * Asks Play for its review card and shows it as-is. Always resolves: {launched: true} once Play's flow has
     * finished (shown or not: Play doesn't say), {launched: false, error} when Play couldn't start it. The app
     * says nothing to the person either way (Google's guidelines).
     */
    @PluginMethod
    public void requestReview(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) { call.resolve(result(false, "no activity")); return; }
        final ReviewManager manager;
        try { manager = ReviewManagerFactory.create(getContext()); }
        catch (Exception e) { call.resolve(result(false, String.valueOf(e.getMessage()))); return; }
        manager.requestReviewFlow().addOnCompleteListener(task -> {
            if (!task.isSuccessful()) {
                Exception e = task.getException();
                call.resolve(result(false, e == null ? "request failed" : String.valueOf(e.getMessage())));
                return;
            }
            ReviewInfo info = task.getResult();
            Activity a = getActivity();
            if (a == null) { call.resolve(result(false, "no activity")); return; }
            manager.launchReviewFlow(a, info).addOnCompleteListener(done -> call.resolve(result(true, null)));
        });
    }

    /** Settings' "Rate Siphon On Google Play": the Play Store app (market://), else the listing on the web. */
    @PluginMethod
    public void openListing(PluginCall call) {
        Activity a = getActivity();
        if (a == null) { call.reject("The app isn't in front"); return; }
        Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + LISTING_ID));
        market.setPackage("com.android.vending");
        market.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            a.startActivity(market);
            JSObject r = new JSObject(); r.put("via", "market"); call.resolve(r);
            return;
        } catch (ActivityNotFoundException e) { /* no Play Store: the web page */ }
        Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + LISTING_ID));
        web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            a.startActivity(web);
            JSObject r = new JSObject(); r.put("via", "web"); call.resolve(r);
        } catch (ActivityNotFoundException e) {
            call.reject("No app can open Google Play or a web page");
        }
    }

    private static JSObject result(boolean launched, String error) {
        JSObject r = new JSObject();
        r.put("launched", launched);
        if (error != null) r.put("error", error);
        return r;
    }
}
