package app.onemoretank.reptileroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home screen widget "Due Today": draws the JSON the app last gave ReptileWidgetPlugin.update (SharedPreferences).
 * The look (Dec 2026 widget review): Corkbark's forest green card, the orange title with today's date under it and the
 * app icon on the right; a row per animal (a state dot, the name, the task in the state's color); "+N More" and when it
 * was updated at the bottom. Narrow (2 cells) and tall (4x4) widgets use two-line rows, wide short ones (4x2) one-line
 * rows; as many rows as the widget's height holds (1 to 8), so nothing is ever cut in half. Under 250 dp wide the title is
 * "Due Today" with the count on the line under it ("8 Due · 2 Late"), and under 170 dp the icon steps aside for the text. The app sends today and the next 6 days ("days"), so
 * the widget stays right on later days without the app open; past those it asks to open the app.
 * No data yet shows "Open ... To Load". A tap anywhere opens the app. Anything broken falls back to that message.
 */
public class ReptileWidget extends AppWidgetProvider {
    static final String PREFS = "reptile_widget";
    static final String KEY = "data";
    static final int SLOTS = 8;
    static final int[] ROWS = { R.id.w_row1, R.id.w_row2, R.id.w_row3, R.id.w_row4, R.id.w_row5, R.id.w_row6, R.id.w_row7, R.id.w_row8 };
    static final int[] DOTS = { R.id.w_dot1, R.id.w_dot2, R.id.w_dot3, R.id.w_dot4, R.id.w_dot5, R.id.w_dot6, R.id.w_dot7, R.id.w_dot8 };
    static final int[] NAMES = { R.id.w_name1, R.id.w_name2, R.id.w_name3, R.id.w_name4, R.id.w_name5, R.id.w_name6, R.id.w_name7, R.id.w_name8 };
    static final int[] TASKS = { R.id.w_task1, R.id.w_task2, R.id.w_task3, R.id.w_task4, R.id.w_task5, R.id.w_task6, R.id.w_task7, R.id.w_task8 };

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { /* the next redraw tries again */ }
        }
    }

    /** Resized on the home screen: draw again for the new size (more or fewer rows, one- or two-line rows). */
    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { /* the next redraw tries again */ }
    }

    /** Redraws every Due Today widget; returns how many there are. */
    static int updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return 0;
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, ReptileWidget.class));
        if (ids == null || ids.length == 0) return 0;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
        return ids.length;
    }

    /** The widget's size in dp as the launcher reports it (portrait: min width, max height), or the 2x2 default. */
    static int dp(AppWidgetManager mgr, int id, String key, int dflt) {
        try { Bundle o = mgr.getAppWidgetOptions(id); int v = o == null ? 0 : o.getInt(key, 0); return v > 0 ? v : dflt; } catch (Exception e) { return dflt; }
    }

    /** How many rows fit: the height less the title, the footer and the padding, over a row's height (1 to 8). */
    static int fit(int heightDp, boolean wide) {
        int rowH = wide ? 26 : 42;
        int n = (heightDp - 86) / rowH;
        return Math.max(1, Math.min(SLOTS, n));
    }

    static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        int w = dp(mgr, id, AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180);
        int h = dp(mgr, id, AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180);
        boolean wide = w >= 250 && h < 300;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.widget_reptile_wide : R.layout.widget_reptile);
        v.setViewVisibility(R.id.w_icon, w < 170 ? View.GONE : View.VISIBLE);
        try {
            fill(ctx, v, fit(h, wide), w < 250);
        } catch (Exception e) {
            blank(ctx, v, ctx.getString(R.string.widget_load), ctx.getString(R.string.widget_load_sub));
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            v.setOnClickPendingIntent(R.id.w_root, pi);
        }
        return v;
    }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    static String dateLine() { return new SimpleDateFormat("EEE, MMM d", Locale.US).format(new Date()); }

    /** No rows to show: the title, the date, a message (Title Case) and a sentence under it. */
    static void blank(Context ctx, RemoteViews v, String title, String sub) {
        v.setTextViewText(R.id.w_title, ctx.getString(R.string.widget_title));
        v.setTextViewText(R.id.w_sub, dateLine());
        for (int id : ROWS) v.setViewVisibility(id, View.GONE);
        message(v, title, sub);
        v.setViewVisibility(R.id.w_more, View.GONE);
        v.setViewVisibility(R.id.w_stamp, View.GONE);
        v.setContentDescription(R.id.w_root, ctx.getString(R.string.app_name) + ", " + ctx.getString(R.string.widget_title) + ". " + title + ". " + sub);
    }

    static void message(RemoteViews v, String title, String sub) {
        v.setInt(R.id.w_body, "setGravity", Gravity.CENTER_VERTICAL);
        v.setTextViewText(R.id.w_etitle, title);
        v.setViewVisibility(R.id.w_etitle, View.VISIBLE);
        v.setTextViewText(R.id.w_esub, sub == null ? "" : sub);
        v.setViewVisibility(R.id.w_esub, sub == null || sub.isEmpty() ? View.GONE : View.VISIBLE);
    }

    static void fill(Context ctx, RemoteViews v, int slots, boolean narrow) throws Exception {
        String raw = prefs(ctx).getString(KEY, null);
        if (raw == null || raw.isEmpty()) { blank(ctx, v, ctx.getString(R.string.widget_load), ctx.getString(R.string.widget_load_sub)); return; }
        JSONObject d = new JSONObject(raw);
        // today's part of what the app sent ("days"), or the whole object from an older app version
        JSONObject days = d.optJSONObject("days");
        if (days != null) {
            JSONObject t = days.optJSONObject(today());
            if (t == null) { blank(ctx, v, ctx.getString(R.string.widget_stale), ctx.getString(R.string.widget_stale_sub)); return; }
            d = t.put("stamp", d.optLong("stamp", 0));
        }
        String header = d.optString("header", "").trim();
        if (header.isEmpty()) header = ctx.getString(R.string.widget_title);
        // narrow: "Due Today" on top, the count under it, so neither is cut ("Nothing Due Today" doesn't fit 2 cells)
        String count = header.matches("^\\d+ Due Today$") ? header.replace(" Today", "") : header.startsWith("Nothing") ? "Nothing Due" : "";
        v.setTextViewText(R.id.w_title, narrow ? ctx.getString(R.string.widget_title) : header);

        JSONArray rows = d.optJSONArray("rows");
        java.util.ArrayList<JSONObject> list = new java.util.ArrayList<>();
        int late = 0;
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject r = rows.optJSONObject(i);
            if (r == null) continue;
            if (r.optString("name", "").trim().isEmpty() && r.optString("text", "").trim().isEmpty()) continue;
            list.add(r);
            if ("late".equals(r.optString("state"))) late++;
        }
        String lateBit = late > 0 ? " · " + late + " Late" : "";
        v.setTextViewText(R.id.w_sub, narrow && !count.isEmpty() ? count + lateBit : dateLine() + lateBit);

        StringBuilder said = new StringBuilder(ctx.getString(R.string.app_name)).append(", ").append(header).append(". ");
        int shown = Math.min(slots, list.size());
        for (int i = 0; i < SLOTS; i++) {
            if (i >= shown) { v.setViewVisibility(ROWS[i], View.GONE); continue; }
            JSONObject r = list.get(i);
            String name = r.optString("name", "").trim(), text = r.optString("text", "").trim();
            int color = stateColor(ctx, r.optString("state", "ok"));
            v.setTextColor(DOTS[i], color);
            v.setTextViewText(NAMES[i], name.isEmpty() ? text : name);
            v.setTextViewText(TASKS[i], name.isEmpty() ? "" : text);
            v.setViewVisibility(TASKS[i], name.isEmpty() || text.isEmpty() ? View.GONE : View.VISIBLE);
            v.setTextColor(TASKS[i], color);
            v.setViewVisibility(ROWS[i], View.VISIBLE);
            said.append(name).append(text.isEmpty() || name.isEmpty() ? "" : ", ").append(text).append(". ");
        }
        if (shown == 0) {
            String empty = d.optString("empty", "").trim();
            if (empty.isEmpty()) empty = ctx.getString(R.string.widget_empty);
            boolean noAnimals = empty.startsWith("Add");
            message(v, empty, noAnimals ? ctx.getString(R.string.widget_first_sub) : "");
            said.append(empty).append(". ");
        } else {
            v.setInt(R.id.w_body, "setGravity", Gravity.TOP);
            v.setViewVisibility(R.id.w_etitle, View.GONE);
            v.setViewVisibility(R.id.w_esub, View.GONE);
        }
        int more = list.size() - shown;
        v.setTextViewText(R.id.w_more, more > 0 ? "+" + more + " More" : "");
        v.setViewVisibility(R.id.w_more, more > 0 ? View.VISIBLE : View.INVISIBLE);
        if (more > 0) said.append(more).append(" more. ");

        long stamp = d.optLong("stamp", 0);
        if (narrow && more > 0) stamp = 0; // 2 cells hold "+N More" or the time, not both
        if (stamp > 0) {
            int flags = DateUtils.FORMAT_SHOW_TIME;
            if (!DateUtils.isToday(stamp)) flags |= DateUtils.FORMAT_SHOW_DATE | DateUtils.FORMAT_ABBREV_MONTH;
            v.setTextViewText(R.id.w_stamp, "Updated " + DateUtils.formatDateTime(ctx, stamp, flags));
            v.setViewVisibility(R.id.w_stamp, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.w_stamp, View.GONE);
        }
        if (more <= 0 && stamp <= 0) v.setViewVisibility(R.id.w_more, View.GONE);
        v.setContentDescription(R.id.w_root, said.toString().trim());
    }

    static int stateColor(Context ctx, String state) {
        switch (state == null ? "" : state) {
            case "late": return ctx.getColor(R.color.widget_late);
            case "due": return ctx.getColor(R.color.widget_due);
            case "soon": return ctx.getColor(R.color.widget_soon);
            default: return ctx.getColor(R.color.widget_ok);
        }
    }
}
