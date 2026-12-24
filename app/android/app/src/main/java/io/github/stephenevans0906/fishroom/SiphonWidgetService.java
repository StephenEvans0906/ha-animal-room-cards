package io.github.stephenevans0906.fishroom;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** The Pro widget's rows: one per thing due today, each showing its tap-twice state. */
public class SiphonWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new Rows(getApplicationContext()); }

    static class Rows implements RemoteViewsFactory {
        final Context ctx;
        List<JSONObject> rows = new ArrayList<>();
        JSONArray queue = new JSONArray();
        String armed = "";
        long armedAt = 0;

        Rows(Context c) { ctx = c; }

        @Override public void onCreate() {}
        @Override public void onDestroy() {}

        boolean pro = false;

        @Override
        public void onDataSetChanged() {
            JSONObject j = SiphonWidget.read(ctx);
            pro = j != null && j.optBoolean("pro", false);
            rows = SiphonWidget.rows(j);
            queue = SiphonWidget.queue(ctx);
            SharedPreferences p = SiphonWidget.prefs(ctx);
            armed = p.getString("armed", "");
            armedAt = p.getLong("armedAt", 0);
        }

        @Override public int getCount() { return rows.size(); }

        // single-colour line icons, shared by every Siphon widget (WidgetKit.icon)
        static int icon(String kind) { return WidgetKit.icon(kind); }

        @Override
        public RemoteViews getViewAt(int i) {
            // a row that can't be drawn shows its plain text instead of leaving the list on "Loading..."
            try { return row(i); } catch (Exception e) {
                RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_row);
                v.setTextViewText(R.id.r_title, i >= 0 && i < rows.size() ? rows.get(i).optString("text") : "");
                return v;
            }
        }

        RemoteViews row(int i) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_row);
            if (i < 0 || i >= rows.size()) return v;
            JSONObject r = rows.get(i);
            String key = r.optString("key");
            boolean open = !r.optString("open").isEmpty();
            boolean done = pro && SiphonWidget.queued(queue, key);
            boolean arm = pro && !done && !open && key.equals(armed) && System.currentTimeMillis() - armedAt <= SiphonWidget.ARM_MS;
            // v2 rows: the task without its amount on line 1, the amount on line 2 ("2 ml · Blue Dreams"), so neither is cut
            String title = r.has("name") ? r.optString("name") : r.optString("title", r.optString("text")), sub = r.optString("sub", "");
            String amt = WidgetKit.str(r, "amt");
            if (!amt.isEmpty()) sub = sub.isEmpty() ? amt : amt + " · " + sub;
            int late = r.optInt("late", 0);
            v.setImageViewResource(R.id.r_icon, icon(r.optString("kind")));
            v.setTextViewText(R.id.r_title, title);
            v.setTextColor(R.id.r_title, done ? WidgetKit.DIM : WidgetKit.WHITE);
            if (done) { v.setTextViewText(R.id.r_sub, "Logged · Tap To Undo"); v.setTextColor(R.id.r_sub, 0xFF5FD39B); }
            else if (arm) { v.setTextViewText(R.id.r_sub, "Tap Again To Log"); v.setTextColor(R.id.r_sub, 0xFFF2B14C); }
            else { v.setTextViewText(R.id.r_sub, sub); v.setTextColor(R.id.r_sub, 0xFF93AEB5); }
            boolean showLate = late > 0 && !done && !arm;
            v.setTextViewText(R.id.r_late, "· " + late + "d Late"); // short, and its view never shrinks (widget_row.xml)
            v.setViewVisibility(R.id.r_late, showLate ? android.view.View.VISIBLE : android.view.View.GONE);
            v.setTextColor(R.id.r_late, late >= 7 ? 0xFFFF8A7A : 0xFFF2B14C); // a week or more late: soft red
            // the round check: an empty ring, amber once armed, green with a tick once logged; a test row shows ›
            v.setViewVisibility(R.id.r_check, pro ? android.view.View.VISIBLE : android.view.View.GONE);
            if (open) { v.setInt(R.id.r_check, "setBackgroundResource", 0); v.setTextViewText(R.id.r_check, "›"); v.setTextColor(R.id.r_check, 0xFF6FD3C5); }
            else {
                v.setInt(R.id.r_check, "setBackgroundResource", done ? R.drawable.widget_check_done : arm ? R.drawable.widget_check_arm : R.drawable.widget_check);
                v.setTextViewText(R.id.r_check, done ? "✓" : "");
                v.setTextColor(R.id.r_check, 0xFFFFFFFF);
            }
            v.setViewVisibility(R.id.r_div, i == rows.size() - 1 ? android.view.View.GONE : android.view.View.VISIBLE);
            // TalkBack reads the row as one: the task, its tank, how late, and what a tap does now (the round check is only a picture)
            v.setContentDescription(R.id.r_root, WidgetKit.said(title, done ? "Logged" : sub, showLate ? late + " Days Late" : "", done ? "Tap To Undo" : arm ? "Tap Again To Log" : !pro ? "" : open ? "Tap To Open" : "Tap Twice To Log"));
            v.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("key", key));
            return v;
        }

        // while a row loads: an empty row, not Android's "Loading..." text
        @Override public RemoteViews getLoadingView() { return new RemoteViews(ctx.getPackageName(), R.layout.widget_row); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
