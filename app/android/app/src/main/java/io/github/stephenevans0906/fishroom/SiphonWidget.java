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
 * Siphon Free: the first thing due today and how many more (tap opens Siphon).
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
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ACTION_REDRAW.equals(intent.getAction())) { updateAll(ctx); return; }
        super.onReceive(ctx, intent);
    }

    /** Redraws every Siphon widget on the home screen. */
    public static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
    }

    /** A redraw shortly after a first tap, so "Tap Again To Log" goes back to normal on its own. */
    static void redrawSoon(Context ctx, long ms) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(ctx, SiphonWidget.class).setAction(ACTION_REDRAW);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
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

    static RemoteViews views(Context ctx, int widgetId) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_siphon);
        JSONObject j = read(ctx);
        boolean pro = j != null && j.optBoolean("pro", false);
        String body = "", foot = "", title = "Siphon · Today";
        boolean list = false;
        if (j == null) {
            body = "Open Siphon to see what's due.";
        } else {
            String last = j.optString("until", ""), today = day(0);
            JSONArray days = j.optJSONArray("days");
            List<String> now = lines(days, today);
            if (!last.isEmpty() && last.compareTo(today) < 0) {
                body = "Open Siphon to update this list.";
            } else if (pro && today.equals(j.optString("rowsFor", ""))) {
                int n = rows(j).size();
                list = n > 0;
                if (n > 0) title = "Siphon · Today (" + n + ")";
                else body = "✅ Nothing due today.";
                List<String> tom = lines(days, day(1));
                if (!tom.isEmpty()) foot = "Tomorrow: " + String.join(" · ", tom);
            } else if (pro) {
                // a new day since Siphon last wrote the rows: show the list for today without check-off
                body = now.isEmpty() ? "✅ Nothing due today." : String.join("\n", now) + "\n\nOpen Siphon to tick these off.";
            } else if (now.isEmpty()) {
                body = "✅ Nothing due today.";
                List<String> tom = lines(days, day(1));
                if (!tom.isEmpty()) foot = "Tomorrow: " + tom.get(0) + (tom.size() > 1 ? " +" + (tom.size() - 1) : "");
            } else {
                body = now.get(0);
                if (now.size() > 1) foot = "+" + (now.size() - 1) + " more with Siphon Pro";
            }
        }
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_body, body);
        v.setViewVisibility(R.id.w_body, list ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.w_list, list ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.w_foot, foot);
        v.setViewVisibility(R.id.w_foot, foot.isEmpty() ? View.GONE : View.VISIBLE);
        Intent open = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.w_title, pi);
        v.setOnClickPendingIntent(R.id.w_body, pi);
        v.setOnClickPendingIntent(R.id.w_foot, pi);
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
}
