package io.github.stephenevans0906.fishroom;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Phone Reminders you can act on (Siphon Pro). The app (app.js remApply) hands over a plan: for each of the next 14
 * days with something due, the time to remind, the summary lines (card.dueSchedule) and one task per thing due
 * (card.widgetRows(date): the widget's rows). An alarm posts that day's reminder: one notification per task, bundled
 * under a summary that keeps the day's text (or one summary only, if the person chose that).
 *
 * A task's buttons go to ReminderReceiver (no app needed): Log It puts the row on the widget's queue (SiphonWidget prefs,
 * the same queue WidgetTapActivity writes and the app logs through SiphonWidgetPlugin.takeQueue, so one code path and one
 * Undo toast), Snooze posts it again later, and a water test row's Open goes to ReminderOpenActivity.
 * Nothing here is ever lost: a queued tick stays queued until the app has logged it.
 */
public class SiphonReminders {
    static final String PREFS = "siphon_reminders";
    static final String CHANNEL = "siphon_reminders";
    static final String GROUP = "app.siphon.tanks.DUE";
    static final String TAG_TASK = "siphon:task:";
    static final String TAG_SUMMARY = "siphon:summary";
    static final int ID_TASK = 9200, ID_SUMMARY = 9100, ID_TEST = 9199, RC_ALARM = 9300;
    static final String ACTION_ALARM = "app.siphon.tanks.REMINDER_ALARM";
    static final String ACTION_LOG = "app.siphon.tanks.REMINDER_LOG";
    static final String ACTION_SNOOZE = "app.siphon.tanks.REMINDER_SNOOZE";
    static final String ACTION_UNDO = "app.siphon.tanks.REMINDER_UNDO";
    static final String ACTION_TIDY = "app.siphon.tanks.REMINDER_TIDY";
    static final String ACTION_TEST = "app.siphon.tanks.REMINDER_TEST";
    /** How long "Logged ✓ · Tap To Undo" stays before it goes away. */
    static final long LOGGED_MS = 6000;
    /** A task left in the shade goes by itself after 20 hours (the next day's reminder brings it again if still due). */
    static final long TASK_MS = 20 * 60 * 60 * 1000L;
    /** Snooze defaults (docs/playbook/DECISIONS.md): "2 Hours", and "Tomorrow" at the person's reminder time. */
    static final long LATER_MS = 2 * 60 * 60 * 1000L;
    static final int ACCENT = Color.parseColor("#3FC8C0");

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static JSONObject plan(Context ctx) {
        try { return new JSONObject(prefs(ctx).getString("plan", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static JSONArray snoozes(Context ctx) {
        try { return new JSONArray(prefs(ctx).getString("snoozes", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    /** A tick for this task on this day is waiting on the widget's queue (a feeding ticked yesterday isn't today's). */
    static boolean queuedOn(JSONArray q, String key, String date) {
        for (int i = 0; i < q.length(); i++) {
            JSONObject o = q.optJSONObject(i);
            if (o != null && key.equals(o.optString("key")) && (o.optString("date").isEmpty() || date.equals(o.optString("date")))) return true;
        }
        return false;
    }

    /** A tick for this task is waiting on the queue from the day it became due or later (a Log It from yesterday's
     *  reminder covers today's "1d Overdue" for the same task until the app takes the queue). due: yyyy-MM-dd. */
    static boolean queuedSince(JSONArray q, String key, String due) {
        if (due == null || due.isEmpty()) return false;
        for (int i = 0; i < q.length(); i++) {
            JSONObject o = q.optJSONObject(i);
            if (o == null || !key.equals(o.optString("key"))) continue;
            String d = o.optString("date");
            if (d.isEmpty() || d.compareTo(due) >= 0) return true;
        }
        return false;
    }

    /** Ticked for this row: on that day, or since the row became due. */
    static boolean covered(JSONArray q, JSONObject row, String date) {
        String key = row.optString("key");
        return queuedOn(q, key, date) || queuedSince(q, key, row.optString("due", ""));
    }

    static NotificationManager nm(Context ctx) { return (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE); }

    static void channel(Context ctx) {
        NotificationChannel c = new NotificationChannel(CHANNEL, "Phone Reminders", NotificationManager.IMPORTANCE_DEFAULT);
        c.setDescription("What\u2019s due on your tanks, with Log It and Snooze");
        c.setShowBadge(true);
        nm(ctx).createNotificationChannel(c);
    }

    /** The plan's entry for a date, or null. */
    static JSONObject dayOf(JSONObject plan, String date) {
        JSONArray days = plan.optJSONArray("days");
        if (days != null) for (int i = 0; i < days.length(); i++) { JSONObject d = days.optJSONObject(i); if (d != null && date.equals(d.optString("date"))) return d; }
        return null;
    }

    /** A task of today's plan, or null when it isn't due today (logged in the app, or the plan changed). */
    static JSONObject taskToday(Context ctx, String key) {
        JSONObject d = dayOf(plan(ctx), SiphonWidget.day(0));
        JSONArray t = d == null ? null : d.optJSONArray("tasks");
        if (t != null) for (int i = 0; i < t.length(); i++) { JSONObject r = t.optJSONObject(i); if (r != null && key.equals(r.optString("key"))) return r; }
        return null;
    }

    // ---- the alarm ----

    /** When a day's reminder posts: the instant the app sent, or, once the phone is in another time zone than the plan
     *  was made in, the date at the plan's time in the zone it has now (ReminderClock.dayAt). */
    static long at(JSONObject p, JSONObject d) {
        return d == null ? 0 : ReminderClock.dayAt(d.optString("date"), p.optString("time", ""), d.optLong("at", 0), p.optString("zone", ""), java.util.TimeZone.getDefault());
    }

    /** Sets the one alarm for the next thing to post (a day's reminder or a snooze); returns its time, or 0 for none. */
    static long arm(Context ctx) {
        long now = System.currentTimeMillis();
        JSONObject p = plan(ctx);
        String today = SiphonWidget.day(0);
        SharedPreferences sp = prefs(ctx);
        JSONObject day = nextDay(p, today, sp.getString("posted", ""), sp.getString("armed", ""), now);
        long next = nextAt(p, snoozes(ctx), today, sp.getString("posted", ""), sp.getString("armed", ""), now);
        // the day this alarm promises: its reminder still comes if the alarm is late or the phone was off at the time
        if (day != null && at(p, day) == next) sp.edit().putString("armed", day.optString("date")).commit();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, RC_ALARM, new Intent(ctx, ReminderReceiver.class).setAction(ACTION_ALARM), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (am == null) return 0;
        if (next == 0) { am.cancel(pi); return 0; }
        if (next < now + 1000) next = now + 1000; // missed (the phone was off at reminder time): today's still comes
        // Android 12+: exact only when allowed (the manifest leaves the exact-alarm permission out, so normally inexact:
        // Android may move it by some minutes, which a daily reminder doesn't mind)
        if (exactOk(am)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        return next;
    }

    /**
     * The next day whose reminder is still to post: a later day, or today's at a time to come. Today's time already
     * past counts only when an alarm was set for it (armed: the alarm came late, or the phone was off), so turning
     * reminders on after today's time doesn't post one at once. Pure, so it can be checked off the phone.
     */
    static JSONObject nextDay(JSONObject p, String today, String posted, String armed, long now) {
        if (!p.optBoolean("pro", false)) return null;
        JSONObject best = null;
        JSONArray days = p.optJSONArray("days");
        if (days != null) for (int i = 0; i < days.length(); i++) {
            JSONObject d = days.optJSONObject(i);
            if (d == null || !d.optBoolean("remind", false)) continue;
            String date = d.optString("date");
            long at = at(p, d);
            if (at <= 0 || date.compareTo(today) < 0 || date.equals(posted)) continue;
            if (at <= now && !(date.equals(today) && date.equals(armed))) continue;
            if (best == null || at < at(p, best)) best = d;
        }
        return best;
    }

    /** When the alarm should next go off (0: never): the next day's reminder or a snooze, whichever comes first. */
    static long nextAt(JSONObject p, JSONArray snoozes, String today, String posted, String armed, long now) {
        if (!p.optBoolean("pro", false)) return 0;
        JSONObject d = nextDay(p, today, posted, armed, now);
        long next = d == null ? 0 : at(p, d);
        if (snoozes != null) for (int i = 0; i < snoozes.length(); i++) { JSONObject o = snoozes.optJSONObject(i); long at = o == null ? 0 : o.optLong("at", 0); if (at > 0 && (next == 0 || at < next)) next = at; }
        return next;
    }

    static boolean exactOk(AlarmManager am) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    }

    /** The alarm went off (or the phone restarted): post what is due now, then set the next alarm. */
    static void fire(Context ctx) {
        JSONObject p = plan(ctx);
        long now = System.currentTimeMillis();
        String today = SiphonWidget.day(0);
        SharedPreferences sp = prefs(ctx);
        if (p.optBoolean("pro", false)) {
            JSONObject d = dayOf(p, today);
            // today's reminder: due now, not posted yet, and promised by an alarm (never one at once for a time already past)
            long dAt = at(p, d);
            if (d != null && d.optBoolean("remind", false) && dAt > 0 && dAt <= now + 60000 && !today.equals(sp.getString("posted", "")) && (dAt > now - 60000 || today.equals(sp.getString("armed", "")))) {
                sp.edit().putString("posted", today).commit();
                postDay(ctx, p, d);
            }
            JSONArray s = snoozes(ctx), kept = new JSONArray();
            for (int i = 0; i < s.length(); i++) {
                JSONObject o = s.optJSONObject(i);
                if (o == null) continue;
                if (o.optLong("at", 0) > now + 60000) { kept.put(o); continue; }
                JSONObject row = taskToday(ctx, o.optString("key"));
                // still due today, not ticked on the widget meanwhile, and not shown right now: post it again
                if (row != null && !covered(SiphonWidget.queue(ctx), row, today) && !showing(ctx, row.optString("key"))) postTask(ctx, p, row, true);
            }
            sp.edit().putString("snoozes", kept.toString()).commit();
        }
        arm(ctx);
    }

    // ---- posting ----

    static PendingIntent openApp(Context ctx, int rc) {
        // (through ReminderOpenActivity, which leaves a "today" note: Siphon opens on its Today tab, not Tanks)
        Intent i = new Intent(ctx, ReminderOpenActivity.class).putExtra("today", true).setData(android.net.Uri.parse("siphon-reminder://today/" + rc)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, rc, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** A broadcast to ReminderReceiver carrying one task (each key and action gets its own request code). */
    static PendingIntent act(Context ctx, String action, JSONObject row) {
        String key = row.optString("key");
        Intent i = new Intent(ctx, ReminderReceiver.class).setAction(action).putExtra("key", key).putExtra("row", row.toString());
        return PendingIntent.getBroadcast(ctx, (action + key).hashCode(), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static Notification.Builder base(Context ctx) {
        channel(ctx);
        return new Notification.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_siphon).setColor(ACCENT)
            .setCategory(Notification.CATEGORY_REMINDER).setOnlyAlertOnce(true).setShowWhen(true);
    }

    static String line(JSONObject row) {
        int late = row.optInt("late", 0);
        String sub = row.optString("sub", "");
        return sub + (late > 0 ? (sub.isEmpty() ? "" : " \u00B7 ") + late + "d Overdue" : "");
    }

    static void postDay(Context ctx, JSONObject p, JSONObject d) {
        JSONArray tasks = d.optJSONArray("tasks");
        boolean single = p.optBoolean("single", false) || tasks == null || tasks.length() == 0;
        // a new day: yesterday's leftovers go, so today's comes in fresh (an update of the same summary would be silent)
        cancelAll(ctx);
        // the day's own reminder takes over any snooze for the same task
        JSONArray s = snoozes(ctx), kept = new JSONArray();
        Set<String> keys = new HashSet<>();
        if (tasks != null) for (int i = 0; i < tasks.length(); i++) { JSONObject r = tasks.optJSONObject(i); if (r != null) keys.add(r.optString("key")); }
        for (int i = 0; i < s.length(); i++) { JSONObject o = s.optJSONObject(i); if (o != null && !keys.contains(o.optString("key"))) kept.put(o); }
        prefs(ctx).edit().putString("snoozes", kept.toString()).commit();
        int n = 0;
        if (!single) {
            JSONArray q = SiphonWidget.queue(ctx);
            for (int i = 0; i < tasks.length(); i++) {
                JSONObject r = tasks.optJSONObject(i);
                if (r == null || covered(q, r, d.optString("date"))) continue; // already ticked (today, or since it became due)
                postTask(ctx, p, r, false); n++;
            }
            // a day with more due than get their own: the most overdue have one each, the rest are one "+N More Due Today"
            int more = d.optInt("more", 0);
            if (more > 0 && n > 0) { postMore(ctx, more); n++; }
        }
        postSummary(ctx, d, single, n == 0 && !single ? -1 : n, true);
    }

    /** The day's text: one notification on its own (single, or nothing left to tick), or the bundle's summary. */
    static void postSummary(Context ctx, JSONObject d, boolean single, int tasks, boolean alert) {
        if (tasks < 0) { // grouped, but every task was already ticked on the widget: only the day's text, as one notification
            single = true;
        }
        JSONArray lines = d.optJSONArray("lines");
        StringBuilder body = new StringBuilder(), big = new StringBuilder();
        Notification.InboxStyle inbox = new Notification.InboxStyle();
        if (lines != null) for (int i = 0; i < lines.length(); i++) {
            String l = lines.optString(i, "");
            if (l.isEmpty()) continue;
            body.append(body.length() == 0 ? "" : " \u00B7 ").append(l);
            big.append(big.length() == 0 ? "" : "\n").append(l);
            inbox.addLine(l);
        }
        String text = body.length() > 0 ? body.toString() : d.optString("body", "");
        Notification.Builder b = base(ctx).setContentTitle(d.optString("title", "Siphon")).setContentText(text)
            .setContentIntent(openApp(ctx, ID_SUMMARY)).setAutoCancel(true).setWhen(System.currentTimeMillis());
        if (single) b.setStyle(new Notification.BigTextStyle().bigText(big.length() > 0 ? big.toString() : text));
        else {
            inbox.setSummaryText(tasks == 1 ? "1 Task" : tasks + " Tasks");
            b.setStyle(inbox).setGroup(GROUP).setGroupSummary(true).setGroupAlertBehavior(alert ? Notification.GROUP_ALERT_SUMMARY : Notification.GROUP_ALERT_CHILDREN);
        }
        try { nm(ctx).notify(TAG_SUMMARY, ID_SUMMARY, b.build()); } catch (Exception e) { /* notifications off: nothing to show */ }
    }

    /** One task with its buttons. alert: a snoozed task coming back makes a sound; a day's batch only through its summary. */
    static void postTask(Context ctx, JSONObject p, JSONObject row, boolean alert) {
        boolean open = !row.optString("open").isEmpty();
        Notification.Builder b = base(ctx).setContentTitle(row.optString("title", "Siphon")).setContentText(line(row))
            .setGroup(GROUP).setGroupAlertBehavior(alert ? Notification.GROUP_ALERT_ALL : Notification.GROUP_ALERT_SUMMARY)
            .setSortKey(String.format(java.util.Locale.US, "%04d", 9999 - Math.min(9999, row.optInt("late", 0))) + row.optString("sub"))
            .setContentIntent(open ? openTask(ctx, row) : row.optString("tank").isEmpty() ? openApp(ctx, ID_TASK) : openTask(ctx, row)) // (a tap: that tank, test4520).setAutoCancel(true).setWhen(System.currentTimeMillis())
            .setDeleteIntent(act(ctx, ACTION_TIDY, row))
            .setTimeoutAfter(TASK_MS); // (also replaces the short timeout of a "Logged ✓" it takes the place of, after Undo)
        if (open) b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon) null, "Open", openTask(ctx, row)).build());
        else b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon) null, "Log It", act(ctx, ACTION_LOG, row)).build());
        b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon) null, "In 2 Hours", act(ctx, ACTION_SNOOZE, withWhen(row, "later"))).build());
        b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon) null, "Tomorrow", act(ctx, ACTION_SNOOZE + ".TOMORROW", withWhen(row, "tomorrow"))).build());
        try { nm(ctx).notify(TAG_TASK + row.optString("key"), ID_TASK, b.build()); } catch (Exception e) { return; }
        // a snoozed task coming back on its own: the bundle's summary is put back quietly around it
        if (alert) { JSONObject d = dayOf(p, SiphonWidget.day(0)); if (d != null) postSummary(ctx, d, false, Math.max(1, count(ctx)), false); }
    }

    static JSONObject withWhen(JSONObject row, String when) {
        try { return new JSONObject(row.toString()).put("snooze", when); } catch (Exception e) { return row; }
    }

    /** "Open" (a water test, a treatment course, quarantine done), and a tap on any one-tank task: an activity, since Android
     *  doesn't let a broadcast open the app. A task with no form of its own opens its tank's page ("tank"). */
    static PendingIntent openTask(Context ctx, JSONObject row) {
        String form = row.optString("open").isEmpty() ? "tank" : row.optString("open");
        Intent i = new Intent(ctx, ReminderOpenActivity.class).putExtra("key", row.optString("key")).putExtra("tank", row.optString("tank")).putExtra("open", form)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, ("open" + row.optString("key")).hashCode(), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** After Log It: the same notification says so, with a tap to take it back, and goes away by itself. */
    static void postLogged(Context ctx, JSONObject row) {
        Notification.Builder b = base(ctx).setContentTitle(row.optString("title", "Siphon")).setContentText(LOGGED_TEXT)
            .setGroup(GROUP).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY).setContentIntent(act(ctx, ACTION_UNDO, row))
            .setAutoCancel(true).setTimeoutAfter(LOGGED_MS).setDeleteIntent(act(ctx, ACTION_TIDY, row));
        try { nm(ctx).notify(TAG_TASK + row.optString("key"), ID_TASK, b.build()); } catch (Exception e) { /* nothing to show */ }
    }

    /** "+N More Due Today": the rest of a busy day's tasks, one notification that opens Today (Log It is there). */
    static void postMore(Context ctx, int more) {
        Notification.Builder b = base(ctx).setContentTitle("+" + more + " More Due Today").setContentText("Open Siphon to see them on Today.")
            .setGroup(GROUP).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY).setSortKey("zzzz")
            .setContentIntent(openApp(ctx, ID_TASK)).setAutoCancel(true).setWhen(System.currentTimeMillis()).setTimeoutAfter(TASK_MS);
        try { nm(ctx).notify(TAG_TASK + "~more", ID_TASK, b.build()); } catch (Exception e) { /* nothing to show */ }
    }

    /** A short notice in a task's place (Undo after Siphon already logged it, or a Log It that couldn't be saved). */
    static void postNotice(Context ctx, JSONObject row, String text, long ms) {
        Notification.Builder b = base(ctx).setContentTitle(row.optString("title", "Siphon")).setContentText(text)
            .setGroup(GROUP).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY).setContentIntent(openApp(ctx, ID_TASK))
            .setAutoCancel(true).setTimeoutAfter(ms).setDeleteIntent(act(ctx, ACTION_TIDY, row));
        try { nm(ctx).notify(TAG_TASK + row.optString("key"), ID_TASK, b.build()); } catch (Exception e) { /* nothing to show */ }
    }

    static void cancelTask(Context ctx, String key) { nm(ctx).cancel(TAG_TASK + key, ID_TASK); }

    static final String LOGGED_TEXT = "Logged \u2713 \u00B7 Tap To Undo";

    /** The "Logged ✓" notice goes once its time is up (and only that: a task put back by Undo stays). */
    static void cancelLogged(Context ctx, String key) {
        try {
            for (StatusBarNotification s : nm(ctx).getActiveNotifications()) {
                if (!(TAG_TASK + key).equals(s.getTag())) continue;
                CharSequence t = s.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT);
                if (t != null && LOGGED_TEXT.equals(t.toString())) cancelTask(ctx, key);
            }
        } catch (Exception e) { /* it times out by itself */ }
    }

    /** Send A Test Reminder: the same channel and look as a real one, so it proves this phone shows them. */
    static void postTest(Context ctx) {
        Notification.Builder b = base(ctx).setContentTitle("Test Reminder").setContentText("Phone Reminders work on this phone.")
            .setContentIntent(openApp(ctx, ID_TEST)).setAutoCancel(true).setWhen(System.currentTimeMillis());
        try { nm(ctx).notify("siphon:test", ID_TEST, b.build()); } catch (Exception e) { /* notifications off */ }
    }

    /** The test reminder in a few seconds (Siphon is open when it's asked for). */
    static void test(Context ctx, long ms) {
        final Context app = ctx.getApplicationContext();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> postTest(app), ms);
    }

    /** Whether a task (key) is on screen; null: whether any task is. */
    static boolean showing(Context ctx, String key) {
        try {
            for (StatusBarNotification s : nm(ctx).getActiveNotifications()) {
                String t = s.getTag();
                if (t == null || !t.startsWith(TAG_TASK)) continue;
                if (key == null || t.equals(TAG_TASK + key)) return true;
            }
        } catch (Exception e) { /* treat as not showing */ }
        return false;
    }

    static int count(Context ctx) { return count(ctx, null); }

    /** Tasks in the shade, leaving out one just cancelled (a cancel isn't seen at once). */
    static int count(Context ctx, String without) {
        int n = 0;
        try { for (StatusBarNotification s : nm(ctx).getActiveNotifications()) if (s.getTag() != null && s.getTag().startsWith(TAG_TASK) && (without == null || !s.getTag().equals(TAG_TASK + without))) n++; } catch (Exception e) { /* none */ }
        return n;
    }

    /** No task left in the bundle: the summary goes too (Android leaves an empty summary otherwise). */
    static void tidy(Context ctx) { tidy(ctx, null); }

    static void tidy(Context ctx, String gone) {
        try {
            boolean summary = false, groupedSummary = false;
            for (StatusBarNotification s : nm(ctx).getActiveNotifications()) if (TAG_SUMMARY.equals(s.getTag())) { summary = true; groupedSummary = (s.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0; }
            if (summary && groupedSummary && count(ctx, gone) == 0) nm(ctx).cancel(TAG_SUMMARY, ID_SUMMARY);
        } catch (Exception e) { /* left as it is */ }
    }

    /** A snooze: "later" is 2 hours from now (the next reminder time instead when that would ring in the night, 10 PM to
     *  7 AM), "tomorrow" is tomorrow at the reminder time (09:00 when unset). ReminderClock, in the phone's zone. */
    static long snoozeAt(JSONObject plan, String when, long now) {
        return ReminderClock.snoozeAt(plan.optString("time", "09:00"), when, now, java.util.TimeZone.getDefault());
    }

    /**
     * A new plan from the app (after a change, a start or a resume): notifications already up for something that is no
     * longer due (logged in the app) go away, the summary follows the new text, and the alarm is set again.
     */
    static long apply(Context ctx, String json) throws Exception {
        JSONObject p = new JSONObject(json), was = plan(ctx);
        SharedPreferences.Editor ed = prefs(ctx).edit().putString("plan", p.toString());
        // turned off, or a new time: no earlier promise stands (else a time moved before now would post at once)
        if (!p.optBoolean("pro", false) || !p.optString("time").equals(was.optString("time"))) ed.remove("armed");
        ed.commit();
        String today = SiphonWidget.day(0);
        JSONObject d = p.optBoolean("pro", false) ? dayOf(p, today) : null;
        if (d == null) {
            cancelAll(ctx);
            if (!p.optBoolean("pro", false)) prefs(ctx).edit().remove("snoozes").commit();
        } else {
            Set<String> keys = new HashSet<>();
            JSONArray t = d.optJSONArray("tasks");
            if (t != null) for (int i = 0; i < t.length(); i++) { JSONObject r = t.optJSONObject(i); if (r != null) keys.add(r.optString("key")); }
            JSONArray q = SiphonWidget.queue(ctx);
            boolean any = false, summary = false, grouped = false;
            for (StatusBarNotification s : nm(ctx).getActiveNotifications()) {
                String tag = s.getTag();
                if (TAG_SUMMARY.equals(tag)) { summary = true; grouped = (s.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0; }
                if (tag == null || !tag.startsWith(TAG_TASK)) continue;
                String key = tag.substring(TAG_TASK.length());
                // kept: still due, or ticked and waiting in the queue ("Logged ✓ · Tap To Undo" is still up)
                if (keys.contains(key) || queuedOn(q, key, today)) any = true; else cancelTask(ctx, key);
            }
            if (summary) {
                if (grouped && !any) nm(ctx).cancel(TAG_SUMMARY, ID_SUMMARY);
                else postSummary(ctx, d, !grouped, grouped ? count(ctx) : 0, false);
            }
        }
        return arm(ctx);
    }

    static void cancelAll(Context ctx) {
        try {
            for (StatusBarNotification s : nm(ctx).getActiveNotifications()) {
                String tag = s.getTag();
                if (tag != null && (tag.startsWith(TAG_TASK) || TAG_SUMMARY.equals(tag))) nm(ctx).cancel(tag, s.getId());
            }
        } catch (Exception e) { /* nothing up */ }
    }
}
