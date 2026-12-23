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

        @Override
        public void onDataSetChanged() {
            rows = SiphonWidget.rows(SiphonWidget.read(ctx));
            queue = SiphonWidget.queue(ctx);
            SharedPreferences p = SiphonWidget.prefs(ctx);
            armed = p.getString("armed", "");
            armedAt = p.getLong("armedAt", 0);
        }

        @Override public int getCount() { return rows.size(); }

        @Override
        public RemoteViews getViewAt(int i) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_row);
            if (i < 0 || i >= rows.size()) return v;
            JSONObject r = rows.get(i);
            String key = r.optString("key");
            boolean open = !r.optString("open").isEmpty();
            boolean done = SiphonWidget.queued(queue, key);
            boolean arm = !done && !open && key.equals(armed) && System.currentTimeMillis() - armedAt <= SiphonWidget.ARM_MS;
            v.setTextViewText(R.id.r_text, r.optString("text"));
            String side = done ? "✓ Logged · Tap To Undo" : arm ? "Tap Again To Log" : open ? "Open ›" : "✓";
            v.setTextViewText(R.id.r_side, side);
            v.setInt(R.id.r_root, "setBackgroundResource", done ? R.drawable.widget_row_done : arm ? R.drawable.widget_row_arm : R.drawable.widget_row);
            v.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("key", key));
            return v;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
