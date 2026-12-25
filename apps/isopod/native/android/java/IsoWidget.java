package __PKG__;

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
 * Home screen widget "Due Today": draws the JSON the app hands IsoWidgetPlugin.update
 * ({title, sub, rows: [{name, what, late}], count, empty, updated, days}), kept in SharedPreferences "isowidget".
 * The look (Dec 2026 widget review): Leaflitter's brown card, the leaf-green serif title with the colonies line under it
 * and the app icon on the right; a row per colony (an amber dot, coral when days late; the colony; what it needs);
 * "+N More" and when it was updated at the bottom. Narrow (2 cells) and tall (4x4) widgets use two-line rows, wide short
 * ones (4x2) one-line rows; as many rows as the height holds (1 to 8), so nothing is cut in half. Under 250 dp wide a late
 * row says what it needs (in coral) without "· 4d Late", and under 170 dp the icon steps aside. A tap anywhere opens the app.
 */
public class IsoWidget extends AppWidgetProvider {
    static final String PREFS = "isowidget";
    static final String KEY = "json";
    static final int SLOTS = 8;
    static final int[] ROWS = { R.id.iso_row1, R.id.iso_row2, R.id.iso_row3, R.id.iso_row4, R.id.iso_row5, R.id.iso_row6, R.id.iso_row7, R.id.iso_row8 };
    static final int[] DOTS = { R.id.iso_dot1, R.id.iso_dot2, R.id.iso_dot3, R.id.iso_dot4, R.id.iso_dot5, R.id.iso_dot6, R.id.iso_dot7, R.id.iso_dot8 };
    static final int[] NAMES = { R.id.iso_name1, R.id.iso_name2, R.id.iso_name3, R.id.iso_name4, R.id.iso_name5, R.id.iso_name6, R.id.iso_name7, R.id.iso_name8 };
    static final int[] TASKS = { R.id.iso_task1, R.id.iso_task2, R.id.iso_task3, R.id.iso_task4, R.id.iso_task5, R.id.iso_task6, R.id.iso_task7, R.id.iso_task8 };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { /* the next redraw tries again */ }
        }
    }

    /** Resized on the home screen: draw again for the new size. */
    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { /* the next redraw tries again */ }
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Redraws every Due Today widget on the home screen. */
    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return;
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, IsoWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) {
            try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { /* the next redraw tries again */ }
        }
    }

    static int dp(AppWidgetManager mgr, int id, String key, int dflt) {
        try { Bundle o = mgr.getAppWidgetOptions(id); int v = o == null ? 0 : o.getInt(key, 0); return v > 0 ? v : dflt; } catch (Exception e) { return dflt; }
    }

    /** How many rows fit: the height less the title, the footer and the padding, over a row's height (1 to 8). */
    static int fit(int heightDp, boolean wide) {
        int rowH = wide ? 26 : 42;
        return Math.max(1, Math.min(SLOTS, (heightDp - 86) / rowH));
    }

    // What the app saved, for today by this phone's clock: the app sends the next 7 days ("days": {"YYYY-MM-DD": {sub, rows,
    // count, empty}}), so the widget is right on later days too without the app open. Past those days it asks to open the app.
    static JSONObject read(Context ctx) {
        try {
            String s = prefs(ctx).getString(KEY, null);
            if (s == null) return null;
            JSONObject j = new JSONObject(s);
            JSONObject days = j.optJSONObject("days");
            if (days == null) return j;
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            JSONObject d = days.optJSONObject(today);
            JSONObject out = new JSONObject();
            out.put("title", j.optString("title", ""));
            out.put("updated", j.optLong("updated", 0));
            if (d == null) {
                out.put("sub", "");
                out.put("rows", new JSONArray());
                out.put("stale", true);
            } else {
                out.put("sub", d.optString("sub", ""));
                out.put("rows", d.optJSONArray("rows") == null ? new JSONArray() : d.optJSONArray("rows"));
                out.put("count", d.optInt("count", -1));
                out.put("empty", d.optString("empty", ""));
            }
            return out;
        } catch (Exception e) { return null; }
    }

    static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        int w = dp(mgr, id, AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180);
        int h = dp(mgr, id, AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180);
        boolean wide = w >= 250 && h < 300, narrow = w < 250;
        int slots = fit(h, wide);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.iso_widget_wide : R.layout.iso_widget);
        v.setViewVisibility(R.id.iso_icon, w < 170 ? View.GONE : View.VISIBLE);
        JSONObject j = read(ctx);
        String appName = ctx.getString(R.string.app_name);
        String title = j == null ? "" : j.optString("title", "");
        if (title.isEmpty()) title = ctx.getString(R.string.widget_name);
        String sub = j == null ? "" : j.optString("sub", "");
        v.setTextViewText(R.id.iso_title, title);
        v.setTextViewText(R.id.iso_sub, sub);
        v.setViewVisibility(R.id.iso_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
        StringBuilder said = new StringBuilder(appName).append(", ").append(title).append(". ");
        if (!sub.isEmpty()) said.append(sub).append(". ");

        JSONArray rows = j == null ? null : j.optJSONArray("rows");
        java.util.ArrayList<JSONObject> list = new java.util.ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject r = rows.optJSONObject(i);
            if (r == null || (r.optString("name", "").isEmpty() && r.optString("what", "").isEmpty())) continue;
            list.add(r);
        }
        int shown = Math.min(slots, list.size());
        for (int k = 0; k < SLOTS; k++) {
            if (k >= shown) { v.setViewVisibility(ROWS[k], View.GONE); continue; }
            JSONObject r = list.get(k);
            String name = r.optString("name", ""), what = r.optString("what", "");
            int late = r.optInt("late", 0);
            int color = ctx.getColor(late > 0 ? R.color.iso_late : R.color.iso_due);
            String task = what + (late > 0 && !narrow ? " · " + late + "d Late" : "");
            v.setTextColor(DOTS[k], color);
            v.setTextViewText(NAMES[k], name.isEmpty() ? task : name);
            v.setTextViewText(TASKS[k], name.isEmpty() ? "" : task);
            v.setTextColor(TASKS[k], color);
            v.setViewVisibility(TASKS[k], name.isEmpty() || what.isEmpty() ? View.GONE : View.VISIBLE);
            v.setViewVisibility(ROWS[k], View.VISIBLE);
            said.append(name).append(name.isEmpty() || task.isEmpty() ? "" : ", ").append(task).append(late > 0 && narrow ? ", " + late + " days late" : "").append(". ");
        }
        // nothing to list: a short headline and a sentence (never opened, a week old, no colonies, all tended)
        String eTitle = null, eSub = null;
        if (shown == 0) {
            if (j == null) { eTitle = "Open " + appName + " To Load"; eSub = "Misting, protein and top-ups due today show here."; }
            else if (j.optBoolean("stale", false)) { eTitle = "Open " + appName + " To Update"; eSub = "It shows a week ahead from when the app was last opened."; }
            else {
                String empty = j.optString("empty", "");
                eTitle = sub.startsWith("No Colonies") ? "Add Your First Colony" : "Every Colony Is Tended";
                eSub = empty.isEmpty() ? null : empty;
            }
            said.append(eTitle).append(". ");
        }
        v.setInt(R.id.iso_body, "setGravity", shown == 0 ? Gravity.CENTER_VERTICAL : Gravity.TOP);
        v.setTextViewText(R.id.iso_etitle, eTitle == null ? "" : eTitle);
        v.setViewVisibility(R.id.iso_etitle, eTitle == null ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.iso_esub, eSub == null ? "" : eSub);
        v.setViewVisibility(R.id.iso_esub, eSub == null ? View.GONE : View.VISIBLE);

        int total = j == null ? 0 : Math.max(list.size(), j.optInt("count", -1));
        int more = total - shown;
        v.setTextViewText(R.id.iso_more, more > 0 ? "+" + more + " More" : "");
        if (more > 0) said.append(more).append(" more. ");
        long stamp = j == null ? 0 : j.optLong("updated", 0);
        if (narrow && more > 0) stamp = 0; // 2 cells hold "+N More" or the time, not both
        if (stamp > 0 && shown > 0) {
            int flags = DateUtils.FORMAT_SHOW_TIME;
            if (!DateUtils.isToday(stamp)) flags |= DateUtils.FORMAT_SHOW_DATE | DateUtils.FORMAT_ABBREV_MONTH;
            v.setTextViewText(R.id.iso_stamp, "Updated " + DateUtils.formatDateTime(ctx, stamp, flags));
            v.setViewVisibility(R.id.iso_stamp, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.iso_stamp, View.GONE);
        }
        v.setViewVisibility(R.id.iso_more, more > 0 ? View.VISIBLE : (stamp > 0 && shown > 0 ? View.INVISIBLE : View.GONE));
        v.setContentDescription(R.id.iso_root, said.toString().trim());

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.iso_root, pi);
        return v;
    }
}
