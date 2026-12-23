package io.github.stephenevans0906.fishroom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The reminder alarm and a task notification's buttons, with the app closed or open (SiphonReminders posts them).
 * Log It: the row goes on the widget's queue, dated today, exactly as a second tap on the widget puts it there
 * (WidgetTapActivity); Siphon logs it the next time it opens (or right away when it is open), with one Undo toast.
 * A row already on the queue is never added twice. The notification says "Logged ✓ · Tap To Undo" for a few seconds;
 * a tap takes the row back off the queue (if Siphon hasn't logged it yet) and the task comes back with its buttons.
 */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (a == null) return;
        try {
            if (SiphonReminders.ACTION_ALARM.equals(a)) { SiphonReminders.fire(ctx); return; }
            if (SiphonReminders.ACTION_TEST.equals(a)) { SiphonReminders.postTest(ctx); return; }
            String key = intent.getStringExtra("key");
            JSONObject row = null;
            try { row = new JSONObject(intent.getStringExtra("row")); } catch (Exception e) { row = null; }
            if (key == null || key.isEmpty() || row == null) return;
            if (SiphonReminders.ACTION_LOG.equals(a)) logIt(ctx, key, row);
            else if (a.startsWith(SiphonReminders.ACTION_SNOOZE)) snooze(ctx, key, row);
            else if (SiphonReminders.ACTION_UNDO.equals(a)) undo(ctx, key, row);
            else if (SiphonReminders.ACTION_TIDY.equals(a)) SiphonReminders.tidy(ctx);
        } catch (Exception e) { /* a button that can't be read does nothing; the task stays in the shade */ }
    }

    static boolean queue(Context ctx, String key, JSONObject row) throws Exception {
        synchronized (SiphonWidget.class) {
            JSONArray q = SiphonWidget.queue(ctx);
            if (SiphonWidget.queued(q, key)) return false; // ticked already (on the widget, or a second tap here)
            JSONObject clean = new JSONObject(row.toString());
            clean.remove("snooze");
            long now = System.currentTimeMillis();
            String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
            q.put(new JSONObject().put("key", key).put("row", clean).put("at", now).put("date", date).put("from", "reminder"));
            // written at once (commit), so a tick is on the phone before the button's work is done
            if (!SiphonWidget.prefs(ctx).edit().putString("queue", q.toString()).commit()) throw new Exception("not saved");
            return true;
        }
    }

    void logIt(Context ctx, String key, JSONObject row) throws Exception {
        if (!row.optString("open").isEmpty()) return; // a water test needs its values: it only opens
        queue(ctx, key, row);
        SiphonReminders.postLogged(ctx, row);
        SiphonWidget.updateAll(ctx); // the widget shows it ticked
        SiphonRemindersPlugin.queued(); // Siphon open: it logs the tick once the undo time is over
        later(SiphonReminders.LOGGED_MS + 500, () -> { SiphonReminders.cancelLogged(ctx, key); SiphonReminders.tidy(ctx); });
    }

    void snooze(Context ctx, String key, JSONObject row) throws Exception {
        JSONObject plan = SiphonReminders.plan(ctx);
        long at = SiphonReminders.snoozeAt(plan, row.optString("snooze", "later"), System.currentTimeMillis());
        SharedPreferences sp = SiphonReminders.prefs(ctx);
        JSONArray s = SiphonReminders.snoozes(ctx), kept = new JSONArray();
        for (int i = 0; i < s.length(); i++) { JSONObject o = s.optJSONObject(i); if (o != null && !key.equals(o.optString("key"))) kept.put(o); }
        kept.put(new JSONObject().put("key", key).put("at", at));
        sp.edit().putString("snoozes", kept.toString()).commit();
        SiphonReminders.cancelTask(ctx, key);
        SiphonReminders.tidy(ctx);
        SiphonReminders.arm(ctx);
    }

    void undo(Context ctx, String key, JSONObject row) throws Exception {
        boolean taken = false;
        synchronized (SiphonWidget.class) {
            JSONArray q = SiphonWidget.queue(ctx), kept = new JSONArray();
            for (int i = 0; i < q.length(); i++) { JSONObject o = q.optJSONObject(i); if (o != null && key.equals(o.optString("key"))) taken = true; else if (o != null) kept.put(o); }
            if (taken) SiphonWidget.prefs(ctx).edit().putString("queue", kept.toString()).commit();
        }
        SiphonWidget.updateAll(ctx);
        JSONObject fresh = SiphonReminders.taskToday(ctx, key);
        // back with its buttons (quietly) while it's still due; already logged by Siphon: Siphon's own Undo toast has it
        if (taken && fresh != null) SiphonReminders.postTask(ctx, SiphonReminders.plan(ctx), fresh, false);
        else { SiphonReminders.cancelTask(ctx, key); SiphonReminders.tidy(ctx); }
    }

    void later(long ms, Runnable r) {
        final PendingResult pr = goAsync();
        new Handler(Looper.getMainLooper()).postDelayed(() -> { try { r.run(); } catch (Exception e) { /* left as it is */ } finally { pr.finish(); } }, ms);
    }
}
