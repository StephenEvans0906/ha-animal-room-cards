package app.onemoretank.reptileroom;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import com.capacitorjs.plugins.localnotifications.LocalNotificationRestoreReceiver;
import com.capacitorjs.plugins.localnotifications.TimedNotificationPublisher;

import org.json.JSONObject;

import java.util.Map;
import java.util.TimeZone;

/**
 * Travel: @capacitor/local-notifications sets each daily reminder for a fixed instant, so after a time-zone change it
 * would still come at home time until the app is opened again (it plans on every resume). On TIMEZONE_CHANGED /
 * TIME_SET this moves every saved reminder to its clock time where the phone is now (ReminderZone.moved, from
 * extra.wall), drops one whose time has already passed here, and has the plugin set its alarms again from its own store
 * (LocalNotificationRestoreReceiver, as after a restart). Siphon does the same with its own reminders
 * (ReminderBootReceiver). Kept identical in Corkbark and Leaflitter (only the package line differs).
 */
public class ReminderZoneReceiver extends BroadcastReceiver {
    /** where the plugin keeps the reminders it has scheduled (NotificationStorage) */
    static final String STORE = "NOTIFICATION_STORE";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (!Intent.ACTION_TIMEZONE_CHANGED.equals(a) && !Intent.ACTION_TIME_CHANGED.equals(a)) return;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(STORE, Context.MODE_PRIVATE);
            SharedPreferences.Editor ed = sp.edit();
            long now = System.currentTimeMillis();
            TimeZone tz = TimeZone.getDefault();
            boolean changed = false;
            for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
                if (!(e.getValue() instanceof String)) continue;
                try {
                    JSONObject n = new JSONObject((String) e.getValue());
                    JSONObject s = n.optJSONObject("schedule"), x = n.optJSONObject("extra");
                    if (s == null || x == null || n.optBoolean("cancelled", false)) continue;
                    long old = ReminderZone.parseIso(s.optString("at", ""));
                    long at = ReminderZone.moved(x.optString("wall", ""), old, now, tz);
                    if (at == old) continue;
                    if (at < 0) {
                        cancelAlarm(ctx, Integer.parseInt(e.getKey()));
                        ed.remove(e.getKey());
                    } else {
                        s.put("at", ReminderZone.iso(at));
                        ed.putString(e.getKey(), n.toString());
                    }
                    changed = true;
                } catch (Exception one) { /* leave that one as it was */ }
            }
            if (!changed) return;
            ed.commit();
            new LocalNotificationRestoreReceiver().onReceive(ctx, intent);
        } catch (Exception e) { /* the app plans its reminders again when it opens */ }
    }

    /** the plugin's alarm for a reminder (same PendingIntent as its cancelTimerForNotification) */
    private static void cancelAlarm(Context ctx, int id) {
        int flags = PendingIntent.FLAG_NO_CREATE;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, id, new Intent(ctx, TimedNotificationPublisher.class), flags);
        if (pi == null) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pi);
        pi.cancel();
    }
}
