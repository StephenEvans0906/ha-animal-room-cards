package io.github.stephenevans0906.fishroom;

import android.app.Application;

/**
 * Siphon's Application: only installs the crash note (SiphonCrash) as early as possible, so a crash in the app,
 * a widget, a reminder or the nightly backup is written down on the phone before Android closes the app.
 */
public class SiphonApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try { SiphonCrash.install(this); } catch (Throwable ignored) { }
    }
}
