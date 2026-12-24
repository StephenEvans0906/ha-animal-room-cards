package io.github.stephenevans0906.fishroom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Alarms don't survive a restart, an app update or a clock change: set the reminder alarm again from the saved plan
 * (a reminder missed while the phone was off still comes the same day). After a time-zone change the day's time is read
 * again in the new zone (SiphonReminders.at): a 9:00 AM reminder stays at 9:00 AM where the phone is now.
 */
public class ReminderBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (a == null) return;
        switch (a) {
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.intent.action.QUICKBOOT_POWERON": // (some phones' fast boot instead of BOOT_COMPLETED)
            case "com.htc.intent.action.QUICKBOOT_POWERON":
                try { SiphonReminders.fire(ctx); } catch (Exception e) { /* the app sets it again when it opens */ }
                break;
            default:
                break;
        }
    }
}
