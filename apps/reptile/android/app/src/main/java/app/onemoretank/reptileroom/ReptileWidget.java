package app.onemoretank.reptileroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.format.DateUtils;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home screen widget "Due Today": draws the JSON the app last gave ReptileWidgetPlugin.update (SharedPreferences).
 * Up to 5 rows (with more, the 5th says "+N More"); no data yet shows "Open ... To Load". A tap anywhere opens the app.
 * Anything missing or broken in the data falls back to that message, never a crash.
 */
public class ReptileWidget extends AppWidgetProvider {
    static final String PREFS = "reptile_widget";
    static final String KEY = "data";
    static final int[] ROWS = { R.id.w_row1, R.id.w_row2, R.id.w_row3, R.id.w_row4, R.id.w_row5 };

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            try { mgr.updateAppWidget(id, views(ctx)); } catch (Exception e) { /* the next redraw tries again */ }
        }
    }

    /** Redraws every Due Today widget; returns how many there are. */
    static int updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return 0;
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, ReptileWidget.class));
        if (ids == null || ids.length == 0) return 0;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx));
        return ids.length;
    }

    static RemoteViews views(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_reptile);
        try {
            fill(ctx, v);
        } catch (Exception e) {
            blank(ctx, v);
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            v.setOnClickPendingIntent(android.R.id.background, pi);
        }
        return v;
    }

    /** No data (or data that can't be read): the title and "Open ... To Load". */
    static void blank(Context ctx, RemoteViews v) {
        v.setTextViewText(R.id.w_header, ctx.getString(R.string.widget_title));
        for (int id : ROWS) v.setViewVisibility(id, View.GONE);
        v.setTextViewText(R.id.w_empty, ctx.getString(R.string.widget_load));
        v.setViewVisibility(R.id.w_empty, View.VISIBLE);
        v.setViewVisibility(R.id.w_stamp, View.GONE);
    }

    static void fill(Context ctx, RemoteViews v) throws Exception {
        String raw = prefs(ctx).getString(KEY, null);
        if (raw == null || raw.isEmpty()) { blank(ctx, v); return; }
        JSONObject d = new JSONObject(raw);
        String header = d.optString("header", "");
        v.setTextViewText(R.id.w_header, header.isEmpty() ? ctx.getString(R.string.widget_title) : header);

        JSONArray rows = d.optJSONArray("rows");
        int n = rows == null ? 0 : rows.length();
        int shown = 0;
        for (int i = 0; i < ROWS.length; i++) {
            CharSequence text = null;
            if (i < n) {
                if (i == ROWS.length - 1 && n > ROWS.length) text = more(ctx, n - i);
                else text = row(ctx, rows.optJSONObject(i));
            }
            if (text == null) { v.setViewVisibility(ROWS[i], View.GONE); continue; }
            v.setTextViewText(ROWS[i], text);
            v.setViewVisibility(ROWS[i], View.VISIBLE);
            shown++;
        }
        if (shown == 0) {
            String empty = d.optString("empty", "");
            v.setTextViewText(R.id.w_empty, empty.isEmpty() ? ctx.getString(R.string.widget_empty) : empty);
            v.setViewVisibility(R.id.w_empty, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.w_empty, View.GONE);
        }

        long stamp = d.optLong("stamp", 0);
        if (stamp > 0) {
            int flags = DateUtils.FORMAT_SHOW_TIME;
            if (!DateUtils.isToday(stamp)) flags |= DateUtils.FORMAT_SHOW_DATE | DateUtils.FORMAT_ABBREV_MONTH;
            v.setTextViewText(R.id.w_stamp, "Updated " + DateUtils.formatDateTime(ctx, stamp, flags));
            v.setViewVisibility(R.id.w_stamp, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.w_stamp, View.GONE);
        }
    }

    static int stateColor(Context ctx, String state) {
        switch (state == null ? "" : state) {
            case "late": return ctx.getColor(R.color.widget_late);
            case "due": return ctx.getColor(R.color.widget_due);
            case "soon": return ctx.getColor(R.color.widget_soon);
            default: return ctx.getColor(R.color.widget_ok);
        }
    }

    /** "● Noodle · Feed Due Today": the dot and the task in the state's color, the name in bold. */
    static CharSequence row(Context ctx, JSONObject r) {
        if (r == null) return null;
        String name = r.optString("name", "").trim();
        String text = r.optString("text", "").trim();
        if (name.isEmpty() && text.isEmpty()) return null;
        int color = stateColor(ctx, r.optString("state", "ok"));
        SpannableStringBuilder b = new SpannableStringBuilder();
        b.append("● ");
        b.setSpan(new ForegroundColorSpan(color), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (!name.isEmpty()) {
            int s = b.length();
            b.append(name);
            b.setSpan(new StyleSpan(Typeface.BOLD), s, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            if (!text.isEmpty()) b.append(" · ");
        }
        if (!text.isEmpty()) {
            int s = b.length();
            b.append(text);
            b.setSpan(new ForegroundColorSpan(color), s, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        return b;
    }

    static CharSequence more(Context ctx, int count) {
        SpannableStringBuilder b = new SpannableStringBuilder("+" + count + " More");
        b.setSpan(new ForegroundColorSpan(ctx.getColor(R.color.widget_muted)), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return b;
    }
}
