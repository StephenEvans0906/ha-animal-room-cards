package io.github.stephenevans0906.fishroom;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home screen widget: what's due today, from widget/widget.json that the app writes (app.js widgetWrite).
 * Siphon Free: every row due today, read-only (a tap opens Siphon).
 * Siphon Pro: one row per thing due today. Tap a row twice to tick it off ("Tap Again To Log", then
 * "✓ Logged · Tap To Undo"); ticked rows wait in a queue (SharedPreferences) that Siphon logs when it next opens
 * (SiphonWidgetPlugin.takeQueue). A water test row opens Siphon on that tank's test form instead.
 * Row taps go to WidgetTapActivity, an invisible screen that handles the tap and closes.
 */
public class SiphonWidget extends AppWidgetProvider {
    static final String FILE = "widget/widget.json";
    static final String PREFS = "siphon_widget";
    static final String ACTION_REDRAW = "app.siphon.tanks.WIDGET_REDRAW";
    static final long ARM_MS = 5000;

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
        WidgetKit.scheduleMidnight(ctx);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ACTION_REDRAW.equals(intent.getAction())) { updateAll(ctx); return; }
        super.onReceive(ctx, intent);
    }

    @Override
    public void onDisabled(Context ctx) { WidgetKit.scheduleMidnight(ctx); } // the last one gone: no more midnight redraws if no other kind is left

    /** Redraws every Siphon widget on the home screen (Today, Next Up, Tank and Water). */
    public static void updateAll(Context ctx) { WidgetKit.updateEverything(ctx); }

    /** Redraws the Today widgets only. */
    static void updateToday(Context ctx, AppWidgetManager mgr) {
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
    }

    /** A redraw shortly after a first tap, so "Tap Again To Log" goes back to normal on its own. */
    static void redrawSoon(Context ctx, long ms) { redrawSoon(ctx, ms, 1); }

    /** code: 1 the arm timeout, 4 Next Up's hold after a tick (apart, so one never moves the other). */
    static void redrawSoon(Context ctx, long ms, int code) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(ctx, SiphonWidget.class).setAction(ACTION_REDRAW);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            if (am != null) am.set(AlarmManager.RTC, System.currentTimeMillis() + ms, pi);
        } catch (Exception e) { /* it goes back at the next redraw anyway */ }
    }

    static String day(int plus) {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_YEAR, plus);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.getTime());
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** widget.json, or null when missing or unreadable. */
    static JSONObject read(Context ctx) {
        try {
            File f = new File(ctx.getFilesDir(), FILE);
            if (!f.exists()) return null;
            byte[] b = new byte[(int) Math.min(f.length(), 512 * 1024)];
            try (FileInputStream in = new FileInputStream(f)) { int r = 0; while (r < b.length) { int k = in.read(b, r, b.length - r); if (k < 0) break; r += k; } }
            return new JSONObject(new String(b, StandardCharsets.UTF_8));
        } catch (Exception e) { return null; }
    }

    /** Today's rows, when the file is for today (else empty: the app writes a fresh one when it opens). */
    static List<JSONObject> rows(JSONObject j) {
        List<JSONObject> out = new ArrayList<>();
        if (j == null || !day(0).equals(j.optString("rowsFor", ""))) return out;
        JSONArray a = j.optJSONArray("rows");
        if (a != null) for (int i = 0; i < a.length(); i++) { JSONObject r = a.optJSONObject(i); if (r != null && !r.optString("key").isEmpty()) out.add(r); }
        return out;
    }

    static JSONArray queue(Context ctx) {
        try { return new JSONArray(prefs(ctx).getString("queue", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static boolean queued(JSONArray q, String key) {
        for (int i = 0; i < q.length(); i++) { JSONObject o = q.optJSONObject(i); if (o != null && key.equals(o.optString("key"))) return true; }
        return false;
    }

    static List<String> lines(JSONArray days, String date) {
        List<String> out = new ArrayList<>();
        if (days == null) return out;
        for (int i = 0; i < days.length(); i++) {
            JSONObject d = days.optJSONObject(i);
            if (d == null || !date.equals(d.optString("date"))) continue;
            JSONArray n = d.optJSONArray("named");
            if (n != null) for (int k = 0; k < n.length(); k++) { String s = n.optString(k, ""); if (!s.isEmpty()) out.add(s); }
        }
        return out;
    }

    static String plural(int n, String one) { return n + " " + one; }

    static RemoteViews views(Context ctx, int widgetId) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_siphon);
        JSONObject j = read(ctx);
        boolean pro = j != null && j.optBoolean("pro", false);
        String count = "", msgIcon = "✓", msgTitle = "", body = "", foot = "";
        boolean list = false;
        String today = day(0);
        if (j == null) {
            msgIcon = "↻"; msgTitle = "Siphon"; body = "Open Siphon to see what\u2019s due";
        } else if (!j.optString("until", "").isEmpty() && j.optString("until", "").compareTo(today) < 0) {
            msgIcon = "↻"; msgTitle = "Out Of Date"; body = "Open Siphon to update";
        } else if (!today.equals(j.optString("rowsFor", ""))) {
            // a new day since Siphon last wrote the rows: say how much is due, from the 14-day list
            int n = 0;
            for (String s : lines(j.optJSONArray("days"), today)) n += namedCount(s);
            if (n == 0) { msgTitle = "All Caught Up"; body = "Nothing Due Today"; }
            else { msgIcon = "↻"; msgTitle = n + " Due Today"; body = "Open Siphon to see them"; count = n + " Due"; }
        } else {
            List<JSONObject> rows = rows(j);
            JSONArray q = queue(ctx);
            int left = 0;
            for (JSONObject r : rows) if (!queued(q, r.optString("key"))) left++;
            if (rows.isEmpty()) { msgTitle = "All Caught Up"; body = "Nothing Due Today"; }
            else {
                list = true;
                int done = rows.size() - left;
                count = left == 0 ? "All Done ✓" : left + " Due" + (done > 0 ? " · " + done + " Done" : "");
                if (!pro) foot = WidgetKit.pick(ctx, 12f, WidgetKit.widthDp(AppWidgetManager.getInstance(ctx), widgetId, 260) - 30, false, "Log these from here with Siphon Pro", "Log from here with Siphon Pro", "Log with Siphon Pro");
            }
            if (foot.isEmpty()) {
                int t = 0;
                for (String s : lines(j.optJSONArray("days"), day(1))) t += namedCount(s);
                if (t > 0) foot = "Tomorrow · " + t + " Due";
            }
        }
        // the date, then the count in teal: "Wed, Dec 23 · 2 Due · 1 Done" (shorter forms when the widget is narrow)
        String date = new SimpleDateFormat("EEE, MMM d", Locale.getDefault()).format(Calendar.getInstance().getTime());
        int wDp = WidgetKit.widthDp(AppWidgetManager.getInstance(ctx), widgetId, 260) - 30 - 52;
        if (!count.isEmpty() && !WidgetKit.fits(ctx, date + " · " + count, 13f, wDp, false)) {
            String c1 = count.contains(" · ") ? count.substring(0, count.indexOf(" · ")) : count;
            if (WidgetKit.fits(ctx, date + " · " + c1, 13f, wDp, false)) count = c1;
            else { date = new SimpleDateFormat("EEE d", Locale.getDefault()).format(Calendar.getInstance().getTime()); if (!WidgetKit.fits(ctx, date + " · " + count, 13f, wDp, false)) count = c1; }
        }
        android.text.SpannableStringBuilder sub = new android.text.SpannableStringBuilder(date);
        sub.setSpan(new android.text.style.ForegroundColorSpan(0xFF93AEB5), 0, date.length(), 0);
        if (!count.isEmpty()) {
            sub.append(" · ");
            int at = sub.length();
            sub.append(count);
            sub.setSpan(new android.text.style.ForegroundColorSpan(0xFF6FD3C5), at, sub.length(), 0);
        }
        v.setTextViewText(R.id.w_count, sub);
        v.setViewVisibility(R.id.w_count, View.VISIBLE);
        v.setViewVisibility(R.id.w_list, list ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.w_msg, list ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.w_msgicon, msgIcon);
        v.setInt(R.id.w_msgicon, "setBackgroundResource", "✓".equals(msgIcon) ? R.drawable.widget_big_done : R.drawable.widget_icon_bg);
        v.setTextViewText(R.id.w_msgtitle, msgTitle);
        v.setTextViewText(R.id.w_body, body);
        v.setTextViewText(R.id.w_foot, foot);
        v.setViewVisibility(R.id.w_foot, foot.isEmpty() ? View.GONE : View.VISIBLE);
        PendingIntent pi = WidgetKit.openToday(ctx);
        v.setOnClickPendingIntent(R.id.w_head, pi);
        v.setOnClickPendingIntent(R.id.w_msg, pi);
        if (list && !pro) {
            // Siphon Free: "Log these from here with Siphon Pro" opens the Siphon Pro sheet
            // (WidgetKit.openPro: the same as putExtra("pro", true) on WidgetTapActivity)
            v.setOnClickPendingIntent(R.id.w_foot, WidgetKit.openPro(ctx));
        } else v.setOnClickPendingIntent(R.id.w_foot, pi);
        if (list) {
            Intent svc = new Intent(ctx, SiphonWidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
            v.setRemoteAdapter(R.id.w_list, svc);
            // each row fills in its key; FLAG_MUTABLE so the fill-in can add it
            Intent tap = new Intent(ctx, WidgetTapActivity.class);
            PendingIntent tpi = PendingIntent.getActivity(ctx, 2, tap, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            v.setPendingIntentTemplate(R.id.w_list, tpi);
        }
        return v;
    }

    /** How many tanks or supplies one reminder line names ("Water Change Due: A, B +2" is 4). */
    static int namedCount(String s) {
        int c = s.indexOf(": ");
        if (c < 0) return 1;
        String names = s.substring(c + 2);
        int extra = 0;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile(" \\+(\\d+)$").matcher(names);
        if (m.find()) { extra = Integer.parseInt(m.group(1)); names = names.substring(0, m.start()); }
        return names.split(", ").length + extra;
    }
}
