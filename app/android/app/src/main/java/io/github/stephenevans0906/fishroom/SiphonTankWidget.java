package io.github.stephenevans0906.fishroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * "Tank" (2x2, resizable; the tank is picked in WidgetConfigActivity when it's added): the tank's name and one short
 * water change fact ("Water Change 3d Late"), test values as pills, then its tasks due today (Siphon Pro: tap twice to log, the
 * Today widget's queue) or, with nothing due, the next thing due as a small card and the stock ("23 Livestock · 4
 * Species"). Siphon Free: read-only, the footer opens the Siphon Pro sheet. The header opens the tank in Siphon.
 * Every line is picked to fit whole (WidgetKit.pick); text and spacing follow the widget's size.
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
        try {
            final JSONObject j = SiphonWidget.read(ctx);
            final WidgetKit.Taps taps = new WidgetKit.Taps(ctx);
            final String tankId = WidgetKit.tankFor(ctx, id);
            return WidgetKit.responsive(mgr, id, 170, 170, (w, h) -> draw(ctx, id, j, taps, tankId, w, h));
        } catch (Exception e) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_tank);
            v.setTextViewText(R.id.t_name, "Siphon");
            v.setTextViewText(R.id.t_sub, "Open Siphon");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.t_head, WidgetKit.openApp(ctx));
            return v;
        }
    }

    static RemoteViews draw(Context ctx, int id, JSONObject j, WidgetKit.Taps taps, String tankId, int w, int h) {
        boolean pro = WidgetKit.pro(j);
        // the layout: with the tank's own photo, 4x2 and wider puts it on the left (the braggy one), smaller sizes use it
        // as the background under a dark gradient; without a photo, the plain card. All three share the same view ids.
        JSONObject t0 = WidgetKit.state(j) == WidgetKit.READY ? WidgetKit.tank(j, tankId) : null;
        int layout = R.layout.widget_tank;
        float inner = w - 26;
        android.graphics.Bitmap ph = null;
        if (t0 != null && w >= 250) {
            float col = (w - 20 - 12);
            ph = WidgetKit.photo(ctx, t0, col * 0.42f, h - 20, 14);
            if (ph != null) { layout = R.layout.widget_tank_wide; inner = col * 0.58f - 2; }
        } else if (t0 != null) {
            ph = WidgetKit.photo(ctx, t0, w, h, 22);
            if (ph != null) layout = R.layout.widget_tank_photo;
        }
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);
        if (ph != null) v.setImageViewBitmap(R.id.t_photo, ph);
        float s = WidgetKit.scale(Math.round(inner + 26), h, 170, 170), s2 = Math.min(s, 1.15f);
        v.setTextViewTextSize(R.id.t_name, TypedValue.COMPLEX_UNIT_SP, 16f * s);
        v.setTextViewTextSize(R.id.t_sub, TypedValue.COMPLEX_UNIT_SP, 12f * s2);
        // a redraw is applied onto the views already there: clear what was added and hide every section first
        v.removeAllViews(R.id.t_chips);
        v.removeAllViews(R.id.t_rows);
        for (int sec : new int[] { R.id.t_chips, R.id.t_rows, R.id.t_calm, R.id.t_next, R.id.t_empty, R.id.t_stock, R.id.t_foot }) WidgetKit.show(v, sec, false);
        v.setTextColor(R.id.t_sub, WidgetKit.MUTED);
        int st = WidgetKit.state(j);
        JSONObject t = WidgetKit.tank(j, tankId);
        if (st != WidgetKit.READY) {
            v.setTextViewText(R.id.t_name, st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date");
            v.setTextViewText(R.id.t_sub, WidgetKit.pick(ctx, 12f * s2, inner - 42, false, WidgetKit.blocker(st), "Open Siphon", "Open App"));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            v.setOnClickPendingIntent(R.id.t_head, WidgetKit.openApp(ctx)); // a redraw keeps old taps: set every one
            return v;
        }
        if (t == null) { // none picked yet, or that tank was archived or deleted
            v.setTextViewText(R.id.t_name, tankId.isEmpty() ? "Pick A Tank" : "Tank Not Found");
            v.setTextViewText(R.id.t_sub, WidgetKit.pick(ctx, 12f * s2, inner - 42, false, "Tap To Choose", "Choose"));
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.pickTank(ctx, id));
            v.setOnClickPendingIntent(R.id.t_head, WidgetKit.pickTank(ctx, id));
            return v;
        }
        String today = WidgetKit.day(0), tid = t.optString("id"), name = t.optString("name", "Tank"), shortName = WidgetKit.str(t, "short");
        v.setTextViewText(R.id.t_name, WidgetKit.pick(ctx, 16f * s, inner - 42, true, name, shortName.isEmpty() ? name : shortName));
        // one short fact under the name: the water change ("Water Change 3d Late", "Water Change In 4d"), in full
        // words; only a widget too narrow for them gets the drop icon form ("💧 3d Late")
        int[] col = new int[1];
        String[] wcf = WidgetKit.wcFacts(t, today, col);
        v.setTextViewText(R.id.t_sub, WidgetKit.pick(ctx, 12f * s2, inner - 42, false, wcf[0], wcf[1]));
        v.setTextColor(R.id.t_sub, col[0]);
        PendingIntent openIt = WidgetKit.openTank(ctx, id, tid, "tank");
        v.setOnClickPendingIntent(R.id.t_head, openIt);
        v.setOnClickPendingIntent(android.R.id.background, openIt);

        boolean newDay = !today.equals(j.optString("rowsFor", ""));
        List<JSONObject> rows = newDay ? new ArrayList<>() : WidgetKit.rowsOf(j, tid);
        boolean calm = !newDay && rows.isEmpty();

        // pills: out-of-range values ("pH 8.4 ↑"); with nothing due, the latest values too (green inside their target)
        JSONArray tests = t.optJSONArray("tests");
        List<JSONObject> bad = new ArrayList<>(), good = new ArrayList<>();
        if (tests != null) for (int i = 0; i < tests.length(); i++) {
            JSONObject x = tests.optJSONObject(i); if (x == null) continue;
            String out = x.isNull("out") ? null : x.optString("out", "");
            if ("hi".equals(out) || "lo".equals(out)) bad.add(x); else if (out != null) good.add(x);
        }
        float cs = 11.5f * s2;
        List<String[]> pills = new ArrayList<>(); // text, "bad" / "ok"
        for (JSONObject x : bad) pills.add(new String[] { x.optString("name") + " " + x.optString("v") + ("hi".equals(x.optString("out")) ? " ↑" : " ↓"), "bad" });
        if (calm) for (JSONObject x : good) pills.add(new String[] { x.optString("name") + " " + x.optString("v"), "ok" });
        else if (bad.isEmpty() && !good.isEmpty()) pills.add(new String[] { "✓ Tests In Range", "ok" });
        float used = 0; int shown = 0, shownBad = 0;
        for (int i = 0; i < pills.size(); i++) {
            boolean isBad = "bad".equals(pills.get(i)[1]);
            float pw = width(ctx, pills.get(i)[0], cs) + 21;
            int badLeft = bad.size() - shownBad - (isBad ? 1 : 0);
            float plus = badLeft > 0 ? width(ctx, "+" + badLeft, cs) + 21 : 0; // keep room for "+N" while out-of-range ones are left
            if (used + pw + plus > inner) break;
            v.addView(R.id.t_chips, chip(ctx, pills.get(i)[0], !isBad, cs));
            used += pw; shown++; if (isBad) shownBad++;
        }
        int hiddenBad = bad.size() - shownBad;
        if (hiddenBad > 0) v.addView(R.id.t_chips, chip(ctx, "+" + hiddenBad, false, cs));
        boolean chips = shown > 0 || hiddenBad > 0;
        WidgetKit.show(v, R.id.t_chips, chips);

        // the stock ("23 Livestock · 4 Species"), shown when there is room
        JSONObject stock = t.optJSONObject("stock");
        int species = stock == null ? 0 : stock.optInt("species", 0);
        String stockText = "";
        if (species > 0) {
            boolean counted = !stock.isNull("count");
            int count = counted ? stock.optInt("count", 0) : 0;
            String sp = species + " Species";
            stockText = WidgetKit.pick(ctx, 12f * s2, inner - 21, false, counted ? count + " Livestock · " + sp : sp, counted ? count + " Livestock" : sp, sp);
        }
        v.setTextViewTextSize(R.id.t_stocktext, TypedValue.COMPLEX_UNIT_SP, 12f * s2);

        if (newDay) {
            // a new day since Siphon last wrote the rows: no tasks to tick until it opens
            WidgetKit.show(v, R.id.t_rows, false);
            WidgetKit.show(v, R.id.t_empty, true);
            v.setTextViewText(R.id.t_emptyicon, "↻");
            v.setInt(R.id.t_emptyicon, "setBackgroundResource", R.drawable.widget_icon_bg);
            v.setTextColor(R.id.t_emptyicon, WidgetKit.TEAL);
            v.setTextViewText(R.id.t_emptytext, WidgetKit.pick(ctx, 13f, inner - 34, true, "Open Siphon for today\u2019s tasks", "Open Siphon"));
            return v;
        }
        if (calm) {
            WidgetKit.show(v, R.id.t_calm, true);
            v.setTextViewTextSize(R.id.t_oktext, TypedValue.COMPLEX_UNIT_SP, 12.5f * s2);
            v.setTextViewText(R.id.t_oktext, WidgetKit.pick(ctx, 12.5f * s2, inner - 25, true, "Nothing Due Today", "Nothing Due", "All Done"));
            JSONObject nx = t.optJSONObject("next");
            boolean hasNext = nx != null && !WidgetKit.str(nx, "date").isEmpty();
            WidgetKit.show(v, R.id.t_next, hasNext);
            if (hasNext) {
                String date = WidgetKit.str(nx, "date"), day = WidgetKit.when(date);
                Integer left = WidgetKit.between(today, date);
                String in = left == null || left <= 1 ? "" : " · In " + left + "d";
                v.setImageViewResource(R.id.t_nexticon, WidgetKit.icon(nx.optString("kind")));
                v.setTextViewText(R.id.t_nextwhat, WidgetKit.str(nx, "what"));
                v.setTextViewTextSize(R.id.t_nextwhat, TypedValue.COMPLEX_UNIT_SP, 14f * Math.min(s, 1.2f));
                v.setTextViewText(R.id.t_nextwhen, WidgetKit.pick(ctx, 12f * s2, inner - 58, false, "Next · " + day + in, "Next · " + day, day));
                v.setTextViewTextSize(R.id.t_nextwhen, TypedValue.COMPLEX_UNIT_SP, 12f * s2);
            }
            // the stock line when it fits: padding 22, header ~42, pills ~28, the "nothing due" line ~22, the next card ~60
            float need = 22 + 38 * s + (chips ? 28 : 0) + 22 + (hasNext ? 60 * s : 0) + 22;
            if (!stockText.isEmpty() && need <= h) { WidgetKit.show(v, R.id.t_stock, true); v.setTextViewText(R.id.t_stocktext, stockText); }
            return v;
        }

        // tasks due: as many rows as the height takes, then the footer
        WidgetKit.show(v, R.id.t_rows, true);
        boolean freeFoot = !pro;
        float rowH = 41 * s2;
        float room = h - 22 - 38 * s - (chips ? 28 : 0) - (freeFoot ? 20 : 0);
        int fit = Math.max(1, (int) (room / rowH));
        if (rows.size() > fit && !freeFoot) fit = Math.max(1, (int) ((room - 20) / rowH)); // room for "+N More"
        int n = Math.min(fit, rows.size()), left = 0;
        for (JSONObject r : rows) if (!pro || !taps.done(r.optString("key"))) left++;
        boolean icons = inner >= 140; // a narrow 2x2 (5-column grid) gives the icon's room to the task
        for (int i = 0; i < n; i++) v.addView(R.id.t_rows, row(ctx, id, rows.get(i), pro, taps, i == n - 1, inner - (icons ? 34 : 0) - (pro ? 28 : 0), s, icons));
        String foot = "";
        float fs = 11.5f * s2;
        if (!pro) foot = WidgetKit.pick(ctx, fs, inner, false, "Log these from here with Siphon Pro", "Log from here with Siphon Pro", "Log with Siphon Pro", "Siphon Pro");
        else if (rows.size() > n) foot = WidgetKit.pick(ctx, fs, inner, false, "+" + (rows.size() - n) + " More · Open Siphon", "+" + (rows.size() - n) + " More");
        else if (left == 0) foot = "All Done ✓";
        else if (!stockText.isEmpty() && room - n * rowH >= 22) { WidgetKit.show(v, R.id.t_stock, true); v.setTextViewText(R.id.t_stocktext, stockText); }
        if (!foot.isEmpty()) {
            WidgetKit.text(v, R.id.t_foot, foot);
            v.setTextViewTextSize(R.id.t_foot, TypedValue.COMPLEX_UNIT_SP, fs);
            v.setTextColor(R.id.t_foot, !pro ? WidgetKit.AMBER : left == 0 ? WidgetKit.GREEN : WidgetKit.MUTED);
            v.setOnClickPendingIntent(R.id.t_foot, pro ? openIt : WidgetKit.openPro(ctx));
        }
        return v;
    }

    /** The width in dp one line of text takes (measured as WidgetKit.fits measures). */
    static float width(Context ctx, String s, float sp) {
        float lo = 0, hi = 600;
        for (int k = 0; k < 12; k++) { float mid = (lo + hi) / 2; if (WidgetKit.fits(ctx, s, sp, mid, true)) hi = mid; else lo = mid; }
        return hi;
    }

    static RemoteViews chip(Context ctx, String s, boolean ok, float sp) {
        RemoteViews c = new RemoteViews(ctx.getPackageName(), R.layout.widget_chip);
        c.setTextViewText(R.id.c_chip, s);
        c.setTextViewTextSize(R.id.c_chip, TypedValue.COMPLEX_UNIT_SP, sp);
        if (ok) { c.setInt(R.id.c_chip, "setBackgroundResource", R.drawable.widget_chip_ok); c.setTextColor(R.id.c_chip, WidgetKit.GREEN); }
        return c;
    }

    static RemoteViews row(Context ctx, int widgetId, JSONObject r, boolean pro, WidgetKit.Taps taps, boolean last, float roomDp, float s, boolean icon) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_mini_row);
        String key = r.optString("key");
        boolean open = !WidgetKit.str(r, "open").isEmpty();
        boolean done = pro && taps.done(key);
        boolean arm = pro && !done && !open && taps.armed(key);
        int late = r.optInt("late", 0);
        float ts = 13f * Math.min(s, 1.15f);
        v.setImageViewResource(R.id.m_icon, WidgetKit.icon(r.optString("kind")));
        WidgetKit.show(v, R.id.m_iconbg, icon);
        // the task on one line: the whole of it, else without its amount, else a word or two, then a smaller size
        String full = r.optString("title", r.optString("text")), name = r.has("name") ? WidgetKit.str(r, "name") : full;
        String title = arm ? "Tap Again" : WidgetKit.pick(ctx, ts, roomDp, true, full, name, WidgetKit.str(r, "short"));
        v.setTextViewText(R.id.m_title, title);
        v.setTextViewTextSize(R.id.m_title, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, title, ts, 11f, roomDp, true));
        v.setTextColor(R.id.m_title, done ? WidgetKit.DIM : arm ? WidgetKit.AMBER : WidgetKit.WHITE);
        // under it: how late (amber, soft red from a week), "Due Today", or what a tap does now
        String tail = done ? "Logged · Tap To Undo" : arm ? "To Log" : late > 0 ? late + "d Late" : open ? "Tap To Open" : "Due Today";
        int tailColor = done ? WidgetKit.GREEN : arm ? WidgetKit.AMBER : late >= 7 ? WidgetKit.RED : late > 0 ? WidgetKit.AMBER : WidgetKit.MUTED;
        WidgetKit.text(v, R.id.m_late, WidgetKit.pick(ctx, 11.5f, roomDp, false, tail, done ? "Logged" : tail));
        v.setTextColor(R.id.m_late, tailColor);
        WidgetKit.show(v, R.id.m_check, pro);
        if (open) { v.setInt(R.id.m_check, "setBackgroundResource", 0); v.setTextViewText(R.id.m_check, "›"); v.setTextColor(R.id.m_check, WidgetKit.TEAL); }
        else {
            v.setInt(R.id.m_check, "setBackgroundResource", done ? R.drawable.widget_check_done : arm ? R.drawable.widget_check_arm : R.drawable.widget_check);
            v.setTextViewText(R.id.m_check, done ? "✓" : "");
            v.setTextColor(R.id.m_check, WidgetKit.WHITE);
        }
        WidgetKit.show(v, R.id.m_div, !last);
        // TalkBack: the whole task, how late, and what a tap does now (the round check is only a picture)
        v.setContentDescription(R.id.m_root, WidgetKit.said(full, done ? "Logged" : late > 0 ? late + " Days Late" : "Due Today", done ? "Tap To Undo" : arm ? "Tap Again To Log" : pro && !open ? "Tap Twice To Log" : "Tap To Open"));
        // Pro: tap twice to log (an open row opens its tank); Free: opens the tank in Siphon
        v.setOnClickPendingIntent(R.id.m_root, pro ? WidgetKit.tapRow(ctx, widgetId, key) : WidgetKit.openTank(ctx, widgetId, r.optString("tank"), "tank"));
        return v;
    }
}
