package io.github.stephenevans0906.fishroom;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The app's side of the actionable phone reminders (window.Capacitor.Plugins.SiphonReminders). */
@CapacitorPlugin(name = "SiphonReminders")
public class SiphonRemindersPlugin extends Plugin {
    static SiphonRemindersPlugin live;

    @Override
    public void load() { live = this; }

    @Override
    protected void handleOnDestroy() { if (live == this) live = null; }

    /** A Log It tapped while Siphon is running: the app takes the queue once the notification's Undo time is over. */
    static void queued() {
        SiphonRemindersPlugin p = live;
        if (p != null) try { p.notifyListeners("reminderQueued", new JSObject().put("undoMs", SiphonReminders.LOGGED_MS)); } catch (Exception e) { /* the next open logs it */ }
    }

    /** The plan (JSON text, see SiphonReminders): saved, the shade brought in line, the alarm set. */
    @PluginMethod
    public void set(PluginCall call) {
        try {
            long next = SiphonReminders.apply(getContext(), call.getString("plan", "{}"));
            call.resolve(status(getContext()).put("next", next));
        } catch (Exception e) {
            call.reject("Couldn't set the reminders: " + e.getMessage());
        }
    }

    /** Whether Android shows Siphon's notifications, whether alarms can be exact, and the next one. */
    @PluginMethod
    public void status(PluginCall call) {
        try { call.resolve(status(getContext()).put("next", SiphonReminders.arm(getContext()))); }
        catch (Exception e) { call.reject("Couldn't check the reminders: " + e.getMessage()); }
    }

    static JSObject status(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        // (the reminders' own channel turned off in Android's settings counts as off too, so the app doesn't show
        // "Next Reminder" for notifications that never appear)
        android.app.NotificationManager nm = SiphonReminders.nm(ctx);
        android.app.NotificationChannel ch = nm.getNotificationChannel(SiphonReminders.CHANNEL);
        boolean on = nm.areNotificationsEnabled() && (ch == null || ch.getImportance() != android.app.NotificationManager.IMPORTANCE_NONE);
        return new JSObject().put("ok", true).put("enabled", on).put("exact", am != null && SiphonReminders.exactOk(am));
    }

    /** Send A Test Reminder: one in 5 seconds, on the reminders' own channel. */
    @PluginMethod
    public void test(PluginCall call) {
        try { SiphonReminders.channel(getContext()); SiphonReminders.test(getContext(), 5000); call.resolve(new JSObject().put("ok", true)); }
        catch (Exception e) { call.reject("Couldn't send a test reminder: " + e.getMessage()); }
    }

    /** Android's notification settings for Siphon (for when the permission was refused). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve(new JSObject().put("ok", true));
            } catch (Exception e2) { call.reject("Couldn't open Android settings: " + e2.getMessage()); }
        }
    }
}
