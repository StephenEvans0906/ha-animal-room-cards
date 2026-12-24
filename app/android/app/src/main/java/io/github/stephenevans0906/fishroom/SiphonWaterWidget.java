package io.github.stephenevans0906.fishroom;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.util.TypedValue;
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
        try {
            final JSONObject j = SiphonWidget.read(ctx);
            final String tankId = WidgetKit.tankFor(ctx, id);
            return WidgetKit.responsive(mgr, id, 180, 170, (w, h) -> draw(ctx, id, j, tankId, w, h));
        } catch (Exception e) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_water);
            v.setTextViewText(R.id.w_name, "Siphon");
            v.setTextViewText(R.id.w_sub, "Open Siphon");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.w_head, WidgetKit.openApp(ctx));
            return v;
        }
    }

    static RemoteViews draw(Context ctx, int id, JSONObject j, String tankId, int w, int h) {
        // a one-row widget (4x1 by default) is a strip: the tank and one fact on a line, then a row of value tiles
        boolean strip = h < 120;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), strip ? R.layout.widget_water_strip : R.layout.widget_water);
        boolean pro = WidgetKit.pro(j);
        float s = strip ? 1f : WidgetKit.scale(w, h, 180, 170), s2 = Math.min(s, 1.15f), inner = w - (strip ? 23 : 26);
        v.setTextViewTextSize(R.id.w_name, TypedValue.COMPLEX_UNIT_SP, (strip ? 14f : 16f) * s);
        v.setTextViewTextSize(R.id.w_sub, TypedValue.COMPLEX_UNIT_SP, 12f * s2);
        v.removeAllViews(R.id.w_grid);
        v.removeAllViews(R.id.w_notes);
        WidgetKit.show(v, R.id.w_grid, false);
        WidgetKit.show(v, R.id.w_notes, false);
        WidgetKit.show(v, R.id.w_empty, false);
        WidgetKit.show(v, R.id.w_space, true);
        WidgetKit.show(v, R.id.w_foot, false);
        int st = WidgetKit.state(j);
        JSONObject t = WidgetKit.tank(j, tankId);
        if (st != WidgetKit.READY) {
            v.setTextViewText(R.id.w_name, st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date");
            v.setTextViewText(R.id.w_sub, WidgetKit.pick(ctx, 12f * s2, inner - 42, false, WidgetKit.blocker(st), "Open Siphon", "Open App"));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.w_head, WidgetKit.openApp(ctx)); // a redraw keeps old taps: set every one
            return v;
        }
        if (t == null) {
            v.setTextViewText(R.id.w_name, tankId.isEmpty() ? "Pick A Tank" : "Tank Not Found");
            v.setTextViewText(R.id.w_sub, WidgetKit.pick(ctx, 12f * s2, inner - 42, false, "Tap To Choose", "Choose"));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.pickTank(ctx, id));
            v.setOnClickPendingIntent(R.id.w_head, WidgetKit.pickTank(ctx, id));
            return v;
        }
        String today = WidgetKit.day(0), tid = t.optString("id");
        String name = t.optString("name", "Tank"), shortName = WidgetKit.str(t, "short");
        v.setTextViewText(R.id.w_name, WidgetKit.pick(ctx, 16f * s, inner - 42, true, name, shortName.isEmpty() ? name : shortName));
        v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openTank(ctx, id, tid, "tank"));
        v.setOnClickPendingIntent(R.id.w_head, WidgetKit.openTank(ctx, id, tid, "tank"));

        // "Tested Dec 21 · 2d Ago · Test Due" (Test Due in amber), the longest form that fits whole
        String last = WidgetKit.str(t, "lastTest");
        Integer since = WidgetKit.between(last, today);
        boolean testDue = false;
        for (JSONObject r : WidgetKit.rowsOf(j, tid)) if ("test".equals(r.optString("kind"))) testDue = true;
        String agoT = since == null ? "" : WidgetKit.ago(since), due = testDue ? " · Test Due" : "";
        String subText = since == null ? (testDue ? "Test Due" : "No Tests Yet")
            : WidgetKit.pick(ctx, 12f * s2, inner - 42, false,
                since <= 1 ? "Tested " + agoT + due : "Tested " + WidgetKit.shortDate(last) + " · " + agoT + due,
                "Tested " + agoT + due, testDue ? "Test Due · " + agoT : "Tested " + agoT, testDue ? "Test Due" : agoT);
        SpannableStringBuilder sub = new SpannableStringBuilder(subText);
        int at = subText.indexOf("Test Due");
        if (at >= 0) sub.setSpan(new ForegroundColorSpan(WidgetKit.AMBER), at, at + 8, 0);
        v.setTextViewText(R.id.w_sub, sub);

        if (strip) return strip(ctx, v, id, t, tid, today, testDue, inner, s);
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
            // no tests yet: a compact, inviting block with a "Log First Test" button (the test form)
            WidgetKit.show(v, R.id.w_space, false);
            WidgetKit.show(v, R.id.w_empty, true);
            v.setTextViewTextSize(R.id.w_emptytitle, TypedValue.COMPLEX_UNIT_SP, 15f * s2);
            v.setTextViewTextSize(R.id.w_emptybtn, TypedValue.COMPLEX_UNIT_SP, 13f * s2);
            v.setTextViewText(R.id.w_emptybtn, WidgetKit.pick(ctx, 13f * s2, inner - 32, true, "Log First Test", "Log A Test", "Log Test"));
            v.setOnClickPendingIntent(R.id.w_emptybtn, WidgetKit.openTank(ctx, id, tid, "test"));
            return v;
        }
        // the space: header ~42dp, a tile row ~62dp (~48 without the range line), a warning ~21dp, an insight ~36dp, footer ~20dp
        // the space, from the drawn sizes: padding 22, header ~38dp, margins 11, footer ~19; a tile row 64dp (50 without
        // the range line), a warning 22dp, an insight 38dp. One row of tiles always shows (compact when that's what fits),
        // then at least one warning, then more rows, more warnings and (Pro) insights as the height allows.
        int cols = w >= 340 ? 5 : w >= 300 ? 4 : w >= 200 ? 3 : 2;
        int avail = Math.round(h - 22 - 38 * s - 11 - 19);
        int minWarn = warnN > 0 ? 1 : 0, rowFull = Math.round(64 * s2), rowSmall = Math.round(50 * s2);
        int needRows = (vals.size() + cols - 1) / cols;
        boolean compact = avail - minWarn * 22 < rowFull || (needRows * rowFull > avail - minWarn * 22 && needRows * rowSmall <= avail - minWarn * 22);
        int rowH = compact ? rowSmall : rowFull;
        int gridRows = vals.isEmpty() ? 0 : Math.max(1, Math.min(needRows, (avail - minWarn * 22) / rowH));
        int warnShown = Math.min(warnN, Math.min(3, Math.max(minWarn, (avail - gridRows * rowH) / 22)));
        int cells = Math.min(vals.size(), gridRows * cols);
        for (int r = 0; r < gridRows; r++) {
            RemoteViews line = new RemoteViews(ctx.getPackageName(), R.layout.widget_cells_row);
            for (int c = 0; c < cols; c++) {
                int k = r * cols + c;
                line.addView(R.id.g_row, cell(ctx, k < cells ? vals.get(k) : null, compact, s, (inner + 6) / cols - 21));
            }
            v.addView(R.id.w_grid, line);
        }
        if (gridRows > 0) WidgetKit.show(v, R.id.w_grid, true);
        int used = gridRows * rowH + warnShown * 22;
        for (int i = 0; i < warnShown; i++) {
            JSONObject x = warn.optJSONObject(i); if (x == null) continue;
            // (a long custom value name: the warning's size steps down so it stays whole)
            RemoteViews nv = note(ctx, WidgetKit.warnIcon(x.optString("kind")), x.optString("text"), null, WidgetKit.AMBER);
            nv.setTextViewTextSize(R.id.o_text, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, x.optString("text"), 12.5f, 10f, inner - 22, true));
            v.addView(R.id.w_notes, nv);
        }
        // Pro insights: two lines when there's room, else one (the footer gives way so a 4x2 always has its insight line)
        int insShown = 0;
        boolean footGone = false;
        if (pro) for (int i = 0; i < insN; i++) {
            JSONObject x = ins.optJSONObject(i); if (x == null) continue;
            float nr = inner - 22;
            boolean two = used + 38 <= avail, one = !two && insShown == 0 && used + 22 <= avail + 19;
            if (!two && !one) break;
            String ti = WidgetKit.pick(ctx, 12.5f, nr, true, WidgetKit.str(x, "title"), WidgetKit.str(x, "titleShort"));
            if (!WidgetKit.fits(ctx, ti, 10f, nr, true)) break; // too narrow to say it whole: left for the app ("+1 More")
            String su = two ? WidgetKit.pick(ctx, 11f, nr, false, WidgetKit.str(x, "sub"), WidgetKit.str(x, "subShort")) : null;
            RemoteViews nv = note(ctx, R.drawable.ic_w_bulb, ti, su, WidgetKit.TEAL);
            nv.setTextViewTextSize(R.id.o_text, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, ti, 12.5f, 10f, nr, true));
            v.addView(R.id.w_notes, nv);
            used += two ? 38 : 22; insShown++;
            if (one && used > avail) footGone = true;
        }
        if (warnShown + insShown > 0) WidgetKit.show(v, R.id.w_notes, true);
        String foot;
        int hidden = vals.size() - cells, hiddenNotes = (warnN - warnShown) + (pro ? insN - insShown : 0);
        float fs = 11.5f * s2;
        if (footGone) foot = "";
        else if (freeFoot) foot = insAll > 0
            ? WidgetKit.pick(ctx, fs, inner, false, insAll + " Water Insight" + (insAll > 1 ? "s" : "") + " With Siphon Pro", insAll + " Insight" + (insAll > 1 ? "s" : "") + " With Siphon Pro", "Insights: Siphon Pro")
            : WidgetKit.pick(ctx, fs, inner, false, "Water Insights With Siphon Pro", "Insights With Siphon Pro", "Siphon Pro");
        else if (hidden > 0 || hiddenNotes > 0) {
            String more = hidden > 0 ? "+" + hidden + " More Value" + (hidden > 1 ? "s" : "") : "+" + hiddenNotes + " More";
            foot = WidgetKit.pick(ctx, fs, inner, false, more + " · Open Siphon", more, "+" + (hidden > 0 ? hidden : hiddenNotes));
        } else foot = used > avail ? "" : "Log A Test ›"; // a tight Pro widget drops the extra footer
        v.setTextViewTextSize(R.id.w_foot, TypedValue.COMPLEX_UNIT_SP, fs);
        WidgetKit.text(v, R.id.w_foot, foot);
        v.setTextColor(R.id.w_foot, freeFoot ? WidgetKit.AMBER : WidgetKit.MUTED);
        v.setOnClickPendingIntent(R.id.w_foot, freeFoot ? WidgetKit.openPro(ctx) : "Log A Test ›".equals(foot) ? WidgetKit.openTank(ctx, id, tid, "test") : WidgetKit.openTank(ctx, id, tid, "tank"));
        return v;
    }

    /**
     * The 4x1 strip: "Blue Dreams  Tested 2d Ago · KH Falling" (the warning in amber) over one row of compact tiles,
     * out-of-range values first, as many as fit (about 68dp each). No tests yet: "No Tests Yet" and Log First Test.
     */
    static RemoteViews strip(Context ctx, RemoteViews v, int id, JSONObject t, String tid, String today, boolean testDue, float inner, float s) {
        String name = t.optString("name", "Tank"), shortName = WidgetKit.str(t, "short");
        JSONArray tests = t.optJSONArray("tests"), warn = t.optJSONArray("warn");
        List<JSONObject> vals = new ArrayList<>(), rest = new ArrayList<>();
        if (tests != null) for (int i = 0; i < tests.length(); i++) {
            JSONObject x = tests.optJSONObject(i); if (x == null) continue;
            String out = x.isNull("out") ? "" : x.optString("out", "");
            ("hi".equals(out) || "lo".equals(out) ? vals : rest).add(x);
        }
        vals.addAll(rest);
        String nm = WidgetKit.pick(ctx, 14f, inner * 0.5f, true, name, shortName.isEmpty() ? name : shortName);
        v.setTextViewText(R.id.w_name, nm);
        float subRoom = inner - 22 - 8 - (WidgetKit.fits(ctx, nm, 14f, 600, true) ? SiphonTankWidget.width(ctx, nm, 14f) : 0);
        Integer since = WidgetKit.between(WidgetKit.str(t, "lastTest"), today);
        String tested = since == null ? "No Tests Yet" : "Tested " + WidgetKit.ago(since);
        int warnN = warn == null ? 0 : warn.length();
        String alert = testDue ? "Test Due" : warnN == 1 && warn.optJSONObject(0) != null ? warn.optJSONObject(0).optString("text") : warnN > 1 ? warnN + " Warnings" : "";
        String subText = WidgetKit.pick(ctx, 12f, subRoom, false, alert.isEmpty() ? tested : tested + " · " + alert, alert.isEmpty() ? tested : alert, since == null ? "" : WidgetKit.ago(since));
        SpannableStringBuilder sb = new SpannableStringBuilder(subText);
        if (!alert.isEmpty() && subText.contains(alert)) sb.setSpan(new ForegroundColorSpan(WidgetKit.AMBER), subText.indexOf(alert), subText.indexOf(alert) + alert.length(), 0);
        v.setTextViewText(R.id.w_sub, sb);
        if (vals.isEmpty()) {
            WidgetKit.show(v, R.id.w_empty, true);
            v.setTextViewText(R.id.w_emptytitle, since == null ? "" : "No Values In The Last Test");
            WidgetKit.show(v, R.id.w_emptytitle, false);
            v.setTextViewText(R.id.w_emptybtn, WidgetKit.pick(ctx, 13f, inner, true, "Log First Test", "Log A Test"));
            v.setOnClickPendingIntent(R.id.w_emptybtn, WidgetKit.openTank(ctx, id, tid, "test"));
            return v;
        }
        int cols = Math.max(2, Math.min(6, (int) ((inner + 6) / 68)));
        cols = Math.min(cols, vals.size());
        RemoteViews line = new RemoteViews(ctx.getPackageName(), R.layout.widget_cells_row);
        for (int c = 0; c < cols; c++) line.addView(R.id.g_row, cell(ctx, vals.get(c), true, s, (inner + 6) / cols - 21));
        v.addView(R.id.w_grid, line);
        WidgetKit.show(v, R.id.w_grid, true);
        return v;
    }

    /** One value tile; null: an empty tile that keeps the columns lined up. */
    static RemoteViews cell(Context ctx, JSONObject x, boolean compact, float s, float roomDp) {
        RemoteViews c = new RemoteViews(ctx.getPackageName(), R.layout.widget_cell);
        if (x == null) { c.setViewVisibility(R.id.c_root, View.INVISIBLE); return c; }
        String out = x.isNull("out") ? null : x.optString("out", "");
        boolean bad = "hi".equals(out) || "lo".equals(out);
        float s2 = Math.min(s, 1.15f);
        c.setTextViewText(R.id.c_name, x.optString("name"));
        c.setTextViewTextSize(R.id.c_name, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, x.optString("name"), 10.5f * s2, 8.5f, roomDp, false));
        c.setTextViewTextSize(R.id.c_range, TypedValue.COMPLEX_UNIT_SP, 10f * s2);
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
        // the value at its full size when it fits the tile, else a little smaller (never cut)
        c.setTextViewTextSize(R.id.c_val, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, b.toString(), 17f * s, 12f, roomDp, true));
        c.setTextColor(R.id.c_val, out == null ? WidgetKit.WHITE : bad ? WidgetKit.RED : WidgetKit.GREEN);
        if (bad) c.setInt(R.id.c_root, "setBackgroundResource", R.drawable.widget_cell_bad);
        c.setTextViewText(R.id.c_range, WidgetKit.pick(ctx, 10f * s2, roomDp, false, range.isEmpty() ? "No Target" : range, range.replace(" ", ""), unit.isEmpty() ? "" : range.replace(unit, "").replace(" ", "").trim()));
        c.setViewVisibility(R.id.c_range, compact ? View.GONE : View.VISIBLE);
        // TalkBack: "Nitrate, 25 ppm, High, Target ≤ 20 ppm" (the colour and the arrow say it on screen)
        String said = x.optString("v") + (unit.isEmpty() ? "" : unit.startsWith("°") ? unit : " " + unit);
        c.setContentDescription(R.id.c_root, WidgetKit.said(x.optString("name"), said, bad ? ("hi".equals(out) ? "High" : "Low") : out != null ? "In Range" : "", range.isEmpty() ? "No Target" : "Target " + range));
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
