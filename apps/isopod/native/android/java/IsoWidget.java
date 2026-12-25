package __PKG__;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.text.SpannableStringBuilder;
import android.text.style.ForegroundColorSpan;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home screen widget "Due Today": draws the JSON the app hands IsoWidgetPlugin.update
 * ({title, sub, rows: [{name, what}], empty, updated}), kept in SharedPreferences "isowidget".
 * Up to 5 rows "name — what", or the empty text when there are none. A tap anywhere opens the app.
 */
public class IsoWidget extends AppWidgetProvider {
    static final String PREFS = "isowidget";
    static final String KEY = "json";
    static final int[] ROWS = { R.id.iso_row1, R.id.iso_row2, R.id.iso_row3, R.id.iso_row4, R.id.iso_row5 };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        RemoteViews v = views(ctx);
        for (int id : ids) mgr.updateAppWidget(id, v);
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Redraws every Due Today widget on the home screen. */
    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return;
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, IsoWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = views(ctx);
        for (int id : ids) mgr.updateAppWidget(id, v);
    }

    // What the app saved, for today by this phone's clock: the app sends the next 7 days ("days": {"YYYY-MM-DD": {sub, rows,
    // empty}}), so the widget is right on later days too without the app open. Past those days it asks to open the app.
    static JSONObject read(Context ctx) {
        try {
            String s = prefs(ctx).getString(KEY, null);
            if (s == null) return null;
            JSONObject j = new JSONObject(s);
            JSONObject days = j.optJSONObject("days");
            if (days == null) return j;
            String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
            JSONObject d = days.optJSONObject(today);
            JSONObject out = new JSONObject();
            out.put("title", j.optString("title", ""));
            if (d == null) {
                out.put("sub", "");
                out.put("rows", new JSONArray());
                out.put("empty", "Open " + ctx.getString(R.string.app_name) + " to update");
            } else {
                out.put("sub", d.optString("sub", ""));
                out.put("rows", d.optJSONArray("rows") == null ? new JSONArray() : d.optJSONArray("rows"));
                out.put("empty", d.optString("empty", ""));
            }
            return out;
        } catch (Exception e) { return null; }
    }

    static RemoteViews views(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.iso_widget);
        JSONObject j = read(ctx);
        String appName = ctx.getString(R.string.app_name);
        String title = j == null ? "" : j.optString("title", "");
        String sub = j == null ? "" : j.optString("sub", "");
        String empty = j == null ? "Open " + appName + " to see what\u2019s due" : j.optString("empty", "Nothing Due Today");
        v.setTextViewText(R.id.iso_title, title.isEmpty() ? ctx.getString(R.string.widget_name) : title);
        v.setTextViewText(R.id.iso_sub, sub);
        v.setViewVisibility(R.id.iso_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);

        JSONArray rows = j == null ? null : j.optJSONArray("rows");
        int shown = 0;
        if (rows != null) {
            for (int i = 0; i < rows.length() && shown < ROWS.length; i++) {
                JSONObject r = rows.optJSONObject(i);
                if (r == null) continue;
                String name = r.optString("name", "");
                String what = r.optString("what", "");
                if (name.isEmpty() && what.isEmpty()) continue;
                SpannableStringBuilder line = new SpannableStringBuilder(name);
                if (!what.isEmpty()) {
                    if (!name.isEmpty()) line.append(" \u2014 ");
                    int at = line.length();
                    line.append(what);
                    line.setSpan(new ForegroundColorSpan(0xB3EFE6D0), at, line.length(), 0);
                }
                v.setTextViewText(ROWS[shown], line);
                v.setViewVisibility(ROWS[shown], View.VISIBLE);
                shown++;
            }
        }
        for (int k = shown; k < ROWS.length; k++) v.setViewVisibility(ROWS[k], View.GONE);
        v.setTextViewText(R.id.iso_empty, empty);
        v.setViewVisibility(R.id.iso_empty, shown == 0 ? View.VISIBLE : View.GONE);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.iso_root, pi);
        return v;
    }
}
