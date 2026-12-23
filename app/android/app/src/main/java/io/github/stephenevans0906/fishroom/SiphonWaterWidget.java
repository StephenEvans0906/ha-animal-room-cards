package io.github.stephenevans0906.fishroom;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.style.ForegroundColorSpan;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * "Water" (2x2 or 3x2, resizable; the tank is picked in WidgetConfigActivity): one tank's last test values, each
 * coloured against its target (green inside, soft red outside, white with no target) with the range under it,
 * then its warnings (Falling, Swing, Rising) and, with Siphon Pro, its insights. Siphon Free: the footer opens the
 * Siphon Pro sheet. A tap opens the tank; "Log A Test" opens its test form.
 */
public class SiphonWaterWidget extends AppWidgetProvider {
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
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonWaterWidget.class));
        if (ids == null) return;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
    }

    static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        try { return draw(ctx, mgr, id); } catch (Exception e) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_water);
            v.setTextViewText(R.id.w_name, "Siphon");
            v.setTextViewText(R.id.w_sub, "Open Siphon");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            return v;
        }
    }

    static RemoteViews draw(Context ctx, AppWidgetManager mgr, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_water);
        int w = WidgetKit.widthDp(mgr, id, 180), h = WidgetKit.heightDp(mgr, id, 150);
        JSONObject j = SiphonWidget.read(ctx);
        boolean pro = WidgetKit.pro(j);
        v.removeAllViews(R.id.w_grid);
        v.removeAllViews(R.id.w_notes);
        WidgetKit.show(v, R.id.w_grid, false);
        WidgetKit.show(v, R.id.w_notes, false);
        WidgetKit.show(v, R.id.w_empty, false);
        WidgetKit.show(v, R.id.w_space, true);
        WidgetKit.show(v, R.id.w_foot, false);
        int st = WidgetKit.state(j);
        String tankId = WidgetKit.tankFor(ctx, id);
        JSONObject t = WidgetKit.tank(j, tankId);
        if (st != WidgetKit.READY) {
            v.setTextViewText(R.id.w_name, st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date");
            v.setTextViewText(R.id.w_sub, WidgetKit.blocker(st));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.w_head, WidgetKit.openApp(ctx)); // a redraw keeps old taps: set every one
            return v;
        }
        if (t == null) {
            v.setTextViewText(R.id.w_name, tankId.isEmpty() ? "Pick A Tank" : "Tank Not Found");
            v.setTextViewText(R.id.w_sub, "Tap To Choose A Tank");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.pickTank(ctx, id));
            v.setOnClickPendingIntent(R.id.w_head, WidgetKit.pickTank(ctx, id));
            return v;
        }
        String today = WidgetKit.day(0), tid = t.optString("id");
        v.setTextViewText(R.id.w_name, t.optString("name", "Tank"));
        v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openTank(ctx, id, tid, "tank"));
        v.setOnClickPendingIntent(R.id.w_head, WidgetKit.openTank(ctx, id, tid, "tank"));

        // "Tested Dec 21 · 2d Ago", and "· Test Due" in amber when today's rows have this tank's water test
        SpannableStringBuilder sub = new SpannableStringBuilder();
        String last = t.optString("lastTest", "");
        Integer since = WidgetKit.between(last, today);
        if (since != null) sub.append("Tested ").append(since <= 1 ? WidgetKit.ago(since) : WidgetKit.shortDate(last) + " · " + WidgetKit.ago(since));
        else sub.append("No Tests Logged");
        boolean testDue = false;
        for (JSONObject r : WidgetKit.rowsOf(j, tid)) if ("test".equals(r.optString("kind"))) testDue = true;
        if (testDue) { sub.append(" · "); int at = sub.length(); sub.append("Test Due"); sub.setSpan(new ForegroundColorSpan(WidgetKit.AMBER), at, sub.length(), 0); }
        v.setTextViewText(R.id.w_sub, sub);

        // the values: out of range first (they matter most when the space runs out), then the rest in the tank's order
        JSONArray tests = t.optJSONArray("tests");
        List<JSONObject> vals = new ArrayList<>(), rest = new ArrayList<>();
        if (tests != null) for (int i = 0; i < tests.length(); i++) {
            JSONObject x = tests.optJSONObject(i); if (x == null) continue;
            String out = x.isNull("out") ? "" : x.optString("out", "");
            ("hi".equals(out) || "lo".equals(out) ? vals : rest).add(x);
        }
        vals.addAll(rest);
        JSONArray warn = t.optJSONArray("warn"), ins = t.optJSONArray("insights");
        int warnN = warn == null ? 0 : warn.length(), insN = ins == null ? 0 : ins.length(), insAll = t.optInt("insightN", insN);
        boolean freeFoot = !pro;
        if (vals.isEmpty()) {
            WidgetKit.show(v, R.id.w_space, false);
            WidgetKit.show(v, R.id.w_empty, true);
            v.setTextViewText(R.id.w_empty, "No Water Tests Yet");
        }
        // the space: header ~42dp, a tile row ~62dp (~48 without the range line), a warning ~21dp, an insight ~36dp, footer ~20dp
        int cols = w >= 300 ? 4 : w >= 200 ? 3 : 2;
        int avail = h - 22 - 42 - 7 - 20;
        int warnShown = Math.min(warnN, Math.max(1, Math.min(3, (avail - 50) / 21))); // at least one warning shows, however small
        boolean compact = h < 170;
        int rowH = compact ? 48 : 62;
        int gridRows = vals.isEmpty() ? 0 : Math.max(1, Math.min((vals.size() + cols - 1) / cols, (avail - warnShown * 21) / rowH));
        int cells = Math.min(vals.size(), gridRows * cols);
        for (int r = 0; r < gridRows; r++) {
            RemoteViews line = new RemoteViews(ctx.getPackageName(), R.layout.widget_cells_row);
            for (int c = 0; c < cols; c++) {
                int k = r * cols + c;
                line.addView(R.id.g_row, cell(ctx, k < cells ? vals.get(k) : null, compact));
            }
            v.addView(R.id.w_grid, line);
        }
        if (gridRows > 0) WidgetKit.show(v, R.id.w_grid, true);
        int used = gridRows * rowH + warnShown * 21;
        for (int i = 0; i < warnShown; i++) {
            JSONObject x = warn.optJSONObject(i); if (x == null) continue;
            v.addView(R.id.w_notes, note(ctx, WidgetKit.warnIcon(x.optString("kind")), x.optString("text"), null, WidgetKit.AMBER));
        }
        int insShown = 0;
        if (pro) for (int i = 0; i < insN && used + 36 <= avail; i++) {
            JSONObject x = ins.optJSONObject(i); if (x == null) continue;
            v.addView(R.id.w_notes, note(ctx, R.drawable.ic_w_bulb, x.optString("title"), x.optString("sub"), WidgetKit.TEAL));
            used += 36; insShown++;
        }
        if (warnShown + insShown > 0) WidgetKit.show(v, R.id.w_notes, true);
        String foot;
        int hidden = vals.size() - cells, hiddenNotes = (warnN - warnShown) + (pro ? insN - insShown : 0);
        if (freeFoot) foot = insAll > 0 ? insAll + " Water Insight" + (insAll > 1 ? "s" : "") + " With Siphon Pro" : "Water Insights With Siphon Pro";
        else if (hidden > 0 || hiddenNotes > 0) foot = (hidden > 0 ? "+" + hidden + " More Value" + (hidden > 1 ? "s" : "") : "+" + hiddenNotes + " More") + " · Open Siphon";
        else foot = used + 20 > avail + 20 ? "" : "Log A Test ›"; // a tight Pro widget drops the extra footer
        WidgetKit.text(v, R.id.w_foot, foot);
        v.setTextColor(R.id.w_foot, freeFoot ? WidgetKit.AMBER : WidgetKit.MUTED);
        v.setOnClickPendingIntent(R.id.w_foot, freeFoot ? WidgetKit.openPro(ctx) : "Log A Test ›".equals(foot) ? WidgetKit.openTank(ctx, id, tid, "test") : WidgetKit.openTank(ctx, id, tid, "tank"));
        return v;
    }

    /** One value tile; null: an empty tile that keeps the columns lined up. */
    static RemoteViews cell(Context ctx, JSONObject x, boolean compact) {
        RemoteViews c = new RemoteViews(ctx.getPackageName(), R.layout.widget_cell);
        if (x == null) { c.setViewVisibility(R.id.c_root, View.INVISIBLE); return c; }
        String out = x.isNull("out") ? null : x.optString("out", "");
        boolean bad = "hi".equals(out) || "lo".equals(out);
        c.setTextViewText(R.id.c_name, x.optString("name"));
        SpannableStringBuilder b = new SpannableStringBuilder(x.optString("v"));
        String unit = x.optString("unit", ""), range = x.optString("range", "");
        // the unit sits on the range line ("≤ 20 ppm"); the value keeps only a temperature's short °F / °C, or a unit with no range
        if (!unit.isEmpty() && (unit.startsWith("°") || range.isEmpty())) {
            int at = b.length();
            b.append(unit.startsWith("°") ? unit : " " + unit);
            b.setSpan(new android.text.style.RelativeSizeSpan(0.62f), at, b.length(), 0);
            b.setSpan(new ForegroundColorSpan(WidgetKit.MUTED), at, b.length(), 0);
        }
        if (bad) b.append("hi".equals(out) ? " ↑" : " ↓");
        c.setTextViewText(R.id.c_val, b);
        c.setTextColor(R.id.c_val, out == null ? WidgetKit.WHITE : bad ? WidgetKit.RED : WidgetKit.GREEN);
        if (bad) c.setInt(R.id.c_root, "setBackgroundResource", R.drawable.widget_cell_bad);
        c.setTextViewText(R.id.c_range, range.isEmpty() ? "No Target" : range);
        c.setViewVisibility(R.id.c_range, compact ? View.GONE : View.VISIBLE);
        return c;
    }

    static RemoteViews note(Context ctx, int icon, String text, String sub, int color) {
        RemoteViews n = new RemoteViews(ctx.getPackageName(), R.layout.widget_note);
        n.setImageViewResource(R.id.o_icon, icon);
        n.setTextViewText(R.id.o_text, text);
        n.setTextColor(R.id.o_text, color == WidgetKit.TEAL ? WidgetKit.WHITE : color);
        if (sub != null && !sub.isEmpty()) { n.setTextViewText(R.id.o_sub, sub); n.setViewVisibility(R.id.o_sub, View.VISIBLE); }
        return n;
    }
}
