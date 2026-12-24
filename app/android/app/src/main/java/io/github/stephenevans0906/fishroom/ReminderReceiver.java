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
            long now = System.currentTimeMillis();
            String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
            if (SiphonReminders.queuedOn(q, key, date) || SiphonReminders.queuedSince(q, key, row.optString("due", ""))) return false; // ticked already (today, or since it became due: no second entry)
            JSONObject clean = new JSONObject(row.toString());
            clean.remove("snooze");
            q.put(new JSONObject().put("key", key).put("row", clean).put("at", now).put("date", date).put("from", "reminder"));
            // written at once (commit), so a tick is on the phone before the button's work is done
            if (!SiphonWidget.prefs(ctx).edit().putString("queue", q.toString()).commit()) throw new Exception("not saved");
            return true;
        }
    }

    void logIt(Context ctx, String key, JSONObject row) throws Exception {
        if (!row.optString("open").isEmpty()) return; // a water test needs its values: it only opens
        try { queue(ctx, key, row); }
        catch (Exception e) { SiphonReminders.postNotice(ctx, row, "Not Logged \u00B7 Tap To Open Siphon", SiphonReminders.TASK_MS); return; } // nothing was saved: say so
        SiphonReminders.postLogged(ctx, row);
        SiphonWidget.updateAll(ctx); // the widget shows it ticked
        SiphonRemindersPlugin.queued(); // Siphon open: it logs the tick once the undo time is over
        // the notice times out by itself; then the bundle's summary goes if it was the last (a plain delay, not goAsync:
        // holding the broadcast would hold back the next button tap)
        final Context app = ctx.getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(() -> { try { SiphonReminders.cancelLogged(app, key); SiphonReminders.tidy(app, key); } catch (Exception e) { /* left as it is */ } }, SiphonReminders.LOGGED_MS + 500);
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
        SiphonReminders.tidy(ctx, key);
        SiphonReminders.arm(ctx);
    }

    void undo(Context ctx, String key, JSONObject row) throws Exception {
        boolean taken = false;
        String today = SiphonWidget.day(0);
        synchronized (SiphonWidget.class) {
            JSONArray q = SiphonWidget.queue(ctx), kept = new JSONArray();
            // only today's tick from a reminder for this task (a widget tick or an earlier day's stays)
            for (int i = 0; i < q.length(); i++) { JSONObject o = q.optJSONObject(i); if (o != null && !taken && key.equals(o.optString("key")) && today.equals(o.optString("date")) && "reminder".equals(o.optString("from"))) taken = true; else if (o != null) kept.put(o); }
            if (taken) SiphonWidget.prefs(ctx).edit().putString("queue", kept.toString()).commit();
        }
        SiphonWidget.updateAll(ctx);
        JSONObject fresh = SiphonReminders.taskToday(ctx, key);
        // back with its buttons (quietly) while it's still due; already logged by Siphon: Siphon's own Undo toast has it
        if (taken && fresh != null) SiphonReminders.postTask(ctx, SiphonReminders.plan(ctx), fresh, false);
        else if (taken) { SiphonReminders.cancelTask(ctx, key); SiphonReminders.tidy(ctx, key); }
        // Siphon logged it already (it was open, or opened meanwhile): its own Undo toast takes it back
        else SiphonReminders.postNotice(ctx, row, "Already Logged In Siphon \u00B7 Undo It There", SiphonReminders.LOGGED_MS);
    }
}
