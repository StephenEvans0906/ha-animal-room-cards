package io.github.stephenevans0906.fishroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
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
 * Home screen widget: what's due today, from widget/widget.json that the app writes (app.js widgetWrite: the same
 * list as the phone reminders, 14 days ahead, so the widget stays right across midnight without the app open).
 * Siphon Free shows the first thing due today and how many more; Siphon Pro shows everything today plus tomorrow.
 * Tapping it opens Siphon. Android refreshes it every 30 minutes; the app refreshes it after every change.
 */
public class SiphonWidget extends AppWidgetProvider {
    static final String FILE = "widget/widget.json";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, views(ctx));
    }

    /** Redraws every Siphon widget on the home screen (called by the app through SiphonWidgetPlugin). */
    public static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = views(ctx);
        for (int id : ids) mgr.updateAppWidget(id, v);
    }

    static String day(int plus) {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_YEAR, plus);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.getTime());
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

    static RemoteViews views(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_siphon);
        String title = "Siphon · Today", body, foot = "";
        try {
            File f = new File(ctx.getFilesDir(), FILE);
            if (!f.exists()) {
                body = "Open Siphon to see what's due.";
            } else {
                byte[] b = new byte[(int) Math.min(f.length(), 256 * 1024)];
                try (FileInputStream in = new FileInputStream(f)) { int r = 0; while (r < b.length) { int k = in.read(b, r, b.length - r); if (k < 0) break; r += k; } }
                JSONObject j = new JSONObject(new String(b, StandardCharsets.UTF_8));
                boolean pro = j.optBoolean("pro", false);
                JSONArray days = j.optJSONArray("days");
                String last = j.optString("until", "");
                String today = day(0);
                List<String> now = lines(days, today);
                if (!last.isEmpty() && last.compareTo(today) < 0) {
                    body = "Open Siphon to update this list.";
                } else if (now.isEmpty()) {
                    body = "✅ Nothing due today.";
                    List<String> tom = lines(days, day(1));
                    if (!tom.isEmpty()) foot = "Tomorrow: " + (pro ? String.join(" · ", tom) : tom.get(0) + (tom.size() > 1 ? " +" + (tom.size() - 1) : ""));
                } else if (pro) {
                    body = String.join("\n", now);
                    List<String> tom = lines(days, day(1));
                    tom.removeAll(now);
                    if (!tom.isEmpty()) foot = "Tomorrow: " + String.join(" · ", tom);
                } else {
                    body = now.get(0);
                    if (now.size() > 1) foot = "+" + (now.size() - 1) + " more with Siphon Pro";
                }
            }
        } catch (Exception e) {
            body = "Open Siphon to update this list.";
        }
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_body, body);
        v.setTextViewText(R.id.w_foot, foot);
        v.setViewVisibility(R.id.w_foot, foot.isEmpty() ? View.GONE : View.VISIBLE);
        Intent open = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.w_root, pi);
        return v;
    }
}
