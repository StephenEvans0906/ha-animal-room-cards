package io.github.stephenevans0906.fishroom;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.style.ForegroundColorSpan;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * "Tank" (2x2, resizable; the tank is picked in WidgetConfigActivity when it's added): the tank's name, days since
 * its last water change and when the next one is due, its last test values that are out of range, and its tasks due
 * today. Siphon Pro: tap a task twice to log it (the Today widget's queue). Siphon Free: read-only, the footer opens the
 * Siphon Pro sheet. The header opens the tank in Siphon.
 */
public class SiphonTankWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
        WidgetKit.scheduleMidnight(ctx);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) { mgr.updateAppWidget(id, views(ctx, mgr, id)); }

    @Override
    public void onRestored(Context ctx, int[] oldIds, int[] newIds) { WidgetKit.restore(ctx, oldIds, newIds); } // a backup restored on a new phone: ids change

    @Override
    public void onDeleted(Context ctx, int[] ids) { WidgetKit.forget(ctx, ids); }

    @Override
    public void onDisabled(Context ctx) { WidgetKit.scheduleMidnight(ctx); }

    static void updateAll(Context ctx, AppWidgetManager mgr) {
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonTankWidget.class));
        if (ids == null) return;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
    }

    static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        try { return draw(ctx, mgr, id); } catch (Exception e) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_tank);
            v.setTextViewText(R.id.t_name, "Siphon");
            v.setTextViewText(R.id.t_sub, "Open Siphon");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            return v;
        }
    }

    /**
     * "WC 5d Ago · Next In 2d"; when due or late the urgent part comes first so a narrow widget never cuts it:
     * "WC 3d Overdue · Last 10d Ago" (amber, soft red from a week), "WC Due Today · Last 7d Ago".
     */
    static CharSequence wcLine(JSONObject t, String today) {
        SpannableStringBuilder b = new SpannableStringBuilder();
        String last = t.optString("lastWc", ""), next = t.optString("nextWc", "");
        Integer since = WidgetKit.between(last, today), left = WidgetKit.between(today, next);
        String ago = since == null ? "No WC Logged" : WidgetKit.ago(since);
        if (t.optInt("wcDays", 30) == 0 || left == null) { b.append(since == null ? ago : "WC " + ago); if (t.optInt("wcDays", 30) == 0) b.append(" · As Needed"); return b; }
        if (left > 0) { b.append(since == null ? "Next WC" : "WC " + ago + " · Next").append(left == 1 ? " Tomorrow" : " In " + left + "d"); return b; }
        b.append("WC ");
        int at = b.length();
        b.append(left == 0 ? "Due Today" : -left + "d Overdue");
        b.setSpan(new ForegroundColorSpan(left < 0 && -left >= 7 ? WidgetKit.RED : WidgetKit.AMBER), at, b.length(), 0);
        b.append(since == null ? " · None Logged" : " · Last " + ago);
        return b;
    }

    static RemoteViews draw(Context ctx, AppWidgetManager mgr, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_tank);
        int w = WidgetKit.widthDp(mgr, id, 150), h = WidgetKit.heightDp(mgr, id, 150);
        JSONObject j = SiphonWidget.read(ctx);
        boolean pro = WidgetKit.pro(j);
        v.removeAllViews(R.id.t_chips);
        v.removeAllViews(R.id.t_rows);
        WidgetKit.show(v, R.id.t_chips, false);
        WidgetKit.show(v, R.id.t_rows, false);
        WidgetKit.show(v, R.id.t_empty, false);
        WidgetKit.show(v, R.id.t_foot, false);
        int st = WidgetKit.state(j);
        String tankId = WidgetKit.tankFor(ctx, id);
        JSONObject t = WidgetKit.tank(j, tankId);
        if (st != WidgetKit.READY) {
            v.setTextViewText(R.id.t_name, st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date");
            v.setTextViewText(R.id.t_sub, WidgetKit.blocker(st));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.t_head, WidgetKit.openApp(ctx)); // a redraw keeps old taps: set every one
            return v;
        }
        if (t == null) { // none picked yet, or that tank was archived or deleted
            v.setTextViewText(R.id.t_name, tankId.isEmpty() ? "Pick A Tank" : "Tank Not Found");
            v.setTextViewText(R.id.t_sub, "Tap To Choose A Tank");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.pickTank(ctx, id));
            v.setOnClickPendingIntent(R.id.t_head, WidgetKit.pickTank(ctx, id));
            return v;
        }
        String today = WidgetKit.day(0), tid = t.optString("id");
        v.setTextViewText(R.id.t_name, t.optString("name", "Tank"));
        v.setTextViewText(R.id.t_sub, wcLine(t, today));
        v.setOnClickPendingIntent(R.id.t_head, WidgetKit.openTank(ctx, id, tid, "tank"));
        v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openTank(ctx, id, tid, "tank"));

        // out-of-range values as pills ("pH 8.4 ↑"), as many as fit; all in range: one green pill
        JSONArray tests = t.optJSONArray("tests");
        List<JSONObject> bad = new ArrayList<>();
        int ranged = 0;
        if (tests != null) for (int i = 0; i < tests.length(); i++) {
            JSONObject x = tests.optJSONObject(i); if (x == null) continue;
            String out = x.isNull("out") ? null : x.optString("out", "");
            if (out != null) ranged++;
            if ("hi".equals(out) || "lo".equals(out)) bad.add(x);
        }
        int chipRoom = Math.max(1, (w - 30) / 74);
        if (!bad.isEmpty()) {
            int shownChips = 0;
            // too many: name as many as fit beside a "+N" pill (always at least one named)
            int named = bad.size() > chipRoom ? Math.max(1, chipRoom - 1) : bad.size();
            for (JSONObject x : bad) {
                if (shownChips >= named) break;
                v.addView(R.id.t_chips, chip(ctx, x.optString("name") + " " + x.optString("v") + ("hi".equals(x.optString("out")) ? " ↑" : " ↓"), false));
                shownChips++;
            }
            if (bad.size() > shownChips) v.addView(R.id.t_chips, chip(ctx, "+" + (bad.size() - shownChips), false));
            WidgetKit.show(v, R.id.t_chips, true);
        } else if (ranged > 0) {
            v.addView(R.id.t_chips, chip(ctx, "✓ Tests In Range", true));
            WidgetKit.show(v, R.id.t_chips, true);
        }
        boolean chips = !bad.isEmpty() || ranged > 0;

        String foot = "";
        if (!today.equals(j.optString("rowsFor", ""))) {
            // a new day since Siphon last wrote the rows: no tasks to tick until it opens
            WidgetKit.show(v, R.id.t_empty, true);
            v.setTextViewText(R.id.t_emptyicon, "↻");
            v.setInt(R.id.t_emptyicon, "setBackgroundResource", R.drawable.widget_icon_bg);
            v.setTextColor(R.id.t_emptyicon, WidgetKit.TEAL);
            v.setTextViewText(R.id.t_emptytext, "Open Siphon For Today\u2019s Tasks");
            return v;
        }
        List<JSONObject> rows = WidgetKit.rowsOf(j, tid);
        if (rows.isEmpty()) {
            WidgetKit.show(v, R.id.t_empty, true);
            v.setTextViewText(R.id.t_emptyicon, "✓");
            v.setInt(R.id.t_emptyicon, "setBackgroundResource", R.drawable.widget_big_done);
            v.setTextColor(R.id.t_emptyicon, WidgetKit.GREEN);
            v.setTextViewText(R.id.t_emptytext, "Nothing Due Today");
            return v;
        }
        // as many rows as the height takes (about 39dp each, after the header, the pills and the footer)
        boolean freeFoot = !pro;
        int room = h - 22 - 40 - (chips ? 28 : 0) - (freeFoot ? 20 : 0);
        int fit = Math.max(1, room / 39);
        if (rows.size() > fit && !freeFoot) fit = Math.max(1, (room - 20) / 39); // room for "+N More"
        WidgetKit.Taps taps = new WidgetKit.Taps(ctx);
        int n = Math.min(fit, rows.size()), left = 0;
        for (JSONObject r : rows) if (!pro || !taps.done(r.optString("key"))) left++;
        for (int i = 0; i < n; i++) v.addView(R.id.t_rows, row(ctx, id, rows.get(i), pro, taps, i == n - 1));
        WidgetKit.show(v, R.id.t_rows, true);
        if (!pro) foot = "Tick These Off With Siphon Pro";
        else if (rows.size() > n) foot = "+" + (rows.size() - n) + " More · Open Siphon";
        else if (left == 0) foot = "All Done ✓";
        if (!foot.isEmpty()) {
            WidgetKit.text(v, R.id.t_foot, foot);
            v.setTextColor(R.id.t_foot, left == 0 && pro ? WidgetKit.GREEN : WidgetKit.MUTED);
            v.setOnClickPendingIntent(R.id.t_foot, pro ? WidgetKit.openTank(ctx, id, tid, "tank") : WidgetKit.openPro(ctx));
        }
        return v;
    }

    static RemoteViews chip(Context ctx, String s, boolean ok) {
        RemoteViews c = new RemoteViews(ctx.getPackageName(), R.layout.widget_chip);
        c.setTextViewText(R.id.c_chip, s);
        if (ok) { c.setInt(R.id.c_chip, "setBackgroundResource", R.drawable.widget_chip_ok); c.setTextColor(R.id.c_chip, WidgetKit.GREEN); }
        return c;
    }

    static RemoteViews row(Context ctx, int widgetId, JSONObject r, boolean pro, WidgetKit.Taps taps, boolean last) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_mini_row);
        String key = r.optString("key");
        boolean open = !r.optString("open").isEmpty();
        boolean done = pro && taps.done(key);
        boolean arm = pro && !done && !open && taps.armed(key);
        int late = r.optInt("late", 0);
        v.setImageViewResource(R.id.m_icon, WidgetKit.icon(r.optString("kind")));
        SpannableStringBuilder b = new SpannableStringBuilder(r.optString("title", r.optString("text")));
        if (done) { b.append(" · Logged"); b.setSpan(new ForegroundColorSpan(WidgetKit.GREEN), b.length() - 9, b.length(), 0); }
        else if (arm) { b.clear(); b.append("Tap Again To Log"); b.setSpan(new ForegroundColorSpan(WidgetKit.AMBER), 0, b.length(), 0); }
        else if (late > 0) { int at = b.length(); b.append(" · ").append(String.valueOf(late)).append("d"); b.setSpan(new ForegroundColorSpan(late >= 7 ? WidgetKit.RED : WidgetKit.AMBER), at, b.length(), 0); }
        v.setTextViewText(R.id.m_title, b);
        v.setTextColor(R.id.m_title, done ? WidgetKit.DIM : WidgetKit.WHITE);
        WidgetKit.show(v, R.id.m_check, pro);
        if (open) { v.setInt(R.id.m_check, "setBackgroundResource", 0); v.setTextViewText(R.id.m_check, "›"); v.setTextColor(R.id.m_check, WidgetKit.TEAL); }
        else {
            v.setInt(R.id.m_check, "setBackgroundResource", done ? R.drawable.widget_check_done : arm ? R.drawable.widget_check_arm : R.drawable.widget_check);
            v.setTextViewText(R.id.m_check, done ? "✓" : "");
            v.setTextColor(R.id.m_check, WidgetKit.WHITE);
        }
        WidgetKit.show(v, R.id.m_div, !last);
        // Pro: tap twice to log (an open row opens its tank); Free: opens the tank in Siphon
        v.setOnClickPendingIntent(R.id.m_root, pro ? WidgetKit.tapRow(ctx, widgetId, key) : WidgetKit.openTank(ctx, widgetId, r.optString("tank"), "tank"));
        return v;
    }
}
